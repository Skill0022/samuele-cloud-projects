
  dash.loader('profile', {
    description: 'Legge follower e account seguiti dal profilo.',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      const p = resp.data;
      return { columns: ['username', 'nome', 'follower', 'seguiti'], rows: [{ username: p.username, nome: p.name, follower: Number(p.followers_count), seguiti: Number(p.follows_count) }] };
    }
  });

  dash.loader('reels', {
    description: 'Una riga per contenuto, con le statistiche di Instagram (visualizzazioni, account raggiunti, salvataggi, condivisioni, tempo di visione; i millisecondi diventano secondi e minuti).',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      if (!resp.data) throw new Error('La risposta di Instagram è arrivata incompleta');
      const rows = (resp.data.data || []).map((m) => {
        const ins = {};
        ((m.insights && m.insights.data) || []).forEach((i) => { ins[i.name] = Number(i.values && i.values[0] && i.values[0].value); });
        return {
          id: String(m.id),
          data: String(m.timestamp || '').replace(/\+0000$/, 'Z'),
          tipo: m.media_product_type === 'REELS' ? 'Reel' : 'Post',
          didascalia: String(m.caption || '').split('\n')[0].trim() || '(senza didascalia)',
          link: m.permalink || '',
          visualizzazioni: Number.isFinite(ins.views) ? ins.views : null,
          copertura: Number.isFinite(ins.reach) ? ins.reach : null,
          like: Number(m.like_count) || 0,
          commenti: Number(m.comments_count) || 0,
          condivisioni: Number.isFinite(ins.shares) ? ins.shares : null,
          salvataggi: Number.isFinite(ins.saved) ? ins.saved : null,
          tempo_medio_s: Number.isFinite(ins.ig_reels_avg_watch_time) ? Math.round(ins.ig_reels_avg_watch_time / 100) / 10 : null,
          tempo_totale_min: Number.isFinite(ins.ig_reels_video_view_total_time) ? Math.round(ins.ig_reels_video_view_total_time / 60000) : null
        };
      });
      return { columns: ['id', 'data', 'tipo', 'didascalia', 'link', 'visualizzazioni', 'copertura', 'like', 'commenti', 'condivisioni', 'salvataggi', 'tempo_medio_s', 'tempo_totale_min'], rows };
    }
  });

  dash.loader('comments', {
    description: 'Una riga per commento degli altri sugli ultimi 8 contenuti; "risposto" se sotto c’è già una risposta.',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      if (!resp.data) throw new Error('La risposta di Instagram è arrivata incompleta');
      const rows = [];
      (resp.data.data || []).forEach((m) => {
        ((m.comments && m.comments.data) || []).forEach((c) => {
          if (c.username === '_samueleselvazzo_') return;
          const replied = !!(c.replies && c.replies.data && c.replies.data.length);
          rows.push({ id: String(c.id), quando: String(c.timestamp || '').replace(/\+0000$/, 'Z'), testo: String(c.text || ''), post: m.permalink || '', post_data: String(m.timestamp || '').replace(/\+0000$/, 'Z'), stato: replied ? 'Risposto' : 'Da rispondere' });
        });
      });
      rows.sort((a, b) => (a.quando < b.quando ? 1 : -1));
      return { columns: ['id', 'quando', 'testo', 'post', 'post_data', 'stato'], rows };
    }
  });

  dash.loader('reach_daily', {
    description: 'Una riga per giorno con gli account raggiunti.',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      const m = (resp.data.data || []).find((d) => d.name === 'reach');
      const rows = ((m && m.values) || []).map((v) => ({ giorno: String(v.end_time).slice(0, 10), raggiunti: Number(v.value) || 0 }));
      return { columns: ['giorno', 'raggiunti'], rows };
    }
  });

  dash.loader('kpi_now', { description: 'Totali del periodo scelto: visualizzazioni, account raggiunti, visite al profilo, account che hanno interagito, like, commenti, condivisioni, salvataggi, risposte.', fn: ({ answer }) => {
    const res = (answer && answer.data && answer.data.results) || [];
    const resp = res[0] && res[0].response;
    if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
    const row = { views: null, reach: null, profile_views: null, accounts_engaged: null, total_interactions: null, likes: null, comments: null, shares: null, saves: null, replies: null };
    (resp.data.data || []).forEach((d) => { if (d.name in row && d.total_value) row[d.name] = Number(d.total_value.value); });
    return { columns: Object.keys(row), rows: [row] };
  } });
  dash.loader('kpi_prev', { description: 'Gli stessi totali per il periodo precedente della stessa durata.', fn: ({ answer }) => {
    const res = (answer && answer.data && answer.data.results) || [];
    const resp = res[0] && res[0].response;
    if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
    const row = { views: null, reach: null, profile_views: null, accounts_engaged: null, total_interactions: null, likes: null, comments: null, shares: null, saves: null, replies: null };
    (resp.data.data || []).forEach((d) => { if (d.name in row && d.total_value) row[d.name] = Number(d.total_value.value); });
    return { columns: Object.keys(row), rows: [row] };
  } });

  dash.loader('audience', {
    description: 'Una riga per gruppo di follower: età, genere, città e paese.',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      if (!res.length) throw new Error((answer && answer.error) || 'Instagram non ha risposto');
      const rows = [];
      res.forEach((r) => {
        const resp = r.response;
        if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || 'Instagram non ha risposto');
        (resp.data.data || []).forEach((d) => {
          ((d.total_value && d.total_value.breakdowns) || []).forEach((b) => {
            const dim = (b.dimension_keys || [])[0];
            (b.results || []).forEach((x) => rows.push({ dimensione: dim, gruppo: String((x.dimension_values || [])[0]), follower: Number(x.value) || 0 }));
          });
        });
      });
      return { columns: ['dimensione', 'gruppo', 'follower'], rows };
    }
  });

  dash.loader('online', {
    description: 'Follower online per ora (ora del Pacifico, 0–23), media dei giorni dell’ultima settimana per cui Instagram ha i dati.',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      const m = (resp.data.data || []).find((d) => d.name === 'online_followers');
      const days = ((m && m.values) || []).filter((v) => v.value && Object.keys(v.value).length);
      const sum = {};
      days.forEach((v) => Object.keys(v.value).forEach((h) => { sum[h] = (sum[h] || 0) + (Number(v.value[h]) || 0); }));
      const rows = Object.keys(sum).map((h) => ({ ora_pacifico: Number(h), follower: Math.round(sum[h] / days.length), giorni: days.length })).sort((a, b) => a.ora_pacifico - b.ora_pacifico);
      return { columns: ['ora_pacifico', 'follower', 'giorni'], rows };
    }
  });

  dash.loader('views_split', {
    description: 'Visualizzazioni degli ultimi 28 giorni divise tra follower e non follower.',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      const rows = [];
      (resp.data.data || []).forEach((d) => ((d.total_value && d.total_value.breakdowns) || []).forEach((b) => (b.results || []).forEach((x) => {
        const k = String((x.dimension_values || [])[0]);
        rows.push({ tipo: k === 'FOLLOWER' ? 'Follower' : k === 'NON_FOLLOWER' ? 'Non follower' : k, visualizzazioni: Number(x.value) || 0 });
      })));
      return { columns: ['tipo', 'visualizzazioni'], rows };
    }
  });

  dash.calc('views_split_pct', {
    title: 'Quota di visualizzazioni da follower e non follower',
    description: 'Visualizzazioni di ogni gruppo ÷ visualizzazioni totali.',
    inputs: ['views_split'],
    fn: (views_split) => {
      const tot = views_split.reduce((s, r) => s + r.visualizzazioni, 0);
      return views_split.map((r) => ({ tipo: r.tipo, visualizzazioni: r.visualizzazioni, quota: tot ? r.visualizzazioni / tot : null }));
    }
  });

  dash.calc('theme_perf', {
    title: 'Risultati medi per tema',
    description: 'Contenuti raggruppati per tema in base alle parole nel testo (kite → Kitesurf; mtb, enduro, bike → MTB; gym, allenamento, trazioni, panca, esercizi → Palestra; il resto → Viaggi e altro), poi media di ogni statistica.',
    inputs: ['reels'],
    fn: (reels) => {
      const theme = (c) => { c = String(c || '').toLowerCase(); if (/kite/.test(c)) return 'Kitesurf'; if (/mtb|enduro|bike|downhill|bici/.test(c)) return 'MTB'; if (/gym|allenament|trazion|panca|eserciz|massimale|upper body/.test(c)) return 'Palestra'; return 'Viaggi e altro'; };
      const g = {};
      reels.forEach((r) => { const t = theme(r.didascalia); (g[t] = g[t] || []).push(r); });
      const avg = (a, k) => { const v = a.map((r) => r[k]).filter((x) => x != null); return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null; };
      return Object.keys(g).map((t) => ({ tema: t, contenuti: g[t].length, visual_medie: Math.round(avg(g[t], 'visualizzazioni') || 0), raggiunti_medi: Math.round(avg(g[t], 'copertura') || 0), condivisioni_medie: avg(g[t], 'condivisioni'), tempo_medio_s: avg(g[t], 'tempo_medio_s') }))
        .sort((a, b) => b.visual_medie - a.visual_medie);
    }
  });

  dash.calc('reel_summary', {
    title: 'Riepilogo dei Reel degli ultimi 90 giorni',
    description: 'Solo i Reel pubblicati negli ultimi 90 giorni: quanti sono, medie di visualizzazioni, account raggiunti, tempo di visione e interazione ((like + commenti + condivisioni + salvataggi) ÷ raggiunti), e quello con più visualizzazioni.',
    inputs: ['reels'],
    fn: (reels) => {
      const since = Date.now() - 90 * 864e5;
      const r = reels.filter((x) => x.tipo === 'Reel' && new Date(x.data).getTime() >= since);
      if (!r.length) return [{ reel: 0, visual_medie: null, raggiunti_medi: null, tempo_medio_s: null, interazione_media: null, migliore: null, migliore_visual: null }];
      const avg = (k) => { const v = r.map((x) => x[k]).filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
      const ers = r.filter((x) => x.copertura).map((x) => ((x.like || 0) + (x.commenti || 0) + (x.condivisioni || 0) + (x.salvataggi || 0)) / x.copertura);
      const best = r.slice().sort((a, b) => (b.visualizzazioni || 0) - (a.visualizzazioni || 0))[0];
      return [{ reel: r.length, visual_medie: Math.round(avg('visualizzazioni') || 0), raggiunti_medi: Math.round(avg('copertura') || 0), tempo_medio_s: Math.round((avg('tempo_medio_s') || 0) * 10) / 10, interazione_media: ers.length ? ers.reduce((s, x) => s + x, 0) / ers.length : null, migliore: best.didascalia, migliore_visual: best.visualizzazioni }];
    }
  });

  dash.calc('kpi_change', {
    title: 'Variazione sul periodo precedente',
    description: 'Per ogni totale: (periodo scelto − periodo precedente) ÷ periodo precedente.',
    inputs: ['kpi_now', 'kpi_prev'],
    fn: (now, prev) => ['views', 'reach', 'profile_views', 'accounts_engaged', 'total_interactions', 'likes', 'comments', 'shares', 'saves', 'replies'].map((k) => {
      const a = now[0] ? now[0][k] : null, b = prev[0] ? prev[0][k] : null;
      return { metrica: k, ora: a, prima: b, variazione: (a == null || !b) ? null : (a - b) / b };
    })
  });

  dash.calc('reel_er', {
    title: 'Tasso di interazione per contenuto',
    description: '(like + commenti + condivisioni + salvataggi) ÷ account raggiunti.',
    inputs: ['reels'],
    fn: (reels) => reels.map((r) => ({ id: r.id, interazione: r.copertura ? ((r.like || 0) + (r.commenti || 0) + (r.condivisioni || 0) + (r.salvataggi || 0)) / r.copertura : null }))
  });

  dash.calc('comments_todo', {
    title: 'Commenti senza risposta',
    description: 'Quanti commenti recenti hanno stato "Da rispondere".',
    inputs: ['comments'],
    fn: (comments) => comments.filter((c) => c.stato === 'Da rispondere').length
  });

  dash.calc('online_it', {
    title: 'Follower online per ora italiana',
    description: 'Le ore di Instagram (Pacifico) spostate all’ora italiana con lo scarto attuale tra i due fusi.',
    inputs: ['online'],
    fn: (online) => {
      const now = new Date();
      const off = (tz) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).formatToParts(now).find((x) => x.type === 'hour'); return Number(p.value); };
      const shift = ((off('Europe/Rome') - off('America/Los_Angeles')) % 24 + 24) % 24;
      return online.map((r) => ({ ora: (r.ora_pacifico + shift) % 24, follower: r.follower })).sort((a, b) => a.ora - b.ora);
    }
  });

  dash.calc('best_hours', {
    title: 'Fascia migliore per pubblicare',
    description: 'Le 3 ore consecutive (ora italiana, tra le 7 e le 23) con più follower online.',
    inputs: ['online_it'],
    fn: (online_it) => {
      if (!online_it.length || !online_it.some((r) => r.follower > 0)) return [];
      const by = {}; online_it.forEach((r) => { by[r.ora] = r.follower; });
      let best = null;
      for (let h = 7; h <= 20; h++) {
        const s = (by[h] || 0) + (by[h + 1] || 0) + (by[h + 2] || 0);
        if (!best || s > best.somma) best = { inizio: h, somma: s };
      }
      return best ? [{ fascia: `${best.inizio}:00–${best.inizio + 3}:00`, inizio: best.inizio, follower_medi: Math.round(best.somma / 3) }] : [];
    }
  });

  dash.loader('follows', {
    description: 'Account che hanno iniziato o smesso di seguirti nel periodo (Instagram dà solo i totali).',
    fn: ({ answer }) => {
      const res = (answer && answer.data && answer.data.results) || [];
      const resp = res[0] && res[0].response;
      if (!resp || !resp.successful || !resp.data) throw new Error((resp && resp.error) || (answer && answer.error) || 'Instagram non ha risposto');
      const rows = [];
      (resp.data.data || []).forEach((d) => ((d.total_value && d.total_value.breakdowns) || []).forEach((b) => (b.results || []).forEach((x) => {
        const k = String((x.dimension_values || [])[0]);
        rows.push({ tipo: k === 'FOLLOWER' ? 'Nuovi follower' : k === 'NON_FOLLOWER' ? 'Smesso di seguire' : k, account: Number(x.value) || 0 });
      })));
      return { columns: ['tipo', 'account'], rows };
    }
  });

  dash.calc('follows_net', {
    title: 'Saldo follower del periodo',
    description: 'Nuovi follower − account che hanno smesso di seguirti.',
    inputs: ['follows'],
    fn: (follows) => {
      if (!follows.length) return null;
      const g = (t) => (follows.find((r) => r.tipo === t) || {}).account || 0;
      return g('Nuovi follower') - g('Smesso di seguire');
    }
  });

  dash.calc('weekly_posts', {
    title: 'Reel pubblicati a settimana',
    description: 'Contenuti pubblicati in ogni settimana (lunedì–domenica) delle ultime 10, contando gli ultimi 12 contenuti e i Reel segnati come pubblicati nella lista dei programmati.',
    inputs: ['reels', 'scheduled'],
    fn: (reels, scheduled) => {
      const monday = (d) => { const x = new Date(d); const day = (x.getUTCDay() + 6) % 7; x.setUTCHours(0, 0, 0, 0); x.setUTCDate(x.getUTCDate() - day); return x.getTime(); };
      const now = monday(Date.now());
      const weeks = [];
      for (let i = 9; i >= 0; i--) weeks.push({ settimana: new Date(now - i * 7 * 864e5).toISOString().slice(0, 10), reel: 0 });
      const seen = new Set();
      const add = (iso, key) => { if (!iso || seen.has(key)) return; seen.add(key); const w = new Date(monday(iso)).toISOString().slice(0, 10); const row = weeks.find((x) => x.settimana === w); if (row) row.reel += 1; };
      reels.forEach((r) => add(r.data, r.link || r.id));
      scheduled.filter((s) => s.stato === 'Pubblicato').forEach((s) => add(s.quando, s.link || s.id));
      return weeks;
    }
  });

  dash.calc('goal_progress', {
    title: 'Avanzamento obiettivi',
    description: 'Follower attuali rispetto all’obiettivo e follower da guadagnare a settimana fino alla data; Reel di questa settimana (pubblicati + programmati) rispetto ai Reel a settimana; visualizzazioni medie dei Reel degli ultimi 90 giorni rispetto all’obiettivo.',
    inputs: ['goals', 'profile', 'weekly_posts', 'scheduled', 'reel_summary'],
    fn: (goals, profile, weekly_posts, scheduled, reel_summary) => {
      const g = goals[0] || {};
      const fol = profile[0] ? profile[0].follower : null;
      const weeksLeft = g.data_obiettivo ? Math.max(1, (new Date(g.data_obiettivo + 'T23:59:00Z') - Date.now()) / (7 * 864e5)) : null;
      const thisWeek = weekly_posts.length ? weekly_posts[weekly_posts.length - 1] : null;
      const mon = thisWeek ? new Date(thisWeek.settimana + 'T00:00:00Z').getTime() : 0;
      const plannedThisWeek = scheduled.filter((s) => s.stato === 'Programmato' && new Date(s.quando).getTime() >= mon && new Date(s.quando).getTime() < mon + 7 * 864e5).length;
      const views = reel_summary[0] ? reel_summary[0].visual_medie : null;
      return [
        { obiettivo: 'Follower', attuale: fol, target: g.follower_obiettivo || null, extra: (fol != null && g.follower_obiettivo && weeksLeft) ? Math.ceil((g.follower_obiettivo - fol) / weeksLeft) : null, scadenza: g.data_obiettivo || null },
        { obiettivo: 'Reel questa settimana', attuale: (thisWeek ? thisWeek.reel : 0) + plannedThisWeek, target: g.reel_settimana || null, extra: plannedThisWeek, scadenza: null },
        { obiettivo: 'Visualizzazioni medie per Reel', attuale: views, target: g.visual_obiettivo || null, extra: null, scadenza: null }
      ];
    }
  });

  dash.calc('media_kit', {
    title: 'Numeri per le aziende',
    description: 'Follower; visualizzazioni medie dei Reel degli ultimi 90 giorni; account raggiunti nel periodo scelto; quota di follower tra 18 e 34 anni; quota di follower in città del Lazio (Roma e dintorni) sul totale delle città elencate da Instagram.',
    inputs: ['profile', 'reel_summary', 'kpi_now', 'audience'],
    fn: (profile, reel_summary, kpi_now, audience) => {
      const age = audience.filter((r) => r.dimensione === 'age');
      const ageTot = age.reduce((s, r) => s + r.follower, 0);
      const young = age.filter((r) => r.gruppo === '18-24' || r.gruppo === '25-34').reduce((s, r) => s + r.follower, 0);
      const city = audience.filter((r) => r.dimensione === 'city');
      const cityTot = city.reduce((s, r) => s + r.follower, 0);
      const local = city.filter((r) => /, Lazio$/.test(r.gruppo)).reduce((s, r) => s + r.follower, 0);
      return [{
        follower: profile[0] ? profile[0].follower : null,
        visual_medie: reel_summary[0] ? reel_summary[0].visual_medie : null,
        raggiunti_28: kpi_now[0] ? kpi_now[0].reach : null,
        quota_18_34: ageTot ? young / ageTot : null,
        quota_locali: cityTot ? local / cityTot : null
      }];
    }
  });

  dash.calc('collab_ready', {
    title: 'Pronto per le collaborazioni',
    description: 'Tre traguardi: Reel a settimana (obiettivo) raggiunti in ciascuna delle ultime 4 settimane complete; visualizzazioni medie degli ultimi 6 Reel almeno 2.000; commenti medi degli ultimi 6 Reel almeno 3.',
    inputs: ['weekly_posts', 'goals', 'reels'],
    fn: (weekly_posts, goals, reels) => {
      const target = (goals[0] && goals[0].reel_settimana) || 3;
      const last4 = weekly_posts.slice(-5, -1);
      const okWeeks = last4.filter((w) => w.reel >= target).length;
      let streak = 0; for (let i = last4.length - 1; i >= 0 && last4[i].reel >= target; i--) streak++;
      const last6 = reels.filter((r) => r.tipo === 'Reel').sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 6);
      const avg = (k) => last6.length ? last6.reduce((s, r) => s + (r[k] || 0), 0) / last6.length : null;
      const views = avg('visualizzazioni'), comm = avg('commenti');
      return [
        { traguardo: `${target} Reel a settimana per 4 settimane di fila`, valore: `${streak} su 4 settimane`, ok: streak >= 4 },
        { traguardo: 'Visualizzazioni medie degli ultimi 6 Reel: almeno 2.000', valore: views == null ? '—' : Math.round(views).toLocaleString('it-IT'), ok: views != null && views >= 2000 },
        { traguardo: 'Commenti medi degli ultimi 6 Reel: almeno 3', valore: comm == null ? '—' : (Math.round(comm * 10) / 10).toLocaleString('it-IT'), ok: comm != null && comm >= 3 }
      ];
    }
  });
