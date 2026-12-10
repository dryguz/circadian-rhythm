// Shared utilities: SVG, time, tooltip, citations.
import { REFS } from './refs.js';

const SVGNS = 'http://www.w3.org/2000/svg';

/** Creates an SVG element. attrs.style may be an object or a string; attrs.text sets textContent. */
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

/** Creates an HTML element. */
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

// ---------- Time ----------
/** Normalizes an hour to [0,24). */
export const mod24 = (x) => ((x % 24) + 24) % 24;

/** 7.5 -> "07:30"; handles negative values and values > 24. */
export function fmt(hours) {
  let m = Math.round(mod24(hours) * 60);
  if (m === 1440) m = 0;
  const hh = Math.floor(m / 60), mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Duration in hours -> "7 h 30 min". */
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

/** Difference b − a in hours on the 24-hour circle, in the range (−12, 12]. */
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
/** rows: [{v: 'value', l: 'label'}] or a string. */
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

/** Attaches a tooltip to an element (hover + keyboard focus). */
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

// ---------- Citations ----------
const order = [];           // keys in order of first use
const num = new Map();      // key -> number
let bibTarget = null;       // where the bibliography was rendered
let bibQueued = false;

function numberFor(key) {
  if (!REFS[key]) { console.warn('Missing source:', key); return '?'; }
  if (!num.has(key)) {
    order.push(key); num.set(key, order.length);
    if (bibTarget && !bibQueued) {
      bibQueued = true;
      queueMicrotask(() => { bibQueued = false; renderBibliography(bibTarget); });
    }
  }
  return num.get(key);
}


/** Returns a <sup class="cite"> for a list of keys. Clicking a number opens the source in a popover. */
export function cite(...keys) {
  const sup = h('sup', { class: 'cite' });
  sup.appendChild(document.createTextNode('['));
  keys.flat().forEach((k, i) => {
    if (i) sup.appendChild(document.createTextNode(','));
    const n = numberFor(k);
    const r = REFS[k];
    sup.appendChild(h('a', {
      href: `#ref-${k}`, text: String(n), 'data-key': k, 'aria-haspopup': 'dialog',
      'aria-label': r ? `Source ${n}: ${r.authors} (${r.year})` : `Source ${n}`,
    }));
  });
  sup.appendChild(document.createTextNode(']'));
  return sup;
}

/** Replaces static <sup class="cite" data-ref="a,b"> with numbered links. */
export function processCitations(root = document) {
  root.querySelectorAll('sup.cite[data-ref]').forEach((el) => {
    const keys = el.dataset.ref.split(',').map((x) => x.trim()).filter(Boolean);
    el.replaceWith(cite(keys));
  });
}

/** Appends one formatted reference (authors, title, journal, links, evidence type) to el. */
function refEntry(key, el) {
  const r = REFS[key];
  el.appendChild(document.createTextNode(`${r.authors} (${r.year}). `));
  el.appendChild(h('em', { text: r.title }));
  el.appendChild(document.createTextNode(`. ${r.journal}. `));
  const links = [];
  if (r.doi) links.push(h('a', { href: `https://doi.org/${r.doi}`, rel: 'noopener', text: `doi:${r.doi}` }));
  if (r.pmid) links.push(h('a', { href: `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`, rel: 'noopener', text: `PMID ${r.pmid}` }));
  if (r.url) links.push(h('a', { href: r.url, rel: 'noopener', text: 'link' }));
  links.forEach((a, i) => { if (i) el.appendChild(document.createTextNode(' · ')); el.appendChild(a); });
  if (r.type) el.appendChild(h('span', { class: 'ev', text: r.type }));
}

export function renderBibliography(target) {
  bibTarget = target;
  target.textContent = '';
  const ol = h('ol', { class: 'refs' });
  for (const key of order) {
    const li = h('li', { id: `ref-${key}` });
    refEntry(key, li);
    ol.appendChild(li);
  }
  target.appendChild(ol);
}

// ---------- Citation popover ----------
let pop = null;      // the open popover
let popFor = null;   // the footnote link it belongs to

function closeCitePop(returnFocus) {
  if (!pop) return;
  pop.remove();
  if (returnFocus && popFor) popFor.focus();
  pop = null; popFor = null;
}

function openCitePop(a) {
  const key = a.dataset.key;
  if (popFor === a) { closeCitePop(true); return; }
  closeCitePop();
  if (!REFS[key]) return;
  pop = h('div', { class: 'cite-pop', role: 'dialog', 'aria-label': `Source ${num.get(key)}`, tabindex: '-1' });
  const body = h('p', {}, h('span', { class: 'cp-num', text: `[${num.get(key)}] ` }));
  refEntry(key, body);
  pop.append(body, h('a', { class: 'cp-all', href: `#ref-${key}`, text: 'Show in the reference list' }));
  document.body.appendChild(pop);
  // Place under the number (or above it when there is no room), within the viewport.
  const rc = a.getBoundingClientRect();
  const w = pop.offsetWidth, ph = pop.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const left = Math.max(8, Math.min(rc.left - 16, vw - w - 8)) + window.scrollX;
  const below = rc.bottom + 8 + ph <= window.innerHeight || rc.top < ph + 16;
  const top = (below ? rc.bottom + 8 : rc.top - ph - 8) + window.scrollY;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  popFor = a;
  pop.focus({ preventScroll: true });
}

/** Footnote numbers open a popover with the source instead of jumping to the reference list. */
export function initCitePopovers() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('sup.cite a[data-key]');
    if (a) { e.preventDefault(); openCitePop(a); return; }
    if (!pop) return;
    if (e.target.closest('.cp-all') || !e.target.closest('.cite-pop')) closeCitePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop) closeCitePop(true); });
  window.addEventListener('resize', () => closeCitePop());
  window.addEventListener('hashchange', () => closeCitePop());
}

// ---------- Other ----------
/** Deterministic pseudorandom number generator (mulberry32). */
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
/** Draws from a normal distribution (Box–Muller). */
export function gauss(rand) {
  const u = Math.max(rand(), 1e-9), v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Runs fn() when the element scrolls into view (saves work at startup). */
export function onVisible(el, fn) {
  if (!('IntersectionObserver' in window)) return fn();
  const io = new IntersectionObserver((ents) => {
    if (ents.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: '300px' });
  io.observe(el);
}
