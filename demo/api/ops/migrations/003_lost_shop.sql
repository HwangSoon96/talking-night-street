BEGIN;
ALTER TABLE app.search_logs ADD COLUMN IF NOT EXISTS lost_shop text;
COMMIT;
