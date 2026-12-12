CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  video_key TEXT NOT NULL,
  cover_key TEXT,
  note TEXT,
  caption TEXT,
  scheduled_at INTEGER NOT NULL,
  status TEXT NOT NULL,           -- draft | scheduled | processing | published | failed | cancelled
  container_id TEXT,
  media_id TEXT,
  permalink TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER
);
CREATE INDEX IF NOT EXISTS posts_status ON posts(status, scheduled_at);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  media_id TEXT,
  permalink TEXT,
  text TEXT,
  created TEXT,
  status TEXT NOT NULL,           -- new | ignored | replied | seen
  draft TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS msgmap (
  tg_message_id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,             -- post | comment
  ref TEXT NOT NULL
);
