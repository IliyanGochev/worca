// tools/kit/page.mjs — runs on the /kit page, which holds two same-origin iframes (one per theme) and a name filter.
// The filter hides, in both frames, every section whose name does not hold every word typed. Both frames are sized to
// their content, to the taller of the two, so the same component sits on the same row in both themes.

/** True when every word of `query` is in `name` (case-insensitive); an empty query matches everything. */
export function matchesFilter(name, query) {
  const hay = String(name).toLowerCase();
  return String(query).toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** Hides the sections of a pane document that do not match; returns how many show. */
export function applyFilter(doc, query) {
  let shown = 0;
  for (const s of doc.querySelectorAll('[data-kit-name]')) {
    const show = matchesFilter(s.getAttribute('data-kit-name'), query);
    s.hidden = !show;
    if (show) shown += 1;
  }
  return shown;
}

/** Sets every frame to the height of the tallest content, measured after a reset (an iframe never reports less than itself). */
export function fitFrames(frames) {
  for (const f of frames) f.style.height = '0px';
  const heights = frames.map((f) => f.contentDocument?.documentElement?.scrollHeight ?? 0);
  const tallest = Math.max(0, ...heights);
  for (const f of frames) f.style.height = `${tallest}px`;
}

/** Wires the filter input and the frames of a page document. `frames` is injectable for tests. */
export function startPage(doc = document, frames = [...doc.querySelectorAll('iframe')]) {
  const input = doc.querySelector('#kit-filter');
  const refresh = () => {
    for (const f of frames) if (f.contentDocument) applyFilter(f.contentDocument, input?.value ?? '');
    fitFrames(frames);
  };
  input?.addEventListener('input', refresh);
  for (const f of frames) {
    f.addEventListener('load', () => {
      refresh();
      const RO = f.contentWindow?.ResizeObserver;
      if (RO && f.contentDocument?.body) new RO(() => fitFrames(frames)).observe(f.contentDocument.body);
    });
  }
  refresh();
}

if (typeof document !== 'undefined' && document.querySelector('#kit-filter')) startPage(document);
