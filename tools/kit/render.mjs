// tools/kit/render.mjs — draws the library as HTML for /kit (plan Step 3a). Pure: no file access, no DOM.
//   renderKit({ components, specimens, pseudo }) → the body of one pane: a section per registry component, then a
//     section per specimen (the feature surfaces of the old theme fixture, specimens.mjs).
//   paneDocument({ theme, body }) → one theme's document; pageDocument() → the page that frames both themes.
// A component section holds its name, purpose, owner files and builder, then one labelled cell per variant x size,
// shape, tone, state and fixed example, and per variant x pseudo state (the pane mirrors those rules, pane.mjs).
// Every cell has its own `.kit-body`, so a primary button never shares a parent with another. A cell label has at most
// three words. Registry text is escaped; a specimen's markup is the repo's own and goes in as it is.
// Each cell carries `data-kit-opts` ("variant=primary size=small", "pseudo=hover", "example=pill,_soft"): what it shows.
import { PSEUDO } from './pane.mjs';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ESC[ch]);

/** A cell label: the parts joined, punctuation dropped, cut to three words. */
export function label(...parts) {
  return parts.filter(Boolean).join(' ').replace(/[,;:]/g, '').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
}

const GROUPS = [['variants', 'variant'], ['sizes', 'size'], ['shapes', 'shape'], ['tones', 'tone'], ['states', 'state']];
const BARE = new Set(['disabled', 'open', 'checked', 'hidden', 'readonly', 'required']);
const attr = (name) => (BARE.has(name) ? ` ${name}` : ` ${name}="true"`);

/**
 * Fills a template (`{class}` `{attrs}` `{label}` `{icon:NAME}`). A class written in the template itself that belongs to
 * a group in which this cell chose another entry (a default tone, say) is dropped, so the chosen one is not outvoted.
 */
function fill(component, template, { classes, attrs, text, chosen }) {
  const overridden = new Set();
  for (const [key, one] of GROUPS) if (chosen[one]?.class) for (const e of component[key] ?? []) if (e.class) overridden.add(e.class);
  const body = template.replace(/class="([^"]*)"/, (_, value) => {
    const literal = value.split(/\s+/).filter((t) => t && !overridden.has(t) || t === '{class}');
    return `class="${literal.join(' ')}"`;
  });
  return body
    .replace(/\{class\}/g, esc([...new Set(classes)].join(' ')))
    .replace(/\{attrs\}/g, attrs)
    .replace(/\{label\}/g, esc(text))
    .replace(/\{icon:([\w-]+)\}/g, (_, n) => `<span class="ic ico-${esc(n)}" aria-hidden="true"></span>`);
}

function cell(component, { group, opts, text, html }) {
  const words = label(text);
  return `<figure class="kit-cell" data-kit-group="${esc(group)}" data-kit-opts="${esc(opts.join(' '))}">`
    + `<div class="kit-body">${html}</div><figcaption class="kit-label">${esc(words)}</figcaption></figure>`;
}

function componentCells(c, pseudo) {
  const cells = [];
  const base = c.base[0];
  const dflt = (list) => (list?.length ? list[0] : null);
  const draw = (group, chosen, { extraClasses = [], extraOpts = [], attrs = '', parts }) => {
    const entries = Object.values(chosen).filter(Boolean);
    const opts = [...Object.entries(chosen).filter(([, e]) => e).map(([k, e]) => `${k}=${e.name}`), ...extraOpts];
    const text = label(...(parts ?? entries.map((e) => e.name))) || 'default';
    const classes = [base, ...entries.map((e) => e.class), ...extraClasses].filter(Boolean);
    cells.push(cell(c, { group, opts: opts.length ? opts : ['default'], text,
      html: fill(c, c.example, { classes, attrs, text, chosen }) }));
  };
  if (c.example) {
    const V = c.variants?.length ? c.variants : [null];
    const S = c.sizes?.length ? c.sizes : [null];
    const v0 = dflt(c.variants); const s0 = dflt(c.sizes);
    for (const v of V) for (const s of S) draw('variant', { variant: v, size: s }, {});
    for (const e of c.shapes ?? []) draw('shape', { variant: v0, size: s0, shape: e }, { parts: [e.name] });
    for (const e of c.tones ?? []) draw('tone', { variant: v0, size: s0, tone: e }, { parts: [e.name] });
    for (const e of c.states ?? []) {
      draw('state', { variant: v0, size: s0, state: e }, { attrs: (e.attrs ?? []).map(attr).join(''), parts: [e.name] });
    }
    for (const p of pseudo) {
      for (const v of V) draw('pseudo', { variant: v }, { extraClasses: [p.class], extraOpts: [`pseudo=${p.name}`], parts: [v?.name ?? 'default', p.name] });
    }
  }
  for (const ex of c.examples ?? []) {
    cells.push(cell(c, { group: 'example', opts: [`example=${label(ex.name).replace(/ /g, '_')}`], text: ex.name, html: ex.html }));
  }
  return cells;
}

function componentSection(c, pseudo) {
  const owner = c.css.map(esc).join(', ');
  const builder = c.builder ? `${esc(c.builder.file)} › ${esc(c.builder.export)}` : 'none yet';
  const find = [c.name, c.id, ...c.base].join(' ').toLowerCase();
  return `<section class="kit-section" id="kit-${esc(c.id)}" data-kit-component="${esc(c.id)}" data-kit-name="${esc(find)}">`
    + `<header class="kit-head"><h2 class="kit-name">${esc(c.name)}</h2><p class="kit-purpose">${esc(c.purpose)}</p>`
    + `<dl class="kit-meta"><dt>Kind</dt><dd>${esc(c.kind)}</dd><dt>Owner</dt><dd>${owner}</dd><dt>Builder</dt><dd>${builder}</dd></dl></header>`
    + `<div class="kit-grid">${componentCells(c, pseudo).join('')}</div></section>`;
}

function specimenSection(s) {
  return `<section class="kit-section kit-specimen" id="kit-specimen-${esc(s.id)}" data-kit-specimen="${esc(s.id)}" data-kit-name="${esc(`${s.name} ${s.id}`.toLowerCase())}">`
    + `<header class="kit-head"><h2 class="kit-name">${esc(s.name)}</h2><p class="kit-purpose">${esc(s.note)}</p></header>`
    + `<div class="kit-specimen-body">${s.html}</div></section>`;
}

export function renderKit({ components, specimens = [], pseudo = PSEUDO }) {
  const parts = components.map((c) => componentSection(c, pseudo));
  if (specimens.length) parts.push('<h2 class="kit-divider">Feature surfaces</h2>', ...specimens.map(specimenSection));
  return parts.join('\n');
}

const head = (extra) => `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kit</title>${extra}`;

/** One theme's document: the app's stylesheet, the kit's, and the module that mirrors the state rules. Unknown theme → light. */
export function paneDocument({ theme, body }) {
  const t = theme === 'dark' ? 'dark' : 'light';
  return `<!doctype html><html lang="en" class="kit-root" data-theme="${t}" data-kit-pane><head>${head('<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/kit/kit.css"><script type="module" src="/kit/pane.mjs"></script>')}</head>`
    + `<body class="kit-pane">${body}</body></html>`;
}

/** The /kit page: the filter and one same-origin iframe per theme. */
export function pageDocument() {
  const frame = (t) => `<iframe class="kit-frame" title="${t === 'dark' ? 'Dark' : 'Light'} theme" src="/kit/pane?theme=${t}"></iframe>`;
  return `<!doctype html><html lang="en" class="kit-root"><head>${head('<link rel="stylesheet" href="/kit/kit.css"><script type="module" src="/kit/page.mjs"></script>')}</head>`
    + '<body class="kit-page"><header class="kit-bar"><h1 class="kit-title">Kit</h1>'
    + '<label class="kit-filter-label">Filter <input id="kit-filter" class="kit-filter" type="search" placeholder="Name" autocomplete="off"></label></header>'
    + `<main class="kit-frames">${frame('light')}${frame('dark')}</main></body></html>`;
}
