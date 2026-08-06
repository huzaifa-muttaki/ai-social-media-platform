import { useEffect, useRef } from 'react';

/**
 * Reveals an element the first time it scrolls into view, then stops observing
 * so the animation never replays. Pair with the `.reveal` CSS class:
 *
 *   const ref = useScrollReveal<HTMLDivElement>();
 *   <div ref={ref} className="reveal">…</div>
 *
 * Respects prefers-reduced-motion (shows content immediately, no animation).
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Reduced motion or no IntersectionObserver support → show immediately.
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      el.classList.add('is-visible');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target); // animate once, then leave visible
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}
