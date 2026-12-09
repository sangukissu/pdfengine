-- One free complete document conversion (up to 5 pages) per signed-in account.
-- Keyed strictly by userId with NO foreign-key cascade on documents so deleting a finished
-- document cannot reset the account's free trial.
create table if not exists "free_doc_trials" (
  "userId" text not null primary key,
  "documentId" text not null,
  "pages" integer not null,
  "createdAt" text not null
);
