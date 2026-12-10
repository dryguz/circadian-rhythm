// Time to fall asleep (sleep onset latency): measured values and norms on a 0–60 min scale,
// plus the reader's own value. Sources are cited in index.html next to the chart.
import { s, h, svgRoot, bindTip, cite } from './util.js';
import { onProfile } from './profile.js';

const MAX = 60; // min shown on the axis

// Measured values: polysomnography (PSG), and the same people's own estimate.
const POINTS = [
  { v: 16.9, label: ['17 min', 'measured'], kind: 'measured',
    tip: [{ v: '16.9 min', l: 'mean time to fall asleep, measured with home polysomnography' }, { l: '2,113 adults aged 40+ (Sleep Heart Health Study)' }] },
  { v: 21.8, label: ['22 min', 'self-estimate'], kind: 'estimate',
    tip: [{ v: '21.8 min', l: 'the same people’s own estimate the next morning' }, { l: 'self-reports overestimate the time to fall asleep' }] },
];

// Healthy adults, one night of video-polysomnography (n = 50, ages 20–70): median and interquartile range.
const HEALTHY = { median: 6.0, q1: 3.8, q3: 10.2 };
const INSOMNIA_MIN = 31;  // research criterion (with ≥ 3 nights/week for ≥ 6 months)

export function initLatency() {
  const box = document.getElementById('sol-chart');
  if (!box) return;
  const input = document.getElementById('sol-you');
  const out = document.getElementById('sol-you-out');
  const verdict = document.getElementById('sol-verdict');
  input.addEventListener('input', draw);
  // Starts from your minutes to fall asleep in "Your clock" (weekly average of workdays and free days).
  onProfile((p) => { input.value = Math.min(+input.max, Math.max(+input.min, Math.round(p.avgLat))); draw(); });

  function draw() {
    const you = +input.value;
    out.textContent = `${you} min`;
    const W = 760, H = 210, m = { l: 16, r: 16, t: 30, b: 34 };
    const svg = svgRoot(box, W, H, 'Time to fall asleep: measured values, norms and your value, on a scale of 0 to 60 minutes');
    const x = (v) => m.l + (v / MAX) * (W - m.l - m.r);
    const yBandTop = m.t, yBandBot = H - m.b;

    // Healthy adults: middle half (IQR) as a band, median as a line.
    const band = s('rect', { x: x(HEALTHY.q1), y: yBandTop, width: x(HEALTHY.q3) - x(HEALTHY.q1), height: yBandBot - yBandTop,
      style: { fill: 'var(--s-aqua)', opacity: 0.2 } }, svg);
    s('line', { x1: x(HEALTHY.median), x2: x(HEALTHY.median), y1: yBandTop, y2: yBandBot,
      style: { stroke: 'var(--s-aqua)', 'stroke-width': 2 } }, svg);
    bindTip(band, () => [{ v: '3.8–10.2 min', l: 'middle half of 50 healthy adults aged 20–70; median 6.0 min' }, { l: 'one night of video-polysomnography' }]);
    s('text', { x: x(HEALTHY.q1), y: yBandTop - 10, text: 'Healthy adults: middle half 3.8–10.2 min', class: 't-primary' }, svg);

    // Insomnia criterion used in research.
    s('line', { x1: x(INSOMNIA_MIN), x2: x(INSOMNIA_MIN), y1: yBandTop, y2: yBandBot,
      style: { stroke: 'var(--critical)', 'stroke-width': 2, 'stroke-dasharray': '5 4' } }, svg);
    const ins = s('rect', { x: x(INSOMNIA_MIN), y: yBandTop, width: x(MAX) - x(INSOMNIA_MIN), height: yBandBot - yBandTop,
      style: { fill: 'var(--critical)', opacity: 0.06 } }, svg);
    bindTip(ins, () => [{ v: '≥ 31 min', l: 'on ≥ 3 nights a week, for ≥ 6 months: the insomnia criterion used in research' }]);
    s('text', { x: x(INSOMNIA_MIN) + 8, y: yBandTop - 10, text: 'Insomnia criterion: 31+ min, 3+ nights a week', class: 't-primary' }, svg);

    // Axis
    s('line', { x1: x(0), x2: x(MAX), y1: yBandBot, y2: yBandBot, class: 'axisline' }, svg);
    for (let v = 0; v <= MAX; v += 5) {
      s('line', { x1: x(v), x2: x(v), y1: yBandBot, y2: yBandBot + (v % 10 ? 3 : 6), class: 'axisline' }, svg);
      if (v % 10 === 0) s('text', { x: x(v), y: yBandBot + 20, 'text-anchor': v === MAX ? 'end' : 'middle', text: v === MAX ? '60 min' : String(v) }, svg);
    }

    // Measured values: dots with stems to the axis; two-line labels below, pushed outward so the pair never overlaps.
    const yDots = yBandTop + (yBandBot - yBandTop) * 0.5;
    POINTS.forEach((p, i) => {
      const cx = x(p.v);
      s('line', { x1: cx, x2: cx, y1: yDots, y2: yBandBot, style: { stroke: 'var(--axis)', 'stroke-width': 1 } }, svg);
      s('circle', { cx, cy: yDots, r: 6, style: {
        fill: p.kind === 'measured' ? 'var(--text-primary)' : 'var(--surface-1)',
        stroke: 'var(--text-primary)', 'stroke-width': 2 } }, svg);
      const tx = cx + (i ? 8 : -8), anchor = i ? 'start' : 'end';
      s('text', { x: tx, y: yDots + 24, 'text-anchor': anchor, class: 't-primary halo', text: p.label[0] }, svg);
      s('text', { x: tx, y: yDots + 39, 'text-anchor': anchor, class: 'halo', text: p.label[1] }, svg);
      const hit = s('circle', { cx, cy: yDots, r: 14, class: 'hit' }, svg);
      bindTip(hit, () => p.tip);
    });

    // The reader's value: its own lane above the measured values, with a tick on the axis (no stem, so nothing is crossed).
    const ux = x(Math.min(you, MAX));
    const yYou = yBandTop + (yBandBot - yBandTop) * 0.2;
    s('line', { x1: ux, x2: ux, y1: yBandBot - 8, y2: yBandBot + 6, style: { stroke: 'var(--accent)', 'stroke-width': 3 } }, svg);
    s('circle', { cx: ux, cy: yYou, r: 7, style: { fill: 'var(--accent)', stroke: 'var(--surface-1)', 'stroke-width': 2 } }, svg);
    // Label to the right unless it would run into the criterion line or the edge; a halo keeps it legible over lines.
    const labelW = 86, xCrit = x(INSOMNIA_MIN);
    const right = !(ux < xCrit && ux + 11 + labelW > xCrit) && ux + 11 + labelW < x(MAX);
    s('text', { x: ux + (right ? 11 : -11), y: yYou + 4, 'text-anchor': right ? 'start' : 'end', class: 't-strong halo', text: `You: ${you} min` }, svg);

    // Verdict under the chart. The reader's number is an estimate; the comparison values are measurements.
    verdict.textContent = '';
    const v = h('strong', { text: `${you} min` });
    if (you >= INSOMNIA_MIN) {
      verdict.append(v, ' is longer than 30 min. If it happens on at least 3 nights a week for 6 months or more, it meets the insomnia criterion used in research', cite('lichstein2003'), ' — worth discussing with a doctor.');
    } else if (you > HEALTHY.q3) {
      verdict.append(v, ' is longer than the measured time of 3 in 4 healthy adults in one sleep study', cite('montini2024'), ', yet close to the 17-min average measured in adults aged 40+', cite('silva2007'), ' — and below the insomnia criterion. Own estimates also tend to run long', cite('silva2007'), '.');
    } else if (you >= HEALTHY.q1) {
      verdict.append(v, ' is in the middle half of 50 healthy adults measured in one sleep study (3.8–10.2 min)', cite('montini2024'), '.');
    } else {
      verdict.append(v, ' is faster than the measured time of 3 in 4 healthy adults in one sleep study', cite('montini2024'), '. In daytime tests, very short times to fall asleep point to excessive sleepiness, and sleep debt shortens them — see “What makes falling asleep faster or slower” below.');
    }
  }
}
