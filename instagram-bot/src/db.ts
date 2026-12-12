import type { Env, Post, CommentRow } from './env';

export async function getSetting(env: Env, key: string): Promise<string | null> {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
  return r ? r.value : null;
}

export async function setSetting(env: Env, key: string, value: string | null): Promise<void> {
  if (value === null) await env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(key).run();
  else await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, value).run();
}

export async function getPost(env: Env, id: string): Promise<Post | null> {
  return env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<Post>();
}

export async function insertPost(env: Env, p: Post): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO posts (id, video_key, cover_key, note, caption, scheduled_at, status, container_id, media_id, permalink, error, created_at, updated_at, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(p.id, p.video_key, p.cover_key, p.note, p.caption, p.scheduled_at, p.status, p.container_id, p.media_id, p.permalink, p.error, p.created_at, p.updated_at, p.published_at).run();
}

const POST_FIELDS = ['caption', 'scheduled_at', 'status', 'container_id', 'media_id', 'permalink', 'error', 'published_at', 'note', 'cover_key'] as const;

export async function updatePost(env: Env, id: string, fields: Partial<Pick<Post, (typeof POST_FIELDS)[number]>>): Promise<void> {
  const keys = Object.keys(fields).filter((k) => (POST_FIELDS as readonly string[]).includes(k));
  if (!keys.length) return;
  const sql = `UPDATE posts SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`;
  await env.DB.prepare(sql).bind(...keys.map((k) => (fields as any)[k] ?? null), Date.now(), id).run();
}

export async function postsByStatus(env: Env, statuses: Post['status'][]): Promise<Post[]> {
  const r = await env.DB.prepare(`SELECT * FROM posts WHERE status IN (${statuses.map(() => '?').join(',')}) ORDER BY scheduled_at`).bind(...statuses).all<Post>();
  return r.results || [];
}

export async function getComment(env: Env, id: string): Promise<CommentRow | null> {
  return env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(id).first<CommentRow>();
}

export async function setCommentStatus(env: Env, id: string, status: CommentRow['status'], draft?: string | null): Promise<void> {
  await env.DB.prepare('UPDATE comments SET status = ?, draft = COALESCE(?, draft) WHERE id = ?').bind(status, draft ?? null, id).run();
}

export async function mapMessage(env: Env, messageId: number, kind: 'post' | 'comment', ref: string): Promise<void> {
  await env.DB.prepare('INSERT OR REPLACE INTO msgmap (tg_message_id, kind, ref) VALUES (?, ?, ?)').bind(messageId, kind, ref).run();
}

export async function lookupMessage(env: Env, messageId: number): Promise<{ kind: 'post' | 'comment'; ref: string } | null> {
  return env.DB.prepare('SELECT kind, ref FROM msgmap WHERE tg_message_id = ?').bind(messageId).first();
}

/** Cosa sta aspettando il bot dal prossimo messaggio di testo (es. il nuovo testo di una caption). */
export type Pending = { type: 'edit_caption' | 'reschedule' | 'reply_comment'; ref: string };

export async function getPending(env: Env): Promise<Pending | null> {
  const v = await getSetting(env, 'pending');
  return v ? (JSON.parse(v) as Pending) : null;
}

export async function setPending(env: Env, p: Pending | null): Promise<void> {
  await setSetting(env, 'pending', p ? JSON.stringify(p) : null);
}
