-- Sign-in moves to GitHub. Accounts are keyed by GitHub's numeric user id
-- (usernames can be renamed). Anyone can sign in; a new account starts as
-- 'pending' and an admin approves it before anything is stored for it.
-- The super admin is not a row value: SUPER_ADMIN_GITHUB_ID names them.
--
-- email and password_hash stay (SQLite can't drop NOT NULL in place without
-- rebuilding the table, which would cascade-delete progress). New rows get
-- the GitHub no-reply address and an empty hash.
ALTER TABLE users ADD COLUMN github_id INTEGER;
ALTER TABLE users ADD COLUMN login TEXT;
ALTER TABLE users ADD COLUMN avatar_url TEXT;
ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'blocked'));
ALTER TABLE users ADD COLUMN approved_by TEXT;
ALTER TABLE users ADD COLUMN approved_at INTEGER;

UPDATE users SET status = 'blocked' WHERE disabled = 1;
CREATE UNIQUE INDEX users_github_id ON users(github_id);
CREATE INDEX users_status ON users(status);

-- Password sessions end; everyone signs in again with GitHub.
DELETE FROM sessions;
