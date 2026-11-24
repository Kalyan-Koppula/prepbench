-- Per-day totals for stats. getStats used to rebuild them from the whole
-- events table on every call (rows read grew with each user's history); now
-- it reads one row per active day. A trigger keeps the rollup in step with
-- every insert, whichever Worker version writes the event.
--
-- `items` follows summarizeDays in src/lib/xp.ts: solve, review and mock
-- count once each, a solve or review of the same item counts once per day,
-- and a cards session counts when it has at least 10 cards (CARDS_GOAL_MIN).
-- Reveals carry no XP or goal credit and never create a day.
CREATE TABLE user_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  items INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE TRIGGER events_rollup AFTER INSERT ON events
WHEN NEW.type != 'reveal'
BEGIN
  INSERT OR IGNORE INTO user_days (user_id, day) VALUES (NEW.user_id, NEW.day);
  UPDATE user_days
  SET xp = xp + NEW.xp,
      items = items + CASE
        WHEN NEW.type IN ('solve', 'review') AND NEW.item_key IS NOT NULL THEN
          CASE WHEN EXISTS (
            SELECT 1 FROM events e
            WHERE e.user_id = NEW.user_id AND e.item_key = NEW.item_key AND e.type IN ('solve', 'review')
              AND e.day = NEW.day AND e.id != NEW.id
          ) THEN 0 ELSE 1 END
        WHEN NEW.type IN ('solve', 'review', 'mock') THEN 1
        WHEN NEW.type = 'cards' AND NEW."count" >= 10 THEN 1
        ELSE 0
      END
  WHERE user_id = NEW.user_id AND day = NEW.day;
END;

INSERT INTO user_days (user_id, day, xp, items)
SELECT
  user_id,
  day,
  SUM(xp),
  COUNT(DISTINCT CASE WHEN type IN ('solve', 'review') AND item_key IS NOT NULL THEN item_key END)
    + SUM(CASE
        WHEN type IN ('solve', 'review') AND item_key IS NULL THEN 1
        WHEN type = 'mock' THEN 1
        WHEN type = 'cards' AND "count" >= 10 THEN 1
        ELSE 0
      END)
FROM events
WHERE type != 'reveal'
GROUP BY user_id, day;

-- The mock and solved-keys queries in getStats filter on type; this lets them
-- seek instead of walking every event the user has.
CREATE INDEX events_user_type_at ON events(user_id, type, at);
