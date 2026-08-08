import {
  boolean,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Analysis sessions — one per live call / demo / upload session.
 * Raw media is never persisted; only computed scores and events.
 */
export const sessions = mysqlTable("sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId"),
  /** kind of session: live call, demo run, or uploaded clip */
  kind: mysqlEnum("kind", ["live", "demo", "upload"]).notNull(),
  /** session display label */
  label: varchar("label", { length: 128 }),
  /** final composite risk band */
  riskBand: mysqlEnum("riskBand", ["low", "elevated", "high"]),
  /** whether a hard-stop intervention fired */
  interventionFired: boolean("interventionFired").default(false),
  /** duration of the analyzed session in seconds */
  durationSeconds: int("durationSeconds"),
  /** JSON snapshot of final per-signal scores */
  finalScores: json("finalScores"),
  /** whether user opted in to saving this session */
  optedIn: boolean("optedIn").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Session = typeof sessions.$inferSelect;
export type InsertSession = typeof sessions.$inferInsert;

/**
 * Alerts — hard-stop intervention events with the triggering context.
 */
export const alerts = mysqlTable("alerts", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  userId: int("userId"),
  /** composite risk band at the moment of the alert */
  riskBand: mysqlEnum("riskBand", ["low", "elevated", "high"]).notNull(),
  /** composite score 0-100 at the moment of the alert */
  compositeScore: int("compositeScore").notNull(),
  /** plain-language explanation shown to the user */
  explanation: text("explanation"),
  /** whether the user completed the verification action */
  verified: boolean("verified").default(false),
  /** timestamp (ms) within the session when the alert fired */
  elapsedSeconds: int("elapsedSeconds"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = typeof alerts.$inferInsert;

/**
 * Uploads — metadata + S3 reference for user-submitted clips.
 */
export const uploads = mysqlTable("uploads", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId"),
  filename: varchar("filename", { length: 255 }).notNull(),
  mimeType: varchar("mimeType", { length: 128 }),
  sizeBytes: int("sizeBytes"),
  /** S3 object key */
  fileKey: text("fileKey").notNull(),
  /** signed URL at time of upload (short-lived) */
  fileUrl: text("fileUrl").notNull(),
  /** JSON analysis report returned by the engine */
  report: json("report"),
  /** overall risk band for the uploaded clip */
  riskBand: mysqlEnum("riskBand", ["low", "elevated", "high"]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Upload = typeof uploads.$inferSelect;
export type InsertUpload = typeof uploads.$inferInsert;

/**
 * Threat events — detected high-risk linguistic phrases during sessions.
 */
export const threatEvents = mysqlTable("threatEvents", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  userId: int("userId"),
  /** phrase category: urgency / secrecy / authority / financial */
  category: mysqlEnum("category", ["urgency", "secrecy", "authority", "financial"]).notNull(),
  /** the triggering phrase or transcript excerpt */
  phrase: text("phrase").notNull(),
  /** plain-language risk note */
  note: text("note"),
  /** timestamp (ms) within the session */
  elapsedSeconds: int("elapsedSeconds"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ThreatEvent = typeof threatEvents.$inferSelect;
export type InsertThreatEvent = typeof threatEvents.$inferInsert;
