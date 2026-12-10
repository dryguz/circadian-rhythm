// Flight planner: rules based on Eastman & Burgess 2009, Burgess 2003, Eastman 2005, Revell 2006,
// Khalsa 2003, Roach & Sargent 2019, Janse van Rensburg 2021, Herxheimer & Petrie 2002 (Cochrane).
// Simplifications are described in index.html (section "How the planner works").
import { s, h, fmt, fmtDur, parseTime, mod24, cite, bindTip } from './util.js';
import { onProfile, toTimeInput } from './profile.js';

export const JL = {
  cbtBeforeWake: 3,      // CBTmin ≈ 3 h before habitual wake-up (range 3–4.5 h)
  window: 3,             // light windows: 3 h before / after CBTmin
  preAdvMel: 2.5 / 3,    // h/day: 3 days, light + 0.5 mg melatonin → 2.5 h (Revell 2006)
  preAdvLight: 0.6,      // h/day: 3 days, light alone → 1.5–2.1 h (Burgess 2003)
  preDelay: 1.0,         // h/day: estimate (Eastman & Burgess 2009)
  postAdvance: 1.0,      // h/day after arrival when flying east (conservative, E&B 2009)
  postDelay: 1.5,        // h/day after arrival when flying west (range 1–2 h)
  melBeforeBed: 4.5,     // 0.5 mg melatonin 4.5 h before the (shifted) bedtime
  preLightDur: 3.5,      // bright light for 3.5 h after wake-up (Burgess 2003)
};

export function initJetlag() {
  const root = document.getElementById('jl-plan');
  if (!root) return;
  const el = (id) => document.getElementById(id);
  const dirBtns = document.querySelectorAll('#jl-dir button');
  const strBtns = document.querySelectorAll('#jl-strategy button');
  let dir = 'E', strategyOverride = null;
  dirBtns.forEach((b) => b.addEventListener('click', () => {
    dir = b.dataset.d; strategyOverride = null;
    dirBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    plan();
  }));
  strBtns.forEach((b) => b.addEventListener('click', () => { strategyOverride = b.dataset.s; plan(); }));
  ['jl-n', 'jl-bed', 'jl-wake', 'jl-prep', 'jl-mel', 'jl-arr'].forEach((id) => el(id).addEventListener('input', plan));
  // Usual sleep starts from your average week in "Your clock" (sleep onset = lights out + minutes to fall asleep).
  let ready = false;
  onProfile((p) => {
    el('jl-bed').value = toTimeInput(p.avgOnset);
    el('jl-wake').value = toTimeInput(p.avgWake);
    if (ready) plan();
  });

  function plan() {
    const N = +el('jl-n').value;
    const bed = parseTime(el('jl-bed').value);
    const wake = parseTime(el('jl-wake').value);
    const P = +el('jl-prep').value;
    const mel = el('jl-mel').checked;
    const arr = parseTime(el('jl-arr').value);
    el('jl-n-out').textContent = `${N} h`;
    el('jl-prep-out').textContent = P === 0 ? 'none' : `${P} ${P === 1 ? 'day' : 'days'}`;

    // strategy: west → delay; east ≤7 → advance; east ≥8 → delay by 24−N by default
    const stratBox = el('jl-strategy-box');
    let mode, shift;
    if (dir === 'W') { mode = 'delay'; shift = N; stratBox.hidden = true; }
    else if (N <= 7) { mode = 'advance'; shift = N; stratBox.hidden = true; }
    else {
      stratBox.hidden = false;
      mode = strategyOverride || 'delay';
      shift = mode === 'advance' ? N : 24 - N;
      strBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.s === mode)));
      const dAdv = Math.ceil((N - 0.25) / JL.postAdvance), dDel = Math.ceil((24 - N - 0.25) / JL.postDelay);
      el('jl-strategy-adv').textContent = `advance by ${N} h (~${dAdv} ${dAdv === 1 ? 'day' : 'days'})`;
      el('jl-strategy-del').textContent = `delay by ${24 - N} h (~${dDel} ${dDel === 1 ? 'day' : 'days'})`;
    }
    const d = mode === 'advance' ? -1 : 1; // sign of the clock shift
    const cbt = mod24(wake - JL.cbtBeforeWake);

    root.textContent = '';
    const summary = el('jl-summary');
    summary.textContent = '';

    if (N < 3) {
      summary.append(h('p', {}, 'With 1–2 time zones, symptoms are usually mild and brief; jet lag is defined as crossing at least 3 time zones. Just sleep on local time and get out into daylight.', cite('roach2019', 'jvr2021')));
      return;
    }

    // ---- before the flight ----
    const prepDays = Math.min(P, shift);
    const preRate = mode === 'advance' ? (mel ? JL.preAdvMel : JL.preAdvLight) : JL.preDelay;
    const preShift = Math.min(shift, prepDays * preRate);
    const rows = [];
    for (let i = 1; i <= prepDays; i++) {
      const b = bed + d * i, w = wake + d * i;
      const r = { label: `Day −${prepDays - i + 1}`, sub: 'at home, home time', sleep: [b, w], seek: [], avoid: [], mel: null, acts: [] };
      if (mode === 'advance') {
        r.seek.push([w, w + JL.preLightDur]);
        r.acts.push(`Sleep ${fmt(b)}–${fmt(w)} (${i} h earlier). Right after waking, ${fmtDur(JL.preLightDur)} of bright light — ideally outdoors, or a light box before dawn. Dim light in the evening.`);
        if (mel) { r.mel = b - JL.melBeforeBed; r.acts.push(`Melatonin 0.5 mg at ${fmt(r.mel)}.`); }
      } else {
        r.seek.push([b - 2, b]);
        r.avoid.push([w, w + 2]);
        r.acts.push(`Sleep ${fmt(b)}–${fmt(w)} (${i} h later). Bright light in the evening before bed; dim light / sunglasses in the morning.`);
      }
      rows.push(r);
    }

    // ---- after arrival ----
    const postRate = mode === 'advance' ? JL.postAdvance : JL.postDelay;
    let R = shift - preShift; // how much shift is still left
    const DONE = 0.25; // h: remainder treated as adjusted
    const daysNeeded = Math.max(0, Math.ceil((R - DONE) / postRate - 1e-6));
    const noPrepDays = Math.ceil((shift - DONE) / postRate - 1e-6);
    const target = cbt; // target: CBTmin at the same local clock time as at home
    let day = 0;
    for (;;) {
      const cbtLoc = target - d * R;
      const r = { label: day === 0 ? 'Arrival day' : `Day ${day + 1}`, sub: 'local time', sleep: [bed, wake], seek: [], avoid: [], mel: null, acts: [] };
      if (day === 0) { r.from = arr; r.sleep = bed < 12 ? null : [bed, 24]; }
      const done = R <= DONE;
      if (!done) {
        const before = [cbtLoc - JL.window, cbtLoc], after = [cbtLoc, cbtLoc + JL.window];
        const seekW = mode === 'advance' ? after : before;
        const avoidW = mode === 'advance' ? before : after;
        const sp = split(seekW, bed, wake, r.from), ap = split(avoidW, bed, wake, r.from);
        r.seek = [...sp.awake, ...sp.flight];
        r.avoid = [...ap.awake, ...ap.flight];
        const fmtW = (ws) => ws.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(', ');
        if (sp.flight.length || ap.flight.length) {
          const parts = [];
          if (ap.flight.length) parts.push(`avoid light ${fmtW(ap.flight)} (eye mask)`);
          if (sp.flight.length) parts.push(`seek light ${fmtW(sp.flight)} (reading light, window)`);
          r.acts.push(`In transit, before arrival: ${parts.join('; ')}.`);
        }
        if (sp.awake.length) r.acts.push(`Seek bright light ${fmtW(sp.awake)} — ideally outdoors.`);
        if (ap.awake.length) r.acts.push(`Avoid light ${fmtW(ap.awake)} (sunglasses, dim indoor lighting; a nap of ≤ 1 h is fine).`);
        if (!sp.awake.length && !ap.awake.length && !sp.flight.length && !ap.flight.length) r.acts.push('The light windows fall during sleep — sleep in the dark.');
        r.acts.push(`Estimated core body temperature minimum: ${fmt(cbtLoc)} local time.`);
        if (mel) { r.mel = bed; r.acts.push(`Melatonin 0.5–5 mg at local bedtime (${fmt(bed)}).`); }
      } else {
        r.acts.push('Body clock roughly adjusted to local time — normal routine, daylight in the morning and during the day.');
      }
      if (day === 0) r.acts.unshift(`Arrival around ${fmt(arr)}. Keep any nap short (≤ 1 h); go to bed on local time (${fmt(bed)}).`);
      rows.push(r);
      if (done || day >= 14) break;
      R = Math.max(0, R - postRate);
      day++;
    }

    // ---- summary ----
    const kier = dir === 'E' ? 'east' : 'west';
    summary.append(
      h('div', { class: 'grid-3' },
        statTile('Without preparation', `~${noPrepDays} ${noPrepDays === 1 ? 'day' : 'days'}`, `${shift} h ${mode === 'advance' ? 'advance' : 'delay'} at ~${fmtDur(postRate)}/day`),
        statTile('Shift before the flight', preShift > 0 ? `~${fmtDur(preShift)}` : '—', prepDays ? `${prepDays} ${prepDays === 1 ? 'day' : 'days'} of shifting sleep by 1 h${mode === 'advance' ? (mel ? ' + light + melatonin' : ' + light') : ''}` : 'no preparation'),
        statTile('With this plan', `~${daysNeeded} ${daysNeeded === 1 ? 'day' : 'days'}`, `estimated adjustment time after flying ${kier}`),
      ),
    );
    if (dir === 'E' && N >= 8) summary.append(h('p', { class: 'note' }, `With ${N} h eastward, the body clock often shifts “the wrong way” (antidromic re-entrainment), especially when bright light falls before the core body temperature minimum. Guidelines suggest advancing for up to 7 time zones and considering delaying from 8 onward; individual responses vary.`, cite('takahashi2001', 'eastman2009', 'jvr2021')));
    if (dir === 'W' && mel) summary.append(h('p', { class: 'note' }, 'Melatonin is less beneficial after flying west than after flying east.', cite('herxheimer2002')));

    rows.forEach((r) => root.appendChild(dayRow(r)));
  }

  ready = true;
  plan();
}

/** Splits the window [a,b] (hours) into parts: while awake and — on arrival day — in transit (before 'from').
 *  Parts during sleep (bed–wake) are skipped: sleeping in the dark “avoids” light anyway. */
function split([a0, b0], bed, wake, from) {
  const out = { awake: [], flight: [] };
  const a = mod24(a0), b = a + (b0 - a0);
  const bedLin = bed < 12 ? bed + 24 : bed;
  const step = 0.25;
  let cur = null, curKind = null;
  const flush = () => { if (cur) out[curKind].push(cur); cur = null; curKind = null; };
  for (let t = a; t < b - 1e-9; t += step) {
    const tm = mod24(t);
    let kind;
    if (from !== undefined) kind = t < from ? 'flight' : (t >= bedLin ? null : 'awake');
    else kind = mod24(tm - bed) < mod24(wake - bed) ? null : 'awake';
    if (kind !== curKind) { flush(); if (kind) { cur = [t, t + step]; curKind = kind; } }
    else if (cur) cur[1] = t + step;
  }
  flush();
  return out;
}

function statTile(label, value, desc) {
  return h('div', { class: 'stat' }, h('div', { class: 'label', text: label }), h('div', { class: 'value', text: value }), h('div', { class: 'desc', text: desc }));
}

function dayRow(r) {
  const W = 600, H = 30;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H + 14}`, class: 'chart', role: 'img', 'aria-label': `${r.label}: day plan` });
  const x = (t) => (t / 24) * W;
  const span = (a, b, style, y = 4, hh = H - 8) => {
    a = mod24(a); let len = mod24(b - a); if (len === 0 && b !== a) len = 24;
    const parts = a + len > 24 ? [[a, 24], [0, a + len - 24]] : [[a, a + len]];
    return parts.map(([p, q]) => s('rect', { x: x(p), y, width: Math.max(0, x(q) - x(p)), height: hh, rx: 3, style }, svg));
  };
  s('rect', { x: 0, y: 4, width: W, height: H - 8, rx: 4, style: { fill: 'var(--surface-2)' } }, svg);
  if (r.sleep) span(r.sleep[0], r.sleep[1], { fill: 'var(--s-violet)', opacity: 0.85 });
  r.avoid.forEach(([a, b]) => span(a, b, { fill: 'var(--text-secondary)', opacity: 0.35 }, 9, H - 18));
  r.seek.forEach(([a, b]) => span(a, b, { fill: 'var(--s-yellow)' }, 9, H - 18));
  if (r.from !== undefined) {
    s('rect', { x: 0, y: 4, width: x(r.from), height: H - 8, rx: 4, style: { fill: 'var(--axis)', opacity: 0.35 } }, svg);
    s('text', { x: 6, y: H / 2 + 4, class: 't-primary', style: { fontSize: '11px' }, text: 'in transit' }, svg);
    s('line', { x1: x(r.from), x2: x(r.from), y1: 0, y2: H, style: { stroke: 'var(--text-primary)', strokeWidth: 2 } }, svg);
  }
  if (r.mel !== null && r.mel !== undefined) {
    const mx = x(mod24(r.mel));
    s('circle', { cx: mx, cy: H / 2, r: 5, style: { fill: 'var(--s-blue)', stroke: 'var(--surface-1)', strokeWidth: 2 } }, svg);
  }
  for (let t = 0; t <= 24; t += 6) {
    s('text', { x: x(t), y: H + 12, 'text-anchor': t === 0 ? 'start' : t === 24 ? 'end' : 'middle', class: 'tnum', style: { fontSize: '11px' }, text: t === 24 ? '24:00' : fmt(t) }, svg);
  }
  const hit = s('rect', { x: 0, y: 0, width: W, height: H, class: 'hit' }, svg);
  bindTip(hit, () => [{ l: `${r.label} · ${r.sub}` }, ...(r.sleep ? [{ v: `${fmt(r.sleep[0])}–${fmt(r.sleep[1])}`, l: 'sleep' }] : [])]);
  return h('div', { class: 'plan-day' },
    h('div', { class: 'd' }, r.label, h('span', { text: r.sub })),
    h('div', {}, svg, h('div', { class: 'acts', text: r.acts.join(' ') })));
}
