// Chronotyp a wiek: średni środek snu w weekend (MSF) wg płci, USA (Fischer i in. 2017, Tabela 1;
// średnie w przedziałach 5-letnich ważone liczebnością).
import { s, h, svgRoot, fmt, parseTime, bindTip } from './util.js';

export const BINS = ['15–19', '20–24', '25–29', '30–34', '35–39', '40–44', '45–49', '50–54', '55–59', '60–64', '65–69', '70–74', '75–79', '80+'];
export const F = ['4:20', '4:18', '3:44', '3:25', '3:21', '3:17', '3:15', '3:10', '3:09', '3:05', '3:04', '3:02', '2:52', '2:52'].map(parseTime);
export const M = ['4:29', '4:32', '3:56', '3:42', '3:24', '3:15', '3:08', '3:04', '2:55', '2:52', '2:47', '2:44', '2:53', '2:46'].map(parseTime);
const AGE = BINS.map((_, i) => 17 + i * 5);

export function initAge() {
  const box = document.getElementById('age-chart');
  if (!box) return;
  const W = 760, H = 320, m = { l: 48, r: 80, t: 16, b: 34 };
  const svg = svgRoot(box, W, H, 'Środek snu w weekend w zależności od wieku i płci');
  const x = (a) => m.l + ((a - 15) / (84 - 15)) * (W - m.l - m.r);
  const y0 = 2.5, y1 = 4.75;
  const y = (t) => H - m.b - ((t - y0) / (y1 - y0)) * (H - m.t - m.b);

  for (let t = 2.5; t <= 4.75; t += 0.5) {
    s('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'gridline' }, svg);
    s('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'tnum', text: fmt(t) }, svg);
  }
  for (let a = 20; a <= 80; a += 10) s('text', { x: x(a), y: H - 12, 'text-anchor': 'middle', class: 'tnum', text: `${a} lat` }, svg);
  s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axisline' }, svg);

  const series = [
    { name: 'mężczyźni', data: M, color: 'var(--s-blue)' },
    { name: 'kobiety', data: F, color: 'var(--s-orange)' },
  ];
  series.forEach((sr) => {
    const d = sr.data.map((v, i) => `${i ? 'L' : 'M'}${x(AGE[i])},${y(v)}`).join('');
    s('path', { d, fill: 'none', style: { stroke: sr.color, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } }, svg);
    sr.data.forEach((v, i) => s('circle', { cx: x(AGE[i]), cy: y(v), r: 4, style: { fill: sr.color, stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg));
    const last = sr.data.length - 1;
    s('text', { x: x(AGE[last]) + 10, y: y(sr.data[last]) + (sr.name === 'kobiety' ? -6 : 12), class: 't-primary', text: sr.name }, svg);
  });
  // adnotacja szczytu
  s('text', { x: x(21), y: y(4.62), class: 't-strong', text: 'najpóźniej: ok. 18–20 lat' }, svg);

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
    { l: `Wiek ${BINS[idx]}` },
    { v: fmt(M[idx]), l: 'mężczyźni' },
    { v: fmt(F[idx]), l: 'kobiety' },
  ]);

  const tb = document.getElementById('age-table');
  if (tb) {
    tb.appendChild(h('tr', {}, h('th', { text: 'Wiek' }), h('th', { text: 'Kobiety' }), h('th', { text: 'Mężczyźni' })));
    BINS.forEach((b, i) => tb.appendChild(h('tr', {}, h('td', { text: b }), h('td', { text: fmt(F[i]) }), h('td', { text: fmt(M[i]) }))));
  }
}
