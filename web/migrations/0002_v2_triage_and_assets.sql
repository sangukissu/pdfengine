-- =============================================================================
-- A11yPDF V2 Migration: Pre-Spend Triage, R2 Asset Keys, Versioning & Split Parts
-- Apply locally:  pnpm db:migrate:local  (or auto-applied by dev-bindings.ts)
-- Apply remotely: pnpm db:migrate:remote
-- =============================================================================

alter table "documents" add column "triageTier" text;
alter table "documents" add column "triageMode" text;
alter table "documents" add column "triageJson" text;
alter table "documents" add column "beforeFailedChecks" integer;
alter table "documents" add column "beforeScore" integer;
alter table "documents" add column "previewR2Key" text;
alter table "documents" add column "previewPage" integer;
alter table "documents" add column "outputWebFormR2Key" text;
alter table "documents" add column "outputZipR2Key" text;
alter table "documents" add column "outputVersion" integer not null default 0;
alter table "documents" add column "firstVerifiedAt" text;
alter table "documents" add column "parentDocumentId" text;
alter table "documents" add column "pageRangeStart" integer;
alter table "documents" add column "pageRangeEnd" integer;
alter table "documents" add column "ownerRestrictionAck" integer not null default 0;

create index if not exists "documents_r2SourceKey_idx" on "documents" ("r2SourceKey");
create index if not exists "documents_sha_owner_idx" on "documents" ("sourceSha256", "userId", "anonTokenHash");
