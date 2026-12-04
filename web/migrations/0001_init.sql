-- =============================================================================
-- A11yPDF Cloudflare D1 Schema (SQLite)
-- Includes Better Auth 1.7.7 tables + Page Credits + Documents + Credit Ledger
-- Apply locally:  pnpm db:migrate:local  (or auto-applied by dev-bindings.ts)
-- Apply remotely: pnpm db:migrate:remote
-- =============================================================================

-- 1. Better Auth Core Tables
create table if not exists "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" integer not null,
  "image" text,
  "createdAt" text not null,
  "updatedAt" text not null
);

create table if not exists "session" (
  "id" text not null primary key,
  "expiresAt" text not null,
  "token" text not null unique,
  "createdAt" text not null,
  "updatedAt" text not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create table if not exists "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" text,
  "refreshTokenExpiresAt" text,
  "scope" text,
  "password" text,
  "createdAt" text not null,
  "updatedAt" text not null
);

create table if not exists "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" text not null,
  "createdAt" text not null,
  "updatedAt" text not null
);

create table if not exists "rateLimit" (
  "id" text not null primary key,
  "key" text not null unique,
  "count" integer not null,
  "lastRequest" integer not null
);

create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

-- 2. User Billing & Page Credit Wallets (1:1 with Better Auth user)
create table if not exists "user_wallet" (
  "userId" text not null primary key references "user" ("id") on delete cascade,
  "pageCredits" integer not null default 0 check ("pageCredits" >= 0),
  "planTier" text not null default 'free',
  "dodoCustomerId" text,
  "dodoSubscriptionId" text,
  "updatedAt" text not null
);

-- 3. Guest Purchases Waiting to be Claimed on First Sign-In (by verified email)
create table if not exists "pending_credit_grants" (
  "id" text not null primary key,
  "email" text not null,
  "pages" integer not null,
  "planCode" text not null,
  "dodoPaymentId" text not null unique,
  "dodoCustomerId" text,
  "dodoSubscriptionId" text,
  "claimedByUserId" text references "user" ("id") on delete set null,
  "createdAt" text not null
);

create index if not exists "pending_grants_email_idx" on "pending_credit_grants" ("email");

-- 4. Immutable Credit Ledger (Payment Idempotency + Debit/Refund Audit Trail)
create table if not exists "credit_ledger" (
  "id" text not null primary key,
  "userId" text not null references "user" ("id") on delete cascade,
  "delta" integer not null,
  "reason" text not null,
  "planCode" text,
  "documentId" text,
  "dodoPaymentId" text unique,
  "note" text,
  "createdAt" text not null
);

create index if not exists "credit_ledger_user_idx" on "credit_ledger" ("userId", "createdAt" desc);

-- 5. Documents & Accessibility Remediation Jobs
create table if not exists "documents" (
  "id" text not null primary key,
  "userId" text references "user" ("id") on delete set null,
  "anonTokenHash" text,
  "filename" text not null,
  "fileSizeBytes" integer not null default 0,
  "pageCount" integer not null default 0,
  "r2SourceKey" text not null,
  "status" text not null default 'uploading',
  "pagesProcessed" integer not null default 0,
  "creditsCharged" integer not null default 0,
  "creditsRefunded" integer not null default 0,
  "isScanned" integer not null default 0,
  "isFormPdf" integer not null default 0,
  "detectedLang" text not null default 'en',
  "sourceSha256" text,
  "auditBeforeJson" text,
  "auditAfterJson" text,
  "previewHtml" text,
  "previewVerapdfJson" text,
  "astR2Key" text,
  "outputPdfR2Key" text,
  "outputHtmlR2Key" text,
  "outputCanvasHtmlR2Key" text,
  "outputCertR2Key" text,
  "wordRecallMin" real,
  "repairPassUsed" integer not null default 0,
  "errorCode" text,
  "errorMessage" text,
  "createdAt" text not null,
  "updatedAt" text not null,
  "expiresAt" text
);

create index if not exists "documents_user_idx" on "documents" ("userId", "createdAt" desc);
create index if not exists "documents_status_updated_idx" on "documents" ("status", "updatedAt");
create index if not exists "documents_expires_idx" on "documents" ("expiresAt");
