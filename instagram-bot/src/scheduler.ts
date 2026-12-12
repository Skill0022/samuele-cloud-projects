import type { Env, Post } from './env';
import { postsByStatus, updatePost, getSetting, setSetting, mapMessage } from './db';
import { createReelContainer, containerStatus, publishContainer, mediaPermalink, recentComments, refreshToken } from './instagram';
import { send, esc } from './telegram';

const PREPARE_BEFORE_MS = 20 * 60_000; // Instagram ha bisogno di qualche minuto per elaborare il video
const GIVE_UP_AFTER_MS = 3 * 60 * 60_000;
const KEEP_FILES_MS = 2 * 24 * 60 * 60_000;

export function mediaUrl(env: Env, key: string): string {
  return `${env.PUBLIC_URL}/media/${key}`;
}

/** Decide cosa fare con un Reel adesso. Funzione pura, così si può testare. */
export function nextStep(p: Pick<Post, 'status' | 'scheduled_at' | 'container_id'>, now: number): 'wait' | 'prepare' | 'check' {
  if (p.status === 'scheduled' && now >= p.scheduled_at - PREPARE_BEFORE_MS) return 'prepare';
  if (p.status === 'processing') return 'check';
  return 'wait';
}

async function fail(env: Env, p: Post, reason: string): Promise<void> {
  await updatePost(env, p.id, { status: 'failed', error: reason });
  await send(env, `❌ Non sono riuscito a pubblicare il Reel previsto per ora.\nMotivo: ${esc(reason)}\n\nRiprova cambiando orario o ricaricandolo.`);
}

async function processPosts(env: Env, now: number): Promise<void> {
  const posts = await postsByStatus(env, ['scheduled', 'processing']);
  for (const p of posts) {
    try {
      const step = nextStep(p, now);
      if (step === 'prepare') {
        const id = await createReelContainer(env, mediaUrl(env, p.video_key), p.caption || '', p.cover_key ? mediaUrl(env, p.cover_key) : undefined);
        await updatePost(env, p.id, { status: 'processing', container_id: id });
      } else if (step === 'check' && p.container_id) {
        const st = await containerStatus(env, p.container_id);
        if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') await fail(env, p, st.status || st.status_code);
        else if (st.status_code === 'FINISHED' && now >= p.scheduled_at) {
          const mediaId = await publishContainer(env, p.container_id);
          const link = await mediaPermalink(env, mediaId);
          await updatePost(env, p.id, { status: 'published', media_id: mediaId, permalink: link, published_at: now });
          await send(env, `✅ Reel pubblicato!${link ? `\n${link}` : ''}`);
        } else if (now > p.scheduled_at + GIVE_UP_AFTER_MS) await fail(env, p, 'Instagram non ha finito di elaborare il video in tempo.');
      }
    } catch (e: any) {
      const msg = e.message || String(e);
      if (now > p.scheduled_at + GIVE_UP_AFTER_MS) await fail(env, p, msg);
      else console.log(`post ${p.id}: ${msg}`); // riprova al prossimo minuto
    }
  }
}

async function cleanupFiles(env: Env, now: number): Promise<void> {
  const done = await postsByStatus(env, ['published', 'failed']);
  for (const p of done) {
    if (p.updated_at < now - KEEP_FILES_MS && !(await getSetting(env, `cleaned:${p.id}`))) {
      await env.MEDIA.delete(p.video_key);
      if (p.cover_key) await env.MEDIA.delete(p.cover_key);
      await setSetting(env, `cleaned:${p.id}`, '1');
    }
  }
}

async function checkComments(env: Env): Promise<void> {
  const comments = await recentComments(env);
  const first = !(await getSetting(env, 'comments_bootstrapped'));
  for (const c of comments) {
    if (c.username === env.IG_USERNAME) continue;
    const res = await env.DB.prepare('INSERT OR IGNORE INTO comments (id, media_id, permalink, text, created, status) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(c.id, c.media_id, c.permalink || null, c.text || '', c.timestamp || null, first ? 'seen' : 'new').run();
    if (first || !res.meta.changes) continue;
    const where = (c.caption || '').split('\n')[0].slice(0, 60);
    const id = await send(env, `💬 <b>Nuovo commento</b> sotto “${esc(where || 'un tuo post')}”:\n\n${esc(c.text || '')}\n\n<i>Rispondi a questo messaggio con il testo da pubblicare, oppure:</i>`, [
      [{ text: '💡 Proponi risposta', callback_data: `cp:${c.id}` }, { text: '🙈 Ignora', callback_data: `ci:${c.id}` }],
      ...(c.permalink ? [[{ text: 'Apri il post', url: c.permalink }]] : []),
    ]);
    await mapMessage(env, id, 'comment', c.id);
  }
  if (first) await setSetting(env, 'comments_bootstrapped', '1');
}

export async function runScheduled(env: Env, now = Date.now()): Promise<void> {
  if (!env.OWNER_CHAT_ID || !env.PUBLIC_URL) return;
  const minute = Math.floor(now / 60_000);
  await processPosts(env, now).catch((e) => console.log('posts', e));
  if (minute % 5 === 0) await checkComments(env).catch((e) => console.log('comments', e));
  if (minute % 60 === 0) {
    await cleanupFiles(env, now).catch((e) => console.log('cleanup', e));
    const stored = await getSetting(env, 'ig_token_refreshed');
    if (!stored) await setSetting(env, 'ig_token_refreshed', String(now));
    const last = Number(stored) || now;
    if (now - last > 7 * 24 * 60 * 60_000) {
      await refreshToken(env).catch(async (e) => {
        console.log('token', e);
        if (now - last > 50 * 24 * 60 * 60_000) await send(env, `⚠️ Non riesco a rinnovare l'accesso a Instagram: ${esc(e.message)}. Va rigenerato il token.`).catch(() => {});
      });
    }
  }
}

