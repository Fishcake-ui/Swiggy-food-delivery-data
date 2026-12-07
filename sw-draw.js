(function () {
  const { C, inr, int, pct, fmts, monthLab, tip, measure, notReady, legend } = PP;
  

  function pickRow(el, rows) {
    if (el.dataset.row != null) return rows[+el.dataset.row];
    if (el.dataset.where) { const conds = el.dataset.where.split('&').map((c) => c.split('=').map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } })); return rows.find((r) => conds.every(([k, v]) => String(r[k]) === v)); }
    return rows[0];
  }
  dash.draw('kv', (el) => {
    const d = dash.data(el.dataset.source);
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return; }
    el.classList.remove('dash-skeleton');
    if (d.status !== 'ok' || d.data == null) { el.textContent = '—'; return; }
    let v = d.data;
    if (el.dataset.field) { const row = Array.isArray(v) ? pickRow(el, v) : v; v = row ? row[el.dataset.field] : null; }
    el.textContent = (fmts[el.dataset.fmt] || fmts.raw)(v);
  });
  dash.draw('scope', (el) => { const p = dash.params(); el.textContent = 'Orders in view: ' + (p.city || 'all cities') + ' \u00B7 ' + (p.cat || 'all food categories') + ' \u00B7 ' + (p.daytype || 'all days'); });

  function svgFor(el, H, aria) { const W = Math.max(260, el.clientWidth); return { W, svg: d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', aria) }; }
  function yAxis(svg, y, ticks, x0, x1, fmt) { ticks.forEach((t) => { svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', y(t)).attr('y2', y(t)).style('stroke', C.grid); svg.append('text').attr('x', x0 - 8).attr('y', y(t)).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(fmt(t)); }); }

  function vbar(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const H = o.height || 240;
    const { W, svg } = svgFor(el, H, o.aria);
    const y0 = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r[o.key]) || 1) * 1.12]).nice(4);
    const m = { l: measure(svg, y0.ticks(4).map(o.fmt || inr)) + 12, r: 8, t: o.ref != null ? 30 : 16, b: 24 };
    const x = d3.scaleBand().domain(rows.map((r) => r[o.label])).range([m.l, W - m.r]).padding(0.28);
    const y = y0.range([H - m.b, m.t]);
    yAxis(svg, y, y0.ticks(4), m.l, W - m.r, o.fmt || inr);
    if (o.ref != null) { svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(o.ref)).attr('y2', y(o.ref)).style('stroke', C.ink).style('stroke-dasharray', '4 3'); svg.append('text').attr('class', 'note').attr('x', W - m.r).attr('y', 10).attr('text-anchor', 'end').text('Dashed line: ' + o.refLabel); }
    rows.forEach((r) => {
      svg.append('rect').attr('x', x(r[o.label])).attr('y', y(r[o.key])).attr('width', x.bandwidth()).attr('height', Math.max(1, y(0) - y(r[o.key]))).style('fill', o.color ? o.color(r) : C.navy)
        .on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      const lab = o.top ? o.top(r) : null;
      if (lab && x.bandwidth() > 22) svg.append('text').attr('class', 'v').attr('x', x(r[o.label]) + x.bandwidth() / 2).attr('y', y(r[o.key]) - 5).attr('text-anchor', 'middle').text(lab);
      svg.append('text').attr('x', x(r[o.label]) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text(r[o.label]);
    });
  }

  function hbar(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const W = Math.max(260, el.clientWidth); const rowH = 22;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 4).attr('role', 'img').attr('aria-label', o.aria);
    const lw = Math.min(measure(svg, rows.map((r) => String(r[o.label]))) + 12, W * 0.4);
    const vw = measure(svg, rows.map((r) => o.valText(r)), 'v') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r[o.key]) || 1]).range([0, Math.max(40, W - lw - vw)]);
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', 'translate(0,' + (i * rowH + 2) + ')');
      const dim = o.dim && o.dim(r);
      g.append('text').attr('class', o.hl && o.hl(r) ? 'hl' : '').attr('x', lw - 8).attr('y', 8).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[o.label]);
      const w = Math.max(1, x(r[o.key]));
      g.append('rect').attr('x', lw).attr('y', 1).attr('width', w).attr('height', 14).style('fill', o.color ? o.color(r) : C.navy).style('opacity', dim ? 0.3 : 1).on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      g.append('text').attr('class', 'v').attr('x', lw + w + 5).attr('y', 8).attr('dominant-baseline', 'middle').text(o.valText(r));
    });
  }

  const { inr2, dec4 } = PP;
  /* generic heat map */
  function heat(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    const H = o.height || 300; const { W, svg } = svgFor(el, H, o.aria);
    const xs = o.xDomain, ys = o.yDomain;
    const lw = o.yLab ? measure(svg, ys.map(o.yLab)) + 12 : 40;
    const m = { l: lw, r: 10, t: o.top || 8, b: 38 };
    const x = d3.scaleBand().domain(xs).range([m.l, W - m.r]).padding(0.05);
    const y = d3.scaleBand().domain(ys).range([H - m.b, m.t]).padding(0.05);
    const col = d3.scaleSequential(d3.interpolateRgb('#EEF4F3', C.navy)).domain([0, d3.max(rows, o.val) || 1]);
    rows.forEach((r) => {
      svg.append('rect').attr('x', x(o.xOf(r))).attr('y', y(o.yOf(r))).attr('width', x.bandwidth()).attr('height', y.bandwidth()).style('fill', col(o.val(r))).on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      if (o.cellText && x.bandwidth() > 34 && y.bandwidth() > 13) svg.append('text').attr('x', x(o.xOf(r)) + x.bandwidth() / 2).attr('y', y(o.yOf(r)) + y.bandwidth() / 2).attr('text-anchor', 'middle').attr('dominant-baseline', 'middle').style('fill', o.val(r) > (d3.max(rows, o.val) * 0.55) ? '#fff' : C.ink).style('font-size', '10px').text(o.cellText(r));
    });
    xs.forEach((v, i) => { if (!o.xEvery || i % o.xEvery === 0) svg.append('text').attr('x', x(v) + x.bandwidth() / 2).attr('y', H - 22).attr('text-anchor', 'middle').text(o.xLab ? o.xLab(v) : v); });
    ys.forEach((v, i) => { if (!o.yEvery || i % o.yEvery === 0) svg.append('text').attr('x', m.l - 6).attr('y', y(v) + y.bandwidth() / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(o.yLab ? o.yLab(v) : v); });
    if (o.xTitle) svg.append('text').attr('class', 'note').attr('x', (m.l + W) / 2).attr('y', H - 4).attr('text-anchor', 'middle').text(o.xTitle);
  }
  /* forest plot of means with 95% CI */
  function forest(el, rows, labelKey, aria, overall, fmtF) {
    const F = fmtF || PP.inr2;
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const rowH = 24;
    const W = Math.max(260, el.clientWidth);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 34).attr('role', 'img').attr('aria-label', aria);
    const lw = Math.min(measure(svg, rows.map((r) => r[labelKey])) + 12, W * 0.42);
    const vw = measure(svg, [F(999.99)]) + 12;
    const lo = d3.min(rows, (r) => r.ci_low), hi = d3.max(rows, (r) => r.ci_high);
    const pad = (hi - lo) * 0.35 || Math.abs(hi) * 0.02 || 1; const x = d3.scaleLinear().domain([lo - pad, hi + pad]).range([lw, W - vw]).nice();
    const H = rows.length * rowH + 34;
    x.ticks(5).forEach((t) => { svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', 4).attr('y2', H - 22).style('stroke', C.grid); svg.append('text').attr('x', x(t)).attr('y', H - 6).attr('text-anchor', 'middle').text(F(t)); });
    if (overall != null) { svg.append('line').attr('x1', x(overall)).attr('x2', x(overall)).attr('y1', 4).attr('y2', H - 22).style('stroke', C.terra).style('stroke-dasharray', '4 3').style('stroke-width', 1.5); }
    rows.forEach((r, i) => {
      const cy = 10 + i * rowH + rowH / 2;
      const off = overall != null && (r.ci_high < overall || r.ci_low > overall);
      const g = svg.append('g').on('mousemove', (ev) => T.show([[r[labelKey], ''], ['Average', F(r.avg)], ['95% CI', F(r.ci_low) + ' to ' + F(r.ci_high)], ['Records', int(r.records)], ['Vs overall mean', off ? (r.avg > overall ? 'Above' : 'Below') : 'Not different']], ev)).on('mouseleave', T.hide);
      g.append('rect').attr('x', 0).attr('y', cy - rowH / 2).attr('width', W).attr('height', rowH).style('fill', 'transparent');
      g.append('text').attr('x', lw - 8).attr('y', cy).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[labelKey]);
      g.append('line').attr('x1', x(r.ci_low)).attr('x2', x(r.ci_high)).attr('y1', cy).attr('y2', cy).style('stroke', off ? C.terra : C.navy).style('stroke-width', 3).style('stroke-linecap', 'round').style('opacity', 0.7);
      g.append('circle').attr('cx', x(r.avg)).attr('cy', cy).attr('r', 5).style('fill', off ? C.terra : C.navy);
      g.append('text').attr('class', 'v').attr('x', W - 4).attr('y', cy).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(F(r.avg));
    });
  }
  /* tables */
  function td(text, cls) { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = text; return c; }
  function emptyBody(tb, d, cols) { if (d.status === 'ok') return false; const tr = document.createElement('tr'); const c = td(d.status === 'loading' ? 'Loading…' : 'This table failed to load.'); c.colSpan = cols; tr.append(c); tb.replaceChildren(tr); return true; }

  const one = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(1));

  /* generic stacked horizontal bar (counts or %) */
  function stack(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    legend(el, o.keys.map((k) => ({ name: k.name, color: k.color })));
    const W = Math.max(260, el.clientWidth), rowH = o.rowH || 26;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 4).attr('role', 'img').attr('aria-label', o.aria);
    const lw = Math.min(measure(svg, rows.map((r) => String(r[o.label]))) + 12, W * 0.4);
    const vw = o.total ? measure(svg, rows.map((r) => o.total(r)), 'v') + 10 : 6;
    const max = o.pct ? 100 : d3.max(rows, (r) => d3.sum(o.keys, (k) => r[k.key])) || 1;
    const x = d3.scaleLinear().domain([0, max]).range([0, Math.max(40, W - lw - vw)]);
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', 'translate(0,' + (i * rowH + 2) + ')');
      g.append('text').attr('x', lw - 8).attr('y', (rowH - 6) / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[o.label]);
      let x0 = 0; const tot = d3.sum(o.keys, (k) => r[k.key]);
      o.keys.forEach((k) => {
        const v = o.pct ? (tot ? (r[k.key] / tot) * 100 : 0) : r[k.key]; const w = x(v);
        g.append('rect').attr('x', lw + x0).attr('y', 1).attr('width', Math.max(0, w)).attr('height', rowH - 8).style('fill', k.color)
          .on('mousemove', (ev) => T.show([[r[o.label], ''], ...o.keys.map((kk) => [kk.name, int(r[kk.key]) + (tot ? '  (' + PP.pct((r[kk.key] / tot) * 100) + ')' : '')])], ev)).on('mouseleave', T.hide);
        if (w > 34) g.append('text').attr('x', lw + x0 + w / 2).attr('y', (rowH - 6) / 2).attr('text-anchor', 'middle').attr('dominant-baseline', 'middle').style('fill', '#fff').style('font-size', '10.5px').text(o.pct ? Math.round(v) + '%' : int(v));
        x0 += w;
      });
      if (o.total) g.append('text').attr('class', 'v').attr('x', lw + x0 + 5).attr('y', (rowH - 6) / 2).attr('dominant-baseline', 'middle').text(o.total(r));
    });
  }


  const two = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(2));

  /* 1. order and customer patterns */
  dash.draw('ch_value_hist', (el) => { const d = dash.data('value_hist'); if (notReady(el, d)) return; vbar(el, d.data.map((r) => ({ ...r, lab: r.from % 500 === 0 ? '₹' + r.from : '​' + r.from })), { label: 'lab', key: 'orders', fmt: int, aria: 'Distribution of order values', color: () => C.navy, tip: (r) => [['₹' + r.from + ' to ₹' + r.to, ''], ['Orders', int(r.orders)]] }); el.querySelectorAll('svg text').forEach((t) => { if (/^​/.test(t.textContent)) t.textContent = ''; }); });
  dash.draw('ch_cat', (el) => { const d = dash.data('by_cat'); if (notReady(el, d)) return; hbar(el, d.data, { label: 'category', key: 'orders', aria: 'Orders by food category', dim: (r) => { const c = dash.params().cat; return c && r.category !== c; }, valText: (r) => int(r.orders) + '  ·  ' + PP.pct(r.share_pct), tip: (r) => [[r.category, ''], ['Orders', int(r.orders)], ['Share', PP.pct(r.share_pct)], ['Avg order', inr2(r.avg_value)], ['Avg rating', two(r.avg)]] }); });
  dash.draw('ch_rest', (el) => { const d = dash.data('top_rest'); if (notReady(el, d)) return; hbar(el, d.data.slice(0, 10), { label: 'restaurant', key: 'orders', aria: 'Top 10 restaurants by orders', color: () => C.terra, valText: (r) => int(r.orders) + '  ·  ' + r.category, tip: (r) => [[r.restaurant, ''], ['Category', r.category], ['Orders', int(r.orders)], ['Delivered revenue', inr(r.revenue)], ['Avg rating', two(r.avg_rating)]] }); });
  dash.draw('ch_city_orders', (el) => { const d = dash.data('by_city'); if (notReady(el, d)) return; hbar(el, d.data, { label: 'city', key: 'orders', aria: 'Orders by city', dim: (r) => { const c = dash.params().city; return c && r.city !== c; }, valText: (r) => int(r.orders) + '  ·  ' + PP.pct(r.share_pct), tip: (r) => [[r.city, ''], ['Orders', int(r.orders)], ['Share', PP.pct(r.share_pct)]] }); });
  dash.draw('ch_rating_hist', (el) => { const d = dash.data('rating_hist'); if (notReady(el, d)) return; vbar(el, d.data, { label: 'label', key: 'orders', fmt: int, aria: 'Distribution of customer ratings', color: (r) => (r.low ? C.terra : C.sage), top: (r) => int(r.orders), tip: (r) => [['Rating ' + r.label, ''], ['Orders', int(r.orders)]] }); });
  dash.draw('ch_pay', (el) => { const d = dash.data('mix'); if (notReady(el, d)) return; hbar(el, d.data.filter((r) => r.kind === 'Payment'), { label: 'name', key: 'orders', aria: 'Orders by payment method', valText: (r) => int(r.orders) + '  ·  ' + PP.pct(r.share_pct), tip: (r) => [[r.name, ''], ['Orders', int(r.orders)], ['Share', PP.pct(r.share_pct)]] }); });
  dash.draw('ch_status', (el) => { const d = dash.data('mix'); if (notReady(el, d)) return; hbar(el, d.data.filter((r) => r.kind === 'Status'), { label: 'name', key: 'orders', aria: 'Orders by status', color: (r) => (r.name === 'Delivered' ? C.sage : C.terra), valText: (r) => int(r.orders) + '  ·  ' + PP.pct(r.share_pct), tip: (r) => [[r.name, ''], ['Orders', int(r.orders)], ['Share', PP.pct(r.share_pct)]] }); });

  /* 2. relationships */
  function line(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const H = o.height || 240; const { W, svg } = svgFor(el, H, o.aria);
    const y0 = d3.scaleLinear().domain(o.domain || [0, (d3.max(rows, (r) => r[o.key]) || 1) * 1.15]).nice(4);
    const m = { l: measure(svg, y0.ticks(4).map(o.fmt)) + 12, r: 10, t: 12, b: 36 };
    const x = d3.scalePoint().domain(rows.map((r) => r[o.label])).range([m.l, W - m.r]).padding(0.4);
    const y = y0.range([H - m.b, m.t]);
    yAxis(svg, y, y0.ticks(4), m.l, W - m.r, o.fmt);
    rows.forEach((r) => svg.append('text').attr('x', x(r[o.label])).attr('y', H - 20).attr('text-anchor', 'middle').text(r[o.label]));
    if (o.xTitle) svg.append('text').attr('class', 'note').attr('x', (m.l + W) / 2).attr('y', H - 4).attr('text-anchor', 'middle').text(o.xTitle);
    svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r[o.label])).y((r) => y(r[o.key]))).style('fill', 'none').style('stroke', o.color || C.navy).style('stroke-width', 2.2);
    rows.forEach((r) => { svg.append('circle').attr('cx', x(r[o.label])).attr('cy', y(r[o.key])).attr('r', 4.5).style('fill', o.color || C.navy).on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide); if (x.step() > 34) svg.append('text').attr('class', 'v').attr('x', x(r[o.label])).attr('y', y(r[o.key]) - 9).attr('text-anchor', 'middle').text(o.lab ? o.lab(r) : o.fmt(r[o.key])); });
  }
  dash.draw('ch_value_dt', (el) => { const d = dash.data('value_deciles'); if (notReady(el, d)) return; line(el, d.data, { label: 'group', key: 'avg_dtime', fmt: (v) => Math.round(v) + ' min', lab: (r) => one(r.avg_dtime), aria: 'Average delivery time by order value decile', xTitle: 'Order value decile, cheapest to most expensive →', tip: (r) => [[r.group, ''], ['Order value', inr2(r.from) + ' to ' + inr2(r.to)], ['Avg delivery', one(r.avg_dtime) + ' min'], ['Orders', int(r.orders)]] }); });
  dash.draw('ch_km_dt', (el) => { const d = dash.data('by_kband'); if (notReady(el, d)) return; line(el, d.data.filter((r) => r.orders), { label: 'band', key: 'avg_dtime', fmt: (v) => Math.round(v) + ' min', lab: (r) => one(r.avg_dtime), color: C.terra, aria: 'Average delivery time by distance', xTitle: 'Distance from restaurant →', tip: (r) => [[r.band, ''], ['Avg delivery', one(r.avg_dtime) + ' min'], ['Avg rating', two(r.avg_rating)], ['Orders', int(r.orders)]] }); });
  dash.draw('ch_dband_rating', (el) => { const d = dash.data('by_dband'); if (notReady(el, d)) return; vbar(el, d.data, { label: 'band', key: 'low_pct', fmt: (v) => Math.round(v) + '%', aria: 'Share of low ratings by delivery time', color: (r, i) => C.terra, top: (r) => PP.pct(r.low_pct) + '  ·  avg ' + two(r.avg), tip: (r) => [[r.band, ''], ['Ratings of 3.5 or below', PP.pct(r.low_pct)], ['95% CI', PP.pct(r.low_ci_low) + ' to ' + PP.pct(r.low_ci_high)], ['Average rating', two(r.avg)], ['Orders', int(r.records)]] }); });
  dash.draw('ch_city_value', (el) => { const d = dash.data('by_city'), k = dash.data('kpi'); if (notReady(el, d)) return; forest(el, [...d.data].sort((a, b) => b.avg_value - a.avg_value).map((r) => ({ city: r.city, avg: r.avg_value, ci_low: r.value_low, ci_high: r.value_high, records: r.orders })), 'city', 'Average order value by city with 95% confidence intervals', k.status === 'ok' ? k.data[0].aov : null, (v) => '₹' + Math.round(v)); });
  dash.draw('ch_cat_rating', (el) => { const d = dash.data('by_cat'), k = dash.data('kpi'); if (notReady(el, d)) return; forest(el, [...d.data].sort((a, b) => b.avg - a.avg), 'category', 'Average rating by food category with 95% confidence intervals', k.status === 'ok' ? k.data[0].avg_rating : null, (v) => (+v).toFixed(2)); });

  /* 3. group comparison */
  dash.draw('ch_city_cat', (el) => { const d = dash.data('city_cat'); if (notReady(el, d)) return; const cities = [...new Set(d.data.map((r) => r.city))].sort().reverse(), cats = [...new Set(d.data.map((r) => r.category))].sort(); const mn = d3.min(d.data, (r) => r.avg_value); heat(el, d.data.map((r) => ({ ...r, lift: r.avg_value - mn })), { aria: 'Average order value by city and food category', height: 40 + cities.length * 24, xDomain: cats, yDomain: cities, xOf: (r) => r.category, yOf: (r) => r.city, val: (r) => r.lift, xLab: (v) => v.replace('North Indian', 'N. Indian').replace('South Indian', 'S. Indian').replace('Street Food', 'Street').replace('Continental', 'Contin.'), yLab: (v) => v, cellText: (r) => Math.round(r.avg_value), tip: (r) => [[r.city + ' · ' + r.category, ''], ['Avg order value', inr2(r.avg_value)], ['Avg rating', two(r.avg_rating)], ['Orders', int(r.orders)]] }); });
  dash.draw('ch_city_dt', (el) => { const d = dash.data('by_city'), k = dash.data('kpi'); if (notReady(el, d)) return; forest(el, [...d.data].sort((a, b) => b.avg_dtime - a.avg_dtime).map((r) => ({ city: r.city, avg: r.avg_dtime, ci_low: r.dtime_low, ci_high: r.dtime_high, records: r.orders })), 'city', 'Average delivery time by city with 95% confidence intervals', k.status === 'ok' ? k.data[0].avg_dtime : null, (v) => (+v).toFixed(1) + ' min'); });
  dash.draw('ch_city_rating', (el) => { const d = dash.data('by_city'), k = dash.data('kpi'); if (notReady(el, d)) return; forest(el, [...d.data].sort((a, b) => b.avg_rating - a.avg_rating).map((r) => ({ city: r.city, avg: r.avg_rating, ci_low: r.rating_low, ci_high: r.rating_high, records: r.orders })), 'city', 'Average rating by city with 95% confidence intervals', k.status === 'ok' ? k.data[0].avg_rating : null, (v) => (+v).toFixed(2)); });
  dash.draw('tb_ontime', (tb) => { const d = dash.data('by_city'); if (emptyBody(tb, d, 5)) return; tb.replaceChildren(...[...d.data].sort((a, b) => a.ontime_pct - b.ontime_pct).map((r) => { const tr = document.createElement('tr'); tr.append(td(r.city), td(int(r.orders), 'n'), td(one(r.avg_dtime) + ' min', 'n'), td(two(r.avg_km) + ' km', 'n'), td(PP.pct(r.ontime_pct), 'n')); return tr; })); });
  dash.draw('tb_best', (tb) => { const d = dash.data('best_rest'); if (emptyBody(tb, d, 6)) return; tb.replaceChildren(...d.data.map((r) => { const tr = document.createElement('tr'); tr.append(td(r.city), td(r.restaurant), td(r.category), td(int(r.orders), 'n'), td(two(r.raw_rating), 'n'), td(two(r.score), 'n')); return tr; })); });

  /* 4. trends */
  dash.draw('ch_day', (el) => { const d = dash.data('by_day'); if (notReady(el, d)) return; const mx = d3.max(d.data, (r) => r.orders); vbar(el, d.data, { label: 'day', key: 'orders', fmt: int, aria: 'Orders by day of week', color: (r) => (r.orders === mx ? C.terra : C.navy), top: (r) => int(r.orders), tip: (r) => [[r.day, ''], ['Orders', int(r.orders)]] }); });
  dash.draw('ch_hour', (el) => { const d = dash.data('by_hour'); if (notReady(el, d)) return; vbar(el, d.data, { label: 'hour', key: 'orders', fmt: int, aria: 'Orders by hour of day', color: (r) => (+r.hour >= 18 && +r.hour <= 21 ? C.terra : C.navy), top: (r) => int(r.orders), tip: (r) => [[r.hour + ':00 to ' + r.hour + ':59', ''], ['Orders', int(r.orders)], ['Avg delivery', one(r.avg_dtime) + ' min']] }); });
  dash.draw('ch_month', (el) => { const d = dash.data('by_month'); if (notReady(el, d)) return; line(el, d.data, { label: 'month', key: 'orders', fmt: int, aria: 'Orders by month in 2025', domain: [0, (d3.max(d.data, (r) => r.orders) || 1) * 1.2], tip: (r) => [[r.month + ' 2025', ''], ['Orders', int(r.orders)]] }); });
  dash.draw('ch_cat_slot', (el) => { const d = dash.data('cat_slot'); if (notReady(el, d)) return; const slots = SW.SLOTS.filter((s) => d.data.some((r) => r.slot === s)); const cats = [...new Set(d.data.map((r) => r.category))].sort((a, b) => d3.sum(d.data.filter((r) => r.category === a), (r) => r.orders) - d3.sum(d.data.filter((r) => r.category === b), (r) => r.orders)); heat(el, d.data, { aria: 'Share of orders by food category in each time slot', height: 40 + cats.length * 24, xDomain: slots, yDomain: cats, xOf: (r) => r.slot, yOf: (r) => r.category, val: (r) => r.share_pct, xLab: (v) => v.replace(/ \(.*\)/, ''), yLab: (v) => v, cellText: (r) => r.share_pct.toFixed(1) + '%', tip: (r) => [[r.category + ' · ' + r.slot, ''], ['Share of slot orders', PP.pct(r.share_pct)], ['Orders', int(r.orders)]] }); });
  dash.draw('tb_tests', (tb) => {
    const d = dash.data('stats'); if (emptyBody(tb, d, 5)) return;
    tb.replaceChildren(...d.data.map((r) => { const tr = document.createElement('tr'); const v = td(r.verdict); v.className = 'pp-verdict'; tr.append(td(r.group), td(r.statistic), td(r.value == null ? '—' : Math.abs(r.value) >= 100 ? int(r.value) : PP.dec3(r.value), 'n'), td(PP.pval(r.p_value), 'n'), v); return tr; }));
  });

  document.querySelectorAll('[data-param]').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ [sel.dataset.param]: sel.value || null })));
  document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => dash.resetParams()));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => { const t = document.getElementById(b.dataset.goto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  dash.onData(() => { const p = dash.params(); document.querySelectorAll('[data-param]').forEach((sel) => { if (document.activeElement !== sel) sel.value = p[sel.dataset.param] || ''; }); });
})();
