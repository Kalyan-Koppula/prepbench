-- Gamification. `events` is the append-only source of truth for XP, the daily
-- goal, streaks, quests and badges; XP is computed by the server when an event
-- is logged. Ids come from the client so retried pushes dedupe.
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  day TEXT NOT NULL,
  type TEXT NOT NULL,
  item_key TEXT,
  difficulty TEXT,
  rating TEXT,
  on_time INTEGER,
  count INTEGER,
  score INTEGER,
  xp INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX events_user_day ON events(user_id, day);
CREATE INDEX events_user_item_type ON events(user_id, item_key, type);

CREATE TABLE user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_goal INTEGER NOT NULL DEFAULT 3
);
