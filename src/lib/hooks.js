import { useEffect, useLayoutEffect, useState } from "react";

const reducedQuery = "(prefers-reduced-motion: reduce)";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia(reducedQuery).matches;

export const useReducedMotion = () => {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const query = window.matchMedia(reducedQuery);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
};

/**
 * Scales an element's font-size so its widest line exactly fills its
 * parent's content box. Re-fits on resize and once web fonts load.
 */
export const useFitText = (ref, { max = Infinity } = {}) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const parent = el.parentElement;
    let frame = 0;

    const fit = () => {
      frame = 0;
      const styles = getComputedStyle(parent);
      const available = parent.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
      el.style.fontSize = "100px";
      const lines = el.querySelectorAll("[data-fit-line]");
      const natural = lines.length
        ? Math.max(...Array.from(lines, (line) => line.getBoundingClientRect().width))
        : el.getBoundingClientRect().width;
      if (!natural) return;
      el.style.fontSize = `${Math.min(max, (100 * available) / natural)}px`;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };

    fit();
    document.fonts?.ready.then(fit);
    const observer = new ResizeObserver(schedule);
    observer.observe(parent);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ref, max]);
};

/** Calls `onChange(isVisible)` as the element enters or leaves the viewport. */
export const useVisibility = (ref, onChange, rootMargin = "0px") => {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting), { rootMargin });
    observer.observe(el);
    return () => observer.disconnect();
    // onChange is expected to be stable (a ref-backed callback)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, rootMargin]);
};
