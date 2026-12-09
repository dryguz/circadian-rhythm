// Model dwuprocesowy (Borbély 1982): proces S (presja snu) i proces C (zegar).
// Stałe czasowe S: wartości ilustracyjne z zakresu zmierzonego u ludzi
// (Rusterholz i in. 2010: narastanie 14,1–26,4 h, zanik 1,2–2,9 h).
import { s, svgRoot, fmt, bindTip } from './util.js';

export const TAU_RISE = 18;  // h, narastanie S w czuwaniu
export const TAU_FALL = 2.5; // h, zanik S we śnie

export function initTwoProcess() {
  const box = document.getElementById('tp-chart');
  if (!box) return;
  const bedIn = document.getElementById('tp-bed');
  const bedOut = document.getElementById('tp-bed-out');
  const btns = document.querySelectorAll('#tp-scn button');
  let scenario = 'normal';
  btns.forEach((b) => b.addEventListener('click', () => {
    scenario = b.dataset.s;
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  bedIn.addEventListener('input', draw);

  function simulate(bed) {
    // 3 doby od 7:00 dnia 1. Sen trwa 8 h od 'bed'. Scenariusz 'allnighter': brak snu w nocy 1.
    const start = 7, hours = 72, dt = 0.1;
    let S = 0.25; // jednostki względne; 2 doby rozbiegu, żeby wejść w stan ustalony
    const out = [];
    for (let t = -48; t <= hours + 1e-9; t += dt) {
      const clock = start + t;
      const sinceBed = ((clock - bed) % 24 + 24) % 24;
      let asleep = sinceBed < 8;
      if (scenario === 'allnighter' && t >= 0 && clock >= bed && clock < bed + 8) asleep = false; // zarwana pierwsza noc
      if (asleep) S = S * Math.exp(-dt / TAU_FALL);
      else S = 1 - (1 - S) * Math.exp(-dt / TAU_RISE);
      // Proces C: sygnał czuwania od zegara; maksimum wieczorem (ok. 2–3 h przed zwykłym snem),
      // minimum ok. 2 h przed zwykłą pobudką. Zwykły sen przyjęty jako 23:00–7:00.
      const C = 0.5 + 0.22 * Math.cos((2 * Math.PI * (clock - 20.5)) / 24);
      if (t >= -1e-9) out.push({ t, clock, S, C, asleep });
    }
    return out;
  }

  function draw() {
    const bed = +bedIn.value;
    bedOut.textContent = fmt(bed);
    const data = simulate(bed);
    const W = 760, H = 300, m = { l: 64, r: 16, t: 16, b: 34 };
    const svg = svgRoot(box, W, H, 'Model dwuprocesowy: presja snu i sygnał zegara');
    const x = (t) => m.l + (t / 72) * (W - m.l - m.r);
    const y = (v) => H - m.b - v * (H - m.t - m.b);

    // pasy snu
    let segStart = null;
    data.forEach((p, i) => {
      if (p.asleep && segStart === null) segStart = p.t;
      if ((!p.asleep || i === data.length - 1) && segStart !== null) {
        s('rect', { x: x(segStart), y: m.t, width: x(p.t) - x(segStart), height: H - m.t - m.b, style: { fill: 'var(--night-wash)' } }, svg);
        segStart = null;
      }
    });
    // oś X: godziny zegarowe co 6 h
    for (let t = 0; t <= 72; t += 6) {
      s('line', { x1: x(t), x2: x(t), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
      s('text', { x: x(t), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tnum', text: fmt(7 + t) }, svg);
    }
    s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axisline' }, svg);
    s('text', { x: m.l - 6, y: y(1) + 4, 'text-anchor': 'end', text: 'wysoko' }, svg);
    s('text', { x: m.l - 6, y: y(0) + 4, 'text-anchor': 'end', text: 'nisko' }, svg);

    const path = (key) => data.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
    s('path', { d: path('C'), fill: 'none', style: { stroke: 'var(--s-orange)', strokeWidth: 2 } }, svg);
    s('path', { d: path('S'), fill: 'none', style: { stroke: 'var(--s-blue)', strokeWidth: 2, strokeLinejoin: 'round' } }, svg);

    // maks. presja
    const peak = data.reduce((a, b) => (b.S > a.S ? b : a));
    s('circle', { cx: x(peak.t), cy: y(peak.S), r: 4, style: { fill: 'var(--s-blue)', stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
    s('text', { x: x(peak.t) + 8, y: y(peak.S) - 6, class: 't-strong', text: `szczyt presji snu ${fmt(peak.clock)}` }, svg);

    const cross = s('line', { y1: m.t, y2: H - m.b, class: 'axisline', style: { opacity: 0 } }, svg);
    const hit = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
    let cur = data[0];
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const t = (((e.clientX - r.left) / r.width) * W - m.l) / (W - m.l - m.r) * 72;
      cur = data[Math.max(0, Math.min(data.length - 1, Math.round(t / 0.1)))];
      cross.setAttribute('x1', x(cur.t)); cross.setAttribute('x2', x(cur.t)); cross.style.opacity = 1;
    });
    hit.addEventListener('pointerleave', () => { cross.style.opacity = 0; });
    bindTip(hit, () => [
      { l: `${fmt(cur.clock)} · ${cur.asleep ? 'sen' : 'czuwanie'}` },
      { v: (cur.S * 100).toFixed(0) + '%', l: 'presja snu (S)' },
      { v: (cur.C * 100).toFixed(0) + '%', l: 'sygnał czuwania z zegara (C)' },
    ]);
  }
  draw();
}
