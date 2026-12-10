// 24-hour dial: typical physiological events relative to sleep timing.
// Phase offsets (in h) relative to sleep onset / wake-up — per the sources cited in index.html.
import { s, h, svgRoot, fmt, fmtDur, mod24, bindTip } from './util.js';
import { onProfile } from './profile.js';

export const PHASE = {
  dlmoBeforeSleep: 2,      // DLMO approx. 2 h before habitual sleep onset
  tminBeforeWake: 3,       // core body temperature minimum approx. 3–4.5 h before wake-up (3 h assumed)
  carAfterWake: 0.5,       // cortisol peak approx. 30–45 min after waking
  wmzStart: 3, wmzEnd: 1,  // wake maintenance zone: approx. 3–1 h before sleep onset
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
  // The sliders (in minutes) start from your average week in "Your clock".
  const clampTo = (el, v) => Math.min(+el.max, Math.max(+el.min, Math.round(v / 5) * 5));
  onProfile((p) => { wakeIn.value = clampTo(wakeIn, p.avgWake * 60); durIn.value = clampTo(durIn, p.avgDur * 60); draw(); });

  function draw() {
    const wake = +wakeIn.value / 60, dur = +durIn.value / 60;
    const sleep = mod24(wake - dur);
    wakeOut.textContent = fmt(wake);
    durOut.textContent = fmtDur(dur);
    const ev = [
      { t: sleep, name: 'Sleep onset', d: 'Start of the main sleep period.', k: 'sleep' },
      { t: wake, name: 'Wake-up', d: 'End of sleep.', k: 'sleep' },
      { t: mod24(sleep - PHASE.dlmoBeforeSleep), name: 'Melatonin onset (DLMO)', d: 'Salivary melatonin starts to rise (measured in dim light) — a marker of “biological evening”. On average about 2 h before sleep onset, but with large variation between people.', k: 'mel' },
      { t: mod24(wake - PHASE.tminBeforeWake), name: 'Core body temperature minimum', d: 'Lowest core temperature, usually 3–4.5 h before wake-up; alertness is at its lowest around this time. The turning point for the effect of light.', k: 'temp' },
      { t: mod24(wake + PHASE.carAfterWake), name: 'Cortisol awakening peak', d: 'Salivary cortisol typically rises by 50–75% within 30 min of waking.', k: 'cort' },
      { t: mod24(sleep - PHASE.wmzStart), t2: mod24(sleep - PHASE.wmzEnd), name: 'Wake maintenance zone', d: 'About 1–3 h before habitual bedtime the circadian clock promotes wakefulness most strongly — falling asleep is hardest then.', k: 'wmz' },
    ];

    const S = 380, c = S / 2, R = 150;
    const svg = svgRoot(box, S, S, '24-hour dial with typical physiological events');
    const ang = (t) => (mod24(t) / 24) * 2 * Math.PI - Math.PI / 2; // midnight at the top
    const pt = (t, r) => [c + r * Math.cos(ang(t)), c + r * Math.sin(ang(t))];
    const arc = (t0, t1, r) => {
      const len = mod24(t1 - t0);
      const [x0, y0] = pt(t0, r), [x1, y1] = pt(t1, r);
      return `M${x0},${y0} A${r},${r} 0 ${len > 12 ? 1 : 0} 1 ${x1},${y1}`;
    };
    s('circle', { cx: c, cy: c, r: R, style: { fill: 'var(--surface-2)' } }, svg);
    // sleep arc
    s('path', { d: arc(sleep, wake, R - 14), fill: 'none', style: { stroke: 'var(--s-violet)', strokeWidth: 22, strokeLinecap: 'butt', opacity: 0.9 } }, svg);
    // wake maintenance zone
    s('path', { d: arc(mod24(sleep - PHASE.wmzStart), mod24(sleep - PHASE.wmzEnd), R - 14), fill: 'none', style: { stroke: 'var(--s-yellow)', strokeWidth: 22, opacity: 0.55 } }, svg);
    // hours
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
      if (e.t2 !== undefined) { // zone: arc only, with a hover area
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
    s('text', { x: c, y: c - 6, 'text-anchor': 'middle', class: 't-strong', style: { fontSize: '15px' }, text: `sleep ${fmt(sleep)}–${fmt(wake)}` }, svg);
    s('text', { x: c, y: c + 14, 'text-anchor': 'middle', text: 'hover over the dots' }, svg);

    list.textContent = '';
    ev.slice().sort((a, b) => mod24(a.t - wake) - mod24(b.t - wake)).forEach((e) => {
      list.appendChild(h('li', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', breakInside: 'avoid', marginBottom: '4px' } },
        h('span', { class: 'sw', style: { background: colors[e.k], width: '10px', height: '10px', borderRadius: '3px', flex: 'none', display: 'inline-block' } }),
        h('span', {}, h('strong', { class: 'tnum', text: e.t2 !== undefined ? `${fmt(e.t)}–${fmt(e.t2)} ` : `${fmt(e.t)} ` }), e.name)));
    });
  }
}
