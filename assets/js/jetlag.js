// Planer lotu: reguły wg Eastman & Burgess 2009, Burgess 2003, Eastman 2005, Revell 2006,
// Khalsa 2003, Roach & Sargent 2019, Janse van Rensburg 2021, Herxheimer & Petrie 2002 (Cochrane).
// Uproszczenia opisane w index.html (sekcja "Jak działa planer").
import { s, h, fmt, fmtDur, parseTime, mod24, cite, bindTip } from './util.js';

export const JL = {
  cbtBeforeWake: 3,      // CBTmin ≈ 3 h przed zwykłą pobudką (zakres 3–4,5 h)
  window: 3,             // okna światła: 3 h przed / po CBTmin
  preAdvMel: 2.5 / 3,    // h/dobę: 3 dni, światło + melatonina 0,5 mg → 2,5 h (Revell 2006)
  preAdvLight: 0.6,      // h/dobę: 3 dni, samo światło → 1,5–2,1 h (Burgess 2003)
  preDelay: 1.0,         // h/dobę: szacunek (Eastman & Burgess 2009)
  postAdvance: 1.0,      // h/dobę po przylocie na wschód (ostrożnie, E&B 2009)
  postDelay: 1.5,        // h/dobę po przylocie na zachód (zakres 1–2 h)
  melBeforeBed: 4.5,     // 0,5 mg melatoniny 4,5 h przed (przesuniętą) porą snu
  preLightDur: 3.5,      // jasne światło przez 3,5 h po pobudce (Burgess 2003)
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

  function plan() {
    const N = +el('jl-n').value;
    const bed = parseTime(el('jl-bed').value);
    const wake = parseTime(el('jl-wake').value);
    const P = +el('jl-prep').value;
    const mel = el('jl-mel').checked;
    const arr = parseTime(el('jl-arr').value);
    el('jl-n-out').textContent = `${N} h`;
    el('jl-prep-out').textContent = P === 0 ? 'brak' : `${P} ${P === 1 ? 'dzień' : 'dni'}`;

    // strategia: zachód → opóźniaj; wschód ≤7 → przyspieszaj; wschód ≥8 → domyślnie opóźniaj o 24−N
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
      el('jl-strategy-adv').textContent = `przyspieszaj o ${N} h (~${dAdv} dni)`;
      el('jl-strategy-del').textContent = `opóźniaj o ${24 - N} h (~${dDel} dni)`;
    }
    const d = mode === 'advance' ? -1 : 1; // znak przesunięcia zegara
    const cbt = mod24(wake - JL.cbtBeforeWake);

    root.textContent = '';
    const summary = el('jl-summary');
    summary.textContent = '';

    if (N < 3) {
      summary.append(h('p', {}, 'Przy 1–2 strefach objawy są zwykle łagodne i krótkie; jet lag definiuje się dla przelotu przez co najmniej 3 strefy. Wystarczy spać według lokalnego czasu i wyjść na dzienne światło.', cite('roach2019', 'jvr2021')));
      return;
    }

    // ---- przed lotem ----
    const prepDays = Math.min(P, shift);
    const preRate = mode === 'advance' ? (mel ? JL.preAdvMel : JL.preAdvLight) : JL.preDelay;
    const preShift = Math.min(shift, prepDays * preRate);
    const rows = [];
    for (let i = 1; i <= prepDays; i++) {
      const b = bed + d * i, w = wake + d * i;
      const r = { label: `Dzień −${prepDays - i + 1}`, sub: 'w domu, czas domowy', sleep: [b, w], seek: [], avoid: [], mel: null, acts: [] };
      if (mode === 'advance') {
        r.seek.push([w, w + JL.preLightDur]);
        r.acts.push(`Śpij ${fmt(b)}–${fmt(w)} (o ${i} h wcześniej). Zaraz po pobudce ${fmtDur(JL.preLightDur)} jasnego światła — najlepiej na dworze, przed świtem lampa. Wieczorem przygaszone światło.`);
        if (mel) { r.mel = b - JL.melBeforeBed; r.acts.push(`Melatonina 0,5 mg o ${fmt(r.mel)}.`); }
      } else {
        r.seek.push([b - 2, b]);
        r.avoid.push([w, w + 2]);
        r.acts.push(`Śpij ${fmt(b)}–${fmt(w)} (o ${i} h później). Jasne światło wieczorem przed snem, rano przygaszone / ciemne okulary.`);
      }
      rows.push(r);
    }

    // ---- po przylocie ----
    const postRate = mode === 'advance' ? JL.postAdvance : JL.postDelay;
    let R = shift - preShift; // ile jeszcze zostało do przesunięcia
    const DONE = 0.25; // h: resztka uznana za dostrojenie
    const daysNeeded = Math.max(0, Math.ceil((R - DONE) / postRate - 1e-6));
    const noPrepDays = Math.ceil((shift - DONE) / postRate - 1e-6);
    const target = cbt; // docelowo CBTmin o tej samej godzinie lokalnej co w domu
    let day = 0;
    for (;;) {
      const cbtLoc = target - d * R;
      const r = { label: day === 0 ? 'Dzień przylotu' : `Dzień ${day + 1}`, sub: 'czas lokalny', sleep: [bed, wake], seek: [], avoid: [], mel: null, acts: [] };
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
          if (ap.flight.length) parts.push(`unikaj światła ${fmtW(ap.flight)} (opaska na oczy)`);
          if (sp.flight.length) parts.push(`szukaj światła ${fmtW(sp.flight)} (lampka, okno)`);
          r.acts.push(`W podróży, przed przylotem: ${parts.join('; ')}.`);
        }
        if (sp.awake.length) r.acts.push(`Szukaj jasnego światła ${fmtW(sp.awake)} — najlepiej na dworze.`);
        if (ap.awake.length) r.acts.push(`Unikaj światła ${fmtW(ap.awake)} (ciemne okulary, przyciemnione wnętrze; można się zdrzemnąć ≤ 1 h).`);
        if (!sp.awake.length && !ap.awake.length && !sp.flight.length && !ap.flight.length) r.acts.push('Okna światła wypadają w czasie snu — śpij w ciemności.');
        r.acts.push(`Szacowane minimum temperatury ciała: ${fmt(cbtLoc)} czasu lokalnego.`);
        if (mel) { r.mel = bed; r.acts.push(`Melatonina 0,5–5 mg o lokalnej porze snu (${fmt(bed)}).`); }
      } else {
        r.acts.push('Zegar w przybliżeniu dostrojony do czasu lokalnego — zwykły rytm, dzienne światło rano i w ciągu dnia.');
      }
      if (day === 0) r.acts.unshift(`Przylot ok. ${fmt(arr)}. Ewentualna drzemka krótka (≤ 1 h); spać idź według czasu lokalnego (${fmt(bed)}).`);
      rows.push(r);
      if (done || day >= 14) break;
      R = Math.max(0, R - postRate);
      day++;
    }

    // ---- podsumowanie ----
    const kier = dir === 'E' ? 'na wschód' : 'na zachód';
    summary.append(
      h('div', { class: 'grid-3' },
        statTile('Bez przygotowania', `~${noPrepDays} dni`, `${shift} h ${mode === 'advance' ? 'przyspieszenia' : 'opóźnienia'} przy ~${fmtDur(postRate)}/dobę`),
        statTile('Przesunięcie przed lotem', preShift > 0 ? `~${fmtDur(preShift)}` : '—', prepDays ? `${prepDays} ${prepDays === 1 ? 'dzień' : 'dni'} przesuwania snu po 1 h${mode === 'advance' ? (mel ? ' + światło + melatonina' : ' + światło') : ''}` : 'bez przygotowania'),
        statTile('Z tym planem', `~${daysNeeded} dni`, `szacowany czas adaptacji po przylocie ${kier}`),
      ),
    );
    if (dir === 'E' && N >= 8) summary.append(h('p', { class: 'note' }, `Przy ${N} h na wschód zegar często przestawia się „w złą stronę” (resynchronizacja antydromiczna), zwłaszcza gdy jasne światło trafia przed minimum temperatury ciała. Wytyczne sugerują przyspieszanie do 7 stref, a od 8 — rozważenie opóźniania; reakcja jest indywidualna.`, cite('takahashi2001', 'eastman2009', 'jvr2021')));
    if (dir === 'W' && mel) summary.append(h('p', { class: 'note' }, 'Melatonina po locie na zachód daje mniejszą korzyść niż po locie na wschód.', cite('herxheimer2002')));

    rows.forEach((r) => root.appendChild(dayRow(r)));
  }

  plan();
}

/** Dzieli okno [a,b] (godziny) na części: w czasie czuwania i — w dniu przylotu — w podróży (przed 'from').
 *  Części w czasie snu (bed–wake) są pomijane: śpiąc w ciemności i tak „unikamy” światła. */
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
  const svg = s('svg', { viewBox: `0 0 ${W} ${H + 14}`, class: 'chart', role: 'img', 'aria-label': `${r.label}: plan dnia` });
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
    s('text', { x: 6, y: H / 2 + 4, class: 't-primary', style: { fontSize: '11px' }, text: 'w podróży' }, svg);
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
  bindTip(hit, () => [{ l: `${r.label} · ${r.sub}` }, ...(r.sleep ? [{ v: `${fmt(r.sleep[0])}–${fmt(r.sleep[1])}`, l: 'sen' }] : [])]);
  return h('div', { class: 'plan-day' },
    h('div', { class: 'd' }, r.label, h('span', { text: r.sub })),
    h('div', {}, svg, h('div', { class: 'acts', text: r.acts.join(' ') })));
}
