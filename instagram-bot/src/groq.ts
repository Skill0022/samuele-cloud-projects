import type { Env } from './env';

const VOICE = `Scrivi come Samuele Selvazzo: ragazzo dei Castelli Romani che si allena in home gym, va in MTB/enduro e fa kitesurf.
Voce: diretta, curiosa, pragmatica, onesta. Parla da persona che sta facendo le cose, non da guru o motivatore.
Prima il punto, poi la spiegazione. Frasi brevi, italiano naturale e parlato ma pulito.
Niente frasi motivazionali generiche, niente "incredibile/pazzesco/game changer", niente hype o CTA aggressive.
Non inventare mai fatti, numeri, pesi, tempi o esperienze che non sono nelle note: se mancano, resta generico.`;

async function chat(env: Env, system: string, user: string, json = true): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.GROQ_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.GROQ_MODEL,
      temperature: 0.7,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  const data = (await res.json()) as any;
  if (!res.ok) throw new Error(`Groq: ${data.error?.message || res.status}`);
  return String(data.choices?.[0]?.message?.content || '');
}

function parseJson<T>(s: string): T {
  const m = s.match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : s) as T;
}

/** Caption + hashtag per un Reel, dalle note di Samuele. */
export async function writeCaption(env: Env, note: string, previous?: string, instructions?: string): Promise<string> {
  const system = `${VOICE}

Scrivi la caption di un Reel Instagram.
- Prima riga: un gancio forte (fatto, contrasto o domanda), max 80 caratteri, con al massimo un'emoji.
- Poi 1-3 righe brevi che danno contesto.
- Chiudi con una domanda semplice che inviti a commentare.
- Poi una riga vuota e 4-6 hashtag pertinenti (mix di generici e di nicchia, es. #homegym #mtb #castelliromani).
- Massimo 600 caratteri in tutto.
Rispondi SOLO con JSON: {"caption": "testo completo con gli hashtag"}`;
  const user = previous
    ? `Caption attuale:\n${previous}\n\nModifiche richieste da Samuele:\n${instructions}\n\nNote originali sul video:\n${note || '(nessuna)'}`
    : `Note di Samuele sul video:\n${note || '(nessuna nota: scrivi una caption breve e generica sul contenuto)'}`;
  const out = parseJson<{ caption: string }>(await chat(env, system, user));
  return String(out.caption || '').slice(0, 2200).trim();
}

/** Proposta di risposta a un commento. */
export async function draftReply(env: Env, comment: string, postCaption: string): Promise<string> {
  const system = `${VOICE}

Proponi una risposta breve (max 150 caratteri) a un commento sotto un suo Reel. Tono amichevole e naturale, come risponderebbe lui dal telefono.
Se il commento è solo emoji o un complimento, rispondi con poche parole e al massimo un'emoji. Se è una domanda, rispondi in modo concreto senza inventare dettagli.
Rispondi SOLO con JSON: {"reply": "testo"}`;
  const out = parseJson<{ reply: string }>(await chat(env, system, `Reel: ${postCaption || '(senza didascalia)'}\nCommento: ${comment}`));
  return String(out.reply || '').slice(0, 300).trim();
}

export type Intent =
  | { action: 'reschedule'; post_id: string; datetime: string }
  | { action: 'edit_caption'; post_id: string; instructions: string }
  | { action: 'cancel'; post_id: string }
  | { action: 'list' }
  | { action: 'help' }
  | { action: 'unknown'; reply?: string };

/** Capisce un messaggio libero ("sposta il reel delle trazioni a domenica alle 19"). */
export async function parseIntent(env: Env, text: string, nowLocal: string, posts: { id: string; when: string; caption: string }[]): Promise<Intent> {
  const system = `Sei l'assistente che gestisce la pubblicazione dei Reel Instagram di Samuele. Ora locale (Europe/Rome): ${nowLocal}.
Reel in programma:
${posts.length ? posts.map((p) => `- id=${p.id} | ${p.when} | ${p.caption.slice(0, 80).replace(/\n/g, ' ')}`).join('\n') : '(nessuno)'}

Interpreta il messaggio e rispondi SOLO con JSON, una di queste forme:
{"action":"reschedule","post_id":"...","datetime":"YYYY-MM-DDTHH:MM"}  (nuova data/ora locale)
{"action":"edit_caption","post_id":"...","instructions":"..."}
{"action":"cancel","post_id":"..."}
{"action":"list"}
{"action":"help"}
{"action":"unknown","reply":"breve risposta in italiano che spiega cosa sai fare"}
Se c'è un solo Reel in programma e il messaggio non dice quale, usa quello. Se non è chiaro quale, usa "unknown" e chiedi quale.`;
  try {
    return parseJson<Intent>(await chat(env, system, text));
  } catch {
    return { action: 'unknown' };
  }
}
