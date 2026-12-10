// Solar vs clock time: sunrise/sunset over the year under three time policies.
// Astronomy: NOAA approximation (accuracy ~1–2 min). Clock offsets: each place's
// official time zone from the IANA database built into the browser (Intl API).
import { s, h, svgRoot, fmt, fmtDur, bindTip, mod24 } from './util.js';
import { onProfile } from './profile.js';

// g: group; tz: IANA time zone; tag: shown in the picker only. Ürümqi uses official Beijing time (Asia/Shanghai);
// the IANA zone Asia/Urumqi encodes the unofficial local Xinjiang time instead.
export const CITIES = [
  { g: 'Poland', n: 'Szczecin', lat: 53.43, lon: 14.55, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Zielona Góra', lat: 51.94, lon: 15.51, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Poznań', lat: 52.41, lon: 16.93, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Wrocław', lat: 51.11, lon: 17.03, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Gdańsk', lat: 54.35, lon: 18.65, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Łódź', lat: 51.76, lon: 19.46, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Kraków', lat: 50.06, lon: 19.94, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Warsaw', lat: 52.23, lon: 21.01, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Rzeszów', lat: 50.04, lon: 22.0, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Lublin', lat: 51.25, lon: 22.57, tz: 'Europe/Warsaw' },
  { g: 'Poland', n: 'Białystok', lat: 53.13, lon: 23.16, tz: 'Europe/Warsaw' },

  { g: 'Europe', n: 'Reykjavík', lat: 64.15, lon: -21.94, tz: 'Atlantic/Reykjavik' },
  { g: 'Europe', n: 'Madrid', lat: 40.42, lon: -3.70, tz: 'Europe/Madrid' },
  { g: 'Europe', n: 'London', lat: 51.51, lon: -0.13, tz: 'Europe/London' },
  { g: 'Europe', n: 'Paris', lat: 48.86, lon: 2.35, tz: 'Europe/Paris' },
  { g: 'Europe', n: 'Berlin', lat: 52.52, lon: 13.40, tz: 'Europe/Berlin' },
  { g: 'Europe', n: 'Helsinki', lat: 60.17, lon: 24.94, tz: 'Europe/Helsinki' },
  { g: 'Europe', n: 'Istanbul', lat: 41.01, lon: 28.98, tz: 'Europe/Istanbul' },
  { g: 'Europe', n: 'Moscow', lat: 55.76, lon: 37.62, tz: 'Europe/Moscow' },

  { g: 'Americas', n: 'Anchorage', lat: 61.22, lon: -149.90, tz: 'America/Anchorage' },
  { g: 'Americas', n: 'Vancouver', lat: 49.28, lon: -123.12, tz: 'America/Vancouver' },
  { g: 'Americas', n: 'Los Angeles', lat: 34.05, lon: -118.24, tz: 'America/Los_Angeles' },
  { g: 'Americas', n: 'Mexico City', lat: 19.43, lon: -99.13, tz: 'America/Mexico_City' },
  { g: 'Americas', n: 'Chicago', lat: 41.88, lon: -87.63, tz: 'America/Chicago' },
  { g: 'Americas', n: 'New York', lat: 40.71, lon: -74.01, tz: 'America/New_York' },
  { g: 'Americas', n: 'Bogotá', lat: 4.71, lon: -74.07, tz: 'America/Bogota' },
  { g: 'Americas', n: 'Santiago', lat: -33.45, lon: -70.67, tz: 'America/Santiago' },
  { g: 'Americas', n: 'Buenos Aires', lat: -34.60, lon: -58.38, tz: 'America/Argentina/Buenos_Aires' },
  { g: 'Americas', n: 'São Paulo', lat: -23.55, lon: -46.63, tz: 'America/Sao_Paulo' },

  { g: 'Asia', n: 'Dubai', lat: 25.20, lon: 55.27, tz: 'Asia/Dubai' },
  { g: 'Asia', n: 'Mumbai', lat: 19.08, lon: 72.88, tz: 'Asia/Kolkata' },
  { g: 'Asia', n: 'Kolkata', lat: 22.57, lon: 88.36, tz: 'Asia/Kolkata' },
  { g: 'Asia', n: 'Ürümqi', tag: 'Beijing time', lat: 43.83, lon: 87.62, tz: 'Asia/Shanghai' },
  { g: 'Asia', n: 'Bangkok', lat: 13.76, lon: 100.50, tz: 'Asia/Bangkok' },
  { g: 'Asia', n: 'Singapore', lat: 1.35, lon: 103.82, tz: 'Asia/Singapore' },
  { g: 'Asia', n: 'Beijing', lat: 39.90, lon: 116.40, tz: 'Asia/Shanghai' },
  { g: 'Asia', n: 'Tokyo', lat: 35.69, lon: 139.69, tz: 'Asia/Tokyo' },

  { g: 'Africa', n: 'Dakar', lat: 14.72, lon: -17.47, tz: 'Africa/Dakar' },
  { g: 'Africa', n: 'Lagos', lat: 6.52, lon: 3.38, tz: 'Africa/Lagos' },
  { g: 'Africa', n: 'Cape Town', lat: -33.92, lon: 18.42, tz: 'Africa/Johannesburg' },
  { g: 'Africa', n: 'Johannesburg', lat: -26.20, lon: 28.05, tz: 'Africa/Johannesburg' },
  { g: 'Africa', n: 'Cairo', lat: 30.04, lon: 31.24, tz: 'Africa/Cairo' },
  { g: 'Africa', n: 'Nairobi', lat: -1.29, lon: 36.82, tz: 'Africa/Nairobi' },

  { g: 'Australia & Oceania', n: 'Perth', lat: -31.95, lon: 115.86, tz: 'Australia/Perth' },
  { g: 'Australia & Oceania', n: 'Adelaide', lat: -34.93, lon: 138.60, tz: 'Australia/Adelaide' },
  { g: 'Australia & Oceania', n: 'Brisbane', lat: -27.47, lon: 153.03, tz: 'Australia/Brisbane' },
  { g: 'Australia & Oceania', n: 'Sydney', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney' },
  { g: 'Australia & Oceania', n: 'Auckland', lat: -36.85, lon: 174.76, tz: 'Pacific/Auckland' },
];
const DEFAULT_CITY = 'Warsaw';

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

const YEAR = new Date().getFullYear();
const DAYS = 365; // a leap year's 31 Dec is left out
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_START = MONTHS.map((_, i) => Math.round((Date.UTC(YEAR, i, 1) - Date.UTC(YEAR, 0, 1)) / 864e5) + 1);
function dateLabel(n) {
  const d = new Date(Date.UTC(YEAR, 0, n));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** UTC offset in hours of time zone tz at instant ms. */
const fmtCache = {};
function tzOffset(tz, ms) {
  const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }));
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
  return Math.round((local - Math.floor(ms / 6e4) * 6e4) / 6e4) / 60;
}

/** Offsets for every day (sampled at local solar noon) plus standard (min) and DST (max) offsets. */
const zoneCache = {};
export function zoneOffsets(city) {
  const key = city.tz + city.lon;
  if (zoneCache[key]) return zoneCache[key];
  const days = [];
  for (let n = 1; n <= DAYS; n++) days.push(tzOffset(city.tz, Date.UTC(YEAR, 0, n, 12) - (city.lon / 15) * 36e5));
  const std = Math.min(...days), dst = Math.max(...days);
  return (zoneCache[key] = { days, std, dst, changes: std !== dst });
}

export function offsetFor(city, n, regime) {
  const z = zoneOffsets(city);
  if (regime === 'std') return z.std;
  if (regime === 'dst') return z.dst;
  return z.days[n - 1];
}

/** "UTC+5:30", "UTC−3", "UTC+0" */
export function fmtOff(o) {
  const sign = o < 0 ? '−' : '+';
  const a = Math.abs(o), hh = Math.floor(a), mm = Math.round((a - hh) * 60);
  return `UTC${sign}${hh}${mm ? ':' + String(mm).padStart(2, '0') : ''}`;
}
function fmtDeg(v, pos, neg) {
  return `${Math.abs(v).toFixed(1)}°${v >= 0 ? pos : neg}`;
}
function fmtMeridian(o) {
  const lon = o * 15;
  return lon === 0 ? '0° (Greenwich) meridian' : `${fmtDeg(lon, 'E', 'W').replace('.0°', '°')} meridian`;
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
  const yearOut = document.getElementById('sun-year');
  if (yearOut) yearOut.textContent = YEAR;

  // city picker grouped by region
  const groups = {};
  CITIES.forEach((c, i) => {
    if (!groups[c.g]) groups[c.g] = citySel.appendChild(h('optgroup', { label: c.g }));
    groups[c.g].appendChild(h('option', { value: i, text: `${c.n}${c.tag ? ', ' + c.tag : ''} (${fmtDeg(c.lat, 'N', 'S')}, ${fmtDeg(c.lon, 'E', 'W')})` }));
  });
  citySel.value = CITIES.findIndex((c) => c.n === DEFAULT_CITY);
  let regime = 'now';

  function setRegime(r) {
    regime = r;
    regimeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.r === r)));
  }
  regimeBtns.forEach((b) => b.addEventListener('click', () => { setRegime(b.dataset.r); draw(); }));
  citySel.addEventListener('change', draw);
  wakeIn.addEventListener('input', draw);
  // The slider (minutes) starts from your workday wake-up in "Your clock".
  let ready = false;
  onProfile((p) => {
    wakeIn.value = Math.min(+wakeIn.max, Math.max(+wakeIn.min, Math.round(p.sew * 12) * 5));
    if (ready) draw();
  });

  function daysDark(city, wake, reg) {
    let c = 0;
    for (let n = 1; n <= DAYS; n++) {
      if (solar(n, city.lat, city.lon).rise + offsetFor(city, n, reg) > wake) c++;
    }
    return c;
  }

  function draw() {
    const city = CITIES[+citySel.value];
    const zone = zoneOffsets(city);
    const wake = +wakeIn.value / 60;
    wakeOut.textContent = fmt(wake);

    // places without clock changes: only the current system applies
    regimeBtns.forEach((b) => { b.disabled = !zone.changes && b.dataset.r !== 'now'; });
    if (!zone.changes && regime !== 'now') setRegime('now');

    const pts = [];
    for (let n = 1; n <= DAYS; n++) {
      const sol = solar(n, city.lat, city.lon); const off = offsetFor(city, n, regime);
      pts.push({ n, rise: sol.rise + off, set: sol.set + off, noon: sol.noon + off, off });
    }

    const W = 760, H = 340, m = { l: 46, r: 16, t: 14, b: 30 };
    const svg = svgRoot(box, W, H, `Sunrise and sunset over the year, ${city.n}`);
    // Y range: 03:00–23:00, widened to the next odd hour if a sunrise or sunset falls outside
    const lo = Math.min(...pts.map((p) => p.rise)), hi = Math.max(...pts.map((p) => p.set));
    const y0 = lo - 0.25 >= 3 ? 3 : 2 * Math.floor((lo - 0.25 - 1) / 2) + 1;
    const y1 = hi + 0.25 <= 23 ? 23 : 2 * Math.ceil((hi + 0.25 - 1) / 2) + 1;
    const x = (n) => m.l + ((n - 1) / (DAYS - 1)) * (W - m.l - m.r);
    const y = (t) => m.t + ((t - y0) / (y1 - y0)) * (H - m.t - m.b);

    // hour grid
    for (let t = y0 + 1; t < y1; t += 2) {
      s('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'gridline' }, svg);
      s('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', text: fmt(t), class: 'tnum' }, svg);
    }
    MONTH_START.forEach((n, i) => {
      s('text', { x: x(n) + 4, y: H - 10, text: MONTHS[i] }, svg);
      if (i) s('line', { x1: x(n), x2: x(n), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
    });

    // daylight as a filled area
    const top = pts.map((p) => `${x(p.n)},${y(p.rise)}`).join(' ');
    const bot = pts.slice().reverse().map((p) => `${x(p.n)},${y(p.set)}`).join(' ');
    s('polygon', { points: `${top} ${bot}`, style: { fill: 'var(--day-wash)' } }, svg);
    s('polyline', { points: top, fill: 'none', style: { stroke: 'var(--s-orange)', strokeWidth: 2, strokeLinejoin: 'round' } }, svg);
    s('polyline', { points: pts.map((p) => `${x(p.n)},${y(p.set)}`).join(' '), fill: 'none', style: { stroke: 'var(--s-violet)', strokeWidth: 2, strokeLinejoin: 'round' } }, svg);

    // Label placement: take the first candidate whose text box stays inside the plot
    // and is not crossed by a sunrise/sunset curve or the wake line.
    const plotTop = m.t, plotBot = H - m.b;
    const nAt = (px) => Math.max(1, Math.min(DAYS, Math.round(((px - m.l) / (W - m.l - m.r)) * (DAYS - 1)) + 1));
    function clear(x0, x1, base, skipWake) {
      const top = base - 13, bot = base + 3;
      if (top < plotTop || bot > plotBot) return false;
      if (!skipWake && y(wake) >= top - 2 && y(wake) <= bot + 2) return false;
      for (let n = nAt(x0); n <= nAt(x1); n++) {
        const p = pts[n - 1];
        for (const t of [p.rise, p.set]) if (y(t) >= top - 2 && y(t) <= bot + 2) return false;
      }
      return true;
    }
    function place(cands, w, text, cls) {
      const c = cands.find(([cx, cy, anchor]) => {
        const x0 = anchor === 'end' ? cx - w : anchor === 'middle' ? cx - w / 2 : cx;
        return clear(x0, x0 + w, cy, cls === 'wake');
      }) || cands[0];
      s('text', { x: c[0], y: c[1], 'text-anchor': c[2], class: cls === 'wake' ? 't-strong' : 't-primary', text }, svg);
    }

    // wake-up line
    s('line', { x1: m.l, x2: W - m.r, y1: y(wake), y2: y(wake), style: { stroke: 'var(--s-blue)', strokeWidth: 2 } }, svg);
    const wy = y(wake);
    place([[W - m.r - 4, wy - 6, 'end'], [W - m.r - 4, wy + 16, 'end'], [m.l + 4, wy - 6, 'start'], [m.l + 4, wy + 16, 'start']],
      104, `wake-up ${fmt(wake)}`, 'wake');
    // series labels: mid-year first, then other days; outside the daylight band first, then inside it
    const DAYS_TRY = [172, 100, 250, 40, 320];
    const cands = (key, outside) => DAYS_TRY.flatMap((n) => {
      const yy = y(pts[n - 1][key]);
      const pair = [[x(n), yy - 8, 'middle'], [x(n), yy + 18, 'middle']];
      return outside === 'above' ? pair : pair.reverse();
    });
    place(cands('rise', 'above'), 60, 'sunrise');
    place(cands('set', 'below'), 56, 'sunset');

    // crosshair
    const cross = s('line', { y1: m.t, y2: H - m.b, class: 'axisline', style: { opacity: 0 } }, svg);
    const hit = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
    let cur = pts[0];
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const n = Math.max(1, Math.min(DAYS, Math.round(((px - m.l) / (W - m.l - m.r)) * (DAYS - 1)) + 1));
      cur = pts[n - 1];
      cross.setAttribute('x1', x(n)); cross.setAttribute('x2', x(n)); cross.style.opacity = 1;
    });
    hit.addEventListener('pointerleave', () => { cross.style.opacity = 0; });
    bindTip(hit, () => [
      { l: `${dateLabel(cur.n)} · ${fmtOff(cur.off)}` },
      { v: fmt(cur.rise), l: 'sunrise' },
      { v: fmt(cur.noon), l: 'solar noon' },
      { v: fmt(cur.set), l: 'sunset' },
    ]);

    // stats: days with wake-up before sunrise
    const regs = zone.changes
      ? [['now', 'Current system (clock changes)'], ['std', `Permanent standard time (${fmtOff(zone.std)})`], ['dst', `Permanent DST (${fmtOff(zone.dst)})`]]
      : [['now', `No clock changes (${fmtOff(zone.std)})`]];
    stats.textContent = '';
    regs.forEach(([r, label]) => {
      const d = daysDark(city, wake, r);
      stats.appendChild(h('div', { class: 'stat', style: r === regime && zone.changes ? { borderColor: 'var(--accent)' } : {} },
        h('div', { class: 'label', text: label }),
        h('div', { class: 'value', text: `${d} ${d === 1 ? 'day' : 'days'}` }),
        h('div', { class: 'desc', text: `per year with a ${fmt(wake)} wake-up before sunrise` })));
    });

    // solar noon (mean, without the equation of time) vs the zone's reference meridian
    const meanNoon = 12 + zone.std - city.lon / 15;
    const ahead = city.lon - zone.std * 15; // degrees east of the reference meridian
    noonOut.textContent = '';
    noonOut.append(`Mean solar noon in ${city.n}: `, h('strong', { text: fmt(meanNoon) }));
    if (zone.changes) {
      noonOut.append(` on standard time (${fmtOff(zone.std)}), `, h('strong', { text: fmt(meanNoon + zone.dst - zone.std) }), ` on daylight saving time (${fmtOff(zone.dst)}). `);
    } else {
      noonOut.append(` (${fmtOff(zone.std)}, no clock changes). `);
    }
    const lag = fmtDur(Math.abs(ahead) * 4 / 60);
    noonOut.append(Math.abs(ahead) < 0.25
      ? `Standard time here is set for the ${fmtMeridian(zone.std)}, and ${city.n} lies almost on it, so the sun and the clock agree.`
      : `Standard time here is set for the ${fmtMeridian(zone.std)}. ${city.n} lies ${Math.abs(ahead).toFixed(1)}° ${ahead > 0 ? 'east' : 'west'} of it, so the sun runs ${lag} ${ahead > 0 ? 'ahead of' : 'behind'} the clock (4 min per degree).`);

    // table
    const tb = document.getElementById('sun-table');
    if (tb) {
      tb.textContent = '';
      const rows = [1, 80, 172, 266, 355].map((n) => pts[n - 1]);
      tb.appendChild(h('tr', {}, h('th', { text: 'Date' }), h('th', { text: 'Sunrise' }), h('th', { text: 'Sunset' }), h('th', { text: 'Time zone' })));
      rows.forEach((p) => tb.appendChild(h('tr', {}, h('td', { text: dateLabel(p.n) }), h('td', { text: fmt(p.rise) }), h('td', { text: fmt(p.set) }), h('td', { text: fmtOff(p.off) }))));
    }
  }
  ready = true;
  draw();
}
export { mod24 };
