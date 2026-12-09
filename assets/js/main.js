import { processCitations, renderBibliography } from './util.js';
import { initClock } from './clock.js';
import { initTwoProcess } from './twoprocess.js';
import { initChronotype, initPopulation } from './chronotype.js';
import { initAge } from './age.js';
import { initPRC, initLux } from './light.js';
import { initSun } from './sun.js';
import { initJetlag } from './jetlag.js';

// Theme: auto -> dark -> light
const root = document.documentElement;
const btn = document.getElementById('theme-toggle');
const labels = { auto: 'Theme: auto', dark: 'Theme: dark', light: 'Theme: light' };
function applyTheme(t) {
  if (t === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
  btn.textContent = labels[t];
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
for (const init of [initClock, initTwoProcess, initChronotype, initPopulation, initAge, initPRC, initLux, initSun, initJetlag]) {
  try { init(); } catch (e) { console.error(init.name, e); }
}

renderBibliography(document.getElementById('bibliography'));

// Highlight the active section in the navigation
const links = [...document.querySelectorAll('.topnav nav a')];
const io = new IntersectionObserver((ents) => {
  ents.forEach((e) => {
    if (e.isIntersecting) links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
  });
}, { rootMargin: '-40% 0px -55% 0px' });
document.querySelectorAll('section.chapter[id]').forEach((sec) => io.observe(sec));
