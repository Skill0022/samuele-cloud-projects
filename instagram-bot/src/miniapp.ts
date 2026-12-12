// Mini App di Telegram: carica il video originale (senza compressione) e sceglie quando pubblicarlo.
export const MINIAPP_HTML = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Carica Reel</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; font: 16px/1.4 -apple-system, system-ui, sans-serif; background: var(--tg-theme-bg-color, #fff); color: var(--tg-theme-text-color, #111); }
  main { padding: 16px; display: flex; flex-direction: column; gap: 14px; max-width: 520px; margin: 0 auto; }
  h1 { font-size: 20px; margin: 0; }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--tg-theme-hint-color, #666); }
  input, textarea { font: inherit; color: inherit; background: var(--tg-theme-secondary-bg-color, #f2f2f2); border: 0; border-radius: 10px; padding: 12px; }
  textarea { min-height: 90px; resize: vertical; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pick { padding: 18px; border: 2px dashed var(--tg-theme-hint-color, #aaa); border-radius: 12px; text-align: center; cursor: pointer; }
  .pick.ok { border-style: solid; border-color: var(--tg-theme-button-color, #2481cc); }
  .hint { font-size: 13px; color: var(--tg-theme-hint-color, #666); margin: 0; }
  progress { width: 100%; height: 10px; }
  .err { color: #d33; }
  button { font: inherit; font-weight: 600; padding: 14px; border: 0; border-radius: 12px; background: var(--tg-theme-button-color, #2481cc); color: var(--tg-theme-button-text-color, #fff); }
  button:disabled { opacity: .5; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<main>
  <h1>📤 Carica un Reel</h1>
  <label class="pick" id="pick">
    <span id="pickText">Tocca per scegliere il video dalla galleria</span>
    <input id="video" type="file" accept="video/*" hidden>
  </label>
  <p class="hint">Il file arriva originale, senza la compressione di Telegram. Esporta da CapCut in 1080×1920.</p>
  <label>Di cosa parla il video? (serve per scrivere testo e hashtag)
    <textarea id="note" maxlength="1500" placeholder="Es. trazioni lente: 1 minuto a salire e 1 a scendere, terzo tentativo, finalmente ci riesco"></textarea>
  </label>
  <div class="row">
    <label>Giorno<input id="day" type="date"></label>
    <label>Ora<input id="time" type="time" value="18:00"></label>
  </div>
  <label>Copertina (facoltativa)<input id="cover" type="file" accept="image/jpeg,image/png"></label>
  <progress id="bar" max="100" value="0" hidden></progress>
  <p class="hint" id="status"></p>
  <button id="go" disabled>Carica e programma</button>
</main>
<script>
  const T = window.Telegram && Telegram.WebApp;
  if (T) { T.ready(); T.expand(); }
  const $ = (id) => document.getElementById(id);
  const init = T ? T.initData : '';
  const CHUNK = 10 * 1024 * 1024;
  let file = null;

  const tomorrow = new Date(Date.now() + 864e5);
  $('day').value = tomorrow.toISOString().slice(0, 10);
  $('day').min = new Date().toISOString().slice(0, 10);

  $('video').addEventListener('change', () => {
    file = $('video').files[0] || null;
    if (file && file.size > 300 * 1024 * 1024) { setStatus('Il video supera i 300 MB, il limite di Instagram per i Reel.', true); file = null; }
    $('pickText').textContent = file ? '🎬 ' + file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB' : 'Tocca per scegliere il video dalla galleria';
    $('pick').classList.toggle('ok', !!file);
    $('go').disabled = !file;
  });

  function setStatus(t, err) { $('status').textContent = t; $('status').classList.toggle('err', !!err); }

  async function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'x-init-data': init }, opts.headers || {});
    const r = await fetch(path, opts);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ('Errore ' + r.status));
    return j;
  }

  $('go').addEventListener('click', async () => {
    if (!file) return;
    const when = $('day').value + 'T' + $('time').value;
    if (!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/.test(when)) return setStatus('Scegli giorno e ora.', true);
    $('go').disabled = true; $('bar').hidden = false;
    try {
      setStatus('Carico il video…');
      const start = await api('/api/upload/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: file.type || 'video/mp4', size: file.size }) });
      const parts = [];
      const total = Math.ceil(file.size / CHUNK);
      for (let i = 0; i < total; i++) {
        const blob = file.slice(i * CHUNK, Math.min(file.size, (i + 1) * CHUNK));
        let tries = 0, res;
        while (true) {
          try { res = await api('/api/upload/part?key=' + encodeURIComponent(start.key) + '&uploadId=' + encodeURIComponent(start.uploadId) + '&n=' + (i + 1), { method: 'PUT', body: blob }); break; }
          catch (e) { if (++tries >= 3) throw e; await new Promise((r) => setTimeout(r, 1500 * tries)); }
        }
        parts.push({ partNumber: i + 1, etag: res.etag });
        $('bar').value = Math.round(((i + 1) / total) * 100);
      }
      await api('/api/upload/complete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: start.key, uploadId: start.uploadId, parts }) });
      let coverKey = null;
      const cover = $('cover').files[0];
      if (cover) {
        setStatus('Carico la copertina…');
        coverKey = (await api('/api/upload/cover', { method: 'POST', headers: { 'content-type': cover.type }, body: cover })).key;
      }
      setStatus('Scrivo testo e hashtag…');
      await api('/api/posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ video_key: start.key, cover_key: coverKey, note: $('note').value, when }) });
      setStatus('Fatto! Ti ho mandato la proposta in chat.');
      if (T) setTimeout(() => T.close(), 1200);
    } catch (e) {
      setStatus('Non è andata: ' + e.message, true);
      $('go').disabled = false;
    }
  });
</script>
</body>
</html>`;
