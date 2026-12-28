# Performance notes

Measured 2026-12-28 (raw / gzip): home HTML 105.6 KB / 17.6 KB, median chapter
page ~62 KB raw, `assets/site.css` 38.6 KB / 7.8 KB, `assets/site.js`
83.0 KB / 21.2 KB, `search-index.json` 369.3 KB / 83.1 KB, fonts 3 × ~12 KB
woff2 (latin subset, `font-display: swap`, 400+700 preloaded).

Already in place: JS `defer`, header search index fetched lazily on first
focus/input (search/cram pages load it upfront by design), CSS/JS cache-bust
hashes (`?v=`), content images `loading="lazy" decoding="async"`.

## Cache headers

GitHub Pages does not let the repo set `Cache-Control`; it serves its own
defaults and gzip. Nothing in-repo can change that. Controllable levers:

- Cache-bust hashes on CSS/JS (already emitted) make long caching safe
  wherever the host allows it.
- If the site moves to Cloudflare Pages / Netlify, add a `_headers` file:
  `/assets/*` → `Cache-Control: public, max-age=31536000, immutable`;
  `/search-index.json` → `public, max-age=3600`;
  `/*.html` → `public, max-age=0, must-revalidate`.
- On Vercel the same rules go in `vercel.json` `headers`.

Do not add `_headers` while on GitHub Pages: it is ignored there and only
adds confusion.
