import { useEffect } from "react";
import { profile } from "../data/portfolio";

const reducedQuery = "(prefers-reduced-motion: reduce)";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia(reducedQuery).matches;

/** Sets the tab title: "About | Atul Singh", or the name alone for the home page. */
export const usePageTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} | ${profile.name}` : `${profile.name}, ${profile.role}`;
  }, [title]);
};

/**
 * Zooms each [data-reveal] element into place the first time it scrolls
 * into view; `data-reveal-delay` (ms) staggers neighbours. Once it has
 * settled it's marked done, which drops its animation layer. Elements added
 * later (content that loads after the page) are picked up as they appear.
 */
const REVEAL_MS = 1450;

export const useReveal = (deps = []) => {
  useEffect(() => {
    const settle = (el) => el.classList.add("is-in", "is-done");
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      document.querySelectorAll("[data-reveal]").forEach(settle);
      return undefined;
    }
    const timers = [];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          observer.unobserve(el);
          const delay = Number(el.dataset.revealDelay || 0);
          el.style.transitionDelay = `${delay}ms`;
          el.classList.add("is-in");
          // Hover transitions on the element shouldn't wait out the stagger.
          timers.push(setTimeout(() => {
            el.style.transitionDelay = "";
            el.classList.add("is-done");
          }, delay + REVEAL_MS + 50));
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.04 },
    );
    const watch = (root) => {
      if (root.matches?.("[data-reveal]:not(.is-in)")) observer.observe(root);
      root.querySelectorAll?.("[data-reveal]:not(.is-in)").forEach((el) => observer.observe(el));
    };
    watch(document);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node.nodeType === 1) watch(node);
      }));
    });
    mutations.observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};
