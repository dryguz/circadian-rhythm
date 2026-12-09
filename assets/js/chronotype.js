// Chronotype calculator using the MCTQ algorithm (Roenneberg et al. 2003, 2019)
// + comparison with the population (Fischer et al. 2017, USA, mid-sleep on weekends)
// + a "100 people" simulation showing social jetlag under a shared alarm clock.
import { s, h, svgRoot, fmt, fmtDur, parseTime, mod24, bindTip } from './util.js';
import { BINS, F, M } from './age.js';

// Fischer 2017: mid-sleep on weekends (not corrected for sleep debt), n = 53,689:
// mean 3:26 (SD 2.31 h), quartiles 2:24 and 4:15, range 0:00–9:53, slight right skew.
export const POP = { q1: 2.4, q3: 4.25, mean: 3 + 26 / 60, min: 0, max: 9 + 53 / 60 };
// For the chart and simulation: normal distribution fitted to the quartiles (center 3:20, σ = IQR/1.349 ≈ 1.37 h).
const FIT = { mu: (POP.q1 + POP.q3) / 2, sigma: (POP.q3 - POP.q1) / 1.349 };

/** MCTQ algorithm. Input in hours (0–24). */
export function mctq({ wd, sow, sew, sof, sef, alarmFree }) {
  const fd = 7 - wd;
  const sdw = mod24(sew - sow);
  const sdf = mod24(sef - sof);
  const msw = sow + sdw / 2;
  const msf = sof + sdf / 2;
  const sdweek = (sdw * wd + sdf * fd) / 7;
  const msfsc = sdf > sdw ? msf - (sdf - sdweek) / 2 : msf;
  let sjl = mod24(msf - msw); if (sjl > 12) sjl -= 24; // social jetlag from uncorrected values
  return { sdw, sdf, msw: mod24(msw), msf: mod24(msf), msfsc: mod24(msfsc), sdweek, sjl, wd, fd, alarmFree };
}

/** Hour as a number on a −4…+14 axis (so that 23:30 comes "before" 0:30). */
const lin = (t) => (t > 14 ? t - 24 : t);

// Inverse normal CDF (Acklam), used to place the 100 people.
function invNorm(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export function initChronotype() {
  const form = document.getElementById('ct-form');
  if (!form) return;
  ['ct-wd', 'ct-sow', 'ct-sew', 'ct-sof', 'ct-sef', 'ct-alarm', 'ct-age', 'ct-sex'].forEach((id) => document.getElementById(id).addEventListener('input', update));

  function read() {
    const g = (id) => document.getElementById(id);
    return {
      wd: +g('ct-wd').value,
      sow: parseTime(g('ct-sow').value), sew: parseTime(g('ct-sew').value),
      sof: parseTime(g('ct-sof').value), sef: parseTime(g('ct-sef').value),
      alarmFree: g('ct-alarm').checked,
      age: +g('ct-age').value, sex: g('ct-sex').value,
    };
  }

  function update() {
    const inp = read();
    const r = mctq(inp);
    const out = document.getElementById('ct-result');
    out.textContent = '';
    const msf = lin(r.msf);
    let cat;
    if (msf < POP.q1) cat = 'earlier than 3 in 4 people';
    else if (msf <= POP.q3) cat = 'in the middle half of the population';
    else cat = 'later than 3 in 4 people';

    // age and sex group (Fischer 2017)
    let grp = null;
    if (inp.age >= 15) {
      const i = Math.min(BINS.length - 1, Math.floor((inp.age - 15) / 5));
      grp = { bin: BINS[i], v: (inp.sex === 'k' ? F : M)[i] };
    }

    const invalid = r.wd === 0 || r.wd === 7 || r.alarmFree;
    out.append(
      h('div', { class: 'muted small', text: 'Chronotype per MCTQ (MSFsc): mid-sleep on free days, sleep-corrected for catching up on sleep debt' }),
      h('div', { class: 'result-big tnum', text: invalid ? '—' : fmt(r.msfsc) }),
      h('p', { class: 'small' }, 'Mid-sleep on free days, uncorrected (MSF): ', h('strong', { text: fmt(r.msf) }), ' — ', h('span', { class: 'pill', text: cat }), ' in a US study.'),
      h('table', { class: 'data' },
        h('tr', {}, h('th', { text: 'Sleep on workdays' }), h('td', { text: fmtDur(r.sdw) })),
        h('tr', {}, h('th', { text: 'Sleep on free days' }), h('td', { text: fmtDur(r.sdf) })),
        h('tr', {}, h('th', { text: 'Weekly average' }), h('td', { text: fmtDur(r.sdweek) })),
        h('tr', {}, h('th', { text: 'Social jetlag (|MSF − MSW|)' }), h('td', { text: fmtDur(Math.abs(r.sjl)) })),
        grp ? h('tr', {}, h('th', { text: `Average for ${inp.sex === 'k' ? 'women' : 'men'} aged ${grp.bin} (USA)` }), h('td', { text: fmt(grp.v) })) : null,
      ),
    );
    if (invalid) out.append(h('p', { class: 'note', text: r.alarmFree
      ? 'If an alarm clock wakes you on free days too, MCTQ cannot determine your chronotype — sleep on free days then does not reflect your body clock.'
      : 'MCTQ needs both workdays and free days — otherwise the body clock cannot be separated from obligations.' }));
    drawDist(r.msf, grp);
  }

  function drawDist(user, grp) {
    const box = document.getElementById('ct-dist');
    const W = 560, H = 220, m = { l: 14, r: 14, t: 30, b: 34 };
    const svg = svgRoot(box, W, H, 'Distribution of weekend mid-sleep in the population and your result');
    const x0 = -1, x1 = 10;
    const x = (t) => m.l + ((t - x0) / (x1 - x0)) * (W - m.l - m.r);
    const pdf = (t) => Math.exp(-0.5 * ((t - FIT.mu) / FIT.sigma) ** 2);
    const y = (v) => H - m.b - v * (H - m.t - m.b - 18);
    // quartile bands
    [[POP.min, POP.q1, '25%'], [POP.q1, POP.q3, '50%'], [POP.q3, POP.max, '25%']].forEach(([a, b, lab], i) => {
      s('rect', { x: x(a), y: H - m.b + 4, width: x(b) - x(a) - 2, height: 8, rx: 4, style: { fill: 'var(--s-violet)', opacity: i === 1 ? 0.75 : 0.35 } }, svg);
      s('text', { x: (x(a) + x(b)) / 2, y: H - m.b + 26, 'text-anchor': 'middle', class: 'tnum', text: lab }, svg);
    });
    let d = `M${x(x0)},${y(0)}`;
    for (let t = x0; t <= x1; t += 0.05) d += `L${x(t).toFixed(1)},${y(pdf(t)).toFixed(1)}`;
    d += `L${x(x1)},${y(0)}Z`;
    s('path', { d, style: { fill: 'var(--night-wash)', stroke: 'var(--s-violet)', strokeWidth: 2 } }, svg);
    for (let t = 0; t <= 8; t += 2) s('text', { x: x(t), y: m.t - 14, 'text-anchor': 'middle', class: 'tnum', text: fmt(t) }, svg);
    s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axisline' }, svg);
    if (grp) {
      const g = lin(grp.v);
      s('line', { x1: x(g), x2: x(g), y1: y(pdf(g)), y2: H - m.b, style: { stroke: 'var(--s-orange)', strokeWidth: 2 } }, svg);
    }
    const u = Math.max(x0, Math.min(x1, lin(user)));
    s('line', { x1: x(u), x2: x(u), y1: m.t, y2: H - m.b, style: { stroke: 'var(--s-blue)', strokeWidth: 2 } }, svg);
    s('circle', { cx: x(u), cy: y(pdf(u)), r: 5, style: { fill: 'var(--s-blue)', stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
    s('text', { x: x(u) + (u > 7 ? -8 : 8), y: m.t + 10, 'text-anchor': u > 7 ? 'end' : 'start', class: 't-strong', text: `You: ${fmt(user)}` }, svg);
    const leg = document.getElementById('ct-legend');
    leg.textContent = '';
    leg.append(
      h('span', { class: 'key' }, h('span', { class: 'ln', style: { background: 'var(--s-blue)' } }), 'Your mid-sleep on free days (MSF)'),
      grp ? h('span', { class: 'key' }, h('span', { class: 'ln', style: { background: 'var(--s-orange)' } }), 'average for your age and sex group') : '',
      h('span', { class: 'key' }, h('span', { class: 'sw', style: { background: 'var(--s-violet)', opacity: 0.6 } }), 'population quartiles (data); curve: approximation'),
    );
  }
  update();
}

// ---------- Population simulation ----------
export function initPopulation() {
  const box = document.getElementById('pop-chart');
  if (!box) return;
  const alarmIn = document.getElementById('pop-alarm');
  const alarmOut = document.getElementById('pop-alarm-out');
  const btns = document.querySelectorAll('#pop-mode button');
  const statsBox = document.getElementById('pop-stats');
  let mode = 'free';
  btns.forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.m;
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  alarmIn.addEventListener('input', draw);

  // 100 people placed at quantiles of the distribution fitted to the Fischer 2017 quartiles; each sleeps 8 h.
  const NEED = 8;
  const people = Array.from({ length: 100 }, (_, i) => {
    const mid = FIT.mu + FIT.sigma * invNorm((i + 0.5) / 100);
    return { mid, on: mid - NEED / 2, off: mid + NEED / 2 };
  });

  function draw() {
    const alarm = +alarmIn.value;
    alarmOut.textContent = fmt(alarm);
    const W = 760, H = 360, m = { l: 70, r: 14, t: 14, b: 30 };
    const svg = svgRoot(box, W, H, 'Simulation: sleep windows of 100 people');
    const t0 = -4, t1 = 12;
    const x = (t) => m.l + ((t - t0) / (t1 - t0)) * (W - m.l - m.r);
    const rowH = (H - m.t - m.b) / people.length;
    for (let t = -4; t <= 12; t += 2) {
      s('line', { x1: x(t), x2: x(t), y1: m.t, y2: H - m.b, class: 'gridline' }, svg);
      s('text', { x: x(t), y: H - 10, 'text-anchor': 'middle', class: 'tnum', text: fmt(t) }, svg);
    }
    s('text', { x: m.l - 8, y: m.t + 10, 'text-anchor': 'end', text: 'larks' }, svg);
    s('text', { x: m.l - 8, y: H - m.b, 'text-anchor': 'end', text: 'owls' }, svg);
    let sjl1 = 0, sjl2 = 0, lost = 0;
    people.forEach((p, i) => {
      const yy = m.t + i * rowH;
      const on = p.on;
      let off = p.off;
      if (mode === 'work' && off > alarm) off = Math.max(on, alarm);
      const short = p.off - off;
      if (mode === 'work') {
        lost += short;
        const dMid = p.mid - (on + off) / 2;
        if (dMid >= 1) sjl1++;
        if (dMid >= 2) sjl2++;
        if (short > 0.01) s('rect', { x: x(off), y: yy + 0.5, width: x(p.off) - x(off), height: Math.max(1, rowH - 1), style: { fill: 'var(--s-red)', opacity: 0.3 } }, svg);
      }
      s('rect', { x: x(on), y: yy + 0.5, width: Math.max(0, x(off) - x(on)), height: Math.max(1, rowH - 1), style: { fill: 'var(--s-violet)' } }, svg);
      const hit = s('rect', { x: m.l, y: yy, width: W - m.l - m.r, height: rowH, class: 'hit' }, svg);
      bindTip(hit, () => [
        { l: `Person ${i + 1} of 100` },
        { v: fmt(p.mid), l: 'mid-sleep on free days' },
        { v: `${fmt(on)}–${fmt(off)}`, l: mode === 'work' ? 'sleep on a workday' : 'sleep on a free day' },
        ...(mode === 'work' && short > 0.01 ? [{ v: fmtDur(short), l: 'cut short by the alarm' }] : []),
      ]);
      hit.setAttribute('tabindex', '-1');
    });
    if (mode === 'work') {
      s('line', { x1: x(alarm), x2: x(alarm), y1: m.t, y2: H - m.b, style: { stroke: 'var(--s-red)', strokeWidth: 2 } }, svg);
      s('text', { x: x(alarm) + 6, y: m.t + 12, class: 't-strong', text: `alarm ${fmt(alarm)}` }, svg);
    }
    statsBox.textContent = '';
    if (mode === 'work') {
      statsBox.append(
        stat('Social jetlag ≥ 1 h', `${sjl1} in 100`, 'mid-sleep shifted by at least an hour'),
        stat('Social jetlag ≥ 2 h', `${sjl2} in 100`, 'in this simulation'),
        stat('Average cut short', fmtDur(lost / people.length), 'of sleep per person on a workday'),
      );
    } else {
      statsBox.append(
        stat('Middle half of people', `${fmt(POP.q1)}–${fmt(POP.q3)}`, 'weekend mid-sleep (data)'),
        stat('Extreme observations', `${fmt(POP.min)}–${fmt(POP.max)}`, 'earliest and latest mid-sleep (data)'),
        stat('Population mean', fmt(POP.mean), 'n = 53,689, USA'),
      );
    }
  }
  draw();
}

function stat(label, value, desc) {
  return h('div', { class: 'stat' }, h('div', { class: 'label', text: label }), h('div', { class: 'value', text: value }), h('div', { class: 'desc', text: desc }));
}
