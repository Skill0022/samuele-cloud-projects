
  // Periodo scelto (7/14/28 giorni): imposta le date delle statistiche
  window.igSetPeriod = function (n) {
    const day = 864e5, now = Date.now();
    const f = (t) => new Date(t).toISOString().slice(0, 10);
    window.igDays = n;
    dash.setParams({ until: f(now), since: f(now - n * day), puntil: f(now - n * day), psince: f(now - 2 * n * day), osince: f(now - 8 * day) });
  };
  igSetPeriod(28);
  document.querySelectorAll('#period').forEach((sel) => {
    sel.addEventListener('change', () => { igSetPeriod(Number(sel.value) || 28); });
  });

  // Schede
  window.igShowTab = function (name) {
    const ok = !!document.getElementById(name);
    if (!ok) name = 'panoramica';
    document.querySelectorAll('[data-section]').forEach((s) => { s.hidden = s.id !== name; });
    document.querySelectorAll('.ig-tab').forEach((b) => { b.setAttribute('aria-selected', b.dataset.tab === name ? 'true' : 'false'); });
    dash.setLink(name);
  };
  document.querySelectorAll('.ig-tab').forEach((b) => b.addEventListener('click', () => igShowTab(b.dataset.tab)));
  if (location.hash) {
    const want = location.hash.slice(1);
    const sec = document.getElementById(want) && document.getElementById(want).closest('[data-section]');
    if (sec) igShowTab(sec.id);
  }

  window.igFmt = new Intl.NumberFormat('it-IT');
  window.igPct = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 1 });
  window.igDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });
  window.igDateY = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });

  window.igTip = function (box) {
    let tip = box.querySelector('.ig-tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'ig-tip'; tip.hidden = true; box.appendChild(tip); }
    return {
      show(ev, text) {
        tip.textContent = text; tip.hidden = false;
        const r = box.getBoundingClientRect();
        let x = ev.clientX - r.left + 12, y = ev.clientY - r.top - 10;
        if (x + tip.offsetWidth > box.clientWidth) x = Math.max(0, ev.clientX - r.left - tip.offsetWidth - 12);
        tip.style.left = x + 'px'; tip.style.top = Math.max(0, y) + 'px';
      },
      hide() { tip.hidden = true; }
    };
  };

  window.igFail = function (el, msg) {
    el.replaceChildren();
    const p = document.createElement('p'); p.className = 'ig-fail'; p.textContent = msg; el.appendChild(p);
  };

  // Barre orizzontali riutilizzabili: rows [{label, value, tip}]
  window.igHBars = function (el, rows, opts) {
    opts = opts || {};
    el.replaceChildren();
    const W = el.clientWidth || 300, bh = 22, gap = 6;
    const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', opts.label || '');
    const measure = svg.append('text').style('font-size', 'var(--cds-font-size-caption)');
    let lw = 0;
    rows.forEach((r) => { measure.text(r.label); lw = Math.max(lw, measure.node().getComputedTextLength()); });
    measure.remove();
    lw = Math.min(lw + 8, W * 0.45);
    const vw = 48;
    const H = rows.length * (bh + gap);
    svg.attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    const max = d3.max(rows, (r) => r.value) || 1;
    const x = d3.scaleLinear().domain([0, max]).range([0, Math.max(10, W - lw - vw)]);
    const tip = igTip(el);
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * (bh + gap)})`);
    g.append('text').attr('x', lw - 8).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
      .text((d) => d.label).each(function (d) {
        let t = d.label; const self = d3.select(this);
        while (this.getComputedTextLength() > lw - 7 && t.length > 4) { t = t.slice(0, -2); self.text(t + '…'); }
      });
    g.append('rect').attr('x', lw).attr('height', bh).attr('rx', 3).attr('width', (d) => Math.max(1, x(d.value)))
      .style('fill', (d) => d.highlight ? dash.colors[1] || dash.colors[0] : dash.colors[0])
      .on('mousemove', (ev, d) => tip.show(ev, d.tip || `${d.label}: ${igFmt.format(d.value)}`))
      .on('mouseleave', () => tip.hide());
    g.append('text').attr('x', (d) => lw + x(d.value) + 6).attr('y', bh / 2).attr('dy', '0.35em')
      .text((d) => opts.fmt ? opts.fmt(d.value) : igFmt.format(d.value));
  };
