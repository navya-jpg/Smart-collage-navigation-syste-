/* Smart Campus Navigator – graph data, Dijkstra, and UI wiring (vanilla JS) */

// ---------- 1. GRAPH DATA (edit here to add buildings/pathways) ----------
const nodes = [
  { id: 'gate', name: 'Main Gate',  x: 90,  y: 360 },
  { id: 'mca',  name: 'MCA Block',  x: 250, y: 110 },
  { id: 'cse',  name: 'CSE Block',  x: 330, y: 370 },
  { id: 'lib',  name: 'Library',    x: 480, y: 240 },
  { id: 'aud',  name: 'Auditorium', x: 640, y: 100 },
];
const edges = [   // a, b = node ids; w = metres; open = usable?
  { a: 'gate', b: 'mca', w: 100, open: true },
  { a: 'gate', b: 'cse', w: 150, open: true },
  { a: 'mca',  b: 'lib', w: 80,  open: true },
  { a: 'cse',  b: 'lib', w: 50,  open: true },
  { a: 'mca',  b: 'aud', w: 120, open: true },
  { a: 'lib',  b: 'aud', w: 60,  open: true },
];
const CONG = { Low: 1, Medium: 0.8, High: 0.6 };      // congestion factors
const COND = { Good: 1, Average: 0.9, Poor: 0.75 };   // condition factors

// ---------- 2. HELPERS ----------
const $ = id => document.getElementById(id);
const name = id => nodes.find(n => n.id === id).name;
const otherEnd = (e, id) => (e.a === id ? e.b : e.a);
const openEdgesAt = id => edges.filter(e => e.open && (e.a === id || e.b === id));
const edgeBetween = (p, q) => edges.find(e => (e.a === p && e.b === q) || (e.a === q && e.b === p));
const fmtTime = s => `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
const speed = () => Math.max(0.3, parseFloat($('speed').value) || 1.4);
let current = null; // last successful result {path, dist}

// ---------- 3. DIJKSTRA ----------
function dijkstra(src, dst) {
  const dist = {}, prev = {}, done = new Set(), steps = [];
  nodes.forEach(n => (dist[n.id] = Infinity));
  dist[src] = 0;
  for (;;) {
    let u = null;                                   // unvisited node with smallest distance
    for (const n of nodes)
      if (!done.has(n.id) && dist[n.id] < Infinity && (u === null || dist[n.id] < dist[u])) u = n.id;
    if (u === null) break;                          // remaining nodes unreachable
    done.add(u);
    for (const e of openEdgesAt(u)) {               // relax each open pathway
      const v = otherEnd(e, u);
      if (dist[u] + e.w < dist[v]) { dist[v] = dist[u] + e.w; prev[v] = u; }
    }
    steps.push({ u, dist: { ...dist } });
    if (u === dst) break;
  }
  if (dist[dst] === Infinity) return { dist: Infinity, path: [], steps };
  const path = [];
  for (let c = dst; c !== undefined; c = prev[c]) path.unshift(c);
  return { dist: dist[dst], path, steps };
}

// All simple routes over open pathways (depth-first; fine for campus-sized graphs)
function allRoutes(src, dst) {
  const out = [];
  (function walk(id, path, total) {
    if (id === dst) return out.push({ path: [...path], dist: total });
    for (const e of openEdgesAt(id)) {
      const v = otherEnd(e, id);
      if (!path.includes(v)) walk(v, [...path, v], total + e.w);
    }
  })(src, [src], 0);
  return out.sort((x, y) => x.dist - y.dist);
}

// ---------- 4. MAP DRAWING ----------
function svgEl(tag, attrs, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (text) el.textContent = text;
  return el;
}
function drawMap() {
  const map = $('map'); map.innerHTML = '';
  const onRoute = new Set();
  if (current) for (let i = 1; i < current.path.length; i++) onRoute.add(edgeBetween(current.path[i - 1], current.path[i]));
  const P = id => nodes.find(n => n.id === id);
  edges.forEach(e => {
    const A = P(e.a), B = P(e.b);
    const cls = 'edge' + (!e.open ? ' closed' : onRoute.has(e) ? ' route' : '');
    map.append(svgEl('line', { class: cls, x1: A.x, y1: A.y, x2: B.x, y2: B.y }));
    map.append(svgEl('text', { class: 'elabel', x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 5 }, e.w + ' m' + (e.open ? '' : ' (closed)')));
  });
  nodes.forEach(n => {
    const g = svgEl('g', { class: 'node' + (n.id === $('from').value ? ' start' : '') + (n.id === $('to').value ? ' end' : '') });
    g.append(svgEl('circle', { cx: n.x, cy: n.y, r: 16 }), svgEl('text', { x: n.x, y: n.y + 36 }, n.name));
    map.append(g);
  });
}

// ---------- 5. ROUTE FINDING + RESULTS ----------
function findRoute() {
  const s = $('from').value, d = $('to').value, msg = $('msg');
  msg.textContent = ''; current = null;
  if (!s || !d) msg.textContent = 'Choose both a starting location and a destination.';
  else if (s === d) msg.textContent = 'Start and destination are the same. Choose two different locations.';
  else {
    const r = dijkstra(s, d);
    if (r.dist === Infinity) msg.textContent = `No route available: ${name(s)} and ${name(d)} are disconnected by the closed pathways. Reopen a pathway to continue.`;
    else current = r;
    renderSteps(s, d, r);
  }
  renderResults(); drawMap(); renderTimes(); renderVerify();
}
function renderResults() {
  $('dist').textContent = current ? current.dist + ' m' : '–';
  $('time').textContent = current ? fmtTime(current.dist / speed()) : '–';
  $('route').textContent = current ? current.path.map(name).join(' → ') : '–';
  const alts = $('alts'); alts.innerHTML = '';
  if (!current) return;
  allRoutes($('from').value, $('to').value).forEach((r, i) => {
    const li = document.createElement('li');
    li.textContent = `${r.path.map(name).join(' → ')} = ${r.dist} m` + (i === 0 ? ' (shortest)' : '');
    if (i === 0) li.className = 'best';
    alts.append(li);
  });
}

// ---------- 6. WALKING TIME ----------
function renderTimes() {
  const cg = $('cong').value, cd = $('cond').value, box = $('smart');
  if (!current) { box.textContent = 'Find a route to see estimates.'; $('matrix').innerHTML = ''; return; }
  const base = current.dist / speed(), adj = current.dist / (speed() * CONG[cg] * COND[cd]);
  box.innerHTML = `Basic (distance ÷ speed): <strong>${fmtTime(base)}</strong>. With ${cg} congestion and ${cd} condition (effective speed ${(speed() * CONG[cg] * COND[cd]).toFixed(2)} m/s): <strong>${fmtTime(adj)}</strong> (+${Math.round(adj - base)} s).`;
  let h = '<tr><th>Condition \\ Congestion</th>' + Object.keys(CONG).map(c => `<th>${c}</th>`).join('') + '</tr>';
  for (const d in COND) {
    h += `<tr><th>${d}</th>` + Object.keys(CONG).map(c =>
      `<td class="${c === cg && d === cd ? 'hl' : ''}">${fmtTime(current.dist / (speed() * CONG[c] * COND[d]))}</td>`).join('') + '</tr>';
  }
  $('matrix').innerHTML = h;
}

// ---------- 7. ALGORITHM DEMO ----------
function renderSteps(s, d, r) {
  $('algoInfo').textContent = `Source: ${name(s)}. Destination: ${name(d)}. ` +
    (r.dist === Infinity ? 'Destination unreachable.' : `Final path: ${r.path.map(name).join(' → ')}. Total: ${r.dist} m.`);
  let h = '<tr><th>Step</th><th>Visit</th>' + nodes.map(n => `<th>${n.name}</th>`).join('') + '</tr>';
  h += '<tr><td>Start</td><td>–</td>' + nodes.map(n => `<td>${n.id === s ? 0 : '∞'}</td>`).join('') + '</tr>';
  r.steps.forEach((st, i) => {
    h += `<tr><td>${i + 1}</td><td>${name(st.u)}</td>` + nodes.map(n => `<td>${st.dist[n.id] === Infinity ? '∞' : st.dist[n.id]}</td>`).join('') + '</tr>';
  });
  $('steps').innerHTML = h;
}
// Sum the sample routes from the live graph (nothing hardcoded)
function renderVerify() {
  const samples = [['gate', 'mca', 'aud'], ['gate', 'mca', 'lib', 'aud'], ['gate', 'cse', 'lib', 'aud']];
  const lens = samples.map(p => {
    let t = 0;
    for (let i = 1; i < p.length; i++) { const e = edgeBetween(p[i - 1], p[i]); if (!e || !e.open) return null; t += e.w; }
    return t;
  });
  const best = Math.min(...lens.filter(x => x !== null));
  $('verify').innerHTML = samples.map((p, i) =>
    `<li>${p.map(name).join(' → ')} = ${lens[i] === null ? 'unavailable (closed pathway)' : lens[i] + ' m' + (lens[i] === best ? ' ✓ shortest of these' : '')}</li>`).join('');
}

// ---------- 8. SETUP ----------
function buildClosures() {
  $('closures').innerHTML = '';
  edges.forEach(e => {
    const l = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.checked = e.open;
    c.addEventListener('change', () => { e.open = c.checked; findRoute(); });
    l.append(c, `${name(e.a)} – ${name(e.b)} (${e.w} m)`);
    $('closures').append(l);
  });
}
function init() {
  const opts = nodes.map(n => `<option value="${n.id}">${n.name}</option>`).join('');
  $('from').innerHTML = '<option value="">Select start…</option>' + opts;
  $('to').innerHTML = '<option value="">Select destination…</option>' + opts;
  $('from').value = 'gate'; $('to').value = 'aud';
  buildClosures();
  $('go').addEventListener('click', findRoute);
  ['from', 'to', 'speed', 'cong', 'cond'].forEach(id => $(id).addEventListener('change', findRoute));
  findRoute();
}
init();
