window.PP = (function () {
  const C = { navy: '#33415C', terra: '#E07A1F', sage: '#2E8B57', ochre: '#C49A2C', slate: '#7A8794', ink: '#1D1D1F', mut: '#7A7568', rule: '#D9D2C1', grid: '#E7E0CF' };
  const inr = (v) => {
    if (v == null || isNaN(v)) return '—';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' Cr';
    if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2) + ' L';
    return s + '₹' + Math.round(a).toLocaleString('en-IN');
  };
  const int = (v) => (v == null || isNaN(v) ? '—' : Math.round(v).toLocaleString('en-IN'));
  const pct = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(1) + '%');
  const chg = (v) => (v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%');
  const dec3 = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(3));
  const dec2 = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(2));
  const pval = (v) => (v == null || isNaN(v) ? '—' : v < 0.001 ? '< 0.001' : (+v).toFixed(3));
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const inr2 = (v) => (v == null || isNaN(v) ? '\u2014' : '\u20B9' + (+v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const dec4 = (v) => (v == null || isNaN(v) ? '\u2014' : (+v).toFixed(4));
  const fmts = { inr, inr2, int, pct, chg, dec3, dec2, dec4, pval, raw: (v) => (v == null ? '—' : String(v)) };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLab = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4);
  const scope = (o, p, skip) => (skip === 'year' || !p.year || o.year === String(p.year)) && (skip === 'cat' || !p.category || o.cat === p.category) && (skip === 'region' || !p.region || o.region === p.region);
  function group(rows, keyFn) {
    const m = new Map();
    rows.forEach((o) => { const k = keyFn(o); let g = m.get(k); if (!g) { g = { name: k, sales: 0, profit: 0, orders: 0, disc: 0 }; m.set(k, g); } g.sales += o.sales; g.profit += o.profit; g.orders += 1; g.disc += o.disc; });
    const tot = [...m.values()].reduce((s, g) => s + g.sales, 0);
    return [...m.values()].map((g) => ({ name: g.name, sales: g.sales, profit: r2(g.profit), orders: g.orders, margin_pct: g.sales ? r2((g.profit / g.sales) * 100) : 0, share_pct: tot ? r1((g.sales / tot) * 100) : 0 })).sort((a, b) => b.sales - a.sales);
  }
  function quadrants(rows) {
    if (!rows.length) return rows;
    const ms = d3.median(rows, (r) => r.sales), mm = d3.median(rows, (r) => r.margin_pct);
    return rows.map((r) => ({ ...r, quadrant: r.sales >= ms ? (r.margin_pct >= mm ? 'Stars' : 'Volume traps') : (r.margin_pct >= mm ? 'Margin gems' : 'Watch list'), median_sales: ms, median_margin: mm }));
  }
  function tip(el) {
    let t = el.querySelector(':scope > .pp-tip');
    if (!t) { t = document.createElement('div'); t.className = 'pp-tip'; el.appendChild(t); }
    return {
      show(lines, ev) {
        t.replaceChildren(...lines.map(([a, b]) => { const d = document.createElement('div'); const s1 = document.createElement('span'); s1.textContent = a; const s2 = document.createElement('span'); s2.textContent = b == null ? '' : b; d.append(s1, s2); return d; }));
        t.style.display = 'block';
        const r = el.getBoundingClientRect();
        let x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
        if (x + t.offsetWidth > r.width) x = Math.max(0, ev.clientX - r.left - t.offsetWidth - 14);
        if (y + t.offsetHeight > r.height + 40) y = Math.max(0, ev.clientY - r.top - t.offsetHeight - 10);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; },
    };
  }
  function measure(svg, texts, cls) { const g = svg.append('g'); let w = 0; texts.forEach((s) => { const t = g.append('text').attr('class', cls || '').text(s); w = Math.max(w, t.node().getComputedTextLength() || String(s).length * 6.5); }); g.remove(); return w; }
  function notReady(el, d) {
    if (d.status === 'ok') return false;
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return true; }
    el.classList.remove('dash-skeleton');
    if (d.status === 'error' || d.status === 'missing') { const p = document.createElement('p'); p.className = 'pp-fail'; p.textContent = 'This chart failed to load.'; el.replaceChildren(p); }
    else el.replaceChildren(document.createTextNode('—'));
    return true;
  }
  function legend(el, series) { const lg = document.createElement('div'); lg.className = 'pp-legend'; series.forEach((s) => { const sp = document.createElement('span'); const i = document.createElement('i'); i.style.background = s.color; if (s.line) i.className = 'ln'; sp.append(i, document.createTextNode(s.name)); lg.append(sp); }); el.append(lg); }
  return { C, inr, inr2, dec4, int, pct, chg, dec3, pval, r1, r2, fmts, MON, monthLab, scope, group, quadrants, tip, measure, notReady, legend };
})();




/* ---------- Calculations ---------- */
window.SW = {
  pick: (os, p, skip) => os.filter((o) => (skip === 'city' || !p.city || o.city === p.city) && (skip === 'cat' || !p.cat || o.cat === p.cat) && (skip === 'daytype' || !p.daytype || o.daytype === p.daytype)),
  meanCI(v) { const n = v.length, m = d3.mean(v), sd = d3.deviation(v) || 0, h = n > 1 ? 1.96 * sd / Math.sqrt(n) : 0; return { avg: PP.r2(m), ci_low: PP.r2(m - h), ci_high: PP.r2(m + h), records: n }; },
  wilson(k, n) { if (!n) return [0, 0]; const z = 1.96, ph = k / n, den = 1 + z * z / n, c = (ph + z * z / (2 * n)) / den, h = (z * Math.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n))) / den; return [c - h, c + h]; },
  count(rows, key) { const m = d3.rollup(rows, (v) => v.length, (o) => o[key]); const t = rows.length; return [...m].map(([k, n]) => ({ name: k, orders: n, share_pct: t ? PP.r1((n / t) * 100) : 0 })).sort((a, b) => b.orders - a.orders); },
  DAYS: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  SLOTS: ['Lunch (10-14)', 'Afternoon (15-17)', 'Dinner (18-21)', 'Late night (22-23)'],
};

dash.calc('orders', { inputs: ['raw'], title: 'Orders, typed',
  fn: (raw) => raw.map((r) => ({ id: r.Order_ID, cust: r.Customer_ID, city: r.City, rest: r.Restaurant_Name, cat: r.Food_Category, date: r.Order_Date, month: String(r.Order_Date).slice(0, 7), hour: +r.Hour, day: r.Day, daytype: r.Day_Type, slot: r.Time_Slot, value: +r.Order_Value, dtime: +r.Delivery_Time, rating: +r.Rating, pay: r.Payment_Method, status: r.Order_Status, km: +r.Distance_km, disc: +r.Discount, fee: +r.Delivery_Fee, dband: r.Delivery_Band, kband: r.Distance_Band, ontime: +r.On_Time, low: +r.Low_Rating, net: +r.Net_Value })) });

dash.calc('kpi', { inputs: ['orders'], title: 'Headline KPIs',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); const n = r.length; const del = r.filter((o) => o.status === 'Delivered'); const cust = d3.rollup(r, (v) => v.length, (o) => o.cust);
    return [{ orders: n, gmv: PP.r2(d3.sum(del, (o) => o.value)), aov: PP.r2(d3.mean(r, (o) => o.value)), median_value: PP.r2(d3.median(r, (o) => o.value)), avg_dtime: PP.r1(d3.mean(r, (o) => o.dtime)), avg_rating: PP.r2(d3.mean(r, (o) => o.rating)), ontime_pct: PP.r1((d3.sum(del, (o) => o.ontime) / (del.length || 1)) * 100), cancel_pct: PP.r1((r.filter((o) => o.status === 'Cancelled').length / (n || 1)) * 100), return_pct: PP.r1((r.filter((o) => o.status === 'Returned').length / (n || 1)) * 100), repeat_pct: PP.r1(([...cust.values()].filter((c) => c > 1).length / (cust.size || 1)) * 100), avg_disc: PP.r2(d3.mean(r, (o) => o.disc)), disc_pct: PP.r1((r.filter((o) => o.disc > 0).length / (n || 1)) * 100), avg_km: PP.r2(d3.mean(r, (o) => o.km)) }]; } });

dash.calc('value_hist', { inputs: ['orders'], title: 'Order value distribution (bins of 100)',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); const bins = d3.range(100, 2300, 100).map((b) => ({ from: b, to: b + 100, orders: 0 })); r.forEach((o) => { const i = Math.min(bins.length - 1, Math.max(0, Math.floor((o.value - 100) / 100))); bins[i].orders++; }); return bins.map((b) => ({ ...b, label: '₹' + b.from })); } });

dash.calc('by_cat', { inputs: ['orders'], title: 'Food categories',
  fn: (orders) => { const r = SW.pick(orders, dash.params(), 'cat'); const t = r.length; const m = d3.group(r, (o) => o.cat); return [...m].map(([k, v]) => ({ category: k, orders: v.length, share_pct: PP.r1((v.length / t) * 100), ...SW.meanCI(v.map((o) => o.rating)), avg_value: PP.r2(d3.mean(v, (o) => o.value)), avg_dtime: PP.r1(d3.mean(v, (o) => o.dtime)) })).sort((a, b) => b.orders - a.orders); } });

dash.calc('by_city', { inputs: ['orders'], title: 'Cities',
  fn: (orders) => { const r = SW.pick(orders, dash.params(), 'city'); const t = r.length; const m = d3.group(r, (o) => o.city); return [...m].map(([k, v]) => { const del = v.filter((o) => o.status === 'Delivered'); const vc = SW.meanCI(v.map((o) => o.value)), dc = SW.meanCI(v.map((o) => o.dtime)), rc = SW.meanCI(v.map((o) => o.rating)); return { city: k, orders: v.length, share_pct: PP.r1((v.length / t) * 100), avg_value: vc.avg, value_low: vc.ci_low, value_high: vc.ci_high, avg_dtime: dc.avg, dtime_low: dc.ci_low, dtime_high: dc.ci_high, avg_rating: rc.avg, rating_low: rc.ci_low, rating_high: rc.ci_high, ontime_pct: PP.r1((d3.sum(del, (o) => o.ontime) / (del.length || 1)) * 100), avg_km: PP.r2(d3.mean(v, (o) => o.km)) }; }).sort((a, b) => b.orders - a.orders); } });

dash.calc('top_rest', { inputs: ['orders'], title: 'Restaurants by orders',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); const m = d3.group(r, (o) => o.rest); return [...m].map(([k, v]) => ({ restaurant: k, category: v[0].cat, orders: v.length, avg_rating: PP.r2(d3.mean(v, (o) => o.rating)), revenue: PP.r2(d3.sum(v.filter((o) => o.status === 'Delivered'), (o) => o.value)) })).sort((a, b) => b.orders - a.orders); } });

dash.calc('mix', { inputs: ['orders'], title: 'Payment, status and rating mix',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); const pay = SW.count(r, 'pay').map((x) => ({ kind: 'Payment', ...x })); const st = SW.count(r, 'status').map((x) => ({ kind: 'Status', ...x })); return pay.concat(st); } });

dash.calc('rating_hist', { inputs: ['orders'], title: 'Rating distribution',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); return d3.range(1.5, 5.01, 0.5).map((b) => ({ label: b.toFixed(1) + (b < 5 ? '–' + (b + 0.4).toFixed(1) : ''), orders: r.filter((o) => o.rating >= b - 1e-9 && o.rating < b + 0.5 - 1e-9).length, low: b < 3.6 })); } });

dash.calc('value_deciles', { inputs: ['orders'], title: 'Delivery time by order value decile',
  fn: (orders) => { const r = SW.pick(orders, dash.params()).sort((a, b) => a.value - b.value); const n = r.length, out = []; for (let i = 0; i < 10; i++) { const s = r.slice(Math.floor((i * n) / 10), Math.floor(((i + 1) * n) / 10)); if (s.length) out.push({ group: 'D' + (i + 1), from: PP.r2(s[0].value), to: PP.r2(s[s.length - 1].value), avg_dtime: PP.r1(d3.mean(s, (o) => o.dtime)), orders: s.length }); } return out; } });

dash.calc('by_kband', { inputs: ['orders'], title: 'Delivery time and rating by distance',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); return ['0-2 km', '2-4 km', '4-6 km', '6-8 km', '8-12 km', '12+ km'].map((b) => { const v = r.filter((o) => o.kband === b); return { band: b, orders: v.length, avg_dtime: v.length ? PP.r1(d3.mean(v, (o) => o.dtime)) : 0, avg_rating: v.length ? PP.r2(d3.mean(v, (o) => o.rating)) : 0 }; }); } });

dash.calc('by_dband', { inputs: ['orders'], title: 'Rating by delivery time band',
  fn: (orders) => { const r = SW.pick(orders, dash.params()); return ['30 min or less', '31-45 min', '46-60 min', 'Over 60 min'].map((b) => { const v = r.filter((o) => o.dband === b); const k = d3.sum(v, (o) => o.low); const [lo, hi] = SW.wilson(k, v.length); return { band: b, ...SW.meanCI(v.map((o) => o.rating)), low_pct: v.length ? PP.r1((k / v.length) * 100) : 0, low_ci_low: PP.r1(lo * 100), low_ci_high: PP.r1(hi * 100) }; }); } });

dash.calc('city_cat', { inputs: ['orders'], title: 'Average order value by city and category',
  fn: (orders) => { const p = dash.params(); const r = orders.filter((o) => !p.daytype || o.daytype === p.daytype); const m = d3.rollup(r, (v) => ({ v: d3.mean(v, (o) => o.value), rt: d3.mean(v, (o) => o.rating), n: v.length }), (o) => o.city, (o) => o.cat); const out = []; m.forEach((bc, city) => bc.forEach((x, cat) => out.push({ city, category: cat, avg_value: PP.r2(x.v), avg_rating: PP.r2(x.rt), orders: x.n }))); return out; } });

dash.calc('best_rest', { inputs: ['orders'], title: 'Best restaurant in each city (shrunk rating)',
  fn: (orders) => { const p = dash.params(); const r = SW.pick(orders, p, 'city'); const g = d3.mean(r, (o) => o.rating), k = 30; const m = d3.group(r, (o) => o.city, (o) => o.rest); const out = []; m.forEach((byR, city) => { const ranked = [...byR].map(([rest, v]) => ({ city, restaurant: rest, category: v[0].cat, orders: v.length, raw_rating: PP.r2(d3.mean(v, (o) => o.rating)), score: PP.r2((d3.sum(v, (o) => o.rating) + k * g) / (v.length + k)), avg_value: PP.r2(d3.mean(v, (o) => o.value)) })).filter((x) => x.orders >= 10).sort((a, b) => b.score - a.score); if (ranked.length) out.push(ranked[0]); }); return out.sort((a, b) => b.score - a.score); } });

dash.calc('by_day', { inputs: ['orders'], title: 'Orders by day of week', fn: (orders) => { const r = SW.pick(orders, dash.params()); return SW.DAYS.map((d) => ({ day: d.slice(0, 3), orders: r.filter((o) => o.day === d).length })); } });
dash.calc('by_hour', { inputs: ['orders'], title: 'Orders by hour', fn: (orders) => { const r = SW.pick(orders, dash.params()); return d3.range(10, 24).map((h) => ({ hour: String(h), orders: r.filter((o) => o.hour === h).length, avg_dtime: PP.r1(d3.mean(r.filter((o) => o.hour === h), (o) => o.dtime) || 0) })); } });
dash.calc('peak', { inputs: ['by_hour'], title: 'Peak hour', fn: (by_hour) => { const b = [...by_hour].sort((a, c) => c.orders - a.orders)[0]; const t = d3.sum(by_hour, (x) => x.orders); const din = d3.sum(by_hour.filter((x) => +x.hour >= 18 && +x.hour <= 21), (x) => x.orders); return [{ hour: b ? b.hour + ':00' : '—', orders: b ? b.orders : 0, dinner_pct: t ? PP.r1((din / t) * 100) : 0 }]; } });
dash.calc('by_month', { inputs: ['orders'], title: 'Orders by month', fn: (orders) => { const r = SW.pick(orders, dash.params()); const m = d3.rollup(r, (v) => v.length, (o) => o.month); return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, n]) => ({ month: PP.MON[+k.slice(5) - 1], orders: n })); } });
dash.calc('cat_slot', { inputs: ['orders'], title: 'Category share within each time slot',
  fn: (orders) => { const r = SW.pick(orders, dash.params(), 'cat'); const tot = d3.rollup(r, (v) => v.length, (o) => o.slot); const m = d3.rollup(r, (v) => v.length, (o) => o.cat, (o) => o.slot); const out = []; m.forEach((bs, cat) => bs.forEach((n, s) => out.push({ category: cat, slot: s, orders: n, share_pct: PP.r1((n / tot.get(s)) * 100) }))); return out; } });
