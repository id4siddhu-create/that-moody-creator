/* Motion layer: cursor (desktop), line reveals for headings, gentle image reveals, magnetic pills. Scroll + ScrollTrigger come from motion.js. Reduced motion: none of this runs. */
(function () {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const app = document.getElementById("app");
  document.documentElement.classList.add("anim");
  if (reduced) { document.documentElement.classList.add("still"); return; }

  /* Cursor: desktop only; grows on links, "View" on projects; never reacts to text */
  if (fine) {
    const dot = document.createElement("div"), ring = document.createElement("div");
    dot.className = "cur-dot"; ring.className = "cur-ring"; ring.innerHTML = "<span></span>";
    document.body.append(dot, ring);
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px, ${y}px)`; }, { passive: true });
    (function loop() { rx += (x - rx) * 0.18; ry += (y - ry) * 0.18; ring.style.transform = `translate(${rx}px, ${ry}px)`; requestAnimationFrame(loop); })();
    document.addEventListener("mouseover", (e) => {
      const row = e.target.closest(".row, .card, .k-row, .ring, .next-case"), link = e.target.closest("a, button, [data-lb]");
      ring.classList.toggle("view", !!row); ring.classList.toggle("link", !row && !!link);
      ring.querySelector("span").textContent = row ? (row.classList.contains("ring") ? "Play" : "View") : "";
    });
    document.addEventListener("mouseleave", () => { dot.style.opacity = ring.style.opacity = 0; });
    document.addEventListener("mouseenter", () => { dot.style.opacity = ring.style.opacity = 1; });
  }

  /* After each render (app.js fires "routed"): line reveals, image reveals, magnetic pills */
  function enhance() {
    const G = window.gsap && window.ScrollTrigger;
    if (G && window.SplitText) {
      app.querySelectorAll(".r-head h2:not(.split-title), .bignum b, .handoff").forEach((h) => {
        if (h.dataset.split) return; h.dataset.split = 1;
        const s = SplitText.create(h, { type: "lines", mask: "lines", aria: "none" });
        gsap.from(s.lines, { yPercent: 110, duration: .9, ease: "expo.out", stagger: .05, scrollTrigger: { trigger: h, start: "top 85%" } });
      });
    }
    if (G) {
      app.querySelectorAll(".gallery figure, .wall figure").forEach((el) => {
        gsap.from(el, { opacity: 0, y: 32, duration: .8, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%" } });
      });
      app.querySelectorAll(".rows .row").forEach((r, i) => {
        gsap.from(r, { opacity: 0, y: 20, duration: .6, ease: "expo.out", delay: (i % 6) * .04, scrollTrigger: { trigger: r, start: "top 92%" } });
      });
    }
    // Magnetic pull: pills only, at most 0.2×
    if (fine) app.querySelectorAll(".btn, .card-cta, .moods button").forEach((b) => {
      if (b.dataset.mag) return; b.dataset.mag = 1;
      b.addEventListener("mousemove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.2}px)`; });
      b.addEventListener("mouseleave", () => { b.style.transform = ""; });
    });
    window.ScrollTrigger && ScrollTrigger.refresh();
  }
  document.addEventListener("routed", enhance);
})();
