// Solar vs clock time in Poland: sunrise/sunset over the year
// under three time regimes. Astronomy: NOAA approximation (accuracy ~1–2 min).
import { s, h, svgRoot, fmt, bindTip, mod24 } from './util.js';

export const CITIES = [
  { n: 'Szczecin', lat: 53.43, lon: 14.55 },
  { n: 'Zielona Góra', lat: 51.94, lon: 15.51 },
  { n: 'Poznań', lat: 52.41, lon: 16.93 },
  { n: 'Wrocław', lat: 51.11, lon: 17.03 },
  { n: 'Gdańsk', lat: 54.35, lon: 18.65 },
  { n: 'Łódź', lat: 51.76, lon: 19.46 },
  { n: 'Kraków', lat: 50.06, lon: 19.94 },
  { n: 'Warsaw', lat: 52.23, lon: 21.01 },
  { n: 'Rzeszów', lat: 50.04, lon: 22.0 },
  { n: 'Lublin', lat: 51.25, lon: 22.57 },
  { n: 'Białystok', lat: 53.13, lon: 23.16 },
];

const RAD = Math.PI / 180;

/** Returns {rise, set, noon} in UTC hours for day of year n (1..365). */
export function solar(n, lat, lon) {
  const g = (2 * Math.PI / 365) * (n - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl);
  const ha = Math.acos(Math.max(-1, Math.min(1, cosH))) / RAD;
  const noon = (720 - 4 * lon - eqt) / 60;
  return { rise: (720 - 4 * (lon + ha) - eqt) / 60, set: (720 - 4 * (lon - ha) - eqt) / 60, noon };
}

/** Day of year of the last Sunday of month m (0-based) in 2026. */
function lastSunday(year, m) {
  const d = new Date(Date.UTC(year, m + 1, 0));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  const start = Date.UTC(year, 0, 1);
  return Math.round((d - start) / 864e5) + 1;
}
const YEAR = 2026;
const DST_START = lastSunday(YEAR, 2); // March
const DST_END = lastSunday(YEAR, 9);   // October

export function offsetFor(n, regime) {
  if (regime === 'cet') return 1;
  if (regime === 'cest') return 2;
  return n >= DST_START && n < DST_END ? 2 : 1;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_START = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];
function dateLabel(n) {
  const d = new Date(Date.UTC(YEAR, 0, n));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function initSun() {
  const box = document.getElementById('sun-chart');
  if (!box) return;
  const citySel = document.getElementById('sun-city');
  const wakeIn = document.getElementById('sun-wake');
  const wakeOut = document.getElementById('sun-wake-out');
  const regimeBtns = document.querySelectorAll('#sun-regime button');
  const stats = document.getElementById('sun-stats');
  const noonOut = document.getElementById('sun-noon');

  CITIES.forEach((c, i) => citySel.appendChild(h('option', { value: i, text: `${c.n} (${c.lon.toFixed(1)}°E)` })));
  citySel.value = 7; // Warsaw
  let regime = 'now';

  regimeBtns.forEach((b) => b.addEventListener('click', () => {
    regime = b.dataset.r;
    regimeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  citySel.addEventListener('change', draw);
  wakeIn.addEventListener('input', draw);

  function daysDark(city, wake, reg) {
    let c = 0;
    for (let n = 1; n <= 365; n++) {
      const sol = solar(n, city.lat, city.lon);
      if (sol.rise + offsetFor(n, reg) > wake) c++;
    }
    return c;
  }

  function draw() {
    const city = CITIES[+citySel.value];
    const wake = +wakeIn.value;
    wakeOut.textContent = fmt(wake);

    const W = 760, H = 340, m = { l: 46, r: 16, t: 14, b: 30 };
    const svg = svgRoot(box, W, H, `Sunrise and sunset over the year, ${city.n}`);
    const y0 = 3, y1 = 23; // Y-axis hour range
    const x = (n) => m.l + ((n - 1) / 364) * (W - m.l - m.r);
    const y = (t) => m.t + ((t - y0) / (y1 - y0)) * (H - m.t - m.b);

    // hour grid
    for (let t = 4; t <= 22; t += 2) {
      s('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'gridline' }, svg);
      s('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', text: fmt(t), class: 'tnum' }, svg);
    }
    MONTH_START.forEach((n, i) => {
      s('text', { x: x(n) + 4, y: H - 10, text: MONTHS[i] }, svg);
      if (i) s('line', { x1: x(n), x2: x(n), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
    });

    // daylight as a filled area
    const pts = [];
    for (let n = 1; n <= 365; n++) {
      const sol = solar(n, city.lat, city.lon); const off = offsetFor(n, regime);
      pts.push({ n, rise: sol.rise + off, set: sol.set + off, noon: sol.noon + off, off });
    }
    const top = pts.map((p) => `${x(p.n)},${y(p.rise)}`).join(' ');
    const bot = pts.slice().reverse().map((p) => `${x(p.n)},${y(p.set)}`).join(' ');
    s('polygon', { points: `${top} ${bot}`, style: { fill: 'var(--day-wash)' } }, svg);
    s('polyline', { points: top, fill: 'none', style: { stroke: 'var(--s-orange)', strokeWidth: 2, strokeLinejoin: 'round' } }, svg);
    s('polyline', { points: pts.map((p) => `${x(p.n)},${y(p.set)}`).join(' '), fill: 'none', style: { stroke: 'var(--s-violet)', strokeWidth: 2, strokeLinejoin: 'round' } }, svg);

    // wake-up line
    s('line', { x1: m.l, x2: W - m.r, y1: y(wake), y2: y(wake), style: { stroke: 'var(--s-blue)', strokeWidth: 2 } }, svg);
    s('text', { x: W - m.r - 4, y: y(wake) - 6, 'text-anchor': 'end', class: 't-strong', text: `wake-up ${fmt(wake)}` }, svg);
    // series labels
    const mid = pts[172];
    s('text', { x: x(172), y: y(mid.rise) - 8, 'text-anchor': 'middle', class: 't-primary', text: 'sunrise' }, svg);
    s('text', { x: x(172), y: y(mid.set) + 18, 'text-anchor': 'middle', class: 't-primary', text: 'sunset' }, svg);

    // crosshair
    const cross = s('line', { y1: m.t, y2: H - m.b, class: 'axisline', style: { opacity: 0 } }, svg);
    const hit = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
    let cur = pts[0];
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const n = Math.max(1, Math.min(365, Math.round(((px - m.l) / (W - m.l - m.r)) * 364) + 1));
      cur = pts[n - 1];
      cross.setAttribute('x1', x(n)); cross.setAttribute('x2', x(n)); cross.style.opacity = 1;
    });
    hit.addEventListener('pointerleave', () => { cross.style.opacity = 0; });
    bindTip(hit, () => [
      { l: `${dateLabel(cur.n)} · UTC+${cur.off}` },
      { v: fmt(cur.rise), l: 'sunrise' },
      { v: fmt(cur.noon), l: 'solar noon' },
      { v: fmt(cur.set), l: 'sunset' },
    ]);

    // stats: days with wake-up before sunrise
    const regs = [['now', 'Current system (clock changes)'], ['cet', 'Permanent standard time (UTC+1)'], ['cest', 'Permanent DST (UTC+2)']];
    stats.textContent = '';
    regs.forEach(([r, label]) => {
      const d = daysDark(city, wake, r);
      stats.appendChild(h('div', { class: 'stat' + (r === regime ? '' : ''), style: r === regime ? { borderColor: 'var(--accent)' } : {} },
        h('div', { class: 'label', text: label }),
        h('div', { class: 'value', text: `${d} ${d === 1 ? 'day' : 'days'}` }),
        h('div', { class: 'desc', text: `per year with a ${fmt(wake)} wake-up before sunrise` })));
    });

    // solar noon (mean, without the equation of time)
    const meanNoon = 12 - (city.lon - 15) * 4 / 60;
    noonOut.textContent = '';
    noonOut.append(
      `Mean solar noon in ${city.n}: `,
      h('strong', { text: fmt(meanNoon) }), ' standard (winter) time, ',
      h('strong', { text: fmt(meanNoon + 1) }), ' daylight saving (summer) time. ',
      `That is ${Math.abs(Math.round((city.lon - 15) * 4))} min ${city.lon > 15 ? 'earlier' : 'later'} than on the 15°E meridian, on which Central European Time is based.`);

    // table
    const tb = document.getElementById('sun-table');
    if (tb) {
      tb.textContent = '';
      const rows = [1, 80, 172, 266, 355].map((n) => pts[n - 1]);
      tb.appendChild(h('tr', {}, h('th', { text: 'Date' }), h('th', { text: 'Sunrise' }), h('th', { text: 'Sunset' }), h('th', { text: 'Time zone' })));
      rows.forEach((p) => tb.appendChild(h('tr', {}, h('td', { text: dateLabel(p.n) }), h('td', { text: fmt(p.rise) }), h('td', { text: fmt(p.set) }), h('td', { text: `UTC+${p.off}` }))));
    }
  }
  draw();
}
export { mod24 };
