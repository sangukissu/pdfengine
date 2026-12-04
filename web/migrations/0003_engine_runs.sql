-- One row per engine job (audit, preview, extract, compile) with what it really used:
-- Gemini tokens per the API's usage metadata, and container time per the engine's meter
-- (pdf-engine/app/metering.py). Prices are applied when read (src/lib/a11y/run-cost.ts),
-- so a rate change never rewrites history. Rows outlive deleted documents on purpose:
-- the cost was paid either way.
create table if not exists "engine_runs" (
  "id" text not null primary key,
  "documentId" text not null,
  "userId" text,
  "jobType" text not null,
  "outcome" text not null,
  "instanceId" text,
  "instanceStartedAt" real,
  "startedAt" real not null,
  "endedAt" real not null,
  "wallSeconds" real not null default 0,
  "cpuSeconds" real not null default 0,
  "cpuSource" text,
  "coldStart" integer not null default 0,
  "peakConcurrency" integer not null default 1,
  "geminiCalls" integer not null default 0,
  "geminiErrors" integer not null default 0,
  "geminiInputTokens" integer not null default 0,
  "geminiOutputTokens" integer not null default 0,
  "geminiThinkingTokens" integer not null default 0,
  "geminiCachedTokens" integer not null default 0,
  "geminiJson" text,
  "pages" integer,
  "createdAt" text not null
);

create index if not exists "engine_runs_document_idx" on "engine_runs" ("documentId", "startedAt");
create index if not exists "engine_runs_instance_idx" on "engine_runs" ("instanceId", "startedAt");
create index if not exists "engine_runs_started_idx" on "engine_runs" ("startedAt" desc);
