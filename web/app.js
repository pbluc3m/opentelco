'use strict';
const LAYERS = ['Network functions', 'Testing, emulation & labs', 'Orchestration & automation', 'Cloud platform & SDN', 'Packet processing', 'Radio hardware & SDR'];
const LCOL = { 'Network functions': '#257de0', 'Testing, emulation & labs': '#9cc3f0', 'Orchestration & automation': '#f47230',
  'Cloud platform & SDN': '#f8c9ae', 'Packet processing': '#8a8a8a', 'Radio hardware & SDR': '#c4c4c4' };
const SEGS = ['Devices & SIM', 'RAN', 'RAN control', 'Core network', 'Voice (IMS)', 'Exposure'];
const SEGW = [1, 2.1, 1.25, 2.1, 1.2, 0.95];
const HEAT = [['0', '#e4e4e4', 0], ['1–99', '#d3e4f8', 1], ['100–499', '#9cc3f0', 100], ['500–1,999', '#5a9be6', 500], ['≥2,000', '#1c5fb0', 2000]];
const C_BOT = '#9cc3f0', C_AI = '#f47230';
const fmt = n => n.toLocaleString('en-US');
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SVGNS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

// tooltip
const tip = $('#tip');
function showTip(html, ev) { tip.innerHTML = html; tip.style.display = 'block'; moveTip(ev); }
function moveTip(ev) { const w = tip.offsetWidth, h = tip.offsetHeight; let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 14; if (y + h > innerHeight - 8) y = ev.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
function hideTip() { tip.style.display = 'none'; }

function category(p) {
  if (p.status === 'abandoned' || p.status === 'no-data') return 'dead';
  if (p.status === 'continued') return 'cont';
  if (p.in_2016_review) return 's2016';
  return p.active_2016 ? 'missed' : 'new';
}
const CATLAB = { s2016: 'In our 2016 review, active', missed: 'Active in 2016, not in our review', new: 'Started after 2016, active', cont: 'Continued by a successor', dead: 'Abandoned (no commits in 12 months)' };
function projTip(p) {
  const ai = p.commits_12m ? (100 * p.ai_12m / p.commits_12m).toFixed(1) + '%' : '–';
  return `<b>${esc(p.name)}</b><br>${esc(p.layer)}${p.segment ? ' · ' + esc(p.segment) : ''}<br>${CATLAB[category(p)]}` +
    (p.foundation ? `<br>Foundation: ${esc(p.foundation)}` : '') +
    `<div class="row"><span>First / last commit</span><span>${p.first_commit || '–'} / ${p.last_commit || '–'}</span></div>` +
    `<div class="row"><span>Commits, last 12 months</span><span>${fmt(p.commits_12m || 0)}</span></div>` +
    `<div class="row"><span>Authors, last 12 months</span><span>${fmt(p.authors_12m || 0)}</span></div>` +
    `<div class="row"><span>AI-credited, last 12 months</span><span>${ai}</span></div>`;
}
function jumpTo(id) {
  state.q = ''; $('#q').value = ''; state.layer = ''; $('#f-layer').value = ''; state.status = ''; $('#f-status').value = ''; state.telco = false; $('#f-telco').checked = false;
  renderTable(); const tr = document.getElementById('row-' + id); if (!tr) return;
  tr.scrollIntoView({ behavior: 'smooth', block: 'center' }); tr.classList.add('flash'); setTimeout(() => tr.classList.remove('flash'), 1600);
}

// ---------- KPIs ----------
function renderKPIs(S) {
  $('#meta').textContent = `Data up to ${S.cut} · updated weekly · ${fmt(S.projects)} projects, ${fmt(S.repositories)} repositories`;
  $('#first-year').textContent = S.first_year;
  const k = [[fmt(S.projects), 'projects tracked'], [fmt(S.active), 'active (commits in the last 12 months)'],
    [fmt(S.abandoned), 'abandoned'], [fmt(S.commits), `commits analyzed since ${S.first_year}`],
    [S.ai_share_90d_telco + '%', 'of telco commits credit an AI tool (last 90 days)']];
  $('#kpis').innerHTML = k.map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
  $('#foot').textContent = `Generated ${S.generated}. Of the ${S.cohort_2016.n} projects of our 2016 review: ${S.cohort_2016.active || 0} active, ${S.cohort_2016.continued || 0} continued by a successor, ${S.cohort_2016.abandoned || 0} abandoned.`;
}

// ---------- map ----------
function renderMap(P) {
  $('#map-legend').innerHTML = ['s2016', 'missed', 'new', 'cont', 'dead'].map(c => `<span><span class="lt tile ${c}" style="padding:0"></span>${CATLAB[c]}</span>`).join('');
  const map = $('#map'); map.innerHTML = '';
  const cols = `150px ${SEGW.map(w => w + 'fr').join(' ')}`;
  const order = { s2016: 0, missed: 1, new: 2, cont: 3, dead: 4 };
  const sortP = a => a.sort((x, y) => order[category(x)] - order[category(y)] || x.name.localeCompare(y.name));
  const tile = p => { const t = document.createElement('span'); t.className = 'tile ' + category(p); t.textContent = p.name; t.tabIndex = 0;
    t.onmouseenter = e => showTip(projTip(p), e); t.onmousemove = moveTip; t.onmouseleave = hideTip; t.onclick = () => jumpTo(p.id);
    t.onkeydown = e => { if (e.key === 'Enter') jumpTo(p.id); }; return t; };
  const head = document.createElement('div'); head.className = 'mrow'; head.style.gridTemplateColumns = cols;
  head.innerHTML = '<div></div>' + SEGS.map(s => `<div class="mhead">${s}</div>`).join(''); map.appendChild(head);
  for (const [layer, lab] of [['Network functions', 'Network functions'], ['Testing, emulation & labs', 'Testing, emulation and labs']]) {
    const row = document.createElement('div'); row.className = 'mrow'; row.style.gridTemplateColumns = cols;
    row.innerHTML = `<div class="mlabel">${lab}</div>`;
    for (const s of SEGS) { const c = document.createElement('div'); c.className = 'mcell';
      sortP(P.filter(p => p.layer === layer && p.segment === s)).forEach(p => c.appendChild(tile(p))); row.appendChild(c); }
    map.appendChild(row);
  }
  for (const layer of LAYERS.slice(2)) {
    const row = document.createElement('div'); row.className = 'mrow'; row.style.gridTemplateColumns = '150px 1fr';
    row.innerHTML = `<div class="mlabel">${layer}</div>`; const c = document.createElement('div'); c.className = 'mcell';
    sortP(P.filter(p => p.layer === layer)).forEach(p => c.appendChild(tile(p))); row.appendChild(c); map.appendChild(row);
  }
}

// ---------- stacked activity by layer ----------
function renderStack(Y, cutYear) {
  $('#layer-legend').innerHTML = LAYERS.map(l => `<span><span class="sw" style="background:${LCOL[l]}"></span>${l}</span>`).join('');
  const W = 1100, H = 230, m = { l: 150, r: 20, t: 10, b: 24 };
  const ys = Y.years, n = ys.length, x = i => m.l + (W - m.l - m.r) * i / (n - 1);
  const tot = ys.map((_, i) => LAYERS.reduce((s, L) => s + Y.values[L][i], 0)), max = Math.max(...tot) * 1.08;
  const y = v => H - m.b - (H - m.t - m.b) * v / max;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Commits per year by layer' });
  for (let g = 0; g <= max; g += 25000) { el('line', { x1: m.l, x2: W - m.r, y1: y(g), y2: y(g), stroke: '#e6e6e6' }, svg); el('text', { x: m.l - 6, y: y(g) + 4, 'text-anchor': 'end' }, svg).textContent = g ? (g / 1000) + 'k' : '0'; }
  let base = ys.map(() => 0);
  for (const L of LAYERS) {
    const top = base.map((b, i) => b + Y.values[L][i]);
    const d = 'M' + ys.map((_, i) => `${x(i)},${y(top[i])}`).join('L') + 'L' + ys.map((_, i) => `${x(n - 1 - i)},${y(base[n - 1 - i])}`).join('L') + 'Z';
    el('path', { d, fill: LCOL[L], stroke: '#fff', 'stroke-width': 0.6 }, svg); base = top;
  }
  ys.forEach((yr, i) => { if (yr % 2 === 0 || i === n - 1) el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, svg).textContent = yr === cutYear ? yr + '*' : yr; });
  el('text', { x: 10, y: m.t + 10, class: 'lab' }, svg).textContent = 'Commits per year';
  const cross = el('line', { y1: m.t, y2: H - m.b, stroke: '#1a1a1a', 'stroke-width': 1, visibility: 'hidden' }, svg);
  const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
  hit.onmousemove = e => { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) * W / r.width;
    const i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) / ((W - m.l - m.r) / (n - 1))))); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    showTip(`<b>${ys[i]}${ys[i] === cutYear ? ' (partial)' : ''}</b>: ${fmt(tot[i])} commits` + LAYERS.slice().reverse().map(L => `<div class="row"><span><span class="sw" style="background:${LCOL[L]}"></span>${L}</span><span>${fmt(Y.values[L][i])}</span></div>`).join(''), e); };
  hit.onmouseleave = () => { cross.setAttribute('visibility', 'hidden'); hideTip(); };
  $('#stack').innerHTML = ''; $('#stack').appendChild(svg);
}

// ---------- per-project heatmap ----------
function renderHeat(P, Y, cutYear) {
  $('#heat-legend').innerHTML = HEAT.map(([l, c]) => `<span><span class="sw" style="background:${c}"></span>${l}</span>`).join('') + '<span>× abandoned</span><span style="color:#6b6b6b">Commits per year; white: before the first commit</span>';
  const ys = Y.years, n = ys.length, rows = [];
  for (const L of LAYERS) P.filter(p => p.layer === L && p.yearly).sort((a, b) => a.first_commit.localeCompare(b.first_commit)).forEach(p => rows.push(p));
  const RH = 6, W = 1100, m = { l: 150, r: 20, t: 4, b: 22 }, cw = (W - m.l - m.r) / n, H = m.t + m.b + rows.length * RH + LAYERS.length * 4;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Commits per year and project' });
  const col = v => { let c = HEAT[0][1]; for (const [, cc, th] of HEAT) if (v >= th) c = cc; return v === 0 ? HEAT[0][1] : c; };
  let yy = m.t, prev = null;
  rows.forEach(p => {
    if (p.layer !== prev) { if (prev) yy += 4; const cnt = rows.filter(r => r.layer === p.layer).length;
      el('text', { x: m.l - 8, y: yy + cnt * RH / 2 + 4, 'text-anchor': 'end', class: 'lab' }, svg).textContent = p.layer; prev = p.layer; }
    const fy = +p.first_commit.slice(0, 4);
    ys.forEach((yr, i) => { if (yr < fy) return; const v = p.yearly[yr] || 0;
      const r = el('rect', { x: m.l + i * cw, y: yy, width: cw - 0.6, height: RH - 0.6, fill: col(v) }, svg);
      r.onmouseenter = e => showTip(`<b>${esc(p.name)}</b> · ${yr}${yr === cutYear ? ' (partial)' : ''}<br>${fmt(v)} commits`, e); r.onmousemove = moveTip; r.onmouseleave = hideTip; r.onclick = () => jumpTo(p.id); r.style.cursor = 'pointer'; });
    if (p.status === 'abandoned') { const ly = +p.last_commit.slice(0, 4), i = ys.indexOf(ly); const t = el('text', { x: m.l + (i + 1) * cw + 2, y: yy + RH - 0.5, class: 'lab', 'font-size': 8 }, svg); t.textContent = '×'; }
    yy += RH;
  });
  const i16 = ys.indexOf(2016); if (i16 >= 0) { el('rect', { x: m.l + i16 * cw - 0.5, y: m.t - 2, width: cw, height: yy - m.t + 4, fill: 'none', stroke: '#1a1a1a', 'stroke-width': 1 }, svg);
    el('text', { x: m.l + (i16 + 0.5) * cw, y: H - 6, 'text-anchor': 'middle', class: 'lab', 'font-weight': 600 }, svg).textContent = '2016 review'; }
  ys.forEach((yr, i) => { if (yr % 2 === 0 && yr !== 2016) el('text', { x: m.l + (i + 0.5) * cw, y: H - 6, 'text-anchor': 'middle' }, svg).textContent = yr; });
  $('#heat').innerHTML = ''; $('#heat').appendChild(svg);
}

// ---------- bots vs AI ----------
function renderMachine(M) {
  $('#machine-legend').innerHTML = `<span><span class="sw" style="background:${C_BOT}"></span>Automation bots</span><span><span class="sw" style="background:${C_AI}"></span>Explicitly credited to AI tools (lower bound)</span>`;
  const qs = M.quarters, n = qs.length;
  const pct = g => qs.map((_, i) => { const t = M[g].human[i] + M[g].bot[i] + M[g].ai[i]; return { t, bot: t ? 100 * M[g].bot[i] / t : 0, ai: t ? 100 * M[g].ai[i] / t : 0 }; });
  const data = { telco: pct('telco'), general: pct('general') };
  const ymax = Math.max(10, Math.ceil(Math.max(...['telco', 'general'].flatMap(g => data[g].map(d => d.bot + d.ai))) / 5) * 5);
  for (const g of ['telco', 'general']) {
    const D = data[g], W = 540, H = 230, m = { l: 36, r: 54, t: 8, b: 22 };
    const x = i => m.l + (W - m.l - m.r) * i / (n - 1), y = v => H - m.b - (H - m.t - m.b) * v / ymax;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Bots and AI share of commits, ${g}` });
    for (let v = 0; v <= ymax; v += 5) { el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: '#e6e6e6' }, svg); el('text', { x: m.l - 5, y: y(v) + 4, 'text-anchor': 'end' }, svg).textContent = v + '%'; }
    const area = (lo, hi, c) => el('path', { d: 'M' + D.map((d, i) => `${x(i)},${y(hi(d))}`).join('L') + 'L' + D.slice().reverse().map((d, j) => `${x(n - 1 - j)},${y(lo(d))}`).join('L') + 'Z', fill: c, stroke: '#fff', 'stroke-width': 0.5 }, svg);
    area(() => 0, d => d.bot, C_BOT); area(d => d.bot, d => d.bot + d.ai, C_AI);
    qs.forEach((q, i) => { if (q.endsWith('Q1') && +q.slice(0, 4) % 2 === 0) el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, svg).textContent = q.slice(0, 4); });
    const last = D[n - 1];
    el('text', { x: x(n - 1) + 5, y: y(last.bot + last.ai / 2) + 4, class: 'lab' }, svg).textContent = `AI ${last.ai.toFixed(0)}%`;
    el('text', { x: x(n - 1) + 5, y: Math.min(y(last.bot / 2) + 4, H - m.b - 2), class: 'lab' }, svg).textContent = `Bots ${last.bot.toFixed(0)}%`;
    const cross = el('line', { y1: m.t, y2: H - m.b, stroke: '#1a1a1a', visibility: 'hidden' }, svg);
    const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
    hit.onmousemove = e => { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) * W / r.width;
      const i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) / ((W - m.l - m.r) / (n - 1))))); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      const d = D[i]; showTip(`<b>${qs[i]}</b> · ${fmt(d.t)} commits<div class="row"><span><span class="sw" style="background:${C_AI}"></span>AI-credited</span><span>${d.ai.toFixed(1)}%</span></div><div class="row"><span><span class="sw" style="background:${C_BOT}"></span>Bots</span><span>${d.bot.toFixed(1)}%</span></div>`, e); };
    hit.onmouseleave = () => { cross.setAttribute('visibility', 'hidden'); hideTip(); };
    const host = $('#m-' + g); host.innerHTML = ''; host.appendChild(svg);
  }
}

// ---------- changes ----------
function renderChanges(C, byId) {
  const box = $('#changes');
  if (!C.since) { box.innerHTML = `<p class="note">First snapshot (${C.to}). Weekly changes will appear here from the next update.</p>`; return; }
  if (!C.items.length) { box.innerHTML = `<p class="note">No status changes between ${C.since} and ${C.to}.</p>`; return; }
  const nm = id => esc(byId[id] ? byId[id].name : id);
  box.innerHTML = `<p class="note">Between ${C.since} and ${C.to}:</p><ul>` + C.items.map(c => c.kind === 'added' ? `<li>${nm(c.id)} is now tracked.</li>` :
    c.kind === 'removed' ? `<li>${nm(c.id)} is no longer tracked.</li>` : `<li>${nm(c.id)}: ${c.before} → <b>${c.after}</b></li>`).join('') + '</ul>';
}

// ---------- table ----------
const state = { q: '', layer: '', status: '', telco: false, sort: 'commits_12m', dir: -1 };
let ALL = [], SPARK = [];
const COLS = [
  ['name', 'Project'], ['layer', 'Layer'], ['status', 'Status'], ['first_commit', 'First commit'], ['last_commit', 'Last commit'],
  ['commits_12m', 'Commits (12 m)', 1], ['authors_12m', 'Authors (12 m)', 1], ['ai_pct', 'AI-credited (12 m)', 1], ['spark', 'Commits per year'], ['foundation', 'Foundation']];
function spark(p) {
  const v = SPARK.map(y => (p.yearly || {})[y] || 0), mx = Math.max(1, ...v), w = 110, h = 22, bw = w / v.length;
  return `<svg width="${w}" height="${h}" aria-label="commits per year ${SPARK[0]}–${SPARK[SPARK.length - 1]}">` + v.map((x, i) => `<rect x="${i * bw}" y="${h - Math.max(x ? 1.5 : 0, h * x / mx)}" width="${bw - 1}" height="${Math.max(x ? 1.5 : 0, h * x / mx)}" fill="${p.status === 'active' ? '#257de0' : '#b0b0b0'}"><title>${SPARK[i]}: ${fmt(x)}</title></rect>`).join('') + '</svg>';
}
function renderTable() {
  const th = $('#table thead');
  th.innerHTML = '<tr>' + COLS.map(([k, l, num]) => `<th data-k="${k}" class="${num ? 'num' : ''}">${l} <span class="arr">${state.sort === k ? (state.dir > 0 ? '▲' : '▼') : ''}</span></th>`).join('') + '</tr>';
  th.querySelectorAll('th').forEach(h => h.onclick = () => { const k = h.dataset.k; if (k === 'spark') return; state.dir = state.sort === k ? -state.dir : (COLS.find(c => c[0] === k)[2] ? -1 : 1); state.sort = k; renderTable(); });
  const q = state.q.toLowerCase();
  const rows = ALL.filter(p => (!q || (p.name + ' ' + p.id + ' ' + (p.foundation || '') + ' ' + p.repos.join(' ')).toLowerCase().includes(q)) &&
    (!state.layer || p.layer === state.layer) && (!state.status || p.status === state.status) && (!state.telco || p.telco_specific));
  const key = p => state.sort === 'ai_pct' ? (p.commits_12m ? p.ai_12m / p.commits_12m : -1) : (p[state.sort] ?? '');
  rows.sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * state.dir || a.name.localeCompare(b.name); });
  $('#count').textContent = `${rows.length} of ${ALL.length} projects`;
  $('#table tbody').innerHTML = rows.map(p => `<tr id="row-${p.id}">
    <td><b>${esc(p.name)}</b><br><span class="repo">${p.repos.map(u => `<a href="${esc(u.replace(/\.git$/, ''))}">${esc(u.replace(/^https?:\/\//, '').replace(/\.git$/, ''))}</a>`).join('<br>')}</span></td>
    <td>${esc(p.layer)}${p.segment ? '<br><span class="repo">' + esc(p.segment) + '</span>' : ''}</td>
    <td><span class="badge ${p.status}">${p.status}</span>${p.in_2016_review ? '<br><span class="repo">2016 review</span>' : ''}</td>
    <td>${p.first_commit || '–'}</td><td>${p.last_commit || '–'}</td>
    <td class="num">${fmt(p.commits_12m || 0)}</td><td class="num">${fmt(p.authors_12m || 0)}</td>
    <td class="num">${p.commits_12m ? (100 * p.ai_12m / p.commits_12m).toFixed(1) + '%' : '–'}</td>
    <td>${spark(p)}</td><td>${esc(p.foundation || '')}</td></tr>`).join('');
}

(async () => {
  const get = f => fetch('data/' + f).then(r => r.json());
  const [P, S, Y, M, C] = await Promise.all(['projects.json', 'summary.json', 'layers_yearly.json', 'machine_quarterly.json', 'changes.json'].map(get));
  const cutYear = +S.cut.slice(0, 4); ALL = P; SPARK = Array.from({ length: cutYear - 2015 }, (_, i) => 2016 + i);
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  renderKPIs(S); renderMap(P); renderStack(Y, cutYear); renderHeat(P, Y, cutYear); renderMachine(M); renderChanges(C, byId);
  LAYERS.forEach(l => $('#f-layer').insertAdjacentHTML('beforeend', `<option>${esc(l)}</option>`));
  $('#q').oninput = e => { state.q = e.target.value; renderTable(); };
  $('#f-layer').onchange = e => { state.layer = e.target.value; renderTable(); };
  $('#f-status').onchange = e => { state.status = e.target.value; renderTable(); };
  $('#f-telco').onchange = e => { state.telco = e.target.checked; renderTable(); };
  renderTable();
})();
