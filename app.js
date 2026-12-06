/* Bärkorgen — Kotten plockar bär i gläntan och barnet sorterar dem i tre korgar.
   Blåbär, lingon och hjortron: färg + form + namn, drag-och-släpp, rösten säger
   vad bäret heter. Ingen timer, inga minuspoäng — fel korg ger ett vänligt nej
   och en lysande ledtråd, och korgen fylls alltid till slut. */
'use strict';

// Skolappar's snippet (kotten.js from skolappar.org): rounds for a teacher's class mode
const report = (name, value) => window.skolappar?.event(name, value);

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('sr');

const TYPER = ['blabar', 'lingon', 'hjortron'];
const TYP = {
  blabar: { namn: 'blåbär', best: 'blåbäret', f: '#5a6ac8', d: '#39418f', l: '#9aa8f0', korg: 'blåbärskorgen' },
  lingon: { namn: 'lingon', best: 'lingonet', f: '#d8423f', d: '#9d2626', l: '#f4908c', korg: 'lingonkorgen' },
  hjortron: { namn: 'hjortron', best: 'hjortronet', f: '#f2a63c', d: '#c9791a', l: '#ffd894', korg: 'hjortronkorgen' }
};
const ETIKETT = { blabar: 'BLÅBÄR', lingon: 'LINGON', hjortron: 'HJORTRON' };
const PER_RUNDA = 6;
const RUNDOR = 2;

const COL = {
  sky1: '#a9dcf2', sky2: '#d9f1f8', sky3: '#eefaf2',
  hill1: '#b6e0b8', hill2: '#cdebc6',
  grass: '#7cb86a', grassD: '#67a55c', grassL: '#93cb7c',
  moss: '#a9d78f',
  pine: '#3f7a54', pineD: '#2f6042', pineL: '#5b9a6c',
  trunk: '#8a5a35', trunkD: '#643c1e',
  bush1: '#3f7a4e', bush2: '#4f9159', bush3: '#6aab6c',
  wood: '#d09a63', woodD: '#a8743f', woodL: '#e8bd8a',
  ink: '#3f4b58', dim: '#6f7d88', cream: '#fffdf7',
  star: '#f7c948', starD: '#dfa616',
  leaf: '#4f8f4a', leafD: '#3a7038',
  mint: '#6cc3ae', mintD: '#419c87'
};

let W = 0, H = 0, DPR = 1, U = 1;
const L = {
  gy: 0, kW: 110, kottenX: 0, kottenY: 0,
  bush: { x: 0, y: 0, rx: 0, ry: 0 },
  baskets: [], br: 24,
  playR: 56, playX: 0, playY: 0,
  repR: 30, repX: 0, repY: 0,
  againX: 0, againY: 0, friX: 0, friY: 0,
  bubble: { x: 0, y: 0, w: 0, h: 0 }
};

const G = {
  screen: 'intro',      // intro | spel | klar | fri
  t: 0, last: 0,
  omgang: 0, berries: [], drag: null, nextId: 1,
  wrongT: 0, shakeK: -1, glowT: 0, glowTyp: null, fel: {},
  felBär: 0,            // berries that went to a wrong basket first (for the round's result)
  sparks: [], confetti: [], stars: 0, klarT: 0,
  mening: '', saidAt: -9, idle: 0,
  pendingT: 0, pendingFn: null,
  taste: 0
};

/* ---------------- små hjälpmedel ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(cx, cy, rx, ry, col, rot) {
  ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
}
function ci(cx, cy, r, col) { ctx.beginPath(); ctx.arc(cx, cy, Math.abs(r), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
function tri(a, b, c, col) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
function star(cx, cy, r, col, col2) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.13); ctx.strokeStyle = col2 || col; ctx.stroke();
  ctx.restore();
}
function text(str, x, y, size, col, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}
function fitText(str, x, y, size, maxW, col, align, weight) {
  let s = size;
  ctx.font = 'bold ' + Math.round(s) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  while (ctx.measureText(str).width > maxW && s > 11) {
    s -= 1;
    ctx.font = 'bold ' + Math.round(s) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  }
  text(str, x, y, s, col, align, weight);
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  pick: () => tone(420, 0.07, 'sine', 0.035, 0, 560),
  plopp: () => { tone(520, 0.09, 'sine', 0.05, 0, 300); tone(760, 0.08, 'triangle', 0.03, 0.05); },
  wrong: () => { tone(300, 0.15, 'sine', 0.04, 0, 225); tone(215, 0.18, 'sine', 0.035, 0.12, 175); },
  star: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.05, i * 0.09)); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.12)); }
};

/* ---------------- röst ---------------- */
let röst = null;
function say(str, now) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- layout ---------------- */
function layout() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(300, window.innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const porträtt = H > W;
  U = clamp(Math.min(W, H) / 760, 0.62, 1.3);

  L.gy = Math.round(H * (porträtt ? 0.615 : 0.625));
  L.bush = {
    x: W * 0.5,
    y: H * (porträtt ? 0.335 : 0.345),
    rx: Math.min(W * 0.42, H * 0.52),
    ry: Math.min(H * 0.155, W * 0.30)
  };
  L.br = clamp(Math.min(W, H) * 0.040, 17, 32);

  const top = Math.round(H * (porträtt ? 0.655 : 0.665));
  const bh = Math.min(H * 0.245, W * 0.30, 250);
  const bw = Math.min(W * 0.265, 250, H * 0.40);
  const gap = bw * 1.13;
  L.baskets = TYPER.map((typ, i) => ({ typ: typ, x: W * 0.5 + (i - 1) * gap, ytop: top, w: bw, h: bh }));

  L.kW = clamp(Math.min(W, H) * 0.155, 76, 140);
  L.kottenX = W * (porträtt ? 0.895 : 0.885);
  L.kottenY = L.gy;

  L.playR = clamp(Math.min(W, H) * 0.095, 42, 74);
  L.playX = W * 0.5;
  L.playY = H * (porträtt ? 0.70 : 0.72);
  L.repR = clamp(Math.min(W, H) * 0.045, 22, 36);
  L.repX = W - L.repR - 12 * U;
  L.repY = L.repR + 12 * U;
  L.againX = W * 0.36;
  L.againY = H * 0.55;
  L.friX = W * 0.64;
  L.friY = L.againY;

  const bubW = Math.min(W * 0.74, 720);
  L.bubble = { x: Math.max(84, W * 0.5 - bubW / 2), y: H * 0.028, w: bubW, h: clamp(H * 0.075, 50, 82) };
}

/* ---------------- bären ---------------- */
function bärHem(slot) {
  const col = slot % 3, rad = (slot / 3) | 0;
  return {
    x: L.bush.x + (col - 1) * L.bush.rx * 0.64 + (hash(slot + 7) - 0.5) * 14 * U,
    y: L.bush.y + (rad ? 1 : -1) * L.bush.ry * 0.40 + (hash(slot + 3) - 0.5) * 12 * U
  };
}
function korgFack(korgIdx, slot) {
  const b = L.baskets[korgIdx];
  const col = slot % 3, rad = (slot / 3) | 0;
  return {
    x: b.x + (col - 1) * b.w * 0.25,
    y: b.ytop + b.h * (rad ? 0.34 : 0.20)
  };
}
function bärPos(b) {
  if (b.x != null && b.y != null) return { x: b.x, y: b.y };
  if (b.korg != null) return korgFack(b.korg, b.kslot);
  return bärHem(b.slot);
}
function sägBubbla(str) { G.mening = str; live.textContent = str; }

function nyaBär(n, behåll) {
  // två av varje sort, blandade platser. behåll=true behåller det som redan
  // ligger i korgarna, så korgen fylls på omgång för omgång.
  const kvar = behåll ? G.berries.filter(b => b.korg != null) : [];
  const typLista = [];
  for (let i = 0; i < n; i++) typLista.push(TYPER[i % TYPER.length]);
  for (let i = typLista.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = typLista[i]; typLista[i] = typLista[j]; typLista[j] = t;
  }
  G.berries = kvar;
  G.drag = null;
  G.fel = {};
  for (let i = 0; i < n; i++) {
    G.berries.push({ id: G.nextId++, typ: typLista[i], slot: i, done: false, korg: null, kslot: 0, x: null, y: null });
  }
}

function startSpel(första) {
  audio();
  G.screen = 'spel';
  G.omgang = 0; G.stars = 0; G.klarT = 0;
  G.sparks = []; G.confetti = []; G.pendingT = 0; G.pendingFn = null;
  G.glowT = 0; G.glowTyp = null; G.shakeK = -1; G.wrongT = 0; G.felBär = 0;
  nyaBär(PER_RUNDA);
  G.mening = '';
  report('round_start');   // a round = one game, until the baskets are full
  say(första ? 'Sortera bären i korgarna!' : 'Nu plockar vi bär igen!', true);
}

/* ---------------- rita bär ---------------- */
function drawBär(typ, x, y, r, t, glöd) {
  const T = TYP[typ];
  ctx.save();
  if (glöd) {
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.0);
    g.addColorStop(0, 'rgba(255,255,255,.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  el(x + r * 0.12, y + r * 0.92, r * 0.78, r * 0.22, '#2d4a2a');
  ctx.globalAlpha = 1;

  if (typ === 'hjortron') {
    // knottrigt, gult hjortron: fyra sammanväxta knoppar
    const lob = [
      [-0.30, -0.06, 0.62], [0.28, -0.16, 0.56], [0.04, 0.26, 0.60], [-0.02, -0.40, 0.44]
    ];
    for (const l of lob) {
      ci(x + l[0] * r, y + l[1] * r, l[2] * r, T.d);
    }
    for (const l of lob) {
      ci(x + l[0] * r - r * 0.04, y + l[1] * r - r * 0.05, l[2] * r * 0.86, T.f);
    }
    for (const l of lob) {
      ci(x + l[0] * r - r * 0.16, y + l[1] * r - r * 0.18, l[2] * r * 0.34, T.l);
    }
    // blad under
    el(x - r * 0.72, y + r * 0.60, r * 0.34, r * 0.16, COL.leafD, -0.5);
    el(x + r * 0.62, y + r * 0.66, r * 0.34, r * 0.16, COL.leaf, 0.5);
  } else {
    // rund bärkropp
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.40, r * 0.15, x, y, r);
    g.addColorStop(0, T.l);
    g.addColorStop(0.55, T.f);
    g.addColorStop(1, T.d);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.10); ctx.strokeStyle = T.d; ctx.stroke();
    // glans
    ctx.globalAlpha = 0.75;
    el(x - r * 0.32, y - r * 0.38, r * 0.26, r * 0.17, '#ffffff', -0.6);
    ctx.globalAlpha = 1;
    if (typ === 'blabar') {
      // liten krona överst
      ctx.strokeStyle = T.d; ctx.lineWidth = Math.max(1.4, r * 0.09);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.12, y - r * 0.98);
        ctx.lineTo(x + Math.cos(a) * r * 0.34, y - r * 0.72);
        ctx.stroke();
      }
    } else {
      // lingon: två små blad och en stjälk
      el(x - r * 0.54, y - r * 0.86, r * 0.30, r * 0.15, COL.leaf, -0.55);
      el(x + r * 0.36, y - r * 0.92, r * 0.28, r * 0.14, COL.leafD, 0.45);
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = Math.max(1.4, r * 0.08);
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.92); ctx.lineTo(x, y - r * 1.20); ctx.stroke();
    }
  }
  ctx.restore();
}

/* ---------------- korg ---------------- */
function korgBak(b) {
  const hw = b.w / 2, yt = b.ytop, h = b.h;
  // mörk insida (öppningen)
  ctx.beginPath();
  ctx.moveTo(b.x - hw, yt);
  ctx.lineTo(b.x + hw, yt);
  ctx.lineTo(b.x + hw * 0.88, yt + h * 0.44);
  ctx.lineTo(b.x - hw * 0.88, yt + h * 0.44);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, yt, 0, yt + h * 0.44);
  g.addColorStop(0, '#4a3221');
  g.addColorStop(1, '#8a6039');
  ctx.fillStyle = g; ctx.fill();
  // ljus bakkant
  ctx.strokeStyle = 'rgba(255,236,206,.6)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(b.x - hw + 5, yt + 3); ctx.lineTo(b.x + hw - 5, yt + 3); ctx.stroke();
}

function korgFram(b, glöd, skaka) {
  const hw = b.w / 2, yt = b.ytop, h = b.h;
  const sk = skaka || 0;
  ctx.save();
  ctx.translate(b.x + sk, 0);
  // framsidan: trapets, bredare upptill
  const y0 = yt + h * 0.32, y1 = yt + h;
  ctx.beginPath();
  ctx.moveTo(-hw, y0);
  ctx.lineTo(hw, y0);
  ctx.lineTo(hw * 0.86, y1);
  ctx.lineTo(-hw * 0.86, y1);
  ctx.closePath();
  const g = ctx.createLinearGradient(-hw, 0, hw, 0);
  g.addColorStop(0, '#b7834f');
  g.addColorStop(0.35, COL.wood);
  g.addColorStop(0.72, '#c48d55');
  g.addColorStop(1, '#a77544');
  ctx.fillStyle = g; ctx.fill();

  // flätning: lodräta spjälor
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(112,74,38,.30)'; ctx.lineWidth = Math.max(2, hw * 0.035);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * hw * 0.28, y0);
    ctx.lineTo(i * hw * 0.245, y1);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,242,220,.28)'; ctx.lineWidth = Math.max(2, h * 0.026);
  for (let k = 1; k <= 3; k++) {
    const yy = y0 + (y1 - y0) * (k / 4);
    ctx.beginPath(); ctx.moveTo(-hw, yy); ctx.lineTo(hw, yy); ctx.stroke();
  }
  // skugga nertill
  const gs = ctx.createLinearGradient(0, y1 - h * 0.18, 0, y1);
  gs.addColorStop(0, 'rgba(80,48,22,0)'); gs.addColorStop(1, 'rgba(80,48,22,.22)');
  ctx.fillStyle = gs; ctx.fillRect(-hw, y1 - h * 0.18, hw * 2, h * 0.18);
  ctx.restore();

  // kant/rand högst upp med bärets färg
  rr(-hw, y0 - h * 0.045, hw * 2, h * 0.115, h * 0.055);
  ctx.fillStyle = TYP[b.typ].f; ctx.fill();
  ctx.strokeStyle = TYP[b.typ].d; ctx.lineWidth = Math.max(2, h * 0.014); ctx.stroke();
  // ljus överkant
  ctx.globalAlpha = 0.5;
  rr(-hw + hw * 0.06, y0 - h * 0.032, hw * 1.88, h * 0.035, h * 0.02);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.globalAlpha = 1;

  if (glöd > 0) {
    ctx.globalAlpha = glöd * (0.55 + 0.45 * Math.sin(G.t * 7));
    rr(-hw - 6, y0 - h * 0.09, hw * 2 + 12, y1 - y0 + h * 0.13, 20);
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 7; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawEtikett(b, n) {
  const w = b.w * 0.86, h = Math.max(34, b.h * 0.19);
  const x = b.x - w / 2, y = b.ytop + b.h + Math.max(10, H * 0.012);
  ctx.globalAlpha = 0.95;
  rr(x, y, w, h, h * 0.32);
  ctx.fillStyle = 'rgba(255,253,247,.94)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.13)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.globalAlpha = 1;
  const r = Math.min(h * 0.30, b.w * 0.055);
  drawBär(b.typ, x + h * 0.52, y + h * 0.5, r, 0, false);
  fitText(ETIKETT[b.typ], x + h * 0.86, y + h * 0.5, h * 0.44, w - h * 1.1, COL.ink, 'left');
  if (n > 0) {
    ctx.globalAlpha = 0.9;
    ci(x + w - h * 0.34, y + h * 0.5, h * 0.30, TYP[b.typ].l);
    text(String(n), x + w - h * 0.34, y + h * 0.5 + 1, h * 0.36, TYP[b.typ].d);
    ctx.globalAlpha = 1;
  }
}

/* ---------------- landskap ---------------- */
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  g.addColorStop(0, COL.sky1);
  g.addColorStop(0.6, COL.sky2);
  g.addColorStop(1, COL.sky3);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function drawSol() {
  const r = clamp(Math.min(W, H) * 0.045, 16, 34);
  const x = W * 0.10, y = H * 0.14;
  ctx.globalAlpha = 0.18;
  ci(x, y, r * 2.6, '#fff3b8');
  ctx.globalAlpha = 1;
  ci(x, y, r, '#ffe07a');
}
function drawKullar() {
  el(W * 0.22, L.gy + H * 0.02, W * 0.46, H * 0.20, COL.hill2);
  el(W * 0.78, L.gy + H * 0.05, W * 0.50, H * 0.22, COL.hill1);
}
function drawGran(x, gy, h, w) {
  ctx.fillStyle = COL.trunk; ctx.fillRect(x - h * 0.018, gy - h * 0.22, h * 0.036, h * 0.24);
  for (let k = 0; k < 3; k++) {
    const y = gy - h * (0.18 + k * 0.24), hw = w * (1 - k * 0.22) / 2;
    tri([x - hw, y], [x + hw, y], [x, y - h * 0.34], k % 2 ? COL.pine : COL.pineD);
  }
}
function drawSkog() {
  const gy = L.gy - H * 0.02;
  const hh = Math.min(H * 0.30, W * 0.20);
  drawGran(W * 0.08, gy, hh * 0.9, hh * 0.5);
  drawGran(W * 0.20, gy, hh * 0.65, hh * 0.4);
  drawGran(W * 0.93, gy, hh * 0.95, hh * 0.52);
  drawGran(W * 0.80, gy, hh * 0.62, hh * 0.38);
}
function drawMark() {
  ctx.fillStyle = COL.grass;
  ctx.beginPath();
  ctx.moveTo(0, L.gy);
  ctx.quadraticCurveTo(W * 0.5, L.gy - H * 0.03, W, L.gy);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  // ljusare band
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(0, L.gy + H * 0.005);
  ctx.quadraticCurveTo(W * 0.5, L.gy - H * 0.025, W, L.gy + H * 0.005);
  ctx.lineTo(W, L.gy + H * 0.03);
  ctx.quadraticCurveTo(W * 0.5, L.gy, 0, L.gy + H * 0.03);
  ctx.closePath(); ctx.fillStyle = COL.grassL; ctx.fill();
  ctx.globalAlpha = 1;
  // grästrån
  ctx.strokeStyle = COL.grassD; ctx.lineWidth = Math.max(1.5, 2 * U);
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 3.3) * W, y = L.gy + 6 + hash(i * 7.7) * (H - L.gy) * 0.9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - 9 * U, x + 7 * U, y - 13 * U); ctx.stroke();
  }
}
function drawBuske() {
  const b = L.bush;
  ctx.globalAlpha = 0.20;
  el(b.x, b.y + b.ry * 0.86, b.rx * 0.92, b.ry * 0.30, '#2d4a2a');
  ctx.globalAlpha = 1;
  const blobs = [
    [-0.62, 0.10, 0.46], [-0.30, -0.24, 0.50], [0.06, -0.34, 0.54],
    [0.44, -0.16, 0.46], [0.68, 0.14, 0.40], [0.0, 0.18, 0.52], [-0.06, -0.02, 0.58]
  ];
  for (const s of blobs) {
    el(b.x + s[0] * b.rx, b.y + s[1] * b.ry, b.rx * s[2], b.ry * s[2] * 0.92, COL.bush1);
  }
  for (const s of blobs) {
    el(b.x + s[0] * b.rx - 2, b.y + s[1] * b.ry - 4, b.rx * s[2] * 0.86, b.ry * s[2] * 0.78, COL.bush2);
  }
  ctx.globalAlpha = 0.75;
  for (const s of blobs) {
    el(b.x + s[0] * b.rx - b.rx * 0.03, b.y + s[1] * b.ry - b.ry * 0.10, b.rx * s[2] * 0.52, b.ry * s[2] * 0.44, COL.bush3);
  }
  ctx.globalAlpha = 1;
  // några blad
  for (let i = 0; i < 9; i++) {
    const a = hash(i * 5.1) * Math.PI * 2;
    const x = b.x + Math.cos(a) * b.rx * 0.86, y = b.y + Math.sin(a) * b.ry * 0.80;
    el(x, y, b.rx * 0.09, b.ry * 0.13, COL.leafD, a);
  }
}

/* ---------------- Kotten ---------------- */
function drawKotten() {
  const w = L.kW;
  const bob = Math.sin(G.t * 2.2) * 2 * U;
  ctx.globalAlpha = 0.18;
  el(L.kottenX, L.kottenY + 2, w * 0.32, w * 0.10, '#2d4a2a');
  ctx.globalAlpha = 1;
  KOTTEN.drawAtFeet(ctx, L.kottenX, L.kottenY + bob, w, {});
}

/* ---------------- bubbel & knappar ---------------- */
function drawBubbla(str) {
  const b = L.bubble;
  ctx.globalAlpha = 0.96;
  rr(b.x, b.y, b.w, b.h, b.h * 0.34);
  ctx.fillStyle = COL.cream; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.12)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 1;
  fitText(str, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h * 0.42, b.w - 28, COL.ink, 'center');
}
function drawHögtalare(x, y, r, pulse) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,253,247,.94)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.16)'; ctx.lineWidth = 2; ctx.stroke();
  const s = r * 0.46;
  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.85, y - s * 0.35);
  ctx.lineTo(x - s * 0.30, y - s * 0.35);
  ctx.lineTo(x + s * 0.18, y - s * 0.85);
  ctx.lineTo(x + s * 0.18, y + s * 0.85);
  ctx.lineTo(x - s * 0.30, y + s * 0.35);
  ctx.lineTo(x - s * 0.85, y + s * 0.35);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(2, r * 0.09); ctx.lineCap = 'round';
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(x + s * 0.28, y, s * (0.42 + i * 0.34), -0.9, 0.9);
    ctx.stroke();
  }
  ctx.restore();
}
function drawVidare(cx, cy, r, typ, etikett) {
  const puls = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.globalAlpha = 0.22;
  ci(cx, cy + r * 0.10, r * puls * 1.03, '#2f6042');
  ctx.globalAlpha = 1;
  ci(cx, cy, r * puls, '#6cc3ae');
  ctx.strokeStyle = '#419c87'; ctx.lineWidth = Math.max(3, r * 0.07); ctx.stroke();
  const s = r * 0.40;
  ctx.fillStyle = COL.cream;
  if (typ === 'play') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.55, cy - s);
    ctx.lineTo(cx + s * 1.0, cy);
    ctx.lineTo(cx - s * 0.55, cy + s);
    ctx.closePath(); ctx.fill();
  } else if (typ === 'right') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.7, cy - s * 0.9);
    ctx.lineTo(cx + s * 0.75, cy);
    ctx.lineTo(cx - s * 0.7, cy + s * 0.9);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.lineWidth = Math.max(4, r * 0.16); ctx.strokeStyle = COL.cream; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.95, -0.5, Math.PI * 1.55);
    ctx.stroke();
    tri([cx + s * 0.55, cy - s * 0.95], [cx + s * 1.05, cy - s * 0.35], [cx + s * 0.15, cy - s * 0.35], COL.cream);
  }
  ctx.restore();
  if (etikett) text(etikett, cx, cy + r * 1.35, Math.max(13, 15 * U), COL.dim, 'center', 'normal');
}

/* ---------------- skärmar ---------------- */
function drawSpelVärld() {
  drawSky(); drawSol(); drawKullar(); drawSkog(); drawMark(); drawBuske();
}

function drawIntro() {
  ctx.fillStyle = 'rgba(240,251,246,.55)';
  ctx.fillRect(0, 0, W, H);
  text('Bärkorgen', W * 0.5, H * 0.16, clamp(W * 0.075, 32, 62), COL.ink, 'center');
  fitText('Plocka bären och lägg dem i rätt korg', W * 0.5, H * 0.16 + clamp(W * 0.060, 26, 44),
    clamp(W * 0.032, 16, 26), W * 0.86, COL.dim, 'center', 'normal');

  // en korg på marken med tre bär ovanför
  const bw = Math.min(W * 0.34, 280), bh = Math.min(H * 0.22, W * 0.20);
  const prov = { x: W * 0.5, ytop: L.gy - bh, w: bw, h: bh, typ: 'lingon' };
  korgBak(prov);
  korgFram(prov, 0, 0);
  const r = clamp(Math.min(W, H) * 0.050, 18, 38);
  const y = prov.ytop - r * 1.15;
  drawBär('blabar', W * 0.5 - r * 2.6, y + r * 0.3, r, 0, false);
  drawBär('lingon', W * 0.5, y - r * 0.15, r, 0, false);
  drawBär('hjortron', W * 0.5 + r * 2.6, y + r * 0.3, r, 0, false);
  drawVidare(L.playX, L.playY, L.playR, 'play', 'tryck för att plocka');
}
function drawKlar() {
  ctx.fillStyle = 'rgba(255,253,247,.72)';
  ctx.fillRect(0, 0, W, H);
  fitText('Bärkorgen är full!', W * 0.5, H * 0.15, clamp(W * 0.058, 26, 50), COL.ink, 'center');
  fitText('Mums, vad gott!', W * 0.5, H * 0.15 + clamp(W * 0.050, 22, 40), clamp(W * 0.030, 15, 24), COL.dim, 'center', 'normal');
  for (let i = 0; i < 3; i++) {
    const p = clamp((G.klarT - 0.2 - i * 0.25) / 0.4, 0, 1);
    const r = clamp(W * 0.032, 16, 34) * (0.6 + 0.4 * p) * (1 + 0.06 * Math.sin(G.t * 5 + i));
    star(W * 0.5 + (i - 1) * clamp(W * 0.075, 44, 78), H * 0.31, r, COL.star, COL.starD);
  }
  drawVidare(L.againX, L.againY, L.playR * 0.82, 'again', 'en gång till');
  drawVidare(L.friX, L.friY, L.playR * 0.82, 'play', 'leka fritt');
}

/* ---------------- rita spel ---------------- */
function draw() {
  if (G.screen === 'intro') {
    drawSpelVärld();
    drawKotten();
    drawIntro();
    return;
  }
  drawSpelVärld();

  // korgar: bak, innehåll, fram
  const antal = [0, 0, 0];
  for (const b of G.berries) if (b.korg != null) antal[b.korg]++;

  for (let i = 0; i < L.baskets.length; i++) korgBak(L.baskets[i]);

  const skaka = (i) => G.shakeK === i && G.wrongT > 0 ? Math.sin(G.t * 60) * 8 * U * clamp(G.wrongT / 0.6, 0, 1) : 0;

  // bär som redan ligger i korg (bara de som hunnit landa)
  for (const b of G.berries) {
    if (b.korg == null) continue;
    const p = korgFack(b.korg, b.kslot);
    const pop = b.pop ? clamp(b.pop, 0, 1) : 1;
    drawBär(b.typ, p.x + skaka(b.korg), p.y, L.br * 0.86 * (0.7 + 0.3 * pop), G.t, false);
  }
  for (let i = 0; i < L.baskets.length; i++) {
    const glöd = (G.glowT > 0 && G.glowTyp === L.baskets[i].typ) ? clamp(G.glowT / 2, 0, 1) : 0;
    korgFram(L.baskets[i], glöd, skaka(i));
  }
  for (let i = 0; i < L.baskets.length; i++) drawEtikett(L.baskets[i], antal[i]);

  // bär kvar i busken / i handen
  for (const b of G.berries) {
    if (b.korg != null) continue;
    const p = bärPos(b);
    const ärDrag = G.drag && G.drag.id === b.id;
    const glöd = (G.glowT > 0 && G.glowTyp === b.typ && !ärDrag) ? clamp(G.glowT / 2, 0, 1) : 0;
    drawBär(b.typ, p.x, p.y, L.br * (ärDrag ? 1.18 : 1), G.t, glöd > 0);
  }

  drawKotten();

  // gnistor
  for (const s of G.sparks) {
    ctx.globalAlpha = clamp(s.life, 0, 1);
    ci(s.x, s.y, s.r, s.col);
  }
  ctx.globalAlpha = 1;

  if (G.screen === 'klar') {
    drawKlar();
    for (const c of G.confetti) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.globalAlpha = clamp(c.life / 2, 0, 1);
      ctx.fillStyle = c.col; ctx.fillRect(-4 * U, -7 * U, 8 * U, 14 * U);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    return;
  }

  drawBubbla(G.mening || 'Sortera bären i korgarna!');
  if (G.screen === 'fri') {
    drawVidare(L.repX, L.repY, L.repR * 0.95, 'play');
  } else {
    drawHögtalare(L.repX, L.repY, L.repR, true);
  }
}

/* ---------------- logik ---------------- */
function gnistor(x, y, n, col) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 110) * U;
    G.sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, r: 2 + Math.random() * 4, col: col, life: 1 });
  }
}
function konfetti() {
  const färger = ['#f7c948', '#6cc3ae', '#d8423f', '#5a6ac8', '#f2a63c'];
  for (let i = 0; i < 60; i++) {
    G.confetti.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
      vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 140,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6,
      col: färger[(Math.random() * färger.length) | 0], life: 3
    });
  }
}

function korgUnder(punkt) {
  let bäst = -1, bästD = 1e9;
  for (let i = 0; i < L.baskets.length; i++) {
    const b = L.baskets[i];
    const hw = b.w / 2 * 1.02;
    if (Math.abs(punkt.x - b.x) <= hw &&
      punkt.y >= b.ytop - b.h * 0.10 && punkt.y <= b.ytop + b.h * 1.06) {
      const d = Math.abs(punkt.x - b.x);
      if (d < bästD) { bästD = d; bäst = i; }
    }
  }
  return bäst;
}

function plockaBär(punkt) {
  let bäst = null, bästD = 1e9;
  for (const b of G.berries) {
    if (b.korg != null) continue;
    const p = bärPos(b);
    const d = Math.hypot(p.x - punkt.x, p.y - punkt.y);
    if (d < Math.max(L.br * 2.1, 44) && d < bästD) { bästD = d; bäst = b; }
  }
  return bäst;
}

function släpp(b, punkt) {
  const k = korgUnder(punkt);
  if (k < 0) {
    if (G.screen === 'fri') { b.x = punkt.x; b.y = punkt.y; sfx.plopp(); }
    else { b.x = null; b.y = null; tone(240, 0.06, 'sine', 0.02, 0, 200); }
    return;
  }
  if (G.screen === 'fri') {
    const n = G.berries.filter(x => x.korg === k).length;
    if (n >= 6) {
      // korgen är full: töm den med ett pling
      G.berries = G.berries.filter(x => x.korg !== k);
      gnistor(L.baskets[k].x, L.baskets[k].ytop + L.baskets[k].h * 0.4, 16, TYP[L.baskets[k].typ].l);
      sfx.star();
      say('Oj, korgen blev full!');
    }
    b.korg = k; b.kslot = G.berries.filter(x => x.korg === k).length - 1;
    b.x = null; b.y = null; b.pop = 0;
    sfx.plopp();
    return;
  }
  if (b.typ === L.baskets[k].typ) {
    b.korg = k;
    b.kslot = G.berries.filter(x => x.korg === k).length - 1;
    b.x = null; b.y = null; b.pop = 0;
    sfx.plopp();
    gnistor(L.baskets[k].x, L.baskets[k].ytop + L.baskets[k].h * 0.25, 10, TYP[b.typ].l);
    sägBubbla(TYP[b.typ].namn + '!');
    if (G.t - G.saidAt > 0.35) say(TYP[b.typ].namn + '!');
    G.wrongT = 0;
    if (G.berries.every(x => x.korg != null)) {
      G.pendingT = 0.9;
      G.pendingFn = nästaOmgång;
    }
  } else {
    b.x = null; b.y = null;
    G.wrongT = 0.65;
    G.shakeK = k;
    sfx.wrong();
    if (!G.fel[b.id]) G.felBär++;
    report('hint');
    G.fel[b.id] = (G.fel[b.id] || 0) + 1;
    say('Nej, ' + TYP[b.typ].best + ' ska i ' + TYP[b.typ].korg + '.');
    if (G.fel[b.id] >= 2) { G.glowTyp = b.typ; G.glowT = 6; }
  }
}

function nästaOmgång() {
  G.omgang++;
  if (G.omgang < RUNDOR) {
    nyaBär(PER_RUNDA, true);
    say('Fler bär i busken!', true);
  } else {
    G.screen = 'klar';
    G.klarT = 0;
    G.stars = 3;
    /* the share of the game's berries that went to the right basket at the first try */
    const alla = RUNDOR * PER_RUNDA;
    report('round_done', Math.round(100 * (alla - G.felBär) / alla));
    konfetti();
    sfx.win();
    say('Bärkorgen är full! Mums, vad gott!', true);
  }
}

function startFri() {
  G.screen = 'fri';
  G.berries = [];
  G.drag = null;
  G.glowT = 0;
  G.pendingT = 0; G.pendingFn = null;
  say('Leka fritt! Tryck i busken så kommer det bär.', true);
}

/* ---------------- pek ---------------- */
function pt(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
cv.addEventListener('pointerdown', (e) => {
  audio();
  const p = pt(e);
  if (G.screen === 'intro') {
    if (Math.hypot(p.x - L.playX, p.y - L.playY) <= L.playR * 1.3) startSpel(true);
    return;
  }
  if (G.screen === 'klar') {
    if (Math.hypot(p.x - L.againX, p.y - L.againY) <= L.playR * 1.1) { startSpel(false); return; }
    if (Math.hypot(p.x - L.friX, p.y - L.friY) <= L.playR * 1.1) { startFri(); return; }
    return;
  }
  if (G.screen === 'fri') {
    if (Math.hypot(p.x - L.repX, p.y - L.repY) <= L.repR * 1.6) { startSpel(false); return; }
  } else {
    if (Math.hypot(p.x - L.repX, p.y - L.repY) <= L.repR * 1.5) {
      say(G.mening || 'Sortera bären i korgarna!', true);
      return;
    }
  }

  const b = plockaBär(p);
  if (b) {
    const q = bärPos(b);
    G.drag = { id: b.id, dx: q.x - p.x, dy: q.y - p.y };
    b.x = q.x; b.y = q.y;
    sfx.pick();
    if (G.t - G.saidAt > 1.0) say(TYP[b.typ].namn, false);
    return;
  }
  if (G.screen === 'fri') {
    // tryck i busken: ett nytt bär
    const nära = Math.hypot(p.x - L.bush.x, p.y - L.bush.y) < Math.max(L.bush.rx, L.bush.ry) * 1.1;
    if (nära && G.berries.length < 14) {
      const typ = TYPER[(Math.random() * 3) | 0];
      const b2 = { id: G.nextId++, typ: typ, slot: 0, done: false, korg: null, kslot: 0, x: p.x, y: p.y };
      G.berries.push(b2);
      gnistor(p.x, p.y, 6, TYP[typ].l);
      sfx.pick();
    }
  }
}, { passive: true });

cv.addEventListener('pointermove', (e) => {
  if (!G.drag) return;
  const b = G.berries.find(x => x.id === G.drag.id);
  if (!b) { G.drag = null; return; }
  const p = pt(e);
  b.x = p.x + G.drag.dx;
  b.y = p.y + G.drag.dy;
  // markera korgen under fingret
  const k = korgUnder({ x: b.x, y: b.y });
  G.hoverK = k;
}, { passive: true });

function avslutaPek(e) {
  if (!G.drag) return;
  const b = G.berries.find(x => x.id === G.drag.id);
  const p = pt(e);
  G.drag = null;
  if (b) släpp(b, p);
  G.hoverK = -1;
}
cv.addEventListener('pointerup', avslutaPek, { passive: true });
cv.addEventListener('pointercancel', (e) => {
  if (!G.drag) return;
  const b = G.berries.find(x => x.id === G.drag.id);
  G.drag = null;
  if (b) { b.x = null; b.y = null; }
  G.hoverK = -1;
}, { passive: true });

/* ---------------- uppdatering ---------------- */
function update(dt) {
  G.t += dt;
  if (Math.abs(window.innerWidth - W) > 1 || Math.abs(window.innerHeight - H) > 1) layout();

  if (G.wrongT > 0) G.wrongT = Math.max(0, G.wrongT - dt);
  if (G.glowT > 0) G.glowT = Math.max(0, G.glowT - dt);
  if (G.screen === 'klar') G.klarT += dt;
  for (const b of G.berries) if (b.pop != null && b.pop < 1) b.pop = Math.min(1, b.pop + dt * 7);

  for (let i = G.sparks.length - 1; i >= 0; i--) {
    const s = G.sparks[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt;
    s.life -= dt * 1.4;
    if (s.life <= 0) G.sparks.splice(i, 1);
  }
  for (let i = G.confetti.length - 1; i >= 0; i--) {
    const c = G.confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.life -= dt * 0.35;
    if (c.y > H + 30 || c.life <= 0) G.confetti.splice(i, 1);
  }
  if (G.pendingT > 0) {
    G.pendingT -= dt;
    if (G.pendingT <= 0 && G.pendingFn) { const f = G.pendingFn; G.pendingFn = null; f(); }
  }
}

/* ---------------- start ---------------- */
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(layout, 140));

layout();
G.screen = 'intro';
nyaBär(PER_RUNDA);

function frame(ts) {
  const now = ts / 1000;
  let dt = G.last ? now - G.last : 0;
  G.last = now;
  dt = clamp(dt, 0, 0.05);
  try { update(dt); draw(); } catch (err) { (window.__errs = window.__errs || []).push(String(err)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}

/* ---------------- testkrok ---------------- */
function pek(type, x, y) {
  cv.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, pointerType: 'touch', isPrimary: true }));
}
function tryck(x, y) { pek('pointerdown', x, y); pek('pointerup', x, y); }
window.__bk = {
  state: () => ({
    screen: G.screen, omgang: G.omgang, stars: G.stars, mening: G.mening,
    antal: L.baskets.map((b, i) => G.berries.filter(x => x.korg === i).length),
    kvar: G.berries.filter(b => b.korg == null).map(b => ({ id: b.id, typ: b.typ, slot: b.slot })),
    berries: G.berries.map(b => ({ id: b.id, typ: b.typ, korg: b.korg, kslot: b.kslot })),
    glide: !!G.drag, errs: window.__errs || [],
    layout: {
      w: W, h: H, gy: L.gy, br: Math.round(L.br),
      bush: { x: Math.round(L.bush.x), y: Math.round(L.bush.y), rx: Math.round(L.bush.rx), ry: Math.round(L.bush.ry) },
      baskets: L.baskets.map(b => ({ typ: b.typ, x: Math.round(b.x), ytop: Math.round(b.ytop), w: Math.round(b.w), h: Math.round(b.h) })),
      kotten: { x: Math.round(L.kottenX), y: Math.round(L.kottenY), w: Math.round(L.kW) },
      play: { x: Math.round(L.playX), y: Math.round(L.playY), r: Math.round(L.playR) },
      rep: { x: Math.round(L.repX), y: Math.round(L.repY), r: Math.round(L.repR) },
      again: { x: Math.round(L.againX), y: Math.round(L.againY) },
      fri: { x: Math.round(L.friX), y: Math.round(L.friY) }
    }
  }),
  play: () => { startSpel(true); return window.__bk.state(); },
  playIntro: () => { tryck(L.playX, L.playY); return window.__bk.state(); },
  tapAt: (x, y) => { tryck(x, y); return window.__bk.state(); },
  pos: (id) => {
    const b = G.berries.find(x => x.id === id);
    if (!b) return null;
    const p = (b.korg != null) ? korgFack(b.korg, b.kslot) : bärHem(b.slot);
    return { x: Math.round(p.x), y: Math.round(p.y) };
  },
  drag: (id, korgIdx) => {
    const b = G.berries.find(x => x.id === id);
    if (!b) return { ok: false };
    const p = bärPos(b);
    const k = L.baskets[korgIdx];
    const mål = { x: k.x, y: k.ytop + k.h * 0.45 };
    pek('pointerdown', p.x, p.y);
    pek('pointermove', (p.x + mål.x) / 2, (p.y + mål.y) / 2);
    pek('pointermove', mål.x, mål.y);
    pek('pointerup', mål.x, mål.y);
    return { ok: true, state: window.__bk.state() };
  },
  // släpp bär utanför alla korgar
  dropAt: (id, x, y) => {
    const p = window.__bk.pos(id);
    if (!p) return { ok: false };
    pek('pointerdown', p.x, p.y);
    pek('pointermove', x, y);
    pek('pointerup', x, y);
    return window.__bk.state();
  },
  step: (ms) => { const n = Math.max(1, Math.round(ms / 16)); for (let i = 0; i < n; i++) update(0.016); return window.__bk.state(); },
  auto: (slump) => {
    const log = [];
    startSpel(true);
    let guard = 0;
    while (G.screen !== 'klar' && guard++ < 40) {
      const kvar = G.berries.filter(b => b.korg == null);
      if (!kvar.length) { window.__bk.step(1200); continue; }
      const b = kvar[0];
      const idx = slump ? (Math.random() * 3) | 0 : TYPER.indexOf(b.typ);
      window.__bk.drag(b.id, idx);
      window.__bk.step(1200);
      log.push({ typ: b.typ, korg: idx, screen: G.screen });
    }
    return { log: log, state: window.__bk.state() };
  },
  fri: () => { startFri(); return window.__bk.state(); }
};