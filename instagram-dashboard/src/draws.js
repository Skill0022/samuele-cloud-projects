
  const setNum = (name, id, field, row) => dash.draw(name, (el) => {
    const d = dash.data(id);
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    const v = d.status === 'ok' && d.data[row || 0] ? d.data[row || 0][field] : null;
    el.textContent = v == null ? '—' : igFmt.format(v);
  });
  setNum('followers', 'profile', 'follower');
  setNum('follows', 'profile', 'seguiti');
  setNum('kpi-views', 'kpi_now', 'views');
  setNum('kpi-reach', 'kpi_now', 'reach');
  setNum('kpi-profile', 'kpi_now', 'profile_views');
  setNum('kpi-engaged', 'kpi_now', 'accounts_engaged');
  setNum('lead-views', 'kpi_now', 'views');
  ['total_interactions', 'likes', 'comments', 'shares', 'saves', 'replies'].forEach((k) => setNum('kpi-' + k, 'kpi_now', k));

  const chg = (name, metric) => dash.draw(name, (el) => {
    const d = dash.data('kpi_change');
    const r = d.status === 'ok' && d.data ? d.data.find((x) => x.metrica === metric) : null;
    el.classList.remove('ig-good', 'ig-bad');
    if (!r || r.variazione == null) { el.textContent = '—'; return; }
    el.textContent = (r.variazione >= 0 ? '+' : '') + igPct.format(r.variazione) + ' vs periodo prima';
    el.classList.add(r.variazione >= 0 ? 'ig-good' : 'ig-bad');
  });
  chg('chg-views', 'views'); chg('chg-reach', 'reach'); chg('chg-profile', 'profile_views'); chg('chg-engaged', 'accounts_engaged');
  ['total_interactions', 'likes', 'comments', 'shares', 'saves', 'replies'].forEach((k) => chg('chg-' + k, k));

  dash.draw('lead-nonfollower', (el) => {
    const d = dash.data('views_split_pct');
    const r = d.status === 'ok' && d.data ? d.data.find((x) => x.tipo === 'Non follower') : null;
    el.textContent = r && r.quota != null ? igPct.format(r.quota) : '—';
  });

  dash.draw('chart-views-split', (el) => {
    const d = dash.data('views_split_pct');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare questo dato.');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    igHBars(el, d.data.map((r) => ({ label: r.tipo, value: r.visualizzazioni, highlight: r.tipo === 'Non follower', tip: `${r.tipo}: ${igFmt.format(r.visualizzazioni)} visualizzazioni (${igPct.format(r.quota || 0)})` })),
      { label: 'Visualizzazioni da follower e da non follower', fmt: (v) => igFmt.format(v) });
  });

  dash.draw('chart-interactions-mix', (el) => {
    const d = dash.data('kpi_now');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare le interazioni.');
    if (d.status !== 'ok' || !d.data[0]) { el.replaceChildren(); return; }
    const r = d.data[0];
    const rows = [['Like', 'likes'], ['Condivisioni', 'shares'], ['Commenti', 'comments'], ['Risposte storie', 'replies'], ['Salvataggi', 'saves']]
      .map(([label, k]) => ({ label, value: r[k] || 0 }));
    igHBars(el, rows, { label: 'Interazioni degli ultimi 28 giorni per tipo' });
  });

  const sumNum = (name, field, fmt) => dash.draw(name, (el) => {
    const d = dash.data('reel_summary');
    const v = d.status === 'ok' && d.data && d.data[0] ? d.data[0][field] : null;
    el.textContent = v == null ? '—' : fmt(v);
  });
  sumNum('sum-count', 'reel', (v) => igFmt.format(v));
  sumNum('sum-views', 'visual_medie', (v) => igFmt.format(v));
  sumNum('sum-reach', 'raggiunti_medi', (v) => igFmt.format(v));
  sumNum('sum-watch', 'tempo_medio_s', (v) => igFmt.format(v));
  sumNum('sum-er', 'interazione_media', (v) => igPct.format(v));
  sumNum('sum-best', 'migliore', (v) => String(v));
  sumNum('sum-best-views', 'migliore_visual', (v) => igFmt.format(v));

  dash.draw('chart-themes', (el) => {
    const d = dash.data('theme_perf');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a calcolare i temi.');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    igHBars(el, d.data.map((r) => ({ label: r.tema, value: r.visual_medie, tip: `${r.tema}: ${igFmt.format(r.visual_medie)} visualizzazioni medie su ${r.contenuti} contenuti` })), { label: 'Visualizzazioni medie per tema' });
  });

  dash.draw('themes-table', (tb) => {
    const d = dash.data('theme_perf');
    tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) return;
    d.data.forEach((r) => {
      const tr = tb.insertRow(); tr.dataset.key = r.tema;
      tr.insertCell().textContent = r.tema;
      ['contenuti', 'visual_medie', 'raggiunti_medi', 'condivisioni_medie', 'tempo_medio_s'].forEach((k) => { const td = tr.insertCell(); td.className = 'n'; td.textContent = r[k] == null ? '—' : igFmt.format(r[k]); });
    });
  });

  dash.draw('lead-change', (el) => {
    const d = dash.data('kpi_change');
    const r = d.status === 'ok' && d.data ? d.data.find((x) => x.metrica === 'views') : null;
    el.replaceChildren();
    if (!r || r.variazione == null) { el.textContent = '—'; return; }
    const b = document.createElement('b');
    b.setAttribute('data-source', 'kpi_change'); b.setAttribute('data-field', 'variazione'); b.setAttribute('data-where', 'metrica=views');
    b.textContent = (r.variazione >= 0 ? '+' : '') + igPct.format(r.variazione);
    b.className = r.variazione >= 0 ? 'ig-good' : 'ig-bad';
    el.append(b);
  });

  dash.draw('lead-days', (el) => { el.textContent = String(window.igDays || 28); });

  dash.draw('lead-todo', (el) => {
    const d = dash.data('comments_todo');
    el.textContent = d.status === 'ok' && d.data != null ? igFmt.format(d.data) : '—';
  });

  dash.draw('chart-reach', (el) => {
    const d = dash.data('reach_daily');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare gli account raggiunti.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    el.replaceChildren();
    const rows = d.data;
    const W = el.clientWidth || 300, H = 220, m = { t: 10, r: 8, b: 24, l: 40 };
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Account raggiunti ogni giorno negli ultimi 28 giorni');
    const x = d3.scaleBand().domain(rows.map((r) => r.giorno)).range([m.l, W - m.r]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.raggiunti) || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => igFmt.format(v)))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
    const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l) / 70)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues(rows.map((r) => r.giorno).filter((_, i) => i % every === 0)).tickFormat((s) => igDate.format(new Date(s + 'T12:00:00Z'))).tickSizeOuter(0))
      .call((g) => g.selectAll('line,.domain').style('stroke', 'var(--cds-chart-axis)'));
    const tip = igTip(el);
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', (r) => x(r.giorno)).attr('width', x.bandwidth()).attr('y', (r) => y(r.raggiunti)).attr('height', (r) => y(0) - y(r.raggiunti)).attr('rx', 2)
      .style('fill', dash.colors[0])
      .on('mousemove', (ev, r) => tip.show(ev, `${igDateY.format(new Date(r.giorno + 'T12:00:00Z'))}: ${igFmt.format(r.raggiunti)} account`))
      .on('mouseleave', () => tip.hide());
  });

  window.igThemeOf = function (c) { c = String(c || '').toLowerCase(); if (/kite/.test(c)) return 'Kitesurf'; if (/mtb|enduro|bike|downhill|bici/.test(c)) return 'MTB'; if (/gym|allenament|trazion|panca|eserciz|massimale|upper body/.test(c)) return 'Palestra'; return 'Viaggi e altro'; };
  window.igFilteredReels = function (rows) {
    const t = (document.getElementById('f-tema') || {}).value || '';
    const k = (document.getElementById('f-sort') || {}).value || 'data';
    let out = rows.filter((r) => !t || igThemeOf(r.didascalia) === t);
    out = out.slice().sort((a, b) => k === 'data' ? (a.data < b.data ? 1 : -1) : ((b[k] || 0) - (a[k] || 0)));
    return out;
  };
  document.querySelectorAll('#f-tema, #f-sort').forEach((sel) => sel.addEventListener('change', () => { dash.draw('chart-reels'); dash.draw('reels-table'); }));

  dash.draw('chart-reels', (el) => {
    const d = dash.data('reels');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare i contenuti.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const k = (document.getElementById('f-sort') || {}).value || 'data';
    const metric = k === 'data' ? 'visualizzazioni' : k;
    const names = { visualizzazioni: 'visualizzazioni', copertura: 'account raggiunti', tempo_medio_s: 'secondi di visione media', condivisioni: 'condivisioni' };
    const rows = igFilteredReels(d.data).filter((r) => r[metric] != null).map((r) => ({
      label: `${igDate.format(new Date(r.data))} · ${r.didascalia}`,
      value: r[metric],
      tip: `${r.didascalia} — ${igFmt.format(r[metric])} ${names[metric]}`
    }));
    if (!rows.length) return igFail(el, 'Nessun contenuto per questo tema.');
    igHBars(el, rows, { label: 'Contenuti per ' + names[metric] });
  });

  dash.draw('reels-table', (tb) => {
    const d = dash.data('reels'), er = dash.data('reel_er');
    tb.replaceChildren();
    if (d.status === 'error') { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 11; td.className = 'ig-fail'; td.textContent = 'Non sono riuscito a caricare i contenuti.'; return; }
    if (d.status !== 'ok') return;
    const erBy = {}; (er.status === 'ok' && er.data ? er.data : []).forEach((r) => { erBy[r.id] = r.interazione; });
    igFilteredReels(d.data).forEach((r) => {
      const tr = tb.insertRow(); tr.dataset.key = r.id;
      tr.insertCell().textContent = igDateY.format(new Date(r.data));
      const c = tr.insertCell();
      if (/^https:\/\//.test(r.link)) { const a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.didascalia; c.append(a); } else c.textContent = r.didascalia;
      ['visualizzazioni', 'copertura', 'like', 'commenti', 'condivisioni', 'salvataggi', 'tempo_medio_s', 'tempo_totale_min'].forEach((k) => { const td = tr.insertCell(); td.className = 'n'; td.textContent = r[k] == null ? '—' : igFmt.format(r[k]); });
      const td = tr.insertCell(); td.className = 'n'; td.textContent = erBy[r.id] == null ? '—' : igPct.format(erBy[r.id]);
    });
  });

  dash.draw('comments-table', (tb) => {
    const d = dash.data('comments');
    tb.replaceChildren();
    if (d.status === 'error') { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 4; td.className = 'ig-fail'; td.textContent = 'Non sono riuscito a caricare i commenti.'; return; }
    if (d.status !== 'ok') return;
    if (!d.data.length) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 4; td.className = 'ig-muted'; td.textContent = 'Nessun commento recente.'; return; }
    d.data.forEach((r) => {
      const tr = tb.insertRow(); tr.dataset.key = r.id;
      tr.insertCell().textContent = igDateY.format(new Date(r.quando));
      tr.insertCell().textContent = r.testo;
      const c = tr.insertCell();
      if (/^https:\/\//.test(r.post)) { const a = document.createElement('a'); a.href = r.post; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Post del ' + igDate.format(new Date(r.post_data)); c.append(a); }
      const s = tr.insertCell(); const b = document.createElement('span'); b.className = 'ig-badge ' + (r.stato === 'Risposto' ? 'ok' : 'todo'); b.textContent = r.stato; s.append(b);
    });
  });

  dash.draw('best-hour', (el) => {
    const d = dash.data('best_hours');
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    el.textContent = d.status === 'ok' && d.data && d.data[0] ? d.data[0].fascia : '—';
  });

  dash.draw('chart-online', (el) => {
    const d = dash.data('online_it'), b = dash.data('best_hours');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare gli orari.');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    if (!d.data.length) return igFail(el, 'Instagram non ha ancora i dati degli orari per questa settimana.');
    el.replaceChildren();
    const rows = d.data, best = b.status === 'ok' && b.data && b.data[0] ? b.data[0].inizio : -1;
    const W = el.clientWidth || 300, H = 180, m = { t: 10, r: 4, b: 22, l: 36 };
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Follower online per ora del giorno, ora italiana');
    const x = d3.scaleBand().domain(d3.range(24)).range([m.l, W - m.r]).padding(0.15);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.follower) || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(3).tickSize(-(W - m.l - m.r)))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues([0, 6, 12, 18, 23]).tickFormat((h) => h + ':00').tickSizeOuter(0))
      .call((g) => g.selectAll('line,.domain').style('stroke', 'var(--cds-chart-axis)'));
    const tip = igTip(el);
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', (r) => x(r.ora)).attr('width', x.bandwidth()).attr('y', (r) => y(r.follower)).attr('height', (r) => y(0) - y(r.follower)).attr('rx', 2)
      .style('fill', (r) => (r.ora >= best && r.ora < best + 3) ? (dash.colors[1] || dash.colors[0]) : dash.colors[0])
      .on('mousemove', (ev, r) => tip.show(ev, `Ore ${r.ora}:00 — ${igFmt.format(r.follower)} follower online`))
      .on('mouseleave', () => tip.hide());
  });

  const audienceDraw = (name, dim, opts) => dash.draw(name, (el) => {
    const d = dash.data('audience');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare i dati sul pubblico.');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    let rows = d.data.filter((r) => r.dimensione === dim);
    const tot = d3.sum(rows, (r) => r.follower) || 1;
    if (opts.sort) rows = rows.slice().sort((a, b) => b.follower - a.follower).slice(0, opts.top || 99);
    const names = { F: 'Donne', M: 'Uomini', U: 'Non indicato' };
    let region = null; try { region = new Intl.DisplayNames(['it'], { type: 'region' }); } catch (e) {}
    const label = (g) => names[g] || (dim === 'country' && region && /^[A-Z]{2}$/.test(g) ? region.of(g) : g.replace(/, Lazio$/, ''));
    igHBars(el, rows.map((r) => ({ label: label(r.gruppo), value: r.follower, tip: `${r.gruppo}: ${igFmt.format(r.follower)} follower (${igPct.format(r.follower / tot)})` })), { label: opts.label });
  });
  audienceDraw('chart-age', 'age', { label: 'Follower per fascia d’età' });
  audienceDraw('chart-gender', 'gender', { label: 'Follower per genere', sort: true });
  audienceDraw('chart-cities', 'city', { label: 'Le 8 città con più follower', sort: true, top: 8 });
  audienceDraw('chart-countries', 'country', { label: 'I 6 paesi con più follower', sort: true, top: 6 });

  dash.draw('ideas', (el) => {
    const d = dash.data('ideas');
    el.replaceChildren();
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a caricare le idee.');
    if (d.status !== 'ok') return;
    const order = { alta: 0, media: 1, bassa: 2 };
    d.data.slice().sort((a, b) => (order[a.priorita] ?? 3) - (order[b.priorita] ?? 3)).forEach((r) => {
      const card = document.createElement('article'); card.className = 'ig-card ig-idea';
      card.setAttribute('data-source', 'ideas'); card.setAttribute('data-where', 'id=' + encodeURIComponent(r.id));
      const top = document.createElement('div'); top.className = 'ig-muted';
      top.textContent = `${r.formato || ''} · priorità ${r.priorita || '—'}`;
      const h = document.createElement('h3'); h.textContent = r.titolo || '';
      const hook = document.createElement('p'); hook.className = 'ig-hook'; hook.textContent = r.hook ? `Gancio: “${r.hook}”` : '';
      const why = document.createElement('p'); why.className = 'ig-muted'; why.textContent = r.perche || '';
      const st = document.createElement('span'); st.className = 'ig-badge ' + (r.stato === 'Fatto' ? 'ok' : 'todo'); st.textContent = r.stato || 'Da fare';
      card.append(top, h, hook, why, st);
      el.append(card);
    });
  });


  const igWhen = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });

  dash.draw('next-post', (el) => {
    const d = dash.data('scheduled');
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    const next = d.data.filter((r) => r.stato === 'Programmato' && new Date(r.quando).getTime() > Date.now() - 36e5).sort((a, b) => (a.quando < b.quando ? -1 : 1))[0];
    el.textContent = next ? `${igWhen.format(new Date(next.quando))} · ${next.titolo}` : 'nessun Reel in programma';
  });

  dash.draw('scheduled-table', (tb) => {
    const d = dash.data('scheduled');
    tb.replaceChildren();
    if (d.status === 'error') { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 5; td.className = 'ig-fail'; td.textContent = 'Non sono riuscito a caricare i Reel in programma.'; return; }
    if (d.status !== 'ok') return;
    if (!d.data.length) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 5; td.className = 'ig-muted'; td.textContent = 'Nessun Reel in programma.'; return; }
    d.data.slice().sort((a, b) => (a.quando < b.quando ? 1 : -1)).forEach((r) => {
      const tr = tb.insertRow(); tr.dataset.key = r.id;
      tr.insertCell().textContent = r.quando ? igWhen.format(new Date(r.quando)) : '—';
      const v = tr.insertCell();
      if (/^https:\/\//.test(r.video || '')) { const a = document.createElement('a'); a.href = r.video; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.titolo || 'Video'; v.append(a); } else v.textContent = r.titolo || '';
      const c = tr.insertCell(); c.className = 'cap'; c.textContent = r.caption || '';
      tr.insertCell().textContent = r.dettagli || '';
      const s = tr.insertCell();
      if (/^https:\/\//.test(r.link || '')) { const a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; a.className = 'ig-badge ok'; a.textContent = r.stato || 'Pubblicato'; s.append(a); }
      else { const b = document.createElement('span'); b.className = 'ig-badge ' + (r.stato === 'Pubblicato' ? 'ok' : 'todo'); b.textContent = r.stato || 'Programmato'; s.append(b); }
    });
  });


  // ---------- Follower ----------
  setNum('fol-total', 'profile', 'follower');
  const folNum = (name, tipo) => dash.draw(name, (el) => {
    const d = dash.data('follows');
    const r = d.status === 'ok' ? d.data.find((x) => x.tipo === tipo) : null;
    el.textContent = r ? igFmt.format(r.account) : '—';
  });
  folNum('fol-new', 'Nuovi follower');
  folNum('fol-lost', 'Smesso di seguire');
  dash.draw('fol-net', (el) => {
    const d = dash.data('follows_net');
    el.classList.remove('ig-good', 'ig-bad');
    if (d.status !== 'ok' || d.data == null) { el.textContent = '—'; return; }
    el.textContent = (d.data > 0 ? '+' : '') + igFmt.format(d.data);
    el.classList.add(d.data >= 0 ? 'ig-good' : 'ig-bad');
  });

  // ---------- Obiettivi ----------
  dash.draw('goals', (el) => {
    const d = dash.data('goal_progress');
    el.replaceChildren();
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a calcolare gli obiettivi.');
    if (d.status !== 'ok' || !d.data) return;
    const dt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
    d.data.forEach((r) => {
      const box = document.createElement('div'); box.className = 'ig-goal';
      box.setAttribute('data-source', 'goal_progress'); box.setAttribute('data-where', 'obiettivo=' + encodeURIComponent(r.obiettivo));
      const top = document.createElement('div'); top.className = 'ig-row'; top.style.justifyContent = 'space-between';
      const name = document.createElement('span'); name.textContent = r.obiettivo;
      const val = document.createElement('b');
      val.textContent = r.target ? `${r.attuale == null ? '—' : igFmt.format(r.attuale)} / ${igFmt.format(r.target)}` : 'nessun obiettivo impostato';
      top.append(name, val);
      const track = document.createElement('div'); track.className = 'ig-track';
      const fill = document.createElement('div'); fill.className = 'ig-fill';
      const p = r.target && r.attuale != null ? Math.min(1, r.attuale / r.target) : 0;
      fill.style.width = Math.round(p * 100) + '%';
      if (p < 0.5) fill.style.background = 'var(--color-warn)';
      track.append(fill);
      const note = document.createElement('span'); note.className = 'ig-muted';
      if (r.obiettivo === 'Follower' && r.extra != null && r.scadenza) note.textContent = r.extra > 0 ? `Servono circa ${igFmt.format(r.extra)} nuovi follower a settimana per arrivarci entro il ${dt.format(new Date(r.scadenza + 'T12:00:00Z'))}.` : 'Obiettivo raggiunto 🎉';
      else if (r.obiettivo === 'Reel questa settimana') note.textContent = r.target ? (r.attuale >= r.target ? 'Settimana coperta ✓' : `Ne mancano ${r.target - r.attuale}${r.extra ? ` (di cui ${r.extra} già programmati)` : ''}.`) : '';
      else if (r.target && r.attuale != null) note.textContent = r.attuale >= r.target ? 'Obiettivo raggiunto ✓' : `Mancano ${igFmt.format(r.target - r.attuale)} visualizzazioni a Reel, in media.`;
      box.append(top, track, note);
      el.append(box);
    });
  });

  // Compila il modulo obiettivi con i valori salvati (solo se non lo stai modificando)
  dash.onData(() => {
    const d = dash.data('goals');
    if (d.status !== 'ok' || !d.data[0]) return;
    document.querySelectorAll('#goals-form').forEach((form) => {
      if (form.contains(document.activeElement)) return;
      const g = d.data[0];
      ['follower_obiettivo', 'data_obiettivo', 'reel_settimana', 'visual_obiettivo', 'giorni', 'ora'].forEach((k) => { if (form.elements[k] && g[k] != null) form.elements[k].value = g[k]; });
    });
  });
  document.querySelectorAll('#goals-form').forEach((form) => form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const num = (k) => { const n = Number(f.get(k)); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };
    const row = { follower_obiettivo: num('follower_obiettivo'), data_obiettivo: String(f.get('data_obiettivo') || ''), reel_settimana: num('reel_settimana'), visual_obiettivo: num('visual_obiettivo'), giorni: String(f.get('giorni') || '').toLowerCase().replace(/\s+/g, ''), ora: String(f.get('ora') || '') };
    let ok = true;
    try { const db = await claude.use('db'); if (!db) throw new Error('db'); await db.doc('data/team/goals/main').set(row); } catch (e) { ok = false; }
    document.querySelectorAll('#goals-msg').forEach((p) => { p.hidden = !ok; });
    document.querySelectorAll('#goals-err').forEach((p) => { p.hidden = ok; });
  }));

  // ---------- Costanza ----------
  dash.draw('chart-consistency', (el) => {
    const d = dash.data('weekly_posts'), g = dash.data('goals');
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a calcolare le settimane.');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    el.replaceChildren();
    const rows = d.data, target = g.status === 'ok' && g.data[0] ? g.data[0].reel_settimana : null;
    const W = el.clientWidth || 300, H = 190, m = { t: 12, r: 8, b: 24, l: 28 };
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Reel pubblicati in ciascuna delle ultime 10 settimane');
    const x = d3.scaleBand().domain(rows.map((r) => r.settimana)).range([m.l, W - m.r]).padding(0.25);
    const y = d3.scaleLinear().domain([0, Math.max(target || 0, d3.max(rows, (r) => r.reel) || 0, 1)]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(Math.min(5, y.domain()[1])).tickFormat(d3.format('d')).tickSize(-(W - m.l - m.r)))
      .call((gg) => { gg.select('.domain').remove(); gg.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(rows.map((r) => r.settimana).filter((_, i) => i % 2 === 1)).tickFormat((s) => igDate.format(new Date(s + 'T12:00:00Z'))).tickSizeOuter(0))
      .call((gg) => gg.selectAll('line,.domain').style('stroke', 'var(--cds-chart-axis)'));
    const tip = igTip(el);
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', (r) => x(r.settimana)).attr('width', x.bandwidth()).attr('y', (r) => y(r.reel)).attr('height', (r) => y(0) - y(r.reel)).attr('rx', 3)
      .style('fill', (r) => target && r.reel >= target ? dash.colors[0] : 'var(--cds-chart-muted)')
      .on('mousemove', (ev, r) => tip.show(ev, `Settimana del ${igDate.format(new Date(r.settimana + 'T12:00:00Z'))}: ${r.reel} contenuti`))
      .on('mouseleave', () => tip.hide());
    if (target) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(target)).attr('y2', y(target)).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 3');
  });

  // ---------- Calendario ----------
  window.igMonth = 0;
  const igCalBtn = (id, fn) => document.querySelectorAll('#' + id).forEach((b) => b.addEventListener('click', () => { fn(); dash.draw('calendar'); dash.draw('cal-title'); }));
  igCalBtn('cal-prev', () => { window.igMonth -= 1; });
  igCalBtn('cal-next', () => { window.igMonth += 1; });
  igCalBtn('cal-today', () => { window.igMonth = 0; });
  const igRomeDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const igMonthStart = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth() + window.igMonth, 1, 12)); };
  dash.draw('cal-title', (el) => { el.textContent = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(igMonthStart()).replace(/^./, (c) => c.toUpperCase()); });
  dash.draw('calendar', (el) => {
    const rd = dash.data('reels'), sd = dash.data('scheduled'), gd = dash.data('goals');
    el.replaceChildren();
    ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].forEach((n) => { const h = document.createElement('div'); h.className = 'ig-dow'; h.textContent = n; el.append(h); });
    const byDay = {};
    const push = (day, item) => { (byDay[day] = byDay[day] || []).push(item); };
    if (rd.status === 'ok') rd.data.forEach((r) => push(igRomeDay(r.data), { kind: 'pub', text: r.didascalia, link: r.link }));
    if (sd.status === 'ok') sd.data.forEach((s) => { if (s.stato !== 'Pubblicato') push(igRomeDay(s.quando), { kind: 'sch', text: s.titolo }); });
    const g = gd.status === 'ok' && gd.data[0] ? gd.data[0] : {};
    const planDays = String(g.giorni || '').split(',').map((x) => ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].indexOf(x.trim().slice(0, 3))).filter((i) => i >= 0);
    const start = igMonthStart();
    const first = new Date(start); first.setUTCDate(1);
    const offset = (first.getUTCDay() + 6) % 7;
    const cur = new Date(first); cur.setUTCDate(1 - offset);
    const today = igRomeDay(new Date().toISOString());
    for (let i = 0; i < 42; i++) {
      const key = cur.toISOString().slice(0, 10);
      const cell = document.createElement('div'); cell.className = 'ig-day';
      if (cur.getUTCMonth() !== first.getUTCMonth()) cell.classList.add('out');
      if (key === today) cell.classList.add('today');
      const dn = document.createElement('span'); dn.className = 'd'; dn.textContent = String(cur.getUTCDate()); cell.append(dn);
      const items = byDay[key] || [];
      items.forEach((it) => {
        const chip = document.createElement(it.link && /^https:\/\//.test(it.link) ? 'a' : 'span');
        chip.className = 'ig-chip ' + it.kind; chip.textContent = it.text || 'Reel'; chip.title = it.text || '';
        if (chip.tagName === 'A') { chip.href = it.link; chip.target = '_blank'; chip.rel = 'noopener'; chip.style.color = 'inherit'; chip.style.textDecoration = 'none'; }
        cell.append(chip);
      });
      const dow = (cur.getUTCDay() + 6) % 7;
      if (!items.length && planDays.includes(dow) && key >= today) {
        cell.classList.add('plan');
        const chip = document.createElement('span'); chip.className = 'ig-chip plan'; chip.textContent = 'da riempire' + (g.ora ? ' · ' + g.ora : ''); cell.append(chip);
      }
      el.append(cell);
      cur.setUTCDate(cur.getUTCDate() + 1);
      if (i >= 34 && cur.getUTCMonth() !== first.getUTCMonth() && (cur.getUTCDay() + 6) % 7 === 0) break;
    }
  });

  // ---------- Collaborazioni ----------
  const mkNum = (name, field, fmt) => dash.draw(name, (el) => {
    const d = dash.data('media_kit');
    const v = d.status === 'ok' && d.data && d.data[0] ? d.data[0][field] : null;
    el.textContent = v == null ? '—' : fmt(v);
  });
  mkNum('mk-follower', 'follower', (v) => igFmt.format(v));
  mkNum('mk-views', 'visual_medie', (v) => igFmt.format(v));
  mkNum('mk-reach', 'raggiunti_28', (v) => igFmt.format(v));
  mkNum('mk-young', 'quota_18_34', (v) => igPct.format(v));
  mkNum('mk-local', 'quota_locali', (v) => igPct.format(v));

  window.igBrandFilter = function (rows) {
    const c = (document.getElementById('b-cat') || {}).value || '';
    const s = (document.getElementById('b-stato') || {}).value || '';
    const order = { alta: 0, media: 1, bassa: 2 };
    return rows.filter((r) => (!c || r.categoria === c) && (!s || (r.stato || 'Da contattare') === s))
      .sort((a, b) => (order[a.priorita] ?? 3) - (order[b.priorita] ?? 3) || String(a.nome).localeCompare(String(b.nome)));
  };
  document.querySelectorAll('#b-cat, #b-stato').forEach((sel) => sel.addEventListener('change', () => { dash.draw('brands-table'); dash.draw('brand-count'); }));

  dash.draw('brand-count', (el) => {
    const d = dash.data('brands');
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    const all = d.data, shown = igBrandFilter(all);
    const done = all.filter((r) => r.stato && r.stato !== 'Da contattare').length;
    el.textContent = `${shown.length} attività mostrate · ${done} su ${all.length} già contattate`;
  });

  const STATI = ['Da contattare', 'Contattato', 'Ha risposto', 'Collaborazione fatta', 'Non interessato'];
  dash.draw('brands-table', (tb) => {
    const d = dash.data('brands');
    tb.replaceChildren();
    if (d.status === 'error') { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 6; td.className = 'ig-fail'; td.textContent = 'Non sono riuscito a caricare le attività.'; return; }
    if (d.status !== 'ok') return;
    const rows = igBrandFilter(d.data);
    if (!rows.length) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 6; td.className = 'ig-muted'; td.textContent = 'Nessuna attività con questi filtri.'; return; }
    rows.forEach((r) => {
      const tr = tb.insertRow(); tr.dataset.key = r.id;
      const n = tr.insertCell();
      const name = document.createElement(/^https:\/\//.test(r.sito || '') ? 'a' : 'span');
      name.textContent = r.nome || ''; if (name.tagName === 'A') { name.href = r.sito; name.target = '_blank'; name.rel = 'noopener'; }
      n.append(name);
      if (/^https:\/\//.test(r.maps || '')) { const m = document.createElement('a'); m.href = r.maps; m.target = '_blank'; m.rel = 'noopener'; m.textContent = ' · mappa'; m.className = 'ig-muted'; n.append(m); }
      tr.insertCell().textContent = r.categoria || '';
      tr.insertCell().textContent = r.zona || '';
      tr.insertCell().textContent = r.telefono || '—';
      tr.insertCell().textContent = r.idea || '';
      const sc = tr.insertCell();
      const sel = document.createElement('select'); sel.className = 'dash-select'; sel.setAttribute('aria-label', 'Stato di ' + (r.nome || ''));
      STATI.forEach((s) => sel.append(new Option(s, s)));
      sel.value = r.stato || 'Da contattare';
      sel.addEventListener('change', async () => {
        let ok = true;
        try { const db = await claude.use('db'); if (!db) throw new Error('db'); await db.doc('data/team/brands/' + r.id).update({ stato: sel.value, aggiornato: new Date().toISOString() }); } catch (e) { ok = false; }
        document.querySelectorAll('#brand-err').forEach((p) => { p.hidden = ok; });
      });
      sc.append(sel);
    });
  });

  window.igMsgTarget = '';
  dash.draw('msg-target', (sel) => {
    const d = dash.data('brands');
    const rows = d.status === 'ok' ? igBrandFilter(d.data) : [];
    sel.replaceChildren(new Option('Scegli un’attività…', ''), ...rows.map((r) => new Option(`${r.nome} (${r.categoria})`, r.id)));
    sel.value = rows.some((r) => r.id === window.igMsgTarget) ? window.igMsgTarget : '';
    sel.onchange = () => { window.igMsgTarget = sel.value; dash.draw('msg-text'); };
  });
  dash.draw('msg-text', (el) => {
    const d = dash.data('brands'), mk = dash.data('media_kit');
    const r = d.status === 'ok' ? d.data.find((x) => x.id === window.igMsgTarget) : null;
    if (!r) { el.textContent = 'Scegli un’attività dal menu per preparare il messaggio.'; return; }
    const k = mk.status === 'ok' && mk.data && mk.data[0] ? mk.data[0] : {};
    const fol = k.follower != null ? igFmt.format(k.follower) : '[follower]';
    const views = k.visual_medie != null ? igFmt.format(k.visual_medie) : '[visualizzazioni]';
    const local = k.quota_locali != null ? igPct.format(k.quota_locali) : '[%]';
    const intro = { 'Negozio bici': 'giro in MTB ai Castelli Romani e pubblico i miei giri su Instagram', 'Noleggio e-bike e tour': 'giro in MTB ai Castelli Romani e pubblico i miei giri su Instagram', 'Palestra': 'mi alleno in home gym e pubblico i miei allenamenti su Instagram', 'Integratori': 'mi alleno tra palestra e MTB e pubblico tutto su Instagram', 'Club ciclismo': 'giro in MTB ai Castelli Romani e pubblico i miei giri su Instagram' }[r.categoria] || 'pubblico Reel di sport su Instagram';
    el.textContent = `Ciao! Sono Samuele (@_samueleselvazzo_), ${intro}.\n\nHo ${fol} follower, il ${local} è di Roma e dintorni, e i miei Reel fanno in media ${views} visualizzazioni.\n\nMi piacerebbe fare qualcosa insieme a ${r.nome}. Avevo pensato a questo: ${r.idea || '[la tua idea]'}.\n\nSe vi interessa ci sentiamo quando volete, anche per un caffè. [Il tuo numero]\n\nSamuele`;
  });
  document.querySelectorAll('#msg-copy').forEach((b) => b.addEventListener('click', async () => {
    const box = document.querySelector('[data-draw="msg-text"]');
    let ok = true;
    try { await navigator.clipboard.writeText(box ? box.textContent : ''); } catch (e) { ok = false; }
    document.querySelectorAll('#msg-copied').forEach((p) => { p.hidden = !ok; p.textContent = ok ? 'Copiato ✓' : 'Seleziona il testo e copialo a mano'; });
  }));


  // ---------- Pronto per le collaborazioni ----------
  dash.draw('ready', (el) => {
    const d = dash.data('collab_ready');
    el.replaceChildren();
    if (d.status === 'error') return igFail(el, 'Non sono riuscito a calcolare i traguardi.');
    if (d.status !== 'ok' || !d.data) return;
    d.data.forEach((r) => {
      const row = document.createElement('div'); row.className = 'ig-row';
      row.setAttribute('data-source', 'collab_ready'); row.setAttribute('data-where', 'traguardo=' + encodeURIComponent(r.traguardo));
      const mark = document.createElement('b'); mark.textContent = r.ok ? '✅' : '⬜';
      const txt = document.createElement('span'); txt.textContent = r.traguardo;
      const val = document.createElement('span'); val.className = 'ig-muted'; val.textContent = '· adesso: ' + r.valore;
      row.append(mark, txt, val);
      el.append(row);
    });
  });
  dash.draw('ready-verdict', (el) => {
    const d = dash.data('collab_ready');
    el.classList.remove('ig-good');
    if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
    const done = d.data.filter((r) => r.ok).length;
    if (done === d.data.length) { el.textContent = 'Sei pronto: inizia a contattare le attività qui sotto 🚀'; el.classList.add('ig-good'); }
    else el.textContent = `${done} traguardi su ${d.data.length}: continua a pubblicare con costanza, ci sei quasi.`;
  });
