BEGIN TRANSACTION;

CREATE TABLE credit_cards (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  institution TEXT,
  account_id TEXT,
  card_account_id TEXT,
  limit_amount INTEGER DEFAULT 0,
  closing_day INTEGER DEFAULT 1,
  due_day INTEGER DEFAULT 1,
  color TEXT,
  tombstone INTEGER DEFAULT 0
);

COMMIT;
