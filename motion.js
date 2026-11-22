/* One motion system for the whole site: Lenis smooth scroll + GSAP ScrollTrigger (+ SplitText), driven by one ticker.
   Loaded (deferred) before app.js. With reduced motion: no Lenis, no scrubs; callers get final states. */
(function () {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The site manages scroll itself; restoring an old position would also lazy-load images far down the page
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  if (hasGsap) gsap.registerPlugin(ScrollTrigger, ...(window.SplitText ? [SplitText] : []));

  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    if (hasGsap) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  let locks = 0;
  window.Motion = {
    reduced, lenis, gsap: hasGsap,
    /* Intro, stories and lightbox all lock through here (counted, so nested locks are safe) */
    lockScroll(on) {
      locks = Math.max(0, locks + (on ? 1 : -1));
      const locked = locks > 0;
      document.documentElement.classList.toggle("locked", locked);
      if (lenis) locked ? lenis.stop() : lenis.start();
    },
    scrollTo(target, opts = {}) {
      if (lenis) lenis.scrollTo(target, { offset: -48, ...opts });
      else if (typeof target === "number") window.scrollTo(0, target);
      else (typeof target === "string" ? document.querySelector(target) : target)?.scrollIntoView();
    },
    top() { lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0); },
    /* Call after every render: kill old triggers, let the page build new ones, then measure */
    reset() { if (hasGsap) ScrollTrigger.getAll().forEach((t) => t.kill()); },
    refresh() { if (lenis) lenis.resize(); if (hasGsap) ScrollTrigger.refresh(); },
  };
})();
