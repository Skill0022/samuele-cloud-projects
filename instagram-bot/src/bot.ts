import type { Env, Post } from './env';
import { send, tg, esc, type Button } from './telegram';
import {
  getPost, updatePost, postsByStatus, getComment, setCommentStatus, mapMessage, lookupMessage, getPending, setPending,
} from './db';
import { writeCaption, draftReply, parseIntent } from './groq';
import { replyToComment } from './instagram';
import { localToUtc, utcToLocal, humanDate } from './time';

const STATUS_IT: Record<Post['status'], string> = {
  draft: '📝 Da approvare', scheduled: '⏰ Programmato', processing: '⚙️ In caricamento su Instagram',
  published: '✅ Pubblicato', failed: '❌ Non riuscito', cancelled: '🗑 Annullato',
};

function postButtons(p: Post): Button[][] {
  if (p.status === 'draft') {
    return [
      [{ text: '✅ Approva', callback_data: `a:${p.id}` }],
      [{ text: '✏️ Modifica testo', callback_data: `e:${p.id}` }, { text: '🕒 Cambia orario', callback_data: `t:${p.id}` }],
      [{ text: '🗑 Annulla', callback_data: `x:${p.id}` }],
    ];
  }
  if (p.status === 'scheduled') {
    return [
      [{ text: '✏️ Modifica testo', callback_data: `e:${p.id}` }, { text: '🕒 Cambia orario', callback_data: `t:${p.id}` }],
      [{ text: '🗑 Annulla', callback_data: `x:${p.id}` }],
    ];
  }
  return [];
}

function postText(env: Env, p: Post): string {
  return [
    `<b>${STATUS_IT[p.status]}</b> · ${esc(humanDate(p.scheduled_at, env.TIMEZONE))}`,
    '',
    esc(p.caption || '(senza testo)'),
    p.status === 'draft' ? '\n<i>Approva per programmarlo, oppure modifica testo e orario.</i>' : '',
  ].join('\n');
}

export async function sendPostCard(env: Env, p: Post): Promise<void> {
  const id = await send(env, postText(env, p), postButtons(p));
  await mapMessage(env, id, 'post', p.id);
}

async function rescheduleFromText(env: Env, p: Post, text: string): Promise<string> {
  let utc = localToUtc(text, env.TIMEZONE);
  if (utc === null) {
    const intent = await parseIntent(env, `Sposta il reel ${p.id}: ${text}`, utcToLocal(Date.now(), env.TIMEZONE), [
      { id: p.id, when: utcToLocal(p.scheduled_at, env.TIMEZONE), caption: p.caption || '' },
    ]);
    if (intent.action === 'reschedule') utc = localToUtc(intent.datetime, env.TIMEZONE);
  }
  if (utc === null) return 'Non ho capito la data. Scrivila così: <code>2026-12-20 18:00</code> oppure “sabato alle 18”.';
  if (utc < Date.now() - 60_000) return 'Quella data è già passata. Scrivimene una futura.';
  await updatePost(env, p.id, { scheduled_at: utc, container_id: null, status: p.status === 'processing' ? 'scheduled' : p.status });
  const fresh = (await getPost(env, p.id))!;
  await sendPostCard(env, fresh);
  return '';
}

async function editCaption(env: Env, p: Post, instructions: string): Promise<void> {
  // Se il testo è lungo lo prendo così com'è, altrimenti lo considero un'istruzione per riscriverlo.
  const caption = instructions.length > 120 || instructions.includes('#')
    ? instructions.trim()
    : await writeCaption(env, p.note || '', p.caption || '', instructions);
  await updatePost(env, p.id, { caption, container_id: null, status: p.status === 'processing' ? 'scheduled' : p.status });
  await sendPostCard(env, (await getPost(env, p.id))!);
}

async function sendReply(env: Env, commentId: string, text: string): Promise<void> {
  await replyToComment(env, commentId, text);
  await setCommentStatus(env, commentId, 'replied', text);
  await send(env, `✅ Risposta pubblicata: “${esc(text)}”`);
}

async function handleCallback(env: Env, cq: any): Promise<void> {
  const [kind, ref] = String(cq.data || '').split(':');
  let toast = '';
  try {
    if (['a', 'e', 't', 'x'].includes(kind)) {
      const p = await getPost(env, ref);
      if (!p) toast = 'Reel non trovato';
      else if (kind === 'a') {
        if (p.status !== 'draft') toast = 'È già approvato';
        else { await updatePost(env, p.id, { status: 'scheduled' }); toast = 'Programmato'; await sendPostCard(env, (await getPost(env, p.id))!); }
      } else if (kind === 'e') {
        await setPending(env, { type: 'edit_caption', ref: p.id });
        await send(env, 'Scrivimi cosa cambiare (es. “più corto, togli la domanda finale”) oppure incolla direttamente il testo nuovo.');
      } else if (kind === 't') {
        await setPending(env, { type: 'reschedule', ref: p.id });
        await send(env, 'Quando lo pubblico? Es. <code>2026-12-20 18:00</code> oppure “domenica alle 19”.');
      } else if (kind === 'x') {
        if (p.status === 'published') toast = 'È già pubblicato';
        else { await updatePost(env, p.id, { status: 'cancelled' }); await env.MEDIA.delete(p.video_key); if (p.cover_key) await env.MEDIA.delete(p.cover_key); toast = 'Annullato'; await send(env, '🗑 Reel annullato e video eliminato.'); }
      }
    } else if (['cp', 'ci', 'cs', 'cw'].includes(kind)) {
      const c = await getComment(env, ref);
      if (!c) toast = 'Commento non trovato';
      else if (kind === 'ci') { await setCommentStatus(env, c.id, 'ignored'); toast = 'Ignorato'; }
      else if (kind === 'cw') {
        await setPending(env, { type: 'reply_comment', ref: c.id });
        await send(env, `Scrivimi la risposta a: “${esc(c.text || '')}”`);
      } else if (kind === 'cp') {
        const draft = await draftReply(env, c.text || '', '');
        await setCommentStatus(env, c.id, 'new', draft);
        const id = await send(env, `💡 Proposta di risposta a “${esc(c.text || '')}”:\n\n${esc(draft)}`, [
          [{ text: '✅ Invia', callback_data: `cs:${c.id}` }, { text: '✏️ Scrivo io', callback_data: `cw:${c.id}` }],
        ]);
        await mapMessage(env, id, 'comment', c.id);
      } else if (kind === 'cs') {
        if (c.status === 'replied') toast = 'Hai già risposto';
        else if (!c.draft) toast = 'Nessuna proposta da inviare';
        else await sendReply(env, c.id, c.draft);
      }
    }
  } catch (e: any) {
    await send(env, `⚠️ ${esc(e.message || String(e))}`);
  }
  await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: toast || undefined });
}

async function listUpcoming(env: Env): Promise<void> {
  const posts = await postsByStatus(env, ['draft', 'scheduled', 'processing']);
  if (!posts.length) { await send(env, 'Nessun Reel in programma. Tocca <b>📤 Carica Reel</b> per aggiungerne uno.'); return; }
  for (const p of posts) await sendPostCard(env, p);
}

async function sendHelp(env: Env): Promise<void> {
  await send(env, [
    '<b>Cosa posso fare</b>',
    '📤 <b>Carica Reel</b> (pulsante qui sotto o menu): scegli il video, scrivi di cosa parla e quando pubblicarlo.',
    '📝 Ti propongo testo e hashtag: approvi, modifichi o cambi orario con i pulsanti.',
    '⏰ All\'ora giusta pubblico e ti mando il link.',
    '💬 Ti avviso dei commenti nuovi: rispondo solo a quelli che mi dici.',
    '',
    'Puoi anche scrivermi normalmente, es. “sposta il reel delle trazioni a domenica alle 19” o “cosa c\'è in programma?”.',
  ].join('\n'), [[{ text: '📤 Carica Reel', web_app: { url: `${env.PUBLIC_URL}/app` } }]]);
}

async function handleText(env: Env, msg: any): Promise<void> {
  const text = String(msg.text || '').trim();
  if (text === '/start' || text === '/help' || text === '/aiuto') return sendHelp(env);
  if (text === '/programmati' || text === '/lista') return listUpcoming(env);

  // Risposta diretta a un messaggio del bot
  const replyTo = msg.reply_to_message?.message_id;
  if (replyTo) {
    const m = await lookupMessage(env, replyTo);
    if (m?.kind === 'comment') { await setPending(env, null); return sendReply(env, m.ref, text); }
    if (m?.kind === 'post') {
      const p = await getPost(env, m.ref);
      if (p) { await setPending(env, null); await editCaption(env, p, text); return; }
    }
  }

  const pending = await getPending(env);
  if (pending) {
    await setPending(env, null);
    if (pending.type === 'reply_comment') return sendReply(env, pending.ref, text);
    const p = await getPost(env, pending.ref);
    if (!p) return void (await send(env, 'Non trovo più quel Reel.'));
    if (pending.type === 'edit_caption') return editCaption(env, p, text);
    const err = await rescheduleFromText(env, p, text);
    if (err) { await setPending(env, pending); await send(env, err); }
    return;
  }

  const posts = await postsByStatus(env, ['draft', 'scheduled', 'processing']);
  const intent = await parseIntent(env, text, utcToLocal(Date.now(), env.TIMEZONE),
    posts.map((p) => ({ id: p.id, when: utcToLocal(p.scheduled_at, env.TIMEZONE), caption: p.caption || p.note || '' })));
  const target = 'post_id' in intent ? posts.find((p) => p.id === intent.post_id) : undefined;
  switch (intent.action) {
    case 'list': return listUpcoming(env);
    case 'help': return sendHelp(env);
    case 'reschedule': if (target) { const err = await rescheduleFromText(env, target, intent.datetime); if (err) await send(env, err); return; } break;
    case 'edit_caption': if (target) return editCaption(env, target, intent.instructions);
      break;
    case 'cancel': if (target) {
      await send(env, `Confermi di annullare questo Reel?\n\n${esc((target.caption || '').slice(0, 120))}`, [[{ text: '🗑 Sì, annulla', callback_data: `x:${target.id}` }]]);
      return;
    } break;
    case 'unknown': if (intent.reply) return void (await send(env, esc(intent.reply)));
  }
  await send(env, 'Non ho capito bene. Scrivi /aiuto per vedere cosa so fare, oppure /programmati per i Reel in programma.');
}

export async function handleUpdate(env: Env, update: any): Promise<void> {
  const from = update.message?.from?.id ?? update.callback_query?.from?.id;
  const chat = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;

  if (!env.OWNER_CHAT_ID) {
    if (chat) await tg(env, 'sendMessage', { chat_id: chat, text: `Il tuo ID Telegram è ${from}. Inseriscilo come OWNER_CHAT_ID nella configurazione del bot.` });
    return;
  }
  if (String(from) !== env.OWNER_CHAT_ID) return; // il bot risponde solo a te

  try {
    if (update.callback_query) return await handleCallback(env, update.callback_query);
    if (update.message?.text) return await handleText(env, update.message);
    if (update.message?.video || update.message?.document) {
      await send(env, 'Per non perdere qualità carica il video dal pulsante qui sotto 👇', [[{ text: '📤 Carica Reel', web_app: { url: `${env.PUBLIC_URL}/app` } }]]);
    }
  } catch (e: any) {
    await send(env, `⚠️ Qualcosa è andato storto: ${esc(e.message || String(e))}`);
  }
}
