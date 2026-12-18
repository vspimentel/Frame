import Database from "better-sqlite3";
import { app } from "electron";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import * as schema from "./schema";
import { ensureDirectory } from "../utils/common";

let db: ReturnType<typeof drizzle<typeof schema>> | undefined;
export function initializeDatabase(): void {
  const databaseDir = path.join(app.getPath("userData"), "database");
  const databasePath = path.join(databaseDir, "media-manager.sqlite");
  const migrationsDir = path.resolve(__dirname, "../../../drizzle");
  ensureDirectory(databaseDir);

  const sqlite = new Database(databasePath);

  sqlite.pragma("journal_mode = WAL");
  db = drizzle({ client: sqlite, schema });

  try {
    migrate(db, { migrationsFolder: migrationsDir });
  } catch (error) {
    sqlite.close();
    db = undefined;
    throw error;
  }
}

export function getDatabase() {
  if (!db) throw new Error("Database has not been initialized");
  return db;
}
