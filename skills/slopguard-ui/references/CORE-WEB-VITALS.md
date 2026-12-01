# Core Web Vitals (LCP, INP, CLS)

> Reference for slop guard. How to work on the three Core Web Vitals with real field data behind every claim.

## Measure before optimizing

When a runnable URL is available, work in this order:

1. Read page-level CrUX p75 data, and say plainly when only origin-level data exists.
2. Take a browser performance trace under stated conditions. With Chrome DevTools MCP, a trace summary can carry CrUX numbers beside the observed lab metrics.
3. Look only at the insights tied to the failing metric, then read the code and resources they point at.
4. After the fix, repeat the same lab measurements. Never claim the field numbers moved at once; CrUX and first-party RUM need new visits before they change.

With source code only and no running page, name likely causes, but never claim that LCP, INP, or CLS is failing without runtime evidence.

## The three metrics

| Metric | Measures | Good | Needs work | Poor |
|--------|----------|------|------------|------|
| **LCP** | Loading | ≤ 2.5s | 2.5s to 4s | > 4s |
| **INP** | Interactivity | ≤ 200ms | 200ms to 500ms | > 500ms |
| **CLS** | Visual Stability | ≤ 0.1 | 0.1 to 0.25 | > 0.25 |

Google scores at the **75th percentile**: three quarters of page visits must reach "Good".

These numbers are what R-40 keeps out of the Hard Gate. They describe real visits, so compare a page against them only with a real measurement in hand, and report "not measured" otherwise (R-36).

---

## LCP: Largest Contentful Paint

LCP is when the largest visible element renders. Usually that is one of these:
- Hero image or video
- A large text block
- A background image
- An `<svg>` element

### Common LCP issues

**1. Slow server response (TTFB over 800ms)**
```
Fix: CDN, caching, a faster backend, edge rendering
```

**2. Render-blocking resources**
```html
<!-- Blocks rendering -->
<link rel="stylesheet" href="/all-styles.css">

<!-- Critical CSS inlined, the rest deferred -->
<style>/* Critical above-fold CSS */</style>
<link rel="preload" href="/styles.css" as="style"
      onload="this.onload=null;this.rel='stylesheet'">
```

**3. Slow resource load times**
```html
<!-- The LCP image is found only after a stylesheet loads -->
<div class="hero"></div>

<!-- Discoverable in the first HTML and prioritized -->
<link rel="preload" href="/hero.webp" as="image" fetchpriority="high">
<img src="/hero.webp" alt="Hero" fetchpriority="high">
```

Prefer a discoverable `<img>` with `fetchpriority="high"`. Add the preload only when the trace shows the resource would otherwise be found late; extra or speculative preloads fight for bandwidth.

**4. Client-side rendering delays**
```javascript
// Content arrives only after JavaScript runs
useEffect(() => {
  fetch('/api/hero-text').then(r => r.json()).then(setHeroText);
}, []);

// Server-side or static rendering sends the HTML with content
export async function getServerSideProps() {
  const heroText = await fetchHeroText();
  return { props: { heroText } };
}
```

**5. Make the next navigation instant with the Speculation Rules API**

For sites where the next page is predictable and same-origin, prerendering it can make the following navigation feel instant. Treat this as a measured navigation optimization, not a substitute for fixing the current page's LCP.

```html
<script type="speculationrules">
{
  "prerender": [{
    "where": { "href_matches": "/*" },
    "eagerness": "moderate"
  }]
}
</script>
```

Chrome's current behaviour is specific enough to choose from:

| `eagerness` | Trigger |
|-------------|---------|
| `conservative` | Pointer or touch down |
| `moderate` | Desktop: 200ms hover, or earlier pointer down; mobile: viewport heuristics |
| `eager` | Chrome 143+: desktop 10ms hover; mobile 50ms after the anchor enters the viewport |
| `immediate` | As soon as the rules are observed |

Start conservatively and measure the prediction hit rate, transferred bytes, server load, and navigation gain before widening the rules. Recheck [Chrome's maintained eagerness documentation](https://developer.chrome.com/docs/web-platform/prerender-pages#eagerness) before relying on timing-sensitive behaviour.

Caveats:
- **Bandwidth and CPU cost.** Each prerender costs about a full page load. Scope `where` carefully (`href_matches` patterns, leave out logout and checkout) and avoid `immediate` outside small sites.
- **Side effects fire early.** Analytics, ads, and anything that runs on load will fire when the prerender starts, not when the user navigates. Gate side effects on the [`prerenderingchange` event](https://developer.chrome.com/docs/web-platform/prerender-pages#detect_when_a_page_is_prerendered_or_used_for_a_full_navigation) or `document.prerendering`.
- **Chromium-only.** Safari and Firefox ignore the script; it is a progressive enhancement, never a regression.

### LCP optimization checklist

```markdown
- [ ] TTFB under 800ms (CDN, edge caching)
- [ ] LCP resource discoverable in the first HTML and prioritized; preload only if the trace shows late discovery
- [ ] LCP image optimized (WebP or AVIF, correct size)
- [ ] Critical CSS inlined (under 14KB)
- [ ] No render-blocking JavaScript in <head>
- [ ] Fonts never block text rendering (font-display: swap)
- [ ] LCP element in the first HTML (not rendered by JavaScript)
- [ ] Speculation Rules added for likely next navigations (moderate eagerness)
```

### LCP element identification

This snippet diagnoses the current page session. It is not field data.

```javascript
// Find your LCP element
new PerformanceObserver((list) => {
  const entries = list.getEntries();
  const lastEntry = entries[entries.length - 1];
  console.log('LCP element:', lastEntry.element);
  console.log('LCP time:', lastEntry.startTime);
}).observe({ type: 'largest-contentful-paint', buffered: true });
```

---

## INP: Interaction to Next Paint

INP measures responsiveness across clicks, taps, and key presses over a visit. Diagnose its input delay, processing time, and presentation delay separately: a slow interaction may come from main-thread contention before the handler, expensive work inside it, or delayed rendering after it.

When field INP is poor, or a trace names a slow interaction, read [web.dev on optimizing INP](https://web.dev/articles/optimize-inp) for trace interpretation, yielding patterns, and third-party and rendering causes.

---

## CLS: Cumulative Layout Shift

CLS measures unexpected layout shifts across a page visit. Use field attribution or a trace to find the shifted node and what triggered it; never assume the visible victim caused the shift.

When field CLS is poor, or a trace reports shifts, read [web.dev on optimizing CLS](https://web.dev/articles/optimize-cls) for reserved-space patterns, dynamic content, and font and animation fixes.

---

## Measurement sources

| Source | Use |
|--------|-----|
| Browser performance trace (Chrome DevTools MCP: `performance_start_trace`) | Watch one load or interaction and diagnose focused insights; use the included CrUX context when available |
| CrUX or Search Console | Prioritize aggregated real-user outcomes at p75 |
| Lighthouse CLI or PageSpeed Insights | Controlled lab fallback when DevTools tools are unavailable |
| First-party RUM | Segment current production experience by route, device, release, and attribution |
| Raw `PerformanceObserver` | Inspect one page session while debugging |

Never route performance through Chrome DevTools MCP's `lighthouse_audit`; that capability deliberately covers non-performance Lighthouse categories. Never compare a single lab value directly with a field p75 as if they were equivalent samples.

When adding or reviewing production collection, read [the `web-vitals` library documentation](https://github.com/GoogleChrome/web-vitals). Prefer the `web-vitals` library, because the raw browser APIs on their own do not implement every Core Web Vital's lifecycle and reporting rules.

---

## References

- [web.dev LCP](https://web.dev/articles/lcp) and [optimizing LCP](https://web.dev/articles/optimize-lcp)
- [web.dev INP](https://web.dev/articles/inp)
- [web.dev CLS](https://web.dev/articles/cls)
