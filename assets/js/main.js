import { processCitations, renderBibliography, initCitePopovers } from './util.js';
import { initClock } from './clock.js';
import { initTwoProcess } from './twoprocess.js';
import { initChronotype, initPopulation } from './chronotype.js';
import { initAge } from './age.js';
import { initPRC, initLux } from './light.js';
import { initSun } from './sun.js';
import { initJetlag } from './jetlag.js';
import { initLatency } from './latency.js';
import { initProfilePanel } from './profile.js';

// Theme: auto -> dark -> light
const root = document.documentElement;
const btn = document.getElementById('theme-toggle');
function applyTheme(t) {
  if (t === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
  // "Theme: " is hidden on narrow screens; the button keeps its full name for screen readers.
  const pre = document.createElement('span');
  pre.className = 'tt-l'; pre.textContent = 'Theme: ';
  btn.replaceChildren(pre, t);
  btn.setAttribute('aria-label', `Theme: ${t}`);
}
let theme = localStorage.getItem('theme') || 'auto';
applyTheme(theme);
btn.addEventListener('click', () => {
  theme = theme === 'auto' ? 'dark' : theme === 'dark' ? 'light' : 'auto';
  localStorage.setItem('theme', theme);
  applyTheme(theme);
});

// Citations: numbered in order of appearance in the document
processCitations();

// Interactive modules (each in its own try so that an error in one does not block the rest)
for (const init of [initProfilePanel, initClock, initTwoProcess, initChronotype, initPopulation, initAge, initPRC, initLux, initSun, initJetlag, initLatency]) {
  try { init(); } catch (e) { console.error(init.name, e); }
}

renderBibliography(document.getElementById('bibliography'));

initCitePopovers();

// Tabs: one topic visible at a time; the URL hash says which (and may point to an element inside a tab).
const panels = [...document.querySelectorAll('.tab-panel')];
const tabLinks = [...document.querySelectorAll('#tabs a')];
// Anchors from the earlier one-page layout, so old links still land in the right place.
const LEGACY = { top: 'the-clock', doba: 'doba', mechanizm: 'the-clock', roznice: 'differences', wiek: 'age',
  swiatlo: 'light', czas: 'dst', podroze: 'travel', zrodla: 'sources' };
const savedScroll = new Map();
let current = null;

function showPanel(panel) {
  if (panel === current) return false;
  if (current) savedScroll.set(current.id, window.scrollY);
  panels.forEach((p) => { p.hidden = p !== panel; });
  tabLinks.forEach((a) => {
    const on = a.getAttribute('href') === `#${panel.id}`;
    if (on) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    else a.removeAttribute('aria-current');
  });
  current = panel;
  return true;
}

function route() {
  let id = decodeURIComponent(location.hash.slice(1));
  if (LEGACY[id]) id = LEGACY[id];
  const el = id ? document.getElementById(id) : null;
  const panel = (el && el.closest('.tab-panel')) || panels[0];
  const changed = showPanel(panel);
  if (el && el !== panel) {
    // Open any collapsed section the target sits in, then scroll to it.
    for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  } else if (changed) {
    window.scrollTo({ top: savedScroll.get(panel.id) || 0, behavior: 'instant' });
  }
}
window.addEventListener('hashchange', route);
route();
