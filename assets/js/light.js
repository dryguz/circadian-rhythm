// Światło: (1) schemat krzywej odpowiedzi fazowej (PRC) dla światła i melatoniny,
// (2) natężenia światła w skali logarytmicznej.
import { s, h, svgRoot, fmt, fmtDur, mod24, circDiff, bindTip } from './util.js';

const CBT_BEFORE_WAKE = 3; // minimum temperatury ok. 3 h (3–4,5 h) przed pobudką

// Schemat PRC światła: okresowy, zero w CBTmin, maksima kilka godzin od CBTmin, maks. ok. 2,5 h (6,7 h jasnego światła).
const A_LIGHT = 2.5;
function prcLight(x) {
  const th = (2 * Math.PI * x) / 24;
  return (A_LIGHT * Math.sin(th) * (1 + 0.6 * Math.cos(th))) / 1.135; // maksima ok. ±4,4 h, w dzień mały efekt
}
// Schemat PRC melatoniny 3 mg (kotwice z Burgess 2008, oś względem CBTmin ≈ DLMO + 7 h):
// maks. przyspieszenie +1,8 h przy −12 h; strefa bez efektu −7…−1 h; maks. opóźnienie −1,3 h przy +4 h.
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

  function draw() {
    const wake = +wakeIn.value, t = +timeIn.value;
    wakeOut.textContent = fmt(wake); timeOut.textContent = fmt(t);
    const cbt = mod24(wake - CBT_BEFORE_WAKE);
    const f = kind === 'light' ? prcLight : prcMel;
    const amp = kind === 'light' ? A_LIGHT : 1.8;

    const W = 760, H = 300, m = { l: 122, r: 16, t: 26, b: 44 };
    const svg = svgRoot(box, W, H, 'Schemat krzywej odpowiedzi fazowej');
    // oś X: godzina zegarowa, od (cbt − 12) do (cbt + 12)
    const x = (rel) => m.l + ((rel + 12) / 24) * (W - m.l - m.r);
    const y = (v) => m.t + ((3 - v) / 6) * (H - m.t - m.b);
    // tło: sen (pobudka − 8 h … pobudka)
    const sleepStart = circDiff(cbt, wake - 8), sleepEnd = circDiff(cbt, wake);
    s('rect', { x: x(sleepStart), y: m.t, width: x(sleepEnd) - x(sleepStart), height: H - m.t - m.b, style: { fill: 'var(--night-wash)' } }, svg);
    s('text', { x: (x(sleepStart) + x(sleepEnd)) / 2, y: m.t - 8, 'text-anchor': 'middle', text: 'typowy sen' }, svg);
    // zero, etykiety stref
    s('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), class: 'axisline' }, svg);
    s('text', { x: m.l - 10, y: y(2) + 4, 'text-anchor': 'end', class: 't-primary', text: 'na wcześniej ↑' }, svg);
    s('text', { x: m.l - 10, y: y(-2) + 4, 'text-anchor': 'end', class: 't-primary', text: 'na później ↓' }, svg);
    s('text', { x: m.l - 10, y: y(0) + 4, 'text-anchor': 'end', text: 'brak' }, svg);
    for (let rel = -12; rel <= 12; rel += 3) {
      s('line', { x1: x(rel), x2: x(rel), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
      s('text', { x: x(rel), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tnum', text: fmt(cbt + rel) }, svg);
    }
    s('text', { x: x(0), y: H - 8, 'text-anchor': 'middle', class: 't-strong', text: 'minimum temperatury ciała' }, svg);
    s('line', { x1: x(0), x2: x(0), y1: m.t, y2: H - m.b, style: { stroke: 'var(--s-aqua)', strokeWidth: 2 } }, svg);

    // krzywa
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

    // punkt użytkownika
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
      return [{ l: `${fmt(cbt + hv.rel)} (${hv.rel >= 0 ? '+' : '−'}${fmtDur(Math.abs(hv.rel))} od minimum temperatury)` },
        { l: describe(vv, amp) }, { l: 'kliknij, aby wybrać tę porę' }];
    });

    verdict.textContent = '';
    const what = kind === 'light' ? 'Jasne światło' : 'Melatonina 3 mg';
    verdict.append(h('strong', { text: `${what} o ${fmt(t)}` }), ` przy pobudce o ${fmt(wake)} wypada ${fmtDur(Math.abs(rel))} ${rel < 0 ? 'przed' : 'po'} szacowanym minimum temperatury ciała (${fmt(cbt)}): `, h('strong', { text: describe(v, amp) }), '.');
  }
  draw();
}

function describe(v, amp) {
  const r = Math.abs(v) / amp;
  if (r < 0.15) return 'prawie nie przesuwa zegara';
  const strength = r > 0.66 ? 'mocno' : r > 0.33 ? 'umiarkowanie' : 'słabo';
  return `${strength} przesuwa zegar ${v > 0 ? 'na wcześniej' : 'na później'}`;
}

// ---------- Natężenia światła ----------
const LUX = [
  { l: 'Połowa maks. tłumienia melatoniny — najczulsza osoba', v: 6, k: 'sens', ref: 'Phillips 2019' },
  { l: 'Połowa maks. tłumienia melatoniny — przeciętnie', v: 24.6, k: 'sens', ref: 'Phillips 2019' },
  { l: 'Połowa maks. przesunięcia zegara nocą', v: 100, k: 'sens', ref: 'Zeitzer 2000' },
  { l: 'Typowy pokój', v: 200, k: 'exp', ref: 'Roenneberg 2019' },
  { l: 'Połowa maks. tłumienia melatoniny — najmniej czuła osoba', v: 350, k: 'sens', ref: 'Phillips 2019' },
  { l: 'Średnio w ciągu dnia, zwykłe życie, zima', v: 752, k: 'exp', ref: 'Stothard 2017' },
  { l: 'Średnio w ciągu dnia, zwykłe życie, lato', v: 979, k: 'exp', ref: 'Wright 2013' },
  { l: 'Średnio w ciągu dnia, biwak, lato', v: 4487, k: 'exp', ref: 'Wright 2013' },
  { l: 'Średnio w ciągu dnia, biwak, zima', v: 10297, k: 'exp', ref: 'Stothard 2017' },
  { l: 'Niebo w południe', v: 100000, k: 'exp', ref: 'Roenneberg 2019', gt: true },
];

export function initLux() {
  const box = document.getElementById('lux-chart');
  if (!box) return;
  const W = 760, rowH = 28, m = { l: 360, r: 70, t: 10, b: 34 };
  const H = m.t + m.b + LUX.length * rowH;
  const svg = svgRoot(box, W, H, 'Natężenia światła i progi wrażliwości zegara, skala logarytmiczna');
  const lx0 = 0, lx1 = 5.2; // log10
  const x = (v) => m.l + ((Math.log10(v) - lx0) / (lx1 - lx0)) * (W - m.l - m.r);
  [1, 10, 100, 1000, 10000, 100000].forEach((v) => {
    s('line', { x1: x(v), x2: x(v), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
    s('text', { x: x(v), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tnum', text: v.toLocaleString('pl-PL') }, svg);
  });
  s('text', { x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle', text: 'luksy (skala logarytmiczna)' }, svg);
  LUX.forEach((d, i) => {
    const yy = m.t + i * rowH + rowH / 2;
    s('text', { x: m.l - 10, y: yy + 4, 'text-anchor': 'end', class: 't-primary', text: d.l }, svg);
    const col = d.k === 'exp' ? 'var(--s-orange)' : 'var(--s-violet)';
    s('circle', { cx: x(d.v), cy: yy, r: 5, style: { fill: col, stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
    s('text', { x: x(d.v) + 10, y: yy + 4, class: 'tnum', text: `${d.gt ? '>' : ''}${Math.round(d.v).toLocaleString('pl-PL')} lx` }, svg);
    const hit = s('rect', { x: 0, y: yy - rowH / 2, width: W, height: rowH, class: 'hit' }, svg);
    bindTip(hit, () => [{ v: `${d.gt ? '>' : ''}${Math.round(d.v).toLocaleString('pl-PL')} lx`, l: d.l }, { l: `Źródło: ${d.ref}` }]);
  });
}
