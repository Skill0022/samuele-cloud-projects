import type { Env, Post } from './env';
import { handleUpdate, sendPostCard } from './bot';
import { runScheduled } from './scheduler';
import { verifyInitData, tg } from './telegram';
import { insertPost } from './db';
import { writeCaption } from './groq';
import { localToUtc } from './time';
import { MINIAPP_HTML } from './miniapp';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const KEY_RE = /^(v|c)\/[0-9a-f-]{36}\.(mp4|mov|jpg|png)$/;

function videoExt(type: string): string {
  return type.includes('quicktime') ? 'mov' : 'mp4';
}

async function serveMedia(env: Env, req: Request, key: string): Promise<Response> {
  if (!KEY_RE.test(key)) return new Response('Not found', { status: 404 });
  const range = req.headers.get('range');
  const obj = await env.MEDIA.get(key, range ? { range: req.headers } : undefined);
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('accept-ranges', 'bytes');
  const body = 'body' in obj ? (obj as R2ObjectBody).body : null;
  if (range && obj.range && 'offset' in obj.range) {
    const off = obj.range.offset ?? 0;
    const len = obj.range.length ?? obj.size - off;
    headers.set('content-range', `bytes ${off}-${off + len - 1}/${obj.size}`);
    headers.set('content-length', String(len));
    return new Response(req.method === 'HEAD' ? null : body, { status: 206, headers });
  }
  headers.set('content-length', String(obj.size));
  return new Response(req.method === 'HEAD' ? null : body, { headers });
}

async function api(env: Env, req: Request, path: string): Promise<Response> {
  const userId = await verifyInitData(req.headers.get('x-init-data') || '', env.TELEGRAM_BOT_TOKEN);
  if (!userId || String(userId) !== env.OWNER_CHAT_ID) return json({ error: 'Apri questa pagina dal bot Telegram.' }, 401);
  const url = new URL(req.url);

  if (path === '/api/upload/start' && req.method === 'POST') {
    const body = (await req.json()) as { type?: string; size?: number };
    const type = String(body.type || 'video/mp4');
    if (!type.startsWith('video/')) return json({ error: 'Serve un file video.' }, 400);
    if (Number(body.size) > 300 * 1024 * 1024) return json({ error: 'Il video supera i 300 MB.' }, 400);
    const key = `v/${crypto.randomUUID()}.${videoExt(type)}`;
    const up = await env.MEDIA.createMultipartUpload(key, { httpMetadata: { contentType: type } });
    return json({ key, uploadId: up.uploadId });
  }

  if (path === '/api/upload/part' && req.method === 'PUT') {
    const key = url.searchParams.get('key') || '';
    const uploadId = url.searchParams.get('uploadId') || '';
    const n = Number(url.searchParams.get('n'));
    if (!KEY_RE.test(key) || !uploadId || !(n >= 1 && n <= 100)) return json({ error: 'Richiesta non valida' }, 400);
    const part = await env.MEDIA.resumeMultipartUpload(key, uploadId).uploadPart(n, await req.arrayBuffer());
    return json({ etag: part.etag });
  }

  if (path === '/api/upload/complete' && req.method === 'POST') {
    const body = (await req.json()) as { key: string; uploadId: string; parts: R2UploadedPart[] };
    if (!KEY_RE.test(body.key)) return json({ error: 'Richiesta non valida' }, 400);
    await env.MEDIA.resumeMultipartUpload(body.key, body.uploadId).complete(body.parts);
    return json({ ok: true });
  }

  if (path === '/api/upload/cover' && req.method === 'POST') {
    const type = req.headers.get('content-type') || '';
    if (!/^image\/(jpeg|png)$/.test(type)) return json({ error: 'La copertina deve essere JPG o PNG.' }, 400);
    const data = await req.arrayBuffer();
    if (data.byteLength > 8 * 1024 * 1024) return json({ error: 'Copertina troppo grande (max 8 MB).' }, 400);
    const key = `c/${crypto.randomUUID()}.${type.endsWith('png') ? 'png' : 'jpg'}`;
    await env.MEDIA.put(key, data, { httpMetadata: { contentType: type } });
    return json({ key });
  }

  if (path === '/api/posts' && req.method === 'POST') {
    const body = (await req.json()) as { video_key: string; cover_key?: string | null; note?: string; when: string };
    if (!KEY_RE.test(body.video_key) || (body.cover_key && !KEY_RE.test(body.cover_key))) return json({ error: 'File non valido' }, 400);
    if (!(await env.MEDIA.head(body.video_key))) return json({ error: 'Il video non è arrivato, riprova.' }, 400);
    const at = localToUtc(body.when, env.TIMEZONE);
    if (at === null) return json({ error: 'Data non valida' }, 400);
    const note = String(body.note || '').slice(0, 1500);
    let caption = '';
    try { caption = await writeCaption(env, note); } catch (e: any) { caption = note; console.log('groq', e.message); }
    const now = Date.now();
    const post: Post = {
      id: crypto.randomUUID().slice(0, 8), video_key: body.video_key, cover_key: body.cover_key || null, note, caption,
      scheduled_at: Math.max(at, now + 60_000), status: 'draft', container_id: null, media_id: null, permalink: null,
      error: null, created_at: now, updated_at: now, published_at: null,
    };
    await insertPost(env, post);
    await sendPostCard(env, post);
    return json({ ok: true, id: post.id });
  }

  return json({ error: 'Not found' }, 404);
}

async function setup(env: Env): Promise<Response> {
  const results: Record<string, unknown> = {};
  results.webhook = await tg(env, 'setWebhook', {
    url: `${env.PUBLIC_URL}/telegram`,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true,
  });
  results.commands = await tg(env, 'setMyCommands', {
    commands: [
      { command: 'programmati', description: 'Reel in programma' },
      { command: 'aiuto', description: 'Cosa sa fare il bot' },
    ],
  });
  if (env.OWNER_CHAT_ID) {
    results.menu = await tg(env, 'setChatMenuButton', {
      chat_id: Number(env.OWNER_CHAT_ID),
      menu_button: { type: 'web_app', text: 'Carica Reel', web_app: { url: `${env.PUBLIC_URL}/app` } },
    });
  }
  return json(results);
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      if (path === '/telegram' && req.method === 'POST') {
        if (req.headers.get('x-telegram-bot-api-secret-token') !== env.TELEGRAM_WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
        const update = await req.json();
        ctx.waitUntil(handleUpdate(env, update));
        return new Response('ok');
      }
      if (path === '/app') return new Response(MINIAPP_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      if (path.startsWith('/media/') && (req.method === 'GET' || req.method === 'HEAD')) return serveMedia(env, req, path.slice(7));
      if (path.startsWith('/api/')) return api(env, req, path);
      if (path === '/setup') {
        if (!env.TELEGRAM_WEBHOOK_SECRET || url.searchParams.get('secret') !== env.TELEGRAM_WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
        return setup(env);
      }
      return new Response('Instagram bot attivo.');
    } catch (e: any) {
      console.log('fetch', e);
      return json({ error: e.message || 'Errore' }, 500);
    }
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduled(env));
  },
};
