/* Motion layer: loader, page curtain, cursor, split-text reveals, image unmasking, smooth scroll,
   magnetic buttons, scroll-velocity marquee. Everything is skipped when the visitor prefers reduced motion. */
(function () {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const app = document.getElementById("app");
  document.documentElement.classList.add("anim");
  if (reduced) { document.documentElement.classList.add("still"); return; }

  /* Loader: a short count-up, then the sheet lifts */
  const loader = document.createElement("div");
  loader.className = "loader";
  loader.innerHTML = `<span class="loader-n">0</span><span class="loader-bar"><i></i></span>`;
  document.body.appendChild(loader);
  let n = 0;
  const count = setInterval(() => { n = Math.min(100, n + Math.ceil(Math.random() * 14)); loader.querySelector(".loader-n").textContent = n; loader.querySelector("i").style.width = n + "%"; if (n >= 100) { clearInterval(count); setTimeout(() => loader.classList.add("done"), 180); setTimeout(() => loader.remove(), 1100); } }, 55);

  /* Page curtain between routes */
  const curtain = document.createElement("div");
  curtain.className = "curtain";
  document.body.appendChild(curtain);
  let last = location.hash;
  addEventListener("hashchange", () => {
    if (location.hash === last) return; last = location.hash;
    curtain.classList.remove("go"); void curtain.offsetWidth; curtain.classList.add("go");
  });

  /* Smooth scroll (Lenis) — falls back to native scroll if the library can't load */
  let lenis = null;
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js";
  s.onload = () => {
    if (!window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    const lock = () => { const locked = document.body.style.overflow === "hidden"; locked ? lenis.stop() : lenis.start(); };
    new MutationObserver(lock).observe(document.body, { attributes: true, attributeFilter: ["style"] });
  };
  document.head.appendChild(s);

  /* Cursor */
  if (fine) {
    const dot = document.createElement("div"), ring = document.createElement("div");
    dot.className = "cur-dot"; ring.className = "cur-ring"; ring.innerHTML = "<span></span>";
    document.body.append(dot, ring);
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px, ${y}px)`; }, { passive: true });
    (function loop() { rx += (x - rx) * 0.16; ry += (y - ry) * 0.16; ring.style.transform = `translate(${rx}px, ${ry}px)`; requestAnimationFrame(loop); })();
    document.addEventListener("mouseover", (e) => {
      const row = e.target.closest(".row, .stack a, .ring, .next-case"), link = e.target.closest("a, button, [data-lb]");
      ring.classList.toggle("view", !!row); ring.classList.toggle("link", !row && !!link);
      ring.querySelector("span").textContent = row ? (row.classList.contains("ring") ? "Play" : "View") : "";
    });
    document.addEventListener("mouseleave", () => { dot.style.opacity = ring.style.opacity = 0; });
    document.addEventListener("mouseenter", () => { dot.style.opacity = ring.style.opacity = 1; });
  }

  /* Per-render enhancements */
  let io;
  function enhance() {
    io && io.disconnect();
    io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -10% 0px" });

    // Split big headings into letters that rise in
    app.querySelectorAll(".r-head h2, .case-top h1, .contact h2, .bignum b").forEach((h) => {
      if (h.dataset.split) return; h.dataset.split = 1;
      const words = h.textContent.split(" ");
      h.setAttribute("aria-label", h.textContent);
      let k = 0;
      h.innerHTML = words.map((w) => `<span class="sw" aria-hidden="true">${[...w].map((c) => `<span class="sl" style="--d:${(k++) * 22}ms">${c}</span>`).join("")}</span>`).join(" ");
      h.classList.add("split");
    });
    // Images unmask as they enter
    app.querySelectorAll(".gallery figure, .case-hero, .wall figure, .stack a, .logo, .about-card, .r-cols > div, .bignum p").forEach((el) => el.classList.add("rv"));
    // Work rows slide in one after another
    app.querySelectorAll(".rows .row").forEach((r, i) => { r.classList.add("rv-row"); r.style.setProperty("--d", (i % 8) * 40 + "ms"); });
    app.querySelectorAll(".split:not(.in), .rv:not(.in), .rv-row:not(.in)").forEach((el) => io.observe(el));

    // Marquee band before the work list
    const work = document.getElementById("work");
    if (work && !document.getElementById("band")) {
      const band = document.createElement("div");
      band.id = "band"; band.className = "band"; band.setAttribute("aria-hidden", "true");
      const words = ["Concept", "Craft", "Launch", "Brand", "Build", "Automate"].map((w) => `<span class="xl">${w}</span><i>✦</i>`).join("");
      band.innerHTML = `<div class="band-track">${words}${words}${words}</div>`;
      work.parentNode.insertBefore(band, work);
    }

    // Magnetic buttons
    if (fine) app.querySelectorAll(".btn, .contact li a, .seg button, .badge").forEach((b) => {
      b.addEventListener("mousemove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`; });
      b.addEventListener("mouseleave", () => { b.style.transform = ""; });
    });
  }
  new MutationObserver(() => requestAnimationFrame(enhance)).observe(app, { childList: true });
  enhance();

  /* Marquee speed follows scroll velocity */
  let off = 0, lastY = scrollY, vel = 0;
  (function tick() {
    const band = document.querySelector(".band-track");
    vel += ((scrollY - lastY) - vel) * 0.1; lastY = scrollY;
    off -= 0.6 + Math.abs(vel) * 0.35;
    if (band) { const w = band.scrollWidth / 3; if (-off > w) off += w; band.style.transform = `translate3d(${off}px,0,0) skewX(${Math.max(-12, Math.min(12, -vel * 0.4))}deg)`; }
    requestAnimationFrame(tick);
  })();
})();
