# Bot Instagram su Telegram — come attivarlo

Tutto gratuito: Cloudflare (piano free), Groq (piano free), Telegram e Meta.

## Cosa fa

- **📤 Carica Reel** (pulsante dentro Telegram): scegli il video dalla galleria, scrivi di cosa parla e quando pubblicarlo. Il file arriva originale, senza la compressione di Telegram, fino a 300 MB.
- Il bot scrive testo e hashtag con la tua voce (Groq) e te li manda: **Approva**, **Modifica testo**, **Cambia orario**, **Annulla**.
- 20 minuti prima dell'orario manda il video a Instagram, all'orario esatto pubblica e ti manda il link.
- Ogni 5 minuti controlla i commenti nuovi e te li inoltra: rispondi al messaggio con il tuo testo, oppure **Proponi risposta** / **Ignora**. Non risponde mai da solo.
- Puoi scrivergli normalmente: “sposta il reel delle trazioni a domenica alle 19”, “cosa c'è in programma?”.
- I video pubblicati vengono cancellati dallo spazio Cloudflare dopo 2 giorni, così resti nei 10 GB gratuiti.

## 1. Cloudflare (gratis)

1. Crea l'account su dash.cloudflare.com.
2. Apri **R2** e attivalo. Cloudflare chiede una carta di pagamento anche per il piano gratuito, ma sotto i 10 GB non addebita nulla.
3. Crea un **API token** (My Profile → API Tokens → Create Token → modello *Edit Cloudflare Workers*, aggiungi anche i permessi *D1: Edit* e *Workers R2 Storage: Edit*). Serve a Claude per pubblicare il bot: lo inserisci nel modulo sicuro che ti mostra Claude, non in chat.

## 2. Telegram

1. Su Telegram apri **@BotFather**, scrivi `/newbot`, scegli nome e username.
2. Conserva il token che ti dà: lo inserirai nella dashboard Cloudflare (passo 5).

## 3. Groq (gratis)

1. Vai su console.groq.com, accedi e crea una **API key**.

## 4. Meta / Instagram

1. Vai su developers.facebook.com → **Le mie app** → **Crea app**.
2. Scegli il caso d'uso **Gestire messaggi e contenuti su Instagram** (API Instagram con accesso Instagram).
3. In **Configurazione API con accesso Instagram** → **Genera token d'accesso** → aggiungi l'account `_samueleselvazzo_` e accedi.
4. Concedi i permessi `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_comments`.
5. Copia il token (dura 60 giorni, poi il bot lo rinnova da solo ogni settimana).

L'app può restare in **modalità sviluppo**: per il tuo account funziona senza revisione di Meta.

## 5. Segreti nella dashboard Cloudflare

Dopo la prima pubblicazione del bot: **Workers & Pages → instagram-bot → Settings → Variables and Secrets → Add** (tipo *Secret*):

| Nome | Valore |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | token di BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | una parola lunga a caso inventata da te (solo lettere e numeri) |
| `GROQ_API_KEY` | chiave Groq |
| `IG_ACCESS_TOKEN` | token Instagram |

## 6. Collegare il bot

1. Apri nel browser `https://instagram-bot.<tuo-sottodominio>.workers.dev/setup?secret=<TELEGRAM_WEBHOOK_SECRET>`.
2. Scrivi `/start` al bot: ti risponde con il tuo ID Telegram. Mandalo a Claude, che lo inserisce in `OWNER_CHAT_ID` e ripubblica.
3. Riapri il link `/setup` (aggiunge il pulsante **Carica Reel** al menu) e scrivi `/aiuto` al bot.

Da quel momento il bot risponde solo a te.

## Per chi sviluppa

```bash
npm install
npx wrangler d1 create instagram-bot        # copia l'id in wrangler.toml
npx wrangler r2 bucket create instagram-bot-media
npm run db:init
npm run deploy
npm test                                     # test di orari, firma Mini App e programmazione
```
