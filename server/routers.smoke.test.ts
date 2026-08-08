import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

// Stub the drizzle module before importing routers so no real DB is needed.
// Note: vi.mock is hoisted to the top of the file, so the fake DB lives inside the factory.
vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    getDb: vi.fn().mockReturnValue(undefined),
    upsertUser: vi.fn().mockResolvedValue(undefined),
    getUserByOpenId: vi.fn().mockResolvedValue(undefined),
    listSessions: vi.fn().mockResolvedValue([]),
    listAlerts: vi.fn().mockResolvedValue([]),
    listThreatEvents: vi.fn().mockResolvedValue([]),
    createSession: vi.fn().mockResolvedValue({ id: 1 }),
    updateSession: vi.fn().mockResolvedValue(undefined),
    getSession: vi.fn().mockResolvedValue({ id: 1, kind: "live" }),
    createAlert: vi.fn().mockResolvedValue({ id: 1 }),
    markAlertVerified: vi.fn().mockResolvedValue(undefined),
    createThreatEvents: vi.fn().mockResolvedValue(undefined),
  };
});

import * as db from "./db";
import { appRouter } from "./routers";

function publicCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as unknown as TrpcContext["res"],
  };
}

describe("demo.scenarios", () => {
  it("returns the three scripted scenarios for anyone", async () => {
    const caller = appRouter.createCaller(publicCtx());
    const scenarios = await caller.demo.scenarios();
    expect(scenarios.map(s => s.id)).toEqual(["genuine", "attack", "resolution"]);
    expect(scenarios[1].events.length).toBeGreaterThan(0);
  });
});

describe("threats.feed", () => {
  it("returns stored threat events in insertion order", async () => {
    vi.mocked(db.listThreatEvents).mockResolvedValue([
      { id: 1, category: "urgency", phrase: "right now", elapsedSeconds: 12 },
    ]);
    const caller = appRouter.createCaller(publicCtx());
    const feed = await caller.threats.feed();
    expect(feed).toHaveLength(1);
    expect(feed[0].category).toBe("urgency");
  });
});

describe("alerts.list", () => {
  it("returns stored alerts", async () => {
    vi.mocked(db.listAlerts).mockResolvedValue([{ id: 2, riskBand: "high", verified: false }]);
    const caller = appRouter.createCaller(publicCtx());
    const list = await caller.alerts.list();
    expect(list[0].riskBand).toBe("high");
  });
});
