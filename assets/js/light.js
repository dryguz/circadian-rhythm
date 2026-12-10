// Light: (1) schematic phase response curve (PRC) for light and melatonin,
// (2) light intensities on a logarithmic scale.
import { s, h, svgRoot, fmt, fmtDur, mod24, circDiff, bindTip } from './util.js';
import { onProfile } from './profile.js';

const CBT_BEFORE_WAKE = 3; // temperature minimum approx. 3 h (3–4.5 h) before wake-up

// Schematic light PRC: periodic, zero at CBTmin, peaks a few hours from CBTmin, max. approx. 2.5 h (6.7 h of bright light).
const A_LIGHT = 2.5;
function prcLight(x) {
  const th = (2 * Math.PI * x) / 24;
  return (A_LIGHT * Math.sin(th) * (1 + 0.6 * Math.cos(th))) / 1.135; // peaks at approx. ±4.4 h, small effect during the day
}
// Schematic PRC for 3 mg melatonin (anchors from Burgess 2008, axis relative to CBTmin ≈ DLMO + 7 h):
// max. advance +1.8 h at −12 h; no-effect zone −7…−1 h; max. delay −1.3 h at +4 h.
const MEL_ANCHORS = [[-12, 1.8], [-7, 0], [-1, 0], [4, -1.3], [12, 1.8]];
function prcMel(x) {
  for (let i = 0; i < MEL_ANCHORS.length - 1; i++) {
    const [x0, y0] = MEL_ANCHORS[i], [x1, y1] = MEL_ANCHORS[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (1 - Math.cos(((x - x0) / (x1 - x0)) * Math.PI)) / 2;
      return y0 + (y1 - y0) * t;
    }
  }
  return 0;
}

export function initPRC() {
  const box = document.getElementById('prc-chart');
  if (!box) return;
  const wakeIn = document.getElementById('prc-wake');
  const timeIn = document.getElementById('prc-time');
  const wakeOut = document.getElementById('prc-wake-out');
  const timeOut = document.getElementById('prc-time-out');
  const verdict = document.getElementById('prc-verdict');
  const btns = document.querySelectorAll('#prc-kind button');
  let kind = 'light';
  btns.forEach((b) => b.addEventListener('click', () => {
    kind = b.dataset.k;
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  wakeIn.addEventListener('input', draw);
  timeIn.addEventListener('input', draw);
  // Wake time (slider in minutes) and sleep length start from your average week in "Your clock".
  let dur = 8;
  let ready = false;
  onProfile((p) => {
    wakeIn.value = Math.min(+wakeIn.max, Math.max(+wakeIn.min, Math.round(p.avgWake * 12) * 5));
    dur = Math.min(11, Math.max(5, p.avgDur));
    if (ready) draw();
  });

  function draw() {
    const wake = +wakeIn.value / 60, t = +timeIn.value;
    wakeOut.textContent = fmt(wake); timeOut.textContent = fmt(t);
    const cbt = mod24(wake - CBT_BEFORE_WAKE);
    const f = kind === 'light' ? prcLight : prcMel;
    const amp = kind === 'light' ? A_LIGHT : 1.8;

    const W = 760, H = 300, m = { l: 122, r: 16, t: 26, b: 44 };
    const svg = svgRoot(box, W, H, 'Schematic phase response curve');
    // X axis: clock time, from (cbt − 12) to (cbt + 12)
    const x = (rel) => m.l + ((rel + 12) / 24) * (W - m.l - m.r);
    const y = (v) => m.t + ((3 - v) / 6) * (H - m.t - m.b);
    // background: your usual sleep (wake-up − usual length … wake-up)
    const sleepStart = circDiff(cbt, wake - dur), sleepEnd = circDiff(cbt, wake);
    s('rect', { x: x(sleepStart), y: m.t, width: x(sleepEnd) - x(sleepStart), height: H - m.t - m.b, style: { fill: 'var(--night-wash)' } }, svg);
    s('text', { x: (x(sleepStart) + x(sleepEnd)) / 2, y: m.t - 8, 'text-anchor': 'middle', text: 'your usual sleep' }, svg);
    // zero line, zone labels
    s('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), class: 'axisline' }, svg);
    s('text', { x: m.l - 10, y: y(2) + 4, 'text-anchor': 'end', class: 't-primary', text: 'earlier ↑' }, svg);
    s('text', { x: m.l - 10, y: y(-2) + 4, 'text-anchor': 'end', class: 't-primary', text: 'later ↓' }, svg);
    s('text', { x: m.l - 10, y: y(0) + 4, 'text-anchor': 'end', text: 'no shift' }, svg);
    for (let rel = -12; rel <= 12; rel += 3) {
      s('line', { x1: x(rel), x2: x(rel), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
      s('text', { x: x(rel), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tnum', text: fmt(cbt + rel) }, svg);
    }
    s('text', { x: x(0), y: H - 8, 'text-anchor': 'middle', class: 't-strong', text: 'core body temperature minimum' }, svg);
    s('line', { x1: x(0), x2: x(0), y1: m.t, y2: H - m.b, style: { stroke: 'var(--s-aqua)', strokeWidth: 2 } }, svg);

    // curve
    let d = '', area = `M${x(-12)},${y(0)}`;
    for (let rel = -12; rel <= 12.001; rel += 0.1) {
      const v = f(rel);
      d += `${d ? 'L' : 'M'}${x(rel).toFixed(1)},${y(v).toFixed(1)}`;
      area += `L${x(rel).toFixed(1)},${y(v).toFixed(1)}`;
    }
    area += `L${x(12)},${y(0)}Z`;
    const col = kind === 'light' ? 'var(--s-yellow)' : 'var(--s-blue)';
    s('path', { d: area, style: { fill: col, opacity: 0.12 } }, svg);
    s('path', { d, fill: 'none', style: { stroke: col, strokeWidth: 2 } }, svg);

    // user's point
    const rel = circDiff(cbt, t);
    const v = f(rel);
    s('line', { x1: x(rel), x2: x(rel), y1: y(0), y2: y(v), style: { stroke: 'var(--text-primary)', strokeWidth: 1 } }, svg);
    s('circle', { cx: x(rel), cy: y(v), r: 6, style: { fill: col, stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
    s('text', { x: x(rel) + (rel > 6 ? -10 : 10), y: y(v) + (v >= 0 ? -10 : 18), 'text-anchor': rel > 6 ? 'end' : 'start', class: 't-strong', text: fmt(t) }, svg);

    const hit = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
    let hv = { rel: 0 };
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      hv = { rel: Math.max(-12, Math.min(12, ((px - m.l) / (W - m.l - m.r)) * 24 - 12)) };
    });
    hit.addEventListener('click', () => { timeIn.value = String(Math.round(mod24(cbt + hv.rel) * 4) / 4); draw(); });
    bindTip(hit, () => {
      const vv = f(hv.rel);
      return [{ l: `${fmt(cbt + hv.rel)} (${hv.rel >= 0 ? '+' : '−'}${fmtDur(Math.abs(hv.rel))} from temperature minimum)` },
        { l: describe(vv, amp) }, { l: 'click to choose this time' }];
    });

    verdict.textContent = '';
    const what = kind === 'light' ? 'Bright light' : 'Melatonin 3 mg';
    verdict.append(h('strong', { text: `${what} at ${fmt(t)}` }), `, with wake-up at ${fmt(wake)}, falls ${fmtDur(Math.abs(rel))} ${rel < 0 ? 'before' : 'after'} the estimated core body temperature minimum (${fmt(cbt)}): `, h('strong', { text: describe(v, amp) }), '.');
  }
  ready = true;
  draw();
}

function describe(v, amp) {
  const r = Math.abs(v) / amp;
  if (r < 0.15) return 'barely shifts the clock';
  const strength = r > 0.66 ? 'strongly' : r > 0.33 ? 'moderately' : 'weakly';
  return `${strength} shifts the clock ${v > 0 ? 'earlier' : 'later'}`;
}

// ---------- Light intensities ----------
const LUX = [
  { l: 'Half-max. melatonin suppression — most sensitive person', v: 6, k: 'sens', ref: 'Phillips 2019' },
  { l: 'Half-max. melatonin suppression — average person', v: 24.6, k: 'sens', ref: 'Phillips 2019' },
  { l: 'Half-max. clock shift at night', v: 100, k: 'sens', ref: 'Zeitzer 2000' },
  { l: 'Typical room', v: 200, k: 'exp', ref: 'Roenneberg 2019' },
  { l: 'Half-max. melatonin suppression — least sensitive person', v: 350, k: 'sens', ref: 'Phillips 2019' },
  { l: 'Daytime average, everyday life, winter', v: 752, k: 'exp', ref: 'Stothard 2017' },
  { l: 'Daytime average, everyday life, summer', v: 979, k: 'exp', ref: 'Wright 2013' },
  { l: 'Daytime average, camping, summer', v: 4487, k: 'exp', ref: 'Wright 2013' },
  { l: 'Daytime average, camping, winter', v: 10297, k: 'exp', ref: 'Stothard 2017' },
  { l: 'Sky at noon', v: 100000, k: 'exp', ref: 'Roenneberg 2019', gt: true },
];

export function initLux() {
  const box = document.getElementById('lux-chart');
  if (!box) return;
  const W = 760, rowH = 28, m = { l: 360, r: 70, t: 10, b: 34 };
  const H = m.t + m.b + LUX.length * rowH;
  const svg = svgRoot(box, W, H, 'Light intensities and circadian sensitivity thresholds, logarithmic scale');
  const lx0 = 0, lx1 = 5.2; // log10
  const x = (v) => m.l + ((Math.log10(v) - lx0) / (lx1 - lx0)) * (W - m.l - m.r);
  [1, 10, 100, 1000, 10000, 100000].forEach((v) => {
    s('line', { x1: x(v), x2: x(v), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
    s('text', { x: x(v), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tnum', text: v.toLocaleString('en-US') }, svg);
  });
  s('text', { x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle', text: 'lux (logarithmic scale)' }, svg);
  LUX.forEach((d, i) => {
    const yy = m.t + i * rowH + rowH / 2;
    s('text', { x: m.l - 10, y: yy + 4, 'text-anchor': 'end', class: 't-primary', text: d.l }, svg);
    const col = d.k === 'exp' ? 'var(--s-orange)' : 'var(--s-violet)';
    s('circle', { cx: x(d.v), cy: yy, r: 5, style: { fill: col, stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
    s('text', { x: x(d.v) + 10, y: yy + 4, class: 'tnum', text: `${d.gt ? '>' : ''}${Math.round(d.v).toLocaleString('en-US')} lx` }, svg);
    const hit = s('rect', { x: 0, y: yy - rowH / 2, width: W, height: rowH, class: 'hit' }, svg);
    bindTip(hit, () => [{ v: `${d.gt ? '>' : ''}${Math.round(d.v).toLocaleString('en-US')} lx`, l: d.l }, { l: `Source: ${d.ref}` }]);
  });
}
