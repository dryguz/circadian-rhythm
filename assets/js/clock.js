// Tarcza 24 h: typowe wydarzenia fizjologiczne względem pory snu.
// Przesunięcia fazowe (w h) względem zaśnięcia / pobudki — wg źródeł podanych w index.html.
import { s, h, svgRoot, fmt, mod24, bindTip } from './util.js';

export const PHASE = {
  dlmoBeforeSleep: 2,      // DLMO ok. 2 h przed zwykłym zaśnięciem
  tminBeforeWake: 3,       // minimum temperatury głębokiej ok. 3–4,5 h przed pobudką (przyjęto 3 h)
  carAfterWake: 0.5,       // szczyt kortyzolu ok. 30–45 min po przebudzeniu
  wmzStart: 3, wmzEnd: 1,  // strefa utrzymania czuwania: ok. 3–1 h przed zaśnięciem
};

export function initClock() {
  const box = document.getElementById('clock');
  if (!box) return;
  const wakeIn = document.getElementById('clk-wake');
  const durIn = document.getElementById('clk-dur');
  const wakeOut = document.getElementById('clk-wake-out');
  const durOut = document.getElementById('clk-dur-out');
  const list = document.getElementById('clk-list');
  wakeIn.addEventListener('input', draw);
  durIn.addEventListener('input', draw);

  function draw() {
    const wake = +wakeIn.value, dur = +durIn.value;
    const sleep = mod24(wake - dur);
    wakeOut.textContent = fmt(wake);
    durOut.textContent = `${dur} h`;
    const ev = [
      { t: sleep, name: 'Zasypianie', d: 'Początek głównego snu.', k: 'sleep' },
      { t: wake, name: 'Pobudka', d: 'Koniec snu.', k: 'sleep' },
      { t: mod24(sleep - PHASE.dlmoBeforeSleep), name: 'Start melatoniny (DLMO)', d: 'Melatonina w ślinie zaczyna rosnąć (mierzona w przyciemnionym świetle) — znacznik „biologicznego wieczoru”. Średnio ok. 2 h przed zaśnięciem, ale z dużą zmiennością między ludźmi.', k: 'mel' },
      { t: mod24(wake - PHASE.tminBeforeWake), name: 'Minimum temperatury ciała', d: 'Najniższa temperatura głęboka, zwykle 3–4,5 h przed pobudką; w pobliżu — najsłabsza czujność. Punkt zwrotny dla działania światła.', k: 'temp' },
      { t: mod24(wake + PHASE.carAfterWake), name: 'Szczyt kortyzolu po przebudzeniu', d: 'Kortyzol w ślinie rośnie zwykle o 50–75% w ciągu 30 min po przebudzeniu.', k: 'cort' },
      { t: mod24(sleep - PHASE.wmzStart), t2: mod24(sleep - PHASE.wmzEnd), name: 'Strefa utrzymania czuwania', d: 'Ok. 1–3 h przed zwykłą porą snu zegar najmocniej podtrzymuje czuwanie — zaśnięcie jest wtedy najtrudniejsze.', k: 'wmz' },
    ];

    const S = 380, c = S / 2, R = 150;
    const svg = svgRoot(box, S, S, 'Tarcza dobowa z typowymi wydarzeniami fizjologicznymi');
    const ang = (t) => (mod24(t) / 24) * 2 * Math.PI - Math.PI / 2; // północ na górze
    const pt = (t, r) => [c + r * Math.cos(ang(t)), c + r * Math.sin(ang(t))];
    const arc = (t0, t1, r) => {
      const len = mod24(t1 - t0);
      const [x0, y0] = pt(t0, r), [x1, y1] = pt(t1, r);
      return `M${x0},${y0} A${r},${r} 0 ${len > 12 ? 1 : 0} 1 ${x1},${y1}`;
    };
    s('circle', { cx: c, cy: c, r: R, style: { fill: 'var(--surface-2)' } }, svg);
    // łuk snu
    s('path', { d: arc(sleep, wake, R - 14), fill: 'none', style: { stroke: 'var(--s-violet)', strokeWidth: 22, strokeLinecap: 'butt', opacity: 0.9 } }, svg);
    // strefa czuwania
    s('path', { d: arc(mod24(sleep - PHASE.wmzStart), mod24(sleep - PHASE.wmzEnd), R - 14), fill: 'none', style: { stroke: 'var(--s-yellow)', strokeWidth: 22, opacity: 0.55 } }, svg);
    // godziny
    for (let t = 0; t < 24; t++) {
      const [x0, y0] = pt(t, R + 2), [x1, y1] = pt(t, R + (t % 6 === 0 ? 12 : 7));
      s('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'axisline' }, svg);
      if (t % 3 === 0) {
        const [tx, ty] = pt(t, R + 24);
        s('text', { x: tx, y: ty + 4, 'text-anchor': 'middle', class: 'tnum', text: String(t).padStart(2, '0') }, svg);
      }
    }
    const colors = { sleep: 'var(--s-violet)', mel: 'var(--s-blue)', temp: 'var(--s-aqua)', cort: 'var(--s-orange)', wmz: 'var(--s-yellow)' };
    ev.forEach((e) => {
      if (e.t2 !== undefined) { // strefa: tylko łuk, z obszarem najechania
        const [hx, hy] = pt((e.t + mod24(e.t2 - e.t) / 2), R - 14);
        bindTip(s('circle', { cx: hx, cy: hy, r: 16, class: 'hit' }, svg), () => [{ v: `${fmt(e.t)}–${fmt(e.t2)}`, l: e.name }, { l: e.d }]);
        return;
      }
      const [x0, y0] = pt(e.t, R - 30);
      const [x1, y1] = pt(e.t, R - 2);
      s('line', { x1: x0, y1: y0, x2: x1, y2: y1, style: { stroke: colors[e.k], strokeWidth: 2 } }, svg);
      const dot = s('circle', { cx: x0, cy: y0, r: 6, style: { fill: colors[e.k], stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
      const hit = s('circle', { cx: x0, cy: y0, r: 14, class: 'hit' }, svg);
      bindTip(hit, () => [{ v: fmt(e.t), l: e.name }, { l: e.d }]);
      void dot;
    });
    s('text', { x: c, y: c - 6, 'text-anchor': 'middle', class: 't-strong', style: { fontSize: '15px' }, text: `sen ${fmt(sleep)}–${fmt(wake)}` }, svg);
    s('text', { x: c, y: c + 14, 'text-anchor': 'middle', text: 'najedź na punkty' }, svg);

    list.textContent = '';
    ev.slice().sort((a, b) => mod24(a.t - wake) - mod24(b.t - wake)).forEach((e) => {
      list.appendChild(h('li', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', breakInside: 'avoid', marginBottom: '4px' } },
        h('span', { class: 'sw', style: { background: colors[e.k], width: '10px', height: '10px', borderRadius: '3px', flex: 'none', display: 'inline-block' } }),
        h('span', {}, h('strong', { class: 'tnum', text: e.t2 !== undefined ? `${fmt(e.t)}–${fmt(e.t2)} ` : `${fmt(e.t)} ` }), e.name)));
    });
  }
  draw();
}
