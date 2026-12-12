import type { Env } from './env';
import { getSetting, setSetting } from './db';

const BASE = 'https://graph.instagram.com/v21.0';

export async function igToken(env: Env): Promise<string> {
  return (await getSetting(env, 'ig_token')) || env.IG_ACCESS_TOKEN;
}

async function ig<T = any>(env: Env, path: string, params: Record<string, string> = {}, method: 'GET' | 'POST' = 'GET'): Promise<T> {
  const token = await igToken(env);
  const qs = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(method === 'GET' ? `${BASE}${path}?${qs}` : `${BASE}${path}`, {
    method,
    ...(method === 'POST' ? { body: qs, headers: { 'content-type': 'application/x-www-form-urlencoded' } } : {}),
  });
  const data = (await res.json()) as any;
  if (!res.ok || data.error) throw new Error(`Instagram ${path}: ${data.error?.message || res.status}`);
  return data as T;
}

export async function igUserId(env: Env): Promise<string> {
  const cached = await getSetting(env, 'ig_user_id');
  if (cached) return cached;
  const me = await ig<{ user_id: string }>(env, '/me', { fields: 'user_id,username' });
  await setSetting(env, 'ig_user_id', String(me.user_id));
  return String(me.user_id);
}

/** Crea il contenitore del Reel: Instagram scarica il video dall'indirizzo pubblico. */
export async function createReelContainer(env: Env, videoUrl: string, caption: string, coverUrl?: string): Promise<string> {
  const uid = await igUserId(env);
  const params: Record<string, string> = { media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: 'true' };
  if (coverUrl) params.cover_url = coverUrl;
  const r = await ig<{ id: string }>(env, `/${uid}/media`, params, 'POST');
  return r.id;
}

export async function containerStatus(env: Env, id: string): Promise<{ status_code: string; status?: string }> {
  return ig(env, `/${id}`, { fields: 'status_code,status' });
}

export async function publishContainer(env: Env, creationId: string): Promise<string> {
  const uid = await igUserId(env);
  const r = await ig<{ id: string }>(env, `/${uid}/media_publish`, { creation_id: creationId }, 'POST');
  return r.id;
}

export async function mediaPermalink(env: Env, mediaId: string): Promise<string | null> {
  try {
    const r = await ig<{ permalink?: string }>(env, `/${mediaId}`, { fields: 'permalink' });
    return r.permalink || null;
  } catch {
    return null;
  }
}

export type IgComment = { id: string; text?: string; username?: string; timestamp?: string; media_id: string; permalink?: string; caption?: string };

/** Commenti degli ultimi contenuti (solo quelli di primo livello). */
export async function recentComments(env: Env, mediaLimit = 10): Promise<IgComment[]> {
  const r = await ig<{ data: any[] }>(env, '/me/media', {
    limit: String(mediaLimit),
    fields: 'id,permalink,caption,comments.limit(25){id,text,username,timestamp}',
  });
  const out: IgComment[] = [];
  for (const m of r.data || []) {
    for (const c of m.comments?.data || []) {
      out.push({ id: String(c.id), text: c.text, username: c.username, timestamp: c.timestamp, media_id: String(m.id), permalink: m.permalink, caption: m.caption });
    }
  }
  return out;
}

export async function replyToComment(env: Env, commentId: string, message: string): Promise<string> {
  const r = await ig<{ id: string }>(env, `/${commentId}/replies`, { message }, 'POST');
  return r.id;
}

/** Rinnova il token a lunga durata (vale 60 giorni). */
export async function refreshToken(env: Env): Promise<void> {
  const token = await igToken(env);
  const res = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  const data = (await res.json()) as any;
  if (!res.ok || !data.access_token) throw new Error(`Rinnovo token: ${data.error?.message || res.status}`);
  await setSetting(env, 'ig_token', data.access_token);
  await setSetting(env, 'ig_token_refreshed', String(Date.now()));
}
