(() => {
const cv = document.getElementById('c'), g = cv.getContext('2d');
const W = 540, H = 720, CX = 270, CY = 372, TAU = Math.PI * 2, R = [100, 160, 220];
const $ = id => document.getElementById(id);
let st = 'menu', pl, hz, sh, parts, trail, score, combo, comboT, time, spawnH, spawnS;
let t = 0, last = 0, shake, best = 0, flash, pops;
let name = 'Pilot';
try {
best = +localStorage.getItem('hd_best') || 0;
name = localStorage.getItem('hd_name') || 'Pilot'; // change this string to set a default name
} catch (e) {}
/* ---------- leaderboard (talks to the C++ backend) ---------- */
async function loadBoard() {
const ol = $('board');
try {
const r = await fetch('/api/scores');
const rows = await r.json();
ol.textContent = '';
rows.slice(0, 5).forEach((row, i) => {
const li = document.createElement('li');
const a = document.createElement('span'), b = document.createElement('b');
a.textContent = (i + 1) + '. ' + row.name;
b.textContent = row.score;
li.append(a, b);
ol.appendChild(li);
});
} catch (e) { ol.textContent = ''; }
}
async function submitScore(s) {
try {
await fetch('/api/scores', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ name, score: s })
});
} catch (e) {}
}
/* ---------- state ---------- */
function reset() {
pl = { a: -Math.PI / 2, ring: 1, r: R[1], dir: 1 };
hz = []; sh = []; parts = []; trail = []; pops = [];
score = 0; combo = 0; comboT = 0; time = 0; spawnH = 1; spawnS = .8; shake = 0; flash = 0;
}
function start() {
reset(); st = 'play';
$('start').classList.add('hide'); $('over').classList.add('hide');
}
function die() {
st = 'over'; shake = 16; flash = 1;
for (let i = 0; i < 40; i++) {
const a = Math.random() * TAU, v = 60 + Math.random() * 260;
parts.push({ x: CX + Math.cos(pl.a) * pl.r, y: CY + Math.sin(pl.a) * pl.r, vx: Math.cos(a) * v, vy:
Math.sin(a) * v, l: .9, c: i % 2 ? '#3df2ff' : '#ffffff' });
}
const s = Math.floor(score), nh = s > best;
if (nh) { best = s; try { localStorage.setItem('hd_best', best); } catch (e) {} }
$('fs').textContent = s;
$('det').textContent = nh ? 'New best score' : 'Best ' + best;
submitScore(s).then(loadBoard);
setTimeout(() => { if (st === 'over') $('over').classList.remove('hide'); }, 650);
}
const mv = d => { pl.ring = Math.max(0, Math.min(2, pl.ring + d)); };
/* ---------- input ---------- */
addEventListener('keydown', e => {
if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
if (e.repeat) return;
if (st === 'menu') { if (e.code === 'Enter' || e.code === 'Space') start(); return; }
if (st === 'over') { if (e.code === 'KeyR') start(); return; }

Halo Drift Page 5
if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp') mv(-1);
if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown') mv(1);
if (e.code === 'Space' || e.code === 'ShiftLeft') pl.dir *= -1;
});
$('go').onclick = start; $('re').onclick = start;
cv.addEventListener('pointerdown', e => {
if (st !== 'play') return;
const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) /
r.height;
if (y < .18) pl.dir *= -1; else mv(x < .5 ? -1 : 1);
});
/* ---------- spawning & update ---------- */
const nd = (a, b) => ((a - b) % TAU + TAU) % TAU;
function spawnHaz() {
const ring = Math.random() * 3 | 0, len = .9 + Math.random() * 1.3 + Math.min(.6, time / 120);
let a = Math.random() * TAU;
if (ring === pl.ring && nd(a, pl.a) < len + 1.1 && nd(a, pl.a) > -1)
a = pl.a + pl.dir * (1.6 + Math.random() * 2) - (pl.dir < 0 ? len : 0);
hz.push({ ring, a, len, w: (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .55), age: 0, warn: 1.1
});
}
function spawnShard() { sh.push({ ring: Math.random() * 3 | 0, a: Math.random() * TAU, age: 0 }); }
function update(dt) {
t += dt; time += dt; score += dt * 3;
const w = 1.5 + Math.min(1.3, time / 110);
pl.a = (pl.a + pl.dir * w * dt) % TAU;
pl.r += (R[pl.ring] - pl.r) * Math.min(1, dt * 14);
trail.push({ x: CX + Math.cos(pl.a) * pl.r, y: CY + Math.sin(pl.a) * pl.r });
if (trail.length > 26) trail.shift();
comboT -= dt; if (comboT <= 0) combo = 0;
spawnH -= dt; if (spawnH <= 0) { spawnHaz(); spawnH = Math.max(.55, 1.5 - time / 70); }
spawnS -= dt; if (spawnS <= 0) { if (sh.length < 3) spawnShard(); spawnS = 1.4; }
for (const h of hz) {
h.age += dt; h.a += h.w * dt;
if (h.age > h.warn && h.age < h.warn + 4.2 && Math.abs(pl.r - R[h.ring]) < 13) {
const pad = 9 / R[h.ring], d = nd(pl.a, h.a);
if (d < h.len + pad || d > TAU - pad) { die(); return; }
}
}
hz = hz.filter(h => h.age < h.warn + 4.6);
for (const s of sh) {
s.age += dt;
const x = CX + Math.cos(s.a) * R[s.ring], y = CY + Math.sin(s.a) * R[s.ring];
const px = CX + Math.cos(pl.a) * pl.r, py = CY + Math.sin(pl.a) * pl.r;
if (!s.dead && Math.hypot(x - px, y - py) < 22) {
s.dead = true; combo = Math.min(5, combo + 1); comboT = 3.2;
const p = Math.round(10 * combo); score += p;
pops.push({ x, y, s: '+' + p, l: 1 });
for (let i = 0; i < 10; i++) { const a = Math.random() * TAU; parts.push({ x, y, vx: Math.cos(a) * 140,
vy: Math.sin(a) * 140, l: .5, c: '#3df2ff' }); }
}
}
sh = sh.filter(s => !s.dead && s.age < 7);
parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; }); parts = parts.filter(p => p.l > 0);
pops.forEach(p => { p.y -= 30 * dt; p.l -= dt; }); pops = pops.filter(p => p.l > 0);
}
/* ---------- drawing ---------- */
function arc(r, a, l, lw, c, blur, alpha) {
g.save(); g.globalAlpha = alpha; g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round';
if (blur) { g.shadowColor = c; g.shadowBlur = blur; }
g.beginPath(); g.arc(CX, CY, r, a, a + l); g.stroke(); g.restore();
}
function scene() {
g.fillStyle = '#06070d'; g.fillRect(0, 0, W, H);
g.strokeStyle = 'rgba(120,140,200,.06)'; g.lineWidth = 1;
for (let x = 0; x <= W; x += 45) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
for (let y = 0; y <= H; y += 45) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
R.forEach((r, i) => {
const act = st === 'play' && pl.ring === i;
g.strokeStyle = act ? 'rgba(61,242,255,.5)' : 'rgba(140,155,210,.2)'; g.lineWidth = act ? 2 : 1.5;

Halo Drift Page 6
g.beginPath(); g.arc(CX, CY, r, 0, TAU); g.stroke();
g.strokeStyle = 'rgba(140,155,210,.25)';
for (let k = 0; k < 48; k++) {
const a = k / 48 * TAU + t * .03 * (i % 2 ? -1 : 1);
g.beginPath(); g.moveTo(CX + Math.cos(a) * (r - 4), CY + Math.sin(a) * (r - 4)); g.lineTo(CX +
Math.cos(a) * (r + 4), CY + Math.sin(a) * (r + 4)); g.stroke();
}
});
if (st === 'menu') return;
for (const h of hz) {
if (h.age < h.warn) {
const p = .35 + .35 * Math.sin(h.age * 18);
g.save(); g.setLineDash([6, 8]); arc(R[h.ring], h.a, h.len, 3, '#ff3d7f', 0, p); g.restore();
} else {
const fade = Math.min(1, (h.warn + 4.6 - h.age) * 2.5);
arc(R[h.ring], h.a, h.len, 15, '#ff3d7f', 22, fade);
arc(R[h.ring], h.a, h.len, 5, '#ffd0de', 0, fade * .9);
}
}
for (const s of sh) {
const x = CX + Math.cos(s.a) * R[s.ring], y = CY + Math.sin(s.a) * R[s.ring];
const k = Math.min(1, s.age * 4) * (s.age > 6 ? (7 - s.age) : 1);
g.save(); g.translate(x, y); g.rotate(t * 2); g.scale(k, k);
g.shadowColor = '#3df2ff'; g.shadowBlur = 16; g.fillStyle = '#3df2ff';
g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 0); g.lineTo(0, 11); g.lineTo(-8, 0); g.fill();
g.fillStyle = '#e8fdff'; g.beginPath(); g.moveTo(0, -11); g.lineTo(3, 0); g.lineTo(0, 2); g.lineTo(-3,
0); g.fill();
g.restore();
}
}
function ship(x, y, ang) {
g.save(); g.translate(x, y); g.rotate(ang);
g.shadowColor = '#3df2ff'; g.shadowBlur = 18; g.fillStyle = '#fff';
g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.fill(); g.restore();
}
function player() {
if (st === 'over') return;
const x = CX + Math.cos(pl.a) * pl.r, y = CY + Math.sin(pl.a) * pl.r;
for (let i = 0; i < trail.length; i++) {
const q = trail[i], f = i / trail.length;
g.fillStyle = 'rgba(61,242,255,' + f * .45 + ')'; g.beginPath(); g.arc(q.x, q.y, 2 + f * 6, 0, 7);
g.fill();
}
ship(x, y, pl.a + (pl.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
}
function core() {
const pulse = 1 + Math.sin(t * 3) * .03 + (comboT > 0 ? combo * .012 : 0);
const gr = g.createRadialGradient(CX, CY, 6, CX, CY, 66 * pulse);
gr.addColorStop(0, 'rgba(61,242,255,.28)'); gr.addColorStop(1, 'rgba(61,242,255,0)');
g.fillStyle = gr; g.beginPath(); g.arc(CX, CY, 66 * pulse, 0, 7); g.fill();
g.strokeStyle = 'rgba(61,242,255,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, 48, 0, 7); g.stroke();
g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eef2fb';
g.font = '800 34px "Avenir Next","Helvetica Neue",system-ui,sans-serif';
g.fillText(st === 'menu' ? Math.floor(best) : Math.floor(score), CX, CY - 4);
g.font = '600 12px system-ui,sans-serif'; g.fillStyle = combo > 1 ? '#ffc24a' : '#8d97b3';
g.fillText(st === 'menu' ? 'best' : combo > 1 ? 'combo x' + combo : 'score', CX, CY + 22);
}
function hud() {
g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = '#8d97b3'; g.font = '600 13px
system-ui,sans-serif';
g.fillText('BEST ' + Math.max(best, Math.floor(score)), 24, 40);
if (comboT > 0) { g.fillStyle = 'rgba(255,194,74,.9)'; g.fillRect(24, 52, Math.max(0, comboT / 3.2) * 90,
3); }
g.textAlign = 'right'; g.fillStyle = '#8d97b3'; g.fillText(time.toFixed(0) + 's', W - 24, 40);
}
function draw() {
g.save();
if (shake > 0) { g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .86; }
scene();
if (st === 'menu') { const a = t * .8; ship(CX + Math.cos(a) * R[1], CY + Math.sin(a) * R[1], a + Math.PI /
2); }
else player();
core();
parts.forEach(p => { g.globalAlpha = Math.max(0, p.l); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 3,
0, 7); g.fill(); });

Halo Drift Page 7
g.globalAlpha = 1;
pops.forEach(p => { g.globalAlpha = Math.min(1, p.l * 2); g.fillStyle = '#3df2ff'; g.font = '800 18px
system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(p.s, p.x, p.y - 14); });
g.globalAlpha = 1;
if (flash > 0) { g.fillStyle = 'rgba(255,61,127,' + flash * .3 + ')'; g.fillRect(0, 0, W, H); flash =
Math.max(0, flash - .04); }
g.restore();
if (st === 'play') hud();
}
function loop(ts) {
const dt = Math.min(.033, (ts - last) / 1000 || 0); last = ts;
if (st === 'play') update(dt);
else {
t += dt;
parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; });
parts = parts.filter(p => p.l > 0);
}
draw(); requestAnimationFrame(loop);
}
reset(); requestAnimationFrame(loop);
})();
