-- One free server check (veraPDF on the uploaded file) per signed-in account.
-- Public pages never use it: their free check runs in the visitor's browser.
-- The primary key is the claim: a second check for the same account can't be inserted.
create table if not exists "free_checks" (
  "userId" text not null primary key,
  "documentId" text not null,
  "createdAt" text not null
);
