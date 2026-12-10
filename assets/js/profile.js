// "Your clock": one sleep profile, entered once, that every chart reads.
// Inputs follow the MCTQ (Munich ChronoType Questionnaire): for workdays and free days separately,
// the time you are ready to fall asleep (lights out), how many minutes it takes to fall asleep, and when you wake up.
// Stored only in this browser (localStorage).
import { h, fmt, fmtDur, parseTime, mod24 } from './util.js';

const KEY = 'bodyclock.profile.v1';

/** Example values shown until the reader enters their own. */
export const DEFAULTS = {
  wd: 5,            // work/school days per week
  pw: '23:15', lw: 15, ew: '06:45',  // workdays: lights out, minutes to fall asleep, wake-up
  pf: '00:15', lf: 15, ef: '09:00',  // free days
  alarmFree: false, // an alarm clock wakes me on free days too
  age: 30, sex: 'k', // sex: 'k' = female, 'm' = male (comparison with Fischer et al. 2017)
  edited: false,
};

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

/** Clock hour on a −10…+14 axis, so that 23:30 counts as "before" 00:30. */
export const lin = (t) => (t > 14 ? t - 24 : t);

/** Everything the charts need, derived from the raw profile. */
export function derive(p) {
  const sow = mod24(parseTime(p.pw) + p.lw / 60);
  const sof = mod24(parseTime(p.pf) + p.lf / 60);
  const sew = parseTime(p.ew), sef = parseTime(p.ef);
  const r = mctq({ wd: p.wd, sow, sew, sof, sef, alarmFree: p.alarmFree });
  const fd = 7 - p.wd;
  // Average week, weighted by the number of workdays and free days; rounded to 5 min,
  // the step of the chart sliders, so that every chart shows the same times.
  const r5 = (t) => mod24(Math.round(t * 12) / 12);
  const avgOnset = r5((lin(sow) * p.wd + lin(sof) * fd) / 7);
  const avgWake = r5((sew * p.wd + sef * fd) / 7);
  return {
    ...p, ...r, sow, sew, sof, sef,
    avgOnset, avgWake, avgDur: mod24(avgWake - avgOnset),
    avgLat: (p.lw * p.wd + p.lf * fd) / 7,
    valid: !p.alarmFree && p.wd > 0 && p.wd < 7,
  };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') return { ...DEFAULTS, ...saved };
  } catch (e) { /* storage unavailable or corrupt: fall back to the example */ }
  return { ...DEFAULTS };
}

let state = load();
let derived = derive(state);
const subs = new Set();

export const getProfile = () => derived;

/** Subscribe to the profile; fn runs at once with the current profile and again after every change. */
export function onProfile(fn) {
  subs.add(fn);
  try { fn(derived); } catch (e) { console.error(e); }
}

function setProfile(next) {
  state = next;
  derived = derive(state);
  try {
    if (state.edited) localStorage.setItem(KEY, JSON.stringify(state)); else localStorage.removeItem(KEY);
  } catch (e) { /* private mode: keep it for this visit only */ }
  subs.forEach((fn) => { try { fn(derived); } catch (e) { console.error(e); } });
}

/** Rounds hours to the nearest 5 minutes and formats them for <input type="time">. */
export const toTimeInput = (hours) => fmt(Math.round(mod24(hours) * 12) / 12);

// ---------- The panel ----------
export function initProfilePanel() {
  const panel = document.getElementById('profile');
  if (!panel) return;
  const toggles = [...document.querySelectorAll('[data-open-profile]')];
  const headerBtn = document.getElementById('profile-btn');
  const g = (id) => document.getElementById(id);
  const fields = {
    wd: g('pf-wd'), pw: g('pf-pw'), lw: g('pf-lw'), ew: g('pf-ew'),
    pf: g('pf-pf'), lf: g('pf-lf'), ef: g('pf-ef'), alarmFree: g('pf-alarm'), age: g('pf-age'), sex: g('pf-sex'),
  };
  let opener = null;

  function fill(p) {
    for (const [k, el] of Object.entries(fields)) {
      if (el.type === 'checkbox') el.checked = !!p[k];
      else if (document.activeElement !== el) el.value = p[k];
    }
  }

  function read() {
    const num = (el, lo, hi, dflt) => { const v = Number(el.value); return Number.isFinite(v) && el.value !== '' ? Math.min(hi, Math.max(lo, v)) : dflt; };
    return {
      wd: num(fields.wd, 1, 6, state.wd),
      pw: fields.pw.value || state.pw, lw: num(fields.lw, 0, 180, state.lw), ew: fields.ew.value || state.ew,
      pf: fields.pf.value || state.pf, lf: num(fields.lf, 0, 180, state.lf), ef: fields.ef.value || state.ef,
      alarmFree: fields.alarmFree.checked, age: num(fields.age, 1, 110, state.age), sex: fields.sex.value,
      edited: true,
    };
  }

  Object.values(fields).forEach((el) => el.addEventListener('input', () => setProfile(read())));
  g('pf-reset').addEventListener('click', () => { setProfile({ ...DEFAULTS }); fill(state); });

  function open(from) {
    opener = from || null;
    panel.hidden = false;
    document.body.classList.add('profile-open');
    toggles.forEach((b) => b.setAttribute('aria-expanded', 'true'));
    fill(state);
    g('profile-title').focus({ preventScroll: true }); // the title, so phones do not pop up a keyboard
  }
  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    document.body.classList.remove('profile-open');
    toggles.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    (opener || headerBtn).focus({ preventScroll: true });
  }
  toggles.forEach((b) => b.addEventListener('click', () => (panel.hidden ? open(b) : close())));
  g('pf-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('.cite-pop')) close(); });

  // Summary inside the panel and the label on the header button.
  const summary = g('pf-summary');
  const status = g('pf-status');
  onProfile((p) => {
    headerBtn.querySelector('.pb-val').textContent = p.valid ? fmt(p.msfsc) : '—';
    status.textContent = p.edited ? 'Saved in this browser only.' : 'Example values — replace them with yours. They are saved in this browser only.';
    summary.textContent = '';
    summary.append(
      h('div', { class: 'stat' }, h('div', { class: 'label', text: 'Chronotype (MSFsc)' }),
        h('div', { class: 'value tnum', text: p.valid ? fmt(p.msfsc) : '—' }),
        h('div', { class: 'desc', text: p.valid ? 'mid-sleep on free days, corrected for catching up on sleep' : (p.alarmFree ? 'not determinable with an alarm on free days' : 'needs both workdays and free days') })),
      h('div', { class: 'stat' }, h('div', { class: 'label', text: 'Social jetlag' }),
        h('div', { class: 'value tnum', text: fmtDur(Math.abs(p.sjl)) }),
        h('div', { class: 'desc', text: 'shift of mid-sleep between workdays and free days' })),
      h('p', { class: 'small muted', style: { gridColumn: '1 / -1', margin: '4px 0 0' } },
        'The charts use your average week: sleep ', h('strong', { class: 'tnum', text: `${fmt(p.avgOnset)}–${fmt(p.avgWake)}` }),
        ` (workdays ${fmt(p.sow)}–${fmt(p.sew)}, free days ${fmt(p.sof)}–${fmt(p.sef)}); the sunrise chart and the alarm in the 100-person simulation use your workday wake-up.`),
    );
  });
  fill(state);
}
