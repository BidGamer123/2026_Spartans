import { desc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  alerts,
  InsertAlert,
  InsertSession,
  InsertThreatEvent,
  InsertUpload,
  sessions,
  users,
  threatEvents,
  uploads,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import type { InsertUser, User } from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/* ---------- Sessions ---------- */

export async function createSession(data: InsertSession) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(sessions).values(data);
  const id = (result as unknown as [{ insertId: number }])[0]?.insertId;
  return id;
}

export async function updateSession(id: number, data: Partial<InsertSession>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(sessions).set(data).where(eq(sessions.id, id));
}

export async function getSession(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
  return rows[0];
}

export async function listSessions(limit = 25) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(sessions).orderBy(desc(sessions.createdAt)).limit(limit);
}

/* ---------- Alerts ---------- */

export async function createAlert(data: InsertAlert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(alerts).values(data);
  return (result as unknown as [{ insertId: number }])[0]?.insertId;
}

export async function listAlerts(limit = 25) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(alerts).orderBy(desc(alerts.createdAt)).limit(limit);
}

export async function markAlertVerified(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(alerts).set({ verified: true }).where(eq(alerts.id, id));
}

/* ---------- Threat events ---------- */

export async function createThreatEvents(items: InsertThreatEvent[]) {
  const db = await getDb();
  if (!db || items.length === 0) return;
  await db.insert(threatEvents).values(items);
}

export async function listThreatEvents(limit = 60) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(threatEvents).orderBy(desc(threatEvents.createdAt)).limit(limit);
}

/* ---------- Uploads ---------- */

export async function createUpload(data: InsertUpload) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(uploads).values(data);
  const id = (result as unknown as [{ insertId: number }])[0]?.insertId;
  return id;
}

export async function getUpload(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(uploads).where(eq(uploads.id, id)).limit(1);
  return rows[0];
}

export async function updateUpload(id: number, data: Partial<InsertUpload>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(uploads).set(data).where(eq(uploads.id, id));
}

export async function listUploads(limit = 25) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(uploads).orderBy(desc(uploads.createdAt)).limit(limit);
}

export async function listByIds(tableIds: { table: typeof sessions; ids: number[] }, kind: "sessions") {
  const db = await getDb();
  if (!db) return [];
  const { table, ids } = tableIds;
  return db.select().from(table).where(inArray(table.id, ids));
}
