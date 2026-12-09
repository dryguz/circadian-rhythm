// Wspólne narzędzia: SVG, czas, tooltip, przypisy.
import { REFS } from './refs.js';

const SVGNS = 'http://www.w3.org/2000/svg';

/** Tworzy element SVG. attrs.style może być obiektem lub stringiem; attrs.text ustawia textContent. */
export function s(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'class') el.setAttribute('class', v);
    else el.setAttribute(k, v);
  }
  if (parent) parent.appendChild(el);
  return el;
}

/** Tworzy element HTML. */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') el.textContent = v;
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}

export function svgRoot(container, w, hgt, label) {
  container.textContent = '';
  const root = s('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'chart', role: 'img', 'aria-label': label || '' });
  container.appendChild(root);
  return root;
}

// ---------- Czas ----------
/** Normalizuje godzinę do [0,24). */
export const mod24 = (x) => ((x % 24) + 24) % 24;

/** 7.5 -> "07:30"; obsługuje wartości ujemne i > 24. */
export function fmt(hours) {
  let m = Math.round(mod24(hours) * 60);
  if (m === 1440) m = 0;
  const hh = Math.floor(m / 60), mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Czas trwania w h -> "7 h 30 min". */
export function fmtDur(hours) {
  const sign = hours < 0 ? '−' : '';
  let m = Math.round(Math.abs(hours) * 60);
  const hh = Math.floor(m / 60), mm = m % 60;
  if (hh === 0) return `${sign}${mm} min`;
  if (mm === 0) return `${sign}${hh} h`;
  return `${sign}${hh} h ${mm} min`;
}

/** "07:30" -> 7.5 */
export function parseTime(str) {
  const [hh, mm] = String(str).split(':').map(Number);
  return hh + (mm || 0) / 60;
}

/** Różnica b − a w godzinach na okręgu doby, w zakresie (−12, 12]. */
export function circDiff(a, b) {
  let d = mod24(b - a);
  if (d > 12) d -= 24;
  return d;
}

// ---------- Tooltip ----------
let tipEl;
function tipNode() {
  if (!tipEl) {
    tipEl = h('div', { class: 'tooltip', role: 'tooltip' });
    document.body.appendChild(tipEl);
  }
  return tipEl;
}
/** rows: [{v: 'wartość', l: 'etykieta'}] lub string. */
export function showTip(evt, rows) {
  const t = tipNode();
  t.textContent = '';
  const list = typeof rows === 'string' ? [{ l: rows }] : rows;
  for (const r of list) {
    const line = h('div');
    if (r.v !== undefined) line.appendChild(h('span', { class: 'tv', text: r.v + ' ' }));
    if (r.l !== undefined) line.appendChild(h('span', { class: 'tl', text: r.l }));
    t.appendChild(line);
  }
  const x = evt.clientX ?? (evt.target.getBoundingClientRect().left + 10);
  const y = evt.clientY ?? (evt.target.getBoundingClientRect().top);
  const pad = 14;
  t.classList.add('show');
  const w = t.offsetWidth, hh = t.offsetHeight;
  let left = x + pad, top = y + pad;
  if (left + w > window.innerWidth - 8) left = x - w - pad;
  if (top + hh > window.innerHeight - 8) top = y - hh - pad;
  t.style.left = `${Math.max(8, left)}px`;
  t.style.top = `${Math.max(8, top)}px`;
}
export function hideTip() { tipNode().classList.remove('show'); }

/** Podpina tooltip pod element (hover + focus klawiatury). */
export function bindTip(el, rowsFn) {
  el.setAttribute('tabindex', '0');
  el.addEventListener('pointermove', (e) => showTip(e, rowsFn()));
  el.addEventListener('pointerleave', hideTip);
  el.addEventListener('focus', (e) => {
    const r = el.getBoundingClientRect();
    showTip({ clientX: r.left + r.width / 2, clientY: r.top, target: el }, rowsFn());
  });
  el.addEventListener('blur', hideTip);
}

// ---------- Przypisy ----------
const order = [];           // klucze w kolejności pierwszego użycia
const num = new Map();      // klucz -> numer
let bibTarget = null;       // gdzie wyrenderowano bibliografię
let bibQueued = false;

function numberFor(key) {
  if (!REFS[key]) { console.warn('Brak źródła:', key); return '?'; }
  if (!num.has(key)) {
    order.push(key); num.set(key, order.length);
    if (bibTarget && !bibQueued) {
      bibQueued = true;
      queueMicrotask(() => { bibQueued = false; renderBibliography(bibTarget); });
    }
  }
  return num.get(key);
}

function shortRef(key) {
  const r = REFS[key];
  return r ? `${r.authors} (${r.year}). ${r.title}. ${r.journal}.` : key;
}

/** Zwraca <sup class="cite"> dla listy kluczy. */
export function cite(...keys) {
  const sup = h('sup', { class: 'cite' });
  sup.appendChild(document.createTextNode('['));
  keys.flat().forEach((k, i) => {
    if (i) sup.appendChild(document.createTextNode(','));
    const n = numberFor(k);
    sup.appendChild(h('a', { href: `#ref-${k}`, title: shortRef(k), text: String(n) }));
  });
  sup.appendChild(document.createTextNode(']'));
  return sup;
}

/** Zamienia statyczne <sup class="cite" data-ref="a,b"> na numerowane odnośniki. */
export function processCitations(root = document) {
  root.querySelectorAll('sup.cite[data-ref]').forEach((el) => {
    const keys = el.dataset.ref.split(',').map((x) => x.trim()).filter(Boolean);
    el.replaceWith(cite(keys));
  });
}

export function renderBibliography(target) {
  bibTarget = target;
  target.textContent = '';
  const ol = h('ol', { class: 'refs' });
  for (const key of order) {
    const r = REFS[key];
    const li = h('li', { id: `ref-${key}` });
    li.appendChild(document.createTextNode(`${r.authors} (${r.year}). `));
    li.appendChild(h('em', { text: r.title }));
    li.appendChild(document.createTextNode(`. ${r.journal}. `));
    const links = [];
    if (r.doi) links.push(h('a', { href: `https://doi.org/${r.doi}`, rel: 'noopener', text: `doi:${r.doi}` }));
    if (r.pmid) links.push(h('a', { href: `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`, rel: 'noopener', text: `PMID ${r.pmid}` }));
    if (r.url) links.push(h('a', { href: r.url, rel: 'noopener', text: 'link' }));
    links.forEach((a, i) => { if (i) li.appendChild(document.createTextNode(' · ')); li.appendChild(a); });
    if (r.type) li.appendChild(h('span', { class: 'ev', text: r.type }));
    ol.appendChild(li);
  }
  target.appendChild(ol);
}

// ---------- Inne ----------
/** Deterministyczny generator pseudolosowy (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Losowanie z rozkładu normalnego (Box–Muller). */
export function gauss(rand) {
  const u = Math.max(rand(), 1e-9), v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Uruchamia render(), gdy element wejdzie w widok (oszczędza pracę na starcie). */
export function onVisible(el, fn) {
  if (!('IntersectionObserver' in window)) return fn();
  const io = new IntersectionObserver((ents) => {
    if (ents.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: '300px' });
  io.observe(el);
}
