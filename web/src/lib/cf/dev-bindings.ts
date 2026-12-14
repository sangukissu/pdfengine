/**
 * Local dev/test bindings (`next dev` / `node --test` only).
 * Uses Node's built-in `node:sqlite` (auto-applying `/migrations/*.sql`) and
 * a local `.data/r2/` folder acting identically to Cloudflare R2.
 */
import type {
  AppBindings,
  D1Like,
  D1Statement,
  R2BucketLike,
  R2ObjectHeadLike,
  R2ObjectLike,
} from "./bindings";

type SqliteValue = null | number | bigint | string | Uint8Array;
type SqliteStatement = {
  columns(): unknown[];
  all(...params: SqliteValue[]): Record<string, unknown>[];
  run(...params: SqliteValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
};
type SqliteDatabase = { prepare(sql: string): SqliteStatement; exec(sql: string): void };

const toSqlite = (value: unknown): SqliteValue =>
  value === undefined || value === null
    ? null
    : typeof value === "boolean"
      ? Number(value)
      : value instanceof Date
        ? value.toISOString()
        : (value as SqliteValue);

const executeLocal = Symbol("execute local statement");

function wrapStatement(db: SqliteDatabase, sql: string, params: unknown[] = []): D1Statement {
  const execute = () => {
    const prepared = db.prepare(sql);
    const values = params.map(toSqlite);
    if (prepared.columns().length > 0) {
      const results = prepared.all(...values);
      return { results, meta: { changes: results.length, last_row_id: null } };
    }
    const { changes, lastInsertRowid } = prepared.run(...values);
    return { results: [], meta: { changes: Number(changes), last_row_id: Number(lastInsertRowid) } };
  };
  const statement = {
    [executeLocal]: execute,
    bind: (...values: unknown[]) => wrapStatement(db, sql, values),
    first: async <T,>(column?: string) => {
      const row = execute().results[0];
      return (row === undefined ? null : column ? row[column] : row) as T | null;
    },
    all: async <T,>() => {
      const { results, meta } = execute();
      return { results: results as T[], meta };
    },
    run: async () => ({ meta: execute().meta }),
  };
  return statement;
}

function splitSqlStatements(sql: string): string[] {
  const withoutComments = sql
    .split(/\r?\n/)
    .map((line) => (line.trimStart().startsWith("--") ? "" : line))
    .join("\n");
  return withoutComments
    .split(";")
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

function applyMigrationIdempotently(db: SqliteDatabase, sql: string): void {
  for (const stmt of splitSqlStatements(sql)) {
    try {
      db.exec(`${stmt};`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Allow idempotent re-application of ALTER TABLE ADD COLUMN migrations
      if (/^alter\s+table\b/i.test(stmt) && /duplicate column name/i.test(msg)) {
        continue;
      }
      throw err;
    }
  }
}

export async function openDevDatabase(root: string, dbFilename = "a11ypdf.sqlite"): Promise<D1Like> {
  const sqliteModule = "node:sqlite";
  const fsModule = "node:fs";
  const pathModule = "node:path";
  const { DatabaseSync } = await import(/* webpackIgnore: true */ sqliteModule);
  const fs = await import(/* webpackIgnore: true */ fsModule);
  const path = await import(/* webpackIgnore: true */ pathModule);

  const dataDir = path.join(root, ".data");
  fs.mkdirSync(dataDir, { recursive: true });
  const db: SqliteDatabase = new DatabaseSync(
    dbFilename === ":memory:" ? ":memory:" : path.join(dataDir, dbFilename)
  );
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(
    "CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TEXT NOT NULL)"
  );
  const applied = new Set(
    db.prepare("SELECT name FROM d1_migrations").all().map((row) => String(row.name))
  );
  const migDir = path.join(root, "migrations");
  if (fs.existsSync(migDir)) {
    const files = (fs.readdirSync(migDir) as string[])
      .filter((name) => name.endsWith(".sql"))
      .sort();
    for (const name of files) {
      if (applied.has(name)) continue;
      const migrationSql = fs.readFileSync(path.join(migDir, name), "utf8");
      applyMigrationIdempotently(db, migrationSql);
      db.prepare("INSERT OR IGNORE INTO d1_migrations (name, applied_at) VALUES (?, ?)").run(
        name,
        new Date().toISOString()
      );
    }
  }

  return {
    prepare: (sql) => wrapStatement(db, sql),
    batch: async (statements) => {
      db.exec("BEGIN");
      try {
        const results = [];
        // DatabaseSync shares one connection. No other request may enter this transaction.
        for (const s of statements) {
          if (!(executeLocal in s) || typeof s[executeLocal] !== "function") {
            throw new Error("Expected a local SQLite statement");
          }
          results.push(s[executeLocal]());
        }
        db.exec("COMMIT");
        return results;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
    exec: async (sql) => db.exec(sql),
  };
}

async function openDevBucket(root: string): Promise<R2BucketLike> {
  const fsModule = "node:fs";
  const pathModule = "node:path";
  const fs = await import(/* webpackIgnore: true */ fsModule);
  const path = await import(/* webpackIgnore: true */ pathModule);

  const baseDir = path.join(root, ".data", "r2");
  fs.mkdirSync(baseDir, { recursive: true });

  const safePath = (key: string): string => {
    const normalized = key.replace(/^\/+/, "").replace(/\\/g, "/");
    if (normalized.split("/").some((seg) => seg === ".." || seg === ".")) {
      throw new Error("Invalid R2 key");
    }
    return path.join(baseDir, ...normalized.split("/"));
  };

  return {
    async head(key): Promise<R2ObjectHeadLike | null> {
      const file = safePath(key);
      if (!fs.existsSync(file)) return null;
      const stat = fs.statSync(file);
      const metaFile = `${file}.meta.json`;
      let contentType = "application/octet-stream";
      if (fs.existsSync(metaFile)) {
        try {
          contentType = JSON.parse(fs.readFileSync(metaFile, "utf8")).contentType || contentType;
        } catch {}
      }
      return {
        size: stat.size,
        httpMetadata: { contentType },
      };
    },

    async get(key): Promise<R2ObjectLike | null> {
      const file = safePath(key);
      if (!fs.existsSync(file)) return null;
      const buf = fs.readFileSync(file) as Buffer;
      const metaFile = `${file}.meta.json`;
      let contentType = "application/octet-stream";
      if (fs.existsSync(metaFile)) {
        try {
          contentType = JSON.parse(fs.readFileSync(metaFile, "utf8")).contentType || contentType;
        } catch {}
      }
      const bytes = new Uint8Array(buf);
      return {
        size: bytes.byteLength,
        httpMetadata: { contentType },
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(bytes);
            controller.close();
          },
        }),
        async arrayBuffer() {
          return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        },
        async text() {
          return new TextDecoder().decode(bytes);
        },
      };
    },

    async put(key, value, options) {
      const file = safePath(key);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      let data: Uint8Array;
      if (value === null) {
        data = new Uint8Array(0);
      } else if (typeof value === "string") {
        data = new TextEncoder().encode(value);
      } else if (value instanceof Uint8Array) {
        data = value;
      } else if (value instanceof ArrayBuffer) {
        data = new Uint8Array(value);
      } else {
        const ab = await new Response(value).arrayBuffer();
        data = new Uint8Array(ab);
      }
      fs.writeFileSync(file, data);
      if (options?.httpMetadata?.contentType) {
        fs.writeFileSync(
          `${file}.meta.json`,
          JSON.stringify({ contentType: options.httpMetadata.contentType })
        );
      }
    },

    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        const file = safePath(k);
        if (fs.existsSync(file)) fs.unlinkSync(file);
        if (fs.existsSync(`${file}.meta.json`)) fs.unlinkSync(`${file}.meta.json`);
      }
    },

    async list(options) {
      const prefix = (options?.prefix || "").replace(/^\/+/, "");
      const found: Array<{ key: string }> = [];
      const walk = (dir: string, relPrefix: string) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const nextRel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full, nextRel);
          } else if (!entry.name.endsWith(".meta.json")) {
            if (!prefix || nextRel.startsWith(prefix)) {
              found.push({ key: nextRel });
            }
          }
        }
      };
      walk(baseDir, "");
      found.sort((a, b) => a.key.localeCompare(b.key));
      const afterCursor = options?.cursor
        ? found.filter((item) => item.key > options.cursor!)
        : found;
      const limit = options?.limit && options.limit > 0 ? options.limit : 1000;
      const slice = afterCursor.slice(0, limit);
      const truncated = afterCursor.length > slice.length;
      const nextCursor = truncated && slice.length > 0 ? slice[slice.length - 1]!.key : undefined;
      return {
        objects: slice,
        truncated,
        cursor: nextCursor,
      };
    },
  };
}

export async function openDevBucketForTest(root: string): Promise<R2BucketLike> {
  return openDevBucket(root);
}

const g = globalThis as typeof globalThis & { __a11yDevBindings?: Promise<AppBindings> };

export function createDevBindings(): Promise<AppBindings> {
  const root = process.cwd();
  g.__a11yDevBindings ??= Promise.all([
    openDevDatabase(root),
    openDevBucket(root),
  ]).then(([db, bucket]) => ({
    db,
    bucket,
    uploadLimiter: null,
    formLimiter: null,
    pdfEngine: null,
  }));
  return g.__a11yDevBindings;
}
