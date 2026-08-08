import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";
import { COOKIE_NAME } from "@shared/const";
import { DEMO_SCENARIOS } from "@shared/scenarios";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import {
  createAlert,
  createSession,
  createThreatEvents,
  createUpload,
  getUpload,
  listAlerts,
  listSessions,
  listThreatEvents,
  listUploads,
  markAlertVerified,
  updateSession,
  updateUpload,
} from "./db";
import { analyzeClip } from "./analyzer";
import { storagePut } from "./storage";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  // NOTE: zod v4 `z.enum([...])` works; imports above unified to zod/v4.

  demo: router({
    scenarios: publicProcedure.query(() => DEMO_SCENARIOS),
  }),

  sessions: router({
    start: publicProcedure
      .input(
        z.object({
          kind: z.enum(["live", "demo", "upload"]),
          label: z.string().max(128).optional(),
          optedIn: z.boolean().default(false),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        const id = await createSession({
          kind: input.kind,
          label: input.label ?? null,
          userId: ctx.user?.id ?? null,
          optedIn: input.optedIn,
        });
        return { id };
      }),

    finish: publicProcedure
      .input(
        z.object({
          id: z.number(),
          riskBand: z.enum(["low", "elevated", "high"]).nullable(),
          interventionFired: z.boolean().default(false),
          durationSeconds: z.number().nullable(),
          finalScores: z.record(z.string(), z.number()).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        await updateSession(input.id, {
          riskBand: input.riskBand,
          interventionFired: input.interventionFired,
          durationSeconds: input.durationSeconds,
          finalScores: input.finalScores ?? null,
        });
        return { success: true } as const;
      }),

    list: publicProcedure.query(() => listSessions()),
  }),

  alerts: router({
    create: publicProcedure
      .input(
        z.object({
          sessionId: z.number(),
          riskBand: z.enum(["low", "elevated", "high"]),
          compositeScore: z.number().min(0).max(100),
          explanation: z.string(),
          elapsedSeconds: z.number().optional(),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        const id = await createAlert({
          sessionId: input.sessionId,
          riskBand: input.riskBand,
          compositeScore: Math.round(input.compositeScore),
          explanation: input.explanation,
          elapsedSeconds: input.elapsedSeconds ?? null,
          userId: ctx.user?.id ?? null,
        });
        return { id };
      }),

    markVerified: publicProcedure.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
      await markAlertVerified(input.id);
      return { success: true } as const;
    }),

    list: publicProcedure.query(() => listAlerts()),
  }),

  threats: router({
    record: publicProcedure
      .input(
        z.object({
          sessionId: z.number(),
          items: z.array(
            z.object({
              category: z.enum(["urgency", "secrecy", "authority", "financial"]),
              phrase: z.string().max(500),
              note: z.string().max(500).optional(),
              elapsedSeconds: z.number().optional(),
            }),
          ),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        await createThreatEvents(
          input.items.map(item => ({
            sessionId: input.sessionId,
            category: item.category,
            phrase: item.phrase,
            note: item.note ?? null,
            elapsedSeconds: item.elapsedSeconds ?? null,
            userId: ctx.user?.id ?? null,
          })),
        );
        return { count: input.items.length } as const;
      }),

    feed: publicProcedure.query(() => listThreatEvents()),
  }),

  uploads: router({
    analyze: publicProcedure
      .input(
        z.object({
          file: z.string(), // base64 data URL
          filename: z.string().max(255),
          mimeType: z.string().max(128).optional(),
          optedIn: z.boolean().default(false),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        // Enforce a 12MB upload cap to stay under transcription limits.
        const sizeMb = Math.round((input.file.length * 0.75) / 1048576);
        if (sizeMb > 12) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "File is too large (max 12MB). Try a shorter clip.",
          });
        }
        const buffer = Buffer.from(input.file.split(",")[1] ?? "", "base64");
        const ext = input.filename.split(".").pop()?.toLowerCase() ?? "bin";
        const fileKey = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { url } = await storagePut(fileKey, buffer, input.mimeType ?? "application/octet-stream");

        const sessionId = await createSession({
          kind: "upload",
          label: input.filename,
          userId: ctx.user?.id ?? null,
          optedIn: input.optedIn,
        });

        const uploadId = await createUpload({
          userId: ctx.user?.id ?? null,
          filename: input.filename,
          mimeType: input.mimeType ?? null,
          sizeBytes: buffer.length,
          fileKey,
          fileUrl: url,
        });

        const report = await analyzeClip(url, input.mimeType);

        await updateUpload(uploadId, { report, riskBand: report.composite.band });
        await updateSession(sessionId, {
          riskBand: report.composite.band,
          interventionFired: report.composite.band === "high" && report.detectedPhrases.length > 0,
          durationSeconds: 0,
          finalScores: { ...report.readings },
        });

        if (report.detectedPhrases.length > 0) {
          await createThreatEvents(
            report.detectedPhrases.map(p => ({
              sessionId,
              category: p.category,
              phrase: p.phrase,
              note: p.note,
              elapsedSeconds: null,
              userId: ctx.user?.id ?? null,
            })),
          );
        }

        // Transient processing: drop raw media unless the user opted in.
        if (!input.optedIn) {
          await updateUpload(uploadId, { fileUrl: "", fileKey: "" });
        }

        return { uploadId, sessionId, report } as const;
      }),

    list: publicProcedure.query(() => listUploads()),
    get: publicProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
      const upload = await getUpload(input.id);
      if (!upload) throw new TRPCError({ code: "NOT_FOUND", message: "Upload not found" });
      return upload;
    }),
  }),
});

export type AppRouter = typeof appRouter;
