/**
 * Section-view tracking. Opt-in via the main bundle:
 *
 *   init("proj_xxx", { extensions: { sectionViews: true } })
 *   // or with a custom intersection threshold:
 *   init("proj_xxx", { extensions: { sectionViews: { threshold: 0.6 } } })
 *
 * Or import directly for advanced use:
 *
 *   import { installSectionViews } from "@clamp-sh/analytics/extensions/section-views"
 */

import type { TrackFn } from "../types.js";

/**
 * Auto-fires a `section_viewed` event the first time an element with
 * `data-clamp-section="<name>"` becomes visible in the viewport. Fires
 * once per page (pathname) per section name; subsequent intersections on
 * the same page are ignored. Watches for sections added later via SPA
 * navigation.
 *
 * `threshold` is a ceiling, not an absolute. A section taller than the
 * viewport can never reach a high visibility ratio, so one that cannot
 * physically hit `threshold` qualifies on the largest fraction it could
 * ever show instead. Without that, long sections never fire at all.
 *
 * Useful for measuring which sections of a long page actually get seen,
 * vs. which sit below the fold for most visitors.
 */
/* An element of height H is at most `viewport / H` visible, however far it is
   scrolled through. So a fixed threshold silently excludes tall sections: at
   the 0.4 default, anything over 2.5 viewports high can never fire, and that
   is exactly the long section a page owner most wants to measure. `threshold`
   is therefore a CEILING rather than an absolute — an element that physically
   cannot reach it qualifies on the largest fraction it could ever show. */
const TALL_ELEMENT_VIEWPORT_FRACTION = 0.8;

function effectiveThreshold(el: Element, threshold: number): number {
  const height = el.getBoundingClientRect().height;
  const viewport = window.innerHeight || document.documentElement.clientHeight || 0;
  if (height <= 0 || viewport <= 0) return threshold;
  return Math.min(threshold, (viewport * TALL_ELEMENT_VIEWPORT_FRACTION) / height);
}

/* IntersectionObserver only calls back when a listed threshold is crossed, so
   a single value would never report the ratio a tall element actually reaches.
   The ladder is dense at the bottom for that reason. */
const RATIO_LADDER = [0, 0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 1];

export function installSectionViews(track: TrackFn, threshold = 0.4): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};

  /* KEYED BY PAGE, not by name alone. Sites reuse one section component on
     many pages (a FAQ, a gifting band), and the dashboard reads section
     views per pathname against that pathname's pageviews. Keyed by name, a
     client-side navigation from a page that showed "faq" meant the next
     page's "faq" never reported, so every shared section read low on every
     page after the first. */
  const seen = new Set<string>();

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        /* Recomputed per callback, not cached: a rotation or resize changes
           what this element is capable of showing. */
        if (entry.intersectionRatio + 1e-6 < effectiveThreshold(entry.target, threshold)) continue;
        const name = (entry.target as HTMLElement).getAttribute("data-clamp-section");
        if (!name) continue;
        const pathname = location.pathname;
        const key = `${pathname}\u0000${name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        track("$section_viewed", { section: name, pathname });
        observer.unobserve(entry.target);
      }
    },
    { threshold: RATIO_LADDER },
  );

  // Observe sections present at install time.
  document.querySelectorAll("[data-clamp-section]").forEach((el) => observer.observe(el));

  // Watch for sections added later (SPA navigations, lazy-mounted content).
  const mutationObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.matches?.("[data-clamp-section]")) observer.observe(node);
        node.querySelectorAll?.("[data-clamp-section]").forEach((el) => observer.observe(el));
      });
    }
  });
  mutationObserver.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    mutationObserver.disconnect();
  };
}
