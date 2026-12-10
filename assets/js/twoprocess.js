// Two-process model (Borbély 1982): process S (sleep pressure) and process C (circadian clock).
// Time constants of S: illustrative values within the range measured in humans
// (Rusterholz et al. 2010: build-up 14.1–26.4 h, decay 1.2–2.9 h).
import { s, svgRoot, fmt, fmtDur, bindTip } from './util.js';
import { onProfile } from './profile.js';

export const TAU_RISE = 18;  // h, build-up of S while awake
export const TAU_FALL = 2.5; // h, decay of S during sleep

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
  const usualOut = document.getElementById('tp-usual');
  const lenOut = document.getElementById('tp-len');

  // Your usual sleep (from "Your clock"): onset on a 12–36 h axis, so 23:30 = 23.5 and 00:30 = 24.5.
  let hab = 23, dur = 8;
  onProfile((p) => {
    hab = Math.min(29, Math.max(19, p.avgOnset < 12 ? p.avgOnset + 24 : p.avgOnset));
    dur = Math.min(11, Math.max(5, p.avgDur));
    const m0 = Math.round(hab * 12) * 5; // minutes, on the 5-min grid
    bedIn.min = m0 - 120; bedIn.max = m0 + 240; bedIn.value = m0;
    if (usualOut) usualOut.textContent = `${fmt(hab)}–${fmt(hab + dur)}`;
    if (lenOut) lenOut.textContent = fmtDur(dur);
    draw();
  });

  function simulate(bed) {
    // 3 days from your usual wake-up on day 1. Each sleep lasts your usual length from 'bed'.
    // Scenario 'allnighter': no sleep on night 1.
    const start = hab + dur - 24, hours = 72, dt = 0.1;
    let S = 0.25; // relative units; 2-day run-in to reach steady state
    const out = [];
    for (let t = -48; t <= hours + 1e-9; t += dt) {
      const clock = start + t;
      const sinceBed = ((clock - bed) % 24 + 24) % 24;
      let asleep = sinceBed < dur;
      if (scenario === 'allnighter' && t >= 0 && clock >= bed && clock < bed + dur) asleep = false; // first night without sleep
      if (asleep) S = S * Math.exp(-dt / TAU_FALL);
      else S = 1 - (1 - S) * Math.exp(-dt / TAU_RISE);
      // Process C: circadian wake signal; maximum in the evening, 2.5 h before habitual sleep onset
      // (inside the wake maintenance zone, 1–3 h before habitual sleep), minimum 12 h later.
      // It stays tied to your usual sleep, whatever the slider does: the clock does not reset in one night.
      const C = 0.5 + 0.22 * Math.cos((2 * Math.PI * (clock - (hab - 2.5))) / 24);
      if (t >= -1e-9) out.push({ t, clock, S, C, asleep });
    }
    return out;
  }

  function draw() {
    const bed = +bedIn.value / 60;
    bedOut.textContent = fmt(bed);
    const start = hab + dur - 24;
    const data = simulate(bed);
    const W = 760, H = 300, m = { l: 64, r: 16, t: 16, b: 34 };
    const svg = svgRoot(box, W, H, 'Two-process model: sleep pressure and circadian signal');
    const x = (t) => m.l + (t / 72) * (W - m.l - m.r);
    const y = (v) => H - m.b - v * (H - m.t - m.b);

    // sleep bands
    let segStart = null;
    data.forEach((p, i) => {
      if (p.asleep && segStart === null) segStart = p.t;
      if ((!p.asleep || i === data.length - 1) && segStart !== null) {
        s('rect', { x: x(segStart), y: m.t, width: x(p.t) - x(segStart), height: H - m.t - m.b, style: { fill: 'var(--night-wash)' } }, svg);
        segStart = null;
      }
    });
    // X axis: clock time at 0:00, 6:00, 12:00 and 18:00
    for (let t = (6 - (((start % 6) + 6) % 6)) % 6; t <= 72; t += 6) {
      s('line', { x1: x(t), x2: x(t), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
      s('text', { x: x(t), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tnum', text: fmt(start + t) }, svg);
    }
    s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axisline' }, svg);
    s('text', { x: m.l - 6, y: y(1) + 4, 'text-anchor': 'end', text: 'high' }, svg);
    s('text', { x: m.l - 6, y: y(0) + 4, 'text-anchor': 'end', text: 'low' }, svg);

    const path = (key) => data.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
    s('path', { d: path('C'), fill: 'none', style: { stroke: 'var(--s-orange)', strokeWidth: 2 } }, svg);
    s('path', { d: path('S'), fill: 'none', style: { stroke: 'var(--s-blue)', strokeWidth: 2, strokeLinejoin: 'round' } }, svg);

    // max. pressure
    const peak = data.reduce((a, b) => (b.S > a.S ? b : a));
    s('circle', { cx: x(peak.t), cy: y(peak.S), r: 4, style: { fill: 'var(--s-blue)', stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
    s('text', { x: x(peak.t) + 8, y: y(peak.S) - 6, class: 't-strong', text: `sleep pressure peak ${fmt(peak.clock)}` }, svg);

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
      { l: `${fmt(cur.clock)} · ${cur.asleep ? 'asleep' : 'awake'}` },
      { v: (cur.S * 100).toFixed(0) + '%', l: 'sleep pressure (S)' },
      { v: (cur.C * 100).toFixed(0) + '%', l: 'circadian wake signal (C)' },
    ]);
  }
}
