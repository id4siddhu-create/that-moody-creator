/* Renders the site from content.js. Home view, plus one view per case study at #<slug>. */
(function () {
  const S = window.SITE;
  const app = document.getElementById("app");
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* Per-visitor settings live only in this browser */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
  };

  const work = S.cases.filter((c) => !c.system);
  const system = S.cases.find((c) => c.system);
  // Selected work, in this order: real estate launches alternating with brand and identity work
  // (Creative OS has its own section after them)
  // The first QUICK_N are the flagships shown in Quick look; the rest appear in the full site
  const FEATURED = ["ajmera", "sky-habitat", "palkhi-samaya", "ry-codename", "ncc-urban-retreat", "chantero", "elysium", "lt-realty", "constellation", "bio-valley", "kuber", "cove-lane"]; // order from the Dec 2026 ACD review; first 6 = Quick look
  const QUICK_N = 6;
  const SERIES = { A: "Real estate", B: "Identity", C: "Freelance", D: "Architecture", P: "Pitches" };
  const series = (c) => c.sheet[0];

  /* Responsive image: AVIF + WebP at 800/1400w with the JPG as fallback, real width/height (no layout shift) */
  const IMG = window.IMG || {};
  const variant = (src, w, ext) => src.replace(/\.jpg$/i, `-${w}.${ext}`);
  function pic(src, alt = "", sizes = "100vw", { eager = false, cls = "" } = {}) {
    const m = IMG[src];
    const attrs = `alt="${esc(alt)}"${cls ? ` class="${cls}"` : ""}${m ? ` width="${m[0]}" height="${m[1]}"` : ""} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"`;
    if (!m || !m[2].length) return `<img src="${src}" ${attrs}>`;
    const set = (ext) => m[2].map((w) => `${variant(src, w, ext)} ${w}w`).join(", ");
    return `<picture><source type="image/avif" srcset="${set("avif")}" sizes="${sizes}"><source type="image/webp" srcset="${set("webp")}" sizes="${sizes}"><img src="${src}" ${attrs}></picture>`;
  }
  /* Smallest modern variant of an image, for places that need a plain URL (hover preview) */
  const small = (src, w = 800) => { const m = IMG[src]; return m && m[2].includes(w) ? variant(src, w, "webp") : (m && m[2].length ? variant(src, m[2][m[2].length - 1], "webp") : src); };

  const isVid = (src) => /\.mp4$/i.test(src);
  const media = (src, alt) => isVid(src)
    ? ((poster, m) => `<video data-src="${src}" data-poster="${poster}" controls playsinline preload="none" width="${m ? m[0] : 720}" height="${m ? m[1] : 1280}" aria-label="${esc(alt)}"></video>`)(src.replace(/\.mp4$/i, ".jpg"), IMG[src.replace(/\.mp4$/i, ".jpg")])
    : pic(src, alt, "(max-width: 640px) 100vw, 50vw");
  const lbAttr = (src, i, group) => (isVid(src) ? "" : ` data-lb="${group}" data-i="${i}"`);

  /* ---------- Pace (full / quick) ---------- */
  const paceBtn = document.getElementById("paceToggle");
  function setPace(p) {
    store.set("pace", p);
    document.body.classList.toggle("quick", p === "quick");
    paceBtn.setAttribute("aria-pressed", p === "quick");
    paceBtn.textContent = "Quick look"; // pressed state shows it is on (aria-pressed + dark fill), so the label stays short on phones
  }
  // Switching pace keeps the reader on the section they were looking at
  paceBtn.addEventListener("click", () => {
    const at = [...app.querySelectorAll("section[id], footer[id]")].find((s) => s.offsetHeight && s.getBoundingClientRect().bottom > 80);
    setPace(document.body.classList.contains("quick") ? "full" : "quick");
    requestAnimationFrame(() => { Motion.refresh(); if (at && at.offsetHeight) Motion.scrollTo(at, { immediate: true }); });
  });
  setPace(store.get("pace") || "full");

  /* ---------- Home ---------- */
  function contactList() {
    const p = S.person, rows = [];
    if (p.email) rows.push(`<li><a href="mailto:${esc(p.email)}">Email me</a></li>`);
    if (p.linkedin) rows.push(`<li><a href="${esc(p.linkedin)}" target="_blank" rel="noopener">LinkedIn</a></li>`);
    if (p.resume) rows.push(`<li><a href="${esc(p.resume)}" target="_blank" rel="noopener">Résumé (PDF)</a></li>`);
    if (p.phone) rows.push(`<li><a href="tel:${esc(p.phone.replace(/\s/g, ""))}">${esc(p.phone)}</a></li>`);
    if (p.behance) rows.push(`<li><a href="${esc(p.behance)}" target="_blank" rel="noopener">Behance</a></li>`);
    return rows.join("");
  }

  /* Chapter: pill label, a statement that reveals word by word, then a numbered row with two paragraphs and a CTA */
  function chapter(n, name, label, statement, paras, cta) {
    const words = esc(statement).split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(" ");
    return `<div class="chapter">
      ${Array.isArray(label) ? `<h2 class="work-title xl ch-title"><span>${esc(label[0])}</span> <span class="st-b">${esc(label[1])}</span></h2>` : `<span class="pill">${esc(label)}</span>`}
      <p class="t-display statement">${words}</p>
      <div class="ch-row">
        <div class="ch-name"><span class="ch-no">${n}</span><b>${esc(name)}</b></div>
        <div class="ch-body">${paras.map((t) => `<p>${esc(t)}</p>`).join("")}${cta ? `<a class="btn" href="${esc(cta[1])}"${cta[1].startsWith("#allwork") ? ' data-jump="allwork"' : ""}>${esc(cta[0])}</a>` : ""}</div>
      </div>
    </div>`;
  }

  const ARCH_N = 10; // All projects shows this many until "View more"
  function row(c, n) {
    return `<a class="row${n >= ARCH_N ? " row-more" : ""}" href="#${c.slug}" data-series="${series(c)}" data-peek="${small(c.cover)}">
      <span class="no">${String(n + 1).padStart(2, "0")}</span>
      <span class="ttl xl">${esc(c.title)}</span>
      <span class="cl">${esc(c.client)}<br>${esc(c.year)}</span>
      <img class="rthumb" src="${small(c.cover)}" alt="" loading="lazy">
    </a>`;
  }

  /* Selected work: rows of two cards. Within a row both cards share one height and each keeps its visual's
     own aspect ratio (flex-grow = width / height), so nothing is cropped and reading order = DOM order. */
  function cardRows(list) {
    const card = (c) => {
      const m = IMG[c.cover], w = m ? m[0] : 1, h = m ? m[1] : 1;
      return `<a class="card" href="#${c.slug}" style="flex:${(w / h).toFixed(3)} 1 0;aspect-ratio:${w} / ${h}">
        ${pic(c.cover, "", "(max-width: 640px) 100vw, 640px")}
        <span class="card-meta"><span class="t-label">${esc(c.client)}, ${esc(c.year)}</span><b class="t-display">${esc(c.title)}</b></span>
        <span class="card-cta">View project</span></a>`;
    };
    const rows = [];
    for (let i = 0; i < list.length; i += 2) rows.push(`<div class="card-row${i >= QUICK_N ? " full-only" : ""}">${list.slice(i, i + 2).map(card).join("")}</div>`);
    return rows.join("");
  }

  function home() {
    const h = S.hero, p = S.person;
    const featured = FEATURED.map((s) => S.cases.find((c) => c.slug === s)).filter(Boolean);
    const logoN = S.brands.length;
    const MORE_N = 6;

    const html = `
    <section class="sheet stick r-hero" id="hero">
      <div class="name-bleed"><h1 class="r-name xl" aria-label="${esc(p.name)}"><span class="mask"><span class="name-in">${esc(p.name.replace(/\s+\S+$/, ""))} <span class="nm-last">${esc(p.name.split(/\s+/).pop())}</span></span></span></h1></div>
      <div class="wrap">
        <p class="r-line" aria-label="${esc(h.rotor ? "Creative lead for " + h.rotor.join(", ") : h.position)}"><span class="mask" aria-hidden="true"><span class="line-in">${h.rotor ? `Creative lead for <span class="rotor" id="rotor">${esc(h.rotor[0])}</span>` : esc(h.position)}</span></span></p>
        <p class="r-sub">${esc(h.line)}</p>
        <div class="r-actions"><a class="btn" href="#work" data-jump="work">View work</a>${p.resume ? `<a class="btn ghost" href="${esc(p.resume)}" download="Siddharth M - Resume.pdf">Download résumé</a>` : ""}<span class="badge">${esc(p.available)}</span></div>
        <div class="strip"><span class="t-label">${logoN}+ brands, including</span>
          <div class="strip-logos">${(S.logos || []).map(([n, src]) => `<img src="${src}" alt="${esc(n)}" loading="lazy" decoding="async"${/l&t|stihl/i.test(n) ? ' class="keep"' : ""}>`).join("")}</div></div>
      </div>
    </section>

    <section class="sheet stick r-work" id="work"><div class="wrap">
      <h2 class="work-title xl"><span>Selected</span> <span class="st-b">work</span></h2>
      <div class="cards">${cardRows(featured)}</div>
      <p class="quick-only q-all"><button type="button" class="btn ghost" data-openall>See all ${work.length} projects</button></p>
    </div></section>

    ${system ? `<section class="sheet alt section" id="system"><div class="wrap">
      ${chapter(1, "Systems", ["Creative", "OS"], system.insight,
        ["Ask in one sentence. The system drafts the brief, the plan, the ideas and every size, and stops for a person's approval at each step.", "Version 2 adds Meta and Google ad campaigns, where no budget is spent without a separate yes. Logos and legal lines stay locked."],
        ["See how it works", "#" + system.slug])}
      <a href="#${system.slug}">${pic(system.cover, "Creative OS home screen: a request box above three items waiting for approval", "(max-width: 640px) 100vw, 1200px", { cls: "os-shot" })}</a>
    </div></section>` : ""}

    <section class="sheet stick alt who" id="about">
      <div class="wrap">
        ${chapter(2, "Work experience", ["Who", "am I?"],
          "An architect who learned to sell buildings before they were built, and now leads the campaigns that launch them.",
          [S.about.paragraphs[0], S.about.paragraphs[1]],
          ["See the architecture", "#usquare"])}
        <div class="timeline">${S.about.timeline.map(([y, t, d]) => `<div><span class="yr">${esc(y)}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join("")}</div>
        ${(S.nominations || []).length ? `<div class="noms"><h3 class="t-label">Award nominations</h3><ul>${S.nominations.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join("")}</ul></div>` : ""}
        <div class="chips">${S.about.freelance ? `<span class="chip-hl">${esc(S.about.freelance)}</span>` : ""}${S.about.skills.map((s) => `<span class="full-only">${esc(s)}</span>`).join("")}</div>
      </div>
    </section>

    <section class="sheet section" id="archive"><div class="wrap">
      <div class="r-head" id="allwork"><h2 class="t-display">All projects</h2><p>${work.length} projects across launches, identities, brands, pitches and buildings. Open any one for the brief, the idea and what I did.</p>
        <button type="button" class="btn ghost quick-only arch-open" data-openall aria-expanded="false" aria-controls="archList">Show all ${work.length} projects</button></div>
      <div class="arch-list" id="archList">
      <div class="seg" role="group" aria-label="Filter work">
        <button type="button" data-f="all" aria-pressed="true">All</button>
        ${Object.keys(SERIES).map((k) => `<button type="button" data-f="${k}" aria-pressed="false">${SERIES[k]}</button>`).join("")}
      </div>
      <div class="rows" id="archRows">${work.map(row).join("")}</div>
      ${work.length > ARCH_N ? `<p class="rows-more"><button type="button" class="btn ghost" data-more aria-expanded="false" aria-controls="archRows">View more (${work.length - ARCH_N})</button></p>` : ""}
      </div>
    </div></section>

    <section class="sheet alt section full-only" id="more"><div class="wrap">
      <div class="r-head"><h2 class="xl">More</h2><p>Selected singles.</p></div>
      <div class="wall">${S.more.map(([src, cap], i) => `<figure${lbAttr(src, i, "more")}${i >= MORE_N ? " hidden" : ""}>${media(src, cap)}<figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div>
      ${S.more.length > MORE_N ? `<p class="more-all"><button type="button" class="btn ghost" data-moreall>See all ${S.more.length}</button></p>` : ""}
    </div></section>

    <footer class="sheet dark contact" id="contact">
      <div class="dash wrap">
        <div class="dash-title">
          <div class="ch-name"><span class="ch-no">3</span><b>Contact</b></div>
          <h2 class="split-title xl" aria-label="Let's talk"><span class="st-a" aria-hidden="true">Let's</span><span class="st-b" aria-hidden="true">Talk</span></h2>
          <div class="cta-row">
            <a class="btn cta-main" href="mailto:${esc(p.email)}?subject=${encodeURIComponent("Discussing a role")}">Get in touch</a>${p.resume ? `
            <a class="btn ghost cta-cv" href="${esc(p.resume)}" download="Siddharth M - Resume.pdf">Download résumé</a>` : ""}
          </div>
        </div>
        <div class="dash-grid">
          <div class="panel"><span class="t-label">Availability</span><p class="avail">${esc(p.available.replace(" · ", ", "))}</p><p>Associate Creative Director, Creative Lead or Senior Art Director roles.</p></div>
          <div class="panel"><span class="t-label">Reach out if…</span><ul class="ticks"><li>You're hiring a creative lead who can think and make</li><li>You have a launch that needs one big idea</li><li>You want creative automation that keeps taste human</li></ul></div>
          <div class="panel wide"><span class="t-label">Email and socials</span><ul class="links">${contactList()}</ul></div>
        </div>
      </div>
      <p class="foot wrap">${esc(p.name)}, ${esc(p.city)}.</p>
    </footer>`;
    window.__homeHTML = html; // read by the prerender step
    // First paint comes from the prerendered HTML in index.html. Reuse it only if its fingerprint matches what
    // content.js produces now; a stale prerender (content changed, prerender not re-run) is replaced.
    const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    window.__homeHash = hash(html);
    if (app.dataset.prerendered === "home" && app.dataset.hash === window.__homeHash) {
      delete app.dataset.prerendered;
    } else { delete app.dataset.prerendered; app.innerHTML = html; }

    bindGalleries(S.more);
    lazyVideos();
    bindFilter();
    bindRows();
    fitName();
    heroMotion();
    startRotor();
    scrollFx();
  }

  /* ---------- Case page ---------- */
  function caseView(c) {
    const i = S.cases.indexOf(c), next = S.cases[(i + 1) % S.cases.length];
    const spec = (label, text, cls = "") => (text ? `<div class="spec ${cls}"><h4>${label}</h4><p>${esc(text)}</p></div>` : "");
    const rest = c.images.slice(1);
    app.innerHTML = `
    <section class="sheet case-top"><div class="wrap">
      <a class="back" href="./" data-home>All work</a>
      <p class="kicker">${esc(c.client)}, ${esc(c.year)}</p>
      <h1 class="xl">${esc(c.title)}</h1>
      <p class="proj">${esc(c.project)}</p>
      ${c.role ? `<p class="case-role"><b>My role</b> ${esc(c.role)}</p>` : ""}
      ${c.status ? `<p class="case-status"><b>Status</b> ${esc(c.status)}</p>` : ""}
      ${c.result ? `<p class="case-result"><b>Result</b> ${esc(c.result)}</p>` : ""}
      <div class="tags">${c.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <figure class="case-hero" data-lb="case" data-i="0">${pic(c.images[0][0], c.images[0][1], "(max-width: 640px) 100vw, 1200px", { eager: true })}</figure>
      <div class="specs">
        ${spec("The brief", c.brief)}${spec("The insight", c.insight)}
        ${spec("The idea", c.idea, "big")}
        ${spec("How I led", c.led)}
        ${spec("What we made", c.made)}
      </div>
      <div class="gallery">${rest.map(([src, cap], k) => `<figure${lbAttr(src, k + 1, "case")}>${media(src, cap)}<figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div>
      <a class="next-case" href="#${next.slug}"><span>Next</span><strong class="xl">${esc(next.title)}</strong><span class="more">See the work</span></a>
      <div class="case-end"></div>
    </div></section>`;
    bindGalleries(c.images);
    lazyVideos();
  }

  /* ---------- Filter (segmented control) ---------- */
  function expandRows(btn) {
    const rows = document.getElementById("archRows"); if (!rows) return;
    rows.classList.add("all");
    const more = btn || app.querySelector("[data-more]");
    if (more) { more.setAttribute("aria-expanded", "true"); more.closest(".rows-more").hidden = true; }
    rows.querySelector(".row-more")?.focus({ preventScroll: true });
    Motion.refresh();
  }

  function bindFilter() {
    const seg = app.querySelector(".seg"); if (!seg) return;
    // Kinetic rows with a series filter: set the filter, then glide to the list
    app.querySelectorAll("[data-filter]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      seg.querySelector(`[data-f="${a.dataset.filter}"]`)?.click();
      Motion.scrollTo(document.getElementById("allwork"));
    }));
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]"); if (!b) return;
      seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      app.querySelectorAll(".row").forEach((t) => { t.hidden = b.dataset.f !== "all" && t.dataset.series !== b.dataset.f; });
      // A filter shows every match; "All" goes back to the first ten unless the list was expanded
      document.getElementById("archRows").classList.toggle("filtered", b.dataset.f !== "all");
      Motion.refresh();
    });
    app.querySelector("[data-more]")?.addEventListener("click", (e) => expandRows(e.currentTarget));
  }

  /* ---------- Hover preview that follows the cursor over work rows ---------- */
  const peek = document.getElementById("peek");
  let px = 0, py = 0, tx = 0, ty = 0, raf = 0;
  function loop() { px += (tx - px) * .18; py += (ty - py) * .18; peek.style.left = px + "px"; peek.style.top = py + "px"; raf = peek.classList.contains("on") ? requestAnimationFrame(loop) : 0; }
  function bindRows() {
    if (!matchMedia("(hover: hover)").matches) return;
    app.querySelectorAll("[data-peek]").forEach((r) => {
      r.addEventListener("mouseenter", (e) => { peek.src = r.dataset.peek; tx = px = e.clientX; ty = py = e.clientY; peek.classList.add("on"); if (!raf) raf = requestAnimationFrame(loop); });
      r.addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; });
      r.addEventListener("mouseleave", () => peek.classList.remove("on"));
    });
  }

  /* ---------- Name fills the exact width of the page ---------- */
  /* Full-bleed: font-size = containerWidth / textWidthAt100px * 100 (measured once, recomputed on debounced resize) */
  function fitName() {
    const el = app.querySelector(".r-name"); if (!el) return;
    const box = el.parentElement;
    const fit = () => { el.style.fontSize = "100px"; const cs = getComputedStyle(box); const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); el.style.fontSize = (100 * w / el.scrollWidth) + "px"; Motion.refresh(); };
    fit(); document.fonts && document.fonts.ready.then(fit);
    if (!fitName.bound) { fitName.bound = true; let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (app.querySelector(".r-name")) fitName(); }, 150); }); }
  }

  /* Videos get their poster and source only when they come near the screen */
  function lazyVideos() {
    const vids = app.querySelectorAll("video[data-src]");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const v = e.target; v.poster = v.dataset.poster; v.src = v.dataset.src; v.removeAttribute("data-src"); io.unobserve(v); }), { rootMargin: "600px 0px" });
    vids.forEach((v) => io.observe(v));
  }

  /* Rolling word after "Creative lead for": rolls up through the line mask every 1.6s, paused off screen and for reduced motion */
  let rotorTimer, rotorIO;
  function startRotor() {
    clearInterval(rotorTimer); rotorIO && rotorIO.disconnect();
    const el = document.getElementById("rotor"), words = S.hero.rotor || [];
    if (!el || reduced || words.length < 2) return;
    let n = 0;
    const tick = () => {
      if (!document.body.contains(el)) return clearInterval(rotorTimer);
      n = (n + 1) % words.length;
      // Out (held off-screen so the word never flashes back), swap, then in
      const out = el.animate([{ transform: "none" }, { transform: "translateY(-110%)" }], { duration: 180, easing: "cubic-bezier(.78,.01,.32,1)", fill: "forwards" });
      out.onfinish = () => {
        el.textContent = words[n];
        el.animate([{ transform: "translateY(110%)" }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" });
        out.cancel();
      };
    };
    rotorIO = new IntersectionObserver(([e]) => { clearInterval(rotorTimer); rotorTimer = e.isIntersecting ? setInterval(tick, 1600) : 0; });
    rotorIO.observe(el.closest(".r-line") || el); // watch the line, not the word: the word leaves its mask on every roll
  }

  /* Hero: a short fade only; the name is never clipped or moved */
  function heroMotion() {
    const hero = document.getElementById("hero"); if (!hero || reduced || !Motion.gsap) return;
    gsap.from([hero.querySelector(".name-in"), hero.querySelector(".line-in")], { opacity: 0, duration: .15, ease: "power1.out" });
  }

  /* ---------- Scroll-driven effects, all on ScrollTrigger (one system, driven by Lenis) ---------- */
  function scrollFx() {
    const por = document.getElementById("portrait");
    const setQ = (q) => { if (por) { por.style.setProperty("--q", q); por.parentElement.style.setProperty("--q", q); } };
    setQ(1);
    if (reduced || !Motion.gsap) return;
    // Chapter statements reveal word by word (grey to ink, so the text stays readable at every point)
    app.querySelectorAll(".statement").forEach((st) => {
      const ws = [...st.querySelectorAll(".w")];
      ScrollTrigger.create({ trigger: st, start: "top 85%", end: "bottom 45%", onUpdate: (s) => { const n = Math.round(s.progress * ws.length); ws.forEach((w, i) => w.classList.toggle("on", i < n)); } });
    });
  }

  // Dialog focus: remember what opened a viewer, keep Tab inside it while open, hand focus back on close
  let opener = null;
  const refocus = () => { if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); opener = null; };
  const trapTab = (box, e) => {
    const f = [...box.querySelectorAll("a[href], button:not([disabled])")].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  };
  /* ---------- Lightbox ---------- */
  const lb = document.getElementById("lightbox"), lbImg = lb.querySelector("img"), lbCap = lb.querySelector("figcaption");
  let lbList = [], lbI = 0;
  function show(n, step = 1) {
    lbI = (n + lbList.length) % lbList.length;
    for (let g = 0; g < lbList.length && isVid(lbList[lbI][0]); g++) lbI = (lbI + step + lbList.length) % lbList.length;
    lbImg.src = small(lbList[lbI][0], 1400); lbImg.alt = lbList[lbI][1]; lbCap.textContent = lbList[lbI][1];
  }
  function bindGalleries(list) {
    // Gallery images open with Enter or Space too, and announce themselves as buttons
    app.querySelectorAll("[data-lb]").forEach((el) => {
      el.tabIndex = 0; el.setAttribute("role", "button");
      el.setAttribute("aria-label", "Enlarge image: " + (list[+el.dataset.i]?.[1] || "project image"));
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } });
    });
    app.querySelectorAll("[data-lb]").forEach((el) => el.addEventListener("click", () => { lbList = list; show(+el.dataset.i); if (lb.hidden) { Motion.lockScroll(true); opener = el; } lb.hidden = false; lb.querySelector(".lb-close").focus(); }));
  }
  const closeLb = () => { if (!lb.hidden) { lb.hidden = true; Motion.lockScroll(false); refocus(); } };
  lb.querySelector(".lb-close").addEventListener("click", closeLb);
  lb.querySelector(".lb-prev").addEventListener("click", () => show(lbI - 1, -1));
  lb.querySelector(".lb-next").addEventListener("click", () => show(lbI + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Tab") trapTab(lb, e);
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowRight") show(lbI + 1);
    if (e.key === "ArrowLeft") show(lbI - 1, -1);
  });

  /* ---------- Music: mood pop-up 5s after the site opens, then a floating player (bottom right) ----------
     One public YouTube playlist per mood (content.js -> music). Uses the YouTube IFrame API so our own
     button can play and pause. Asked once per browser session; nothing loads from YouTube until a mood is picked. */
  (function music() {
    const ytList = (url) => { try { return new URL(url).searchParams.get("list"); } catch (e) { return null; } };
    const moods = (S.music || []).map(([m, url]) => [m, ytList(url), url]).filter(([, id]) => id);
    if (!moods.length) return;
    const ss = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
    const chips = moods.map(([m], i) => `<button type="button" data-m="${i}">${esc(m)}</button>`).join("");
    const box = document.createElement("div");
    box.className = "tunes";
    box.innerHTML = `
      <section class="mood-pop" id="moodPop" hidden role="dialog" aria-labelledby="moodTitle">
        <button type="button" class="tn-x" data-skip aria-label="No music, close">✕</button>
        <p class="tn-k">On repeat</p>
        <h2 id="moodTitle">What's your mood?</h2>
        <p class="tn-sub">Pick one and browse to the music I work to. Pause it any time.</p>
        <div class="tn-moods">${chips}</div>
        <button type="button" class="tn-skip" data-skip>No music, thanks</button>
      </section>
      <section class="dock" id="dock" hidden aria-label="Music player">
        <div class="dock-row">
          <div class="dock-vid"><div id="ytHost"><svg class="dock-note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg></div></div>
          <div class="dock-info"><span>On repeat</span><b id="dockMood">Pick a mood</b></div>
          <button type="button" class="dock-btn dock-play" aria-label="Pause music" data-toggle><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="i-play" d="M8 5v14l11-7z"/></svg></button>
          <button type="button" class="dock-btn" aria-label="Change mood" aria-expanded="false" data-more><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>
          <button type="button" class="dock-btn" aria-label="Hide player" data-hide><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button>
        </div>
        <div class="tn-moods dock-moods" hidden>${chips}<a href="" target="_blank" rel="noopener" id="ytOpen">Open in YouTube Music</a></div>
      </section>
      <button type="button" class="dock-pill" id="dockPill" hidden aria-label="Show music player"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg><span>Music</span></button>`;
    document.body.appendChild(box);
    const pop = box.querySelector("#moodPop"), dock = box.querySelector("#dock"), pill = box.querySelector("#dockPill");
    const playBtn = dock.querySelector("[data-toggle]"), more = dock.querySelector("[data-more]"), dMoods = dock.querySelector(".dock-moods");
    let yt = null, cur = -1, playing = false, apiP = null;

    const api = () => apiP || (apiP = new Promise((res) => {
      if (window.YT && YT.Player) return res();
      const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { prev && prev(); res(); };
      const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(sc);
    }));
    const setPlaying = (on) => {
      playing = on; dock.classList.toggle("on", on);
      playBtn.setAttribute("aria-label", on ? "Pause music" : "Play music");
      pill.classList.toggle("on", on);
    };
    const mark = () => box.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.m === cur));
    const show = (el, on) => { el.hidden = !on; if (on) requestAnimationFrame(() => el.classList.add("in")); else el.classList.remove("in"); };

    async function pick(i) {
      cur = i; mark(); ss.set("mood", "set");
      dock.querySelector("#dockMood").textContent = moods[i][0];
      dock.querySelector("#ytOpen").href = moods[i][2];
      show(pop, false); show(pill, false); show(dock, true);
      await api();
      if (!yt) {
        yt = new YT.Player("ytHost", {
          width: 64, height: 64, host: "https://www.youtube-nocookie.com",
          playerVars: { listType: "playlist", list: moods[i][1], autoplay: 1, playsinline: 1, controls: 0, rel: 0, disablekb: 1 },
          events: {
            onReady: (e) => { const f = e.target.getIframe(); f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); e.target.playVideo(); },
            onStateChange: (e) => setPlaying(e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING),
          },
        });
      } else { yt.loadPlaylist({ listType: "playlist", list: moods[i][1] }); }
    }
    // The button shows what the player reports (onStateChange), never a guess
    const toggle = () => { if (cur < 0) return pick(0); if (!yt || !yt.getPlayerState) return; playing ? yt.pauseVideo() : yt.playVideo(); };
    const skip = () => { show(pop, false); show(pill, true); pill.focus(); };

    box.addEventListener("click", (e) => {
      const m = e.target.closest("[data-m]");
      if (m) { pick(+m.dataset.m); dMoods.hidden = true; more.setAttribute("aria-expanded", "false"); return; }
      if (e.target.closest("[data-skip]")) return skip();
      if (e.target.closest("[data-toggle]")) return toggle();
      if (e.target.closest("[data-more]")) { const o = dMoods.hidden; dMoods.hidden = !o; more.setAttribute("aria-expanded", String(o)); return; }
      if (e.target.closest("[data-hide]")) { show(dock, false); show(pill, true); pill.focus(); return; }
      if (e.target.closest("#dockPill")) { show(pill, false); show(dock, true); (cur < 0 ? dMoods.querySelector("[data-m]") : playBtn).focus(); }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) skip(); });

    // The player starts open with its moods showing; nothing plays until a mood (or play) is chosen.
    // The chevron folds it into the small Music button.
    dMoods.hidden = false; more.setAttribute("aria-expanded", "true");
    show(dock, true);
    // Phones: the open player folds back into the button as soon as the page scrolls, so it never covers content
    const narrow = matchMedia("(max-width: 640px)");
    let sy = scrollY;
    addEventListener("scroll", () => { if (narrow.matches && Math.abs(scrollY - sy) > 40 && (!dock.hidden || !pop.hidden)) { show(dock, false); show(pop, false); show(pill, true); } sy = scrollY; }, { passive: true });
  })();

  /* ---------- Routing ---------- */
  let prevCase = null; // case we just left, so Back lands on its card
  let routed = false; // first render vs. later navigation (focus moves to the new page only on navigation)
  function route(jumpTo) {
    const slug = location.hash.slice(1);
    const c = S.cases.find((x) => x.slug === slug);
    if (!c && slug && !jumpTo) jumpTo = slug; // shared section links like #contact land on that section
    closeLb(); peek.classList.remove("on");
    Motion.reset();
    if (c) { caseView(c); Motion.top(); document.title = `${c.title} · ${S.person.name}`; if (routed) focusTarget(app.querySelector(".case-top h1")); }
    else { home(); document.title = `${S.person.name} Portfolio`; Motion.top(); }
    const from = !c && prevCase && app.querySelector(`a[href="#${prevCase}"]`); prevCase = c ? c.slug : null;
    requestAnimationFrame(() => {
      Motion.refresh();
      const t = jumpTo && document.getElementById(jumpTo);
      if (t) Motion.scrollTo(t, { immediate: true });
      else if (from && from.offsetParent) { Motion.scrollTo(from, { immediate: true, offset: -120 }); from.focus({ preventScroll: true }); }
      document.dispatchEvent(new CustomEvent("routed"));
      document.documentElement.classList.remove("deep");
      routed = true;
    });
  }
  document.addEventListener("click", (e) => {
    const openAll = e.target.closest("[data-openall]");
    if (openAll) {
      const arch = document.getElementById("archive"); arch.classList.add("open"); expandRows();
      app.querySelectorAll("[data-openall]").forEach((b) => b.setAttribute("aria-expanded", "true"));
      requestAnimationFrame(() => { Motion.refresh(); const t = document.getElementById("allwork"); Motion.scrollTo(t); focusTarget(t); });
      return;
    }
    const fullTo = e.target.closest("[data-fullto]");
    if (fullTo) { setPace("full"); requestAnimationFrame(() => { Motion.refresh(); const t = document.getElementById(fullTo.dataset.fullto); Motion.scrollTo(t); focusTarget(t); }); return; }
    const moreAll = e.target.closest("[data-moreall]");
    if (moreAll) { app.querySelectorAll(".wall figure[hidden]").forEach((f) => (f.hidden = false)); lazyVideos(); moreAll.parentElement.remove(); Motion.refresh(); return; }
    if (e.target.closest("[data-skipmain]")) { e.preventDefault(); focusTarget(app); return; }
    const home = e.target.closest("[data-home]"), jump = e.target.closest("[data-jump]");
    if (!home && !jump) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let new-tab clicks follow the real link
    e.preventDefault();
    const id = jump && jump.dataset.jump;
    if (location.hash) { history.pushState(null, "", location.pathname); lastHash = ""; route(id); }
    else if (id) { const t = document.getElementById(id); Motion.scrollTo(t); focusTarget(t); }
    else Motion.scrollTo(0);
  });
  // Keyboard users follow the jump: focus lands on the section, not back at the menu
  function focusTarget(t) {
    if (!t) return;
    if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
    t.focus({ preventScroll: t !== app });
  }
  /* Page transition: a quick fade (150ms out, 200ms in); content is never covered */
  let lastHash = location.hash, wiping = false;
  function navigate() {
    if (location.hash === lastHash) return; lastHash = location.hash;
    const isCase = S.cases.some((c) => "#" + c.slug === location.hash);
    if (reduced || !Motion.gsap || wiping || !(isCase || app.querySelector(".case-top"))) return route();
    wiping = true;
    gsap.to(app, { opacity: 0, duration: .15, ease: "power1.out", onComplete: () => {
      route(); wiping = false;
      gsap.to(app, { opacity: 1, duration: .2, ease: "power1.out" });
    } });
  }
  window.addEventListener("hashchange", navigate);
  window.addEventListener("popstate", navigate);

  route();
})();
