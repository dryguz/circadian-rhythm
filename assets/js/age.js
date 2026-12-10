// Chronotype and age: mean mid-sleep on weekends (MSF) by sex, USA (Fischer et al. 2017, Table 1;
// means within 5-year bins, weighted by sample size).
import { s, h, svgRoot, fmt, parseTime, bindTip } from './util.js';
import { onProfile, lin } from './profile.js';

export const BINS = ['15–19', '20–24', '25–29', '30–34', '35–39', '40–44', '45–49', '50–54', '55–59', '60–64', '65–69', '70–74', '75–79', '80+'];
export const F = ['4:20', '4:18', '3:44', '3:25', '3:21', '3:17', '3:15', '3:10', '3:09', '3:05', '3:04', '3:02', '2:52', '2:52'].map(parseTime);
export const M = ['4:29', '4:32', '3:56', '3:42', '3:24', '3:15', '3:08', '3:04', '2:55', '2:52', '2:47', '2:44', '2:53', '2:46'].map(parseTime);
const AGE = BINS.map((_, i) => 17 + i * 5);

export function initAge() {
  const box = document.getElementById('age-chart');
  if (!box) return;
  const tb = document.getElementById('age-table');
  if (tb) {
    tb.appendChild(h('tr', {}, h('th', { text: 'Age' }), h('th', { text: 'Women' }), h('th', { text: 'Men' })));
    BINS.forEach((b, i) => tb.appendChild(h('tr', {}, h('td', { text: b }), h('td', { text: fmt(F[i]) }), h('td', { text: fmt(M[i]) }))));
  }
  onProfile((p) => draw(box, p));
}

function draw(box, p) {
  const W = 760, H = 320, m = { l: 48, r: 80, t: 16, b: 34 };
  const svg = svgRoot(box, W, H, 'Mid-sleep on weekends by age and sex, with your own mid-sleep');
  const age = Math.min(84, Math.max(15, p.age));
  const you = lin(p.msf);
  const x = (a) => m.l + ((a - 15) / (84 - 15)) * (W - m.l - m.r);
  // The axis widens (in half-hour steps) when your own mid-sleep falls outside the group means.
  const y0 = Math.min(2.5, Math.floor((you - 0.25) * 2) / 2);
  const y1 = Math.max(4.75, Math.ceil((you + 0.25) * 2) / 2);
  const y = (t) => H - m.b - ((t - y0) / (y1 - y0)) * (H - m.t - m.b);
  const step = y1 - y0 > 4 ? 1 : 0.5;

  for (let t = Math.ceil(y0 / step) * step; t <= y1 + 1e-9; t += step) {
    s('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'gridline' }, svg);
    s('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'tnum', text: fmt(t) }, svg);
  }
  for (let a = 20; a <= 80; a += 10) s('text', { x: x(a), y: H - 12, 'text-anchor': 'middle', class: 'tnum', text: `${a} yrs` }, svg);
  s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axisline' }, svg);

  const series = [
    { name: 'men', data: M, color: 'var(--s-blue)' },
    { name: 'women', data: F, color: 'var(--s-orange)' },
  ];
  series.forEach((sr) => {
    const d = sr.data.map((v, i) => `${i ? 'L' : 'M'}${x(AGE[i])},${y(v)}`).join('');
    s('path', { d, fill: 'none', style: { stroke: sr.color, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } }, svg);
    sr.data.forEach((v, i) => s('circle', { cx: x(AGE[i]), cy: y(v), r: 4, style: { fill: sr.color, stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg));
    const last = sr.data.length - 1;
    s('text', { x: x(AGE[last]) + 10, y: y(sr.data[last]) + (sr.name === 'women' ? -6 : 12), class: 't-primary', text: sr.name }, svg);
  });
  // peak annotation
  const ann = { x0: x(21), x1: x(21) + 175, y0: y(4.62) - 12, y1: y(4.62) + 4 };
  s('text', { x: ann.x0, y: y(4.62), class: 't-strong', text: 'latest: around age 18–20' }, svg);

  // You: your age and your mid-sleep on free days (MSF, uncorrected, like the data).
  const cx = x(age), cy = y(you);
  s('circle', { cx, cy, r: 6, style: { fill: 'var(--surface-1)', stroke: 'var(--text-primary)', strokeWidth: 2.5 } }, svg);
  // Label: the first spot (right, left, above, below) that stays inside the plot and clear of the peak note.
  const label = `you: ${fmt(p.msf)}`, lw = label.length * 7.2;
  const spots = [
    { x: cx + 11, y: cy + 4, a: 'start', b: [cx + 11, cx + 11 + lw, cy - 9, cy + 5] },
    { x: cx - 11, y: cy + 4, a: 'end', b: [cx - 11 - lw, cx - 11, cy - 9, cy + 5] },
    { x: cx, y: cy - 12, a: 'middle', b: [cx - lw / 2, cx + lw / 2, cy - 25, cy - 9] },
    { x: cx, y: cy + 20, a: 'middle', b: [cx - lw / 2, cx + lw / 2, cy + 7, cy + 23] },
  ];
  const fits = ({ b: [l, r, t, bt] }) => l >= m.l && r <= W - 4 && t >= 0 && bt <= H - m.b
    && (r < ann.x0 || l > ann.x1 || bt < ann.y0 || t > ann.y1);
  const spot = spots.find(fits) || spots[0];
  s('text', { x: spot.x, y: spot.y, 'text-anchor': spot.a, class: 't-strong halo', text: label }, svg);

  const cross = s('line', { y1: m.t, y2: H - m.b, class: 'axisline', style: { opacity: 0 } }, svg);
  const hit = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
  let idx = 0;
  hit.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    AGE.forEach((a, i) => { if (Math.abs(x(a) - px) < Math.abs(x(AGE[best]) - px)) best = i; });
    idx = best;
    cross.setAttribute('x1', x(AGE[idx])); cross.setAttribute('x2', x(AGE[idx])); cross.style.opacity = 1;
  });
  hit.addEventListener('pointerleave', () => { cross.style.opacity = 0; });
  bindTip(hit, () => [
    { l: `Age ${BINS[idx]}` },
    { v: fmt(M[idx]), l: 'men' },
    { v: fmt(F[idx]), l: 'women' },
  ]);

}
