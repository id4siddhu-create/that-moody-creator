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
  const SERIES = { A: "Real estate", B: "Identity", C: "Freelance", D: "Architecture" };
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
  /* Smallest modern variant of an image, for places that need a plain URL (hover preview, story viewer) */
  const small = (src, w = 800) => { const m = IMG[src]; return m && m[2].includes(w) ? variant(src, w, "webp") : (m && m[2].length ? variant(src, m[2][m[2].length - 1], "webp") : src); };

  const isVid = (src) => /\.mp4$/i.test(src);
  const media = (src, alt) => isVid(src)
    ? `<video data-src="${src}" data-poster="${src.replace(/\.mp4$/i, ".jpg")}" controls playsinline preload="none" width="720" height="1280" aria-label="${esc(alt)}"></video>`
    : pic(src, alt, "(max-width: 640px) 100vw, 50vw");
  const lbAttr = (src, i, group) => (isVid(src) ? "" : ` data-lb="${group}" data-i="${i}"`);

  /* ---------- Pace (full / quick) ---------- */
  const paceBtn = document.getElementById("paceToggle");
  function setPace(p) {
    store.set("pace", p);
    document.body.classList.toggle("quick", p === "quick");
    paceBtn.setAttribute("aria-pressed", p === "quick");
    paceBtn.textContent = p === "quick" ? "Quick look: on" : "Quick look";
  }
  paceBtn.addEventListener("click", () => setPace(document.body.classList.contains("quick") ? "full" : "quick"));
  setPace(store.get("pace") || "full");

  /* ---------- Visitor ---------- */
  const visitor = () => ({ name: store.get("vName"), company: store.get("vCompany") });
  function hello() {
    const v = visitor();
    if (!v.name) return "";
    return `Hi <b>${esc(v.name)}</b>${v.company ? ` from ${esc(v.company)}` : ""}, thanks for stopping by. <button type="button" data-forget>Not you?</button>`;
  }

  /* ---------- Intro ---------- */
  const intro = document.getElementById("intro");
  const stepPace = intro.querySelector('[data-step="pace"]'), stepName = intro.querySelector('[data-step="name"]');
  function closeIntro() {
    store.set("introSeen", "1");
    // Unlock immediately so the very first wheel flick scrolls; the fade-out is purely visual
    if (!intro.hidden) Motion.lockScroll(false);
    document.documentElement.classList.remove("intro-on");
    route();
    if (reduced) { intro.hidden = true; return; }
    intro.classList.add("out");
    setTimeout(() => { intro.hidden = true; intro.classList.remove("out"); }, 600);
  }
  function openIntro() {
    stepPace.hidden = false; stepName.hidden = true;
    if (intro.hidden) Motion.lockScroll(true);
    intro.hidden = false;
    stepPace.querySelector("button").focus();
  }
  stepPace.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pace]"); if (!b) return;
    setPace(b.dataset.pace);
    stepPace.hidden = true; stepName.hidden = false; stepName.querySelector("input").focus();
  });
  stepName.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(stepName), n = String(f.get("name") || "").trim(), c = String(f.get("company") || "").trim();
    store.set("vName", n || null); store.set("vCompany", n && c ? c : null);
    closeIntro();
  });
  stepName.querySelector("[data-skip]").addEventListener("click", closeIntro);

  /* ---------- Home ---------- */
  function contactList() {
    const p = S.person, rows = [];
    if (p.email) rows.push(`<li><a href="mailto:${esc(p.email)}">Email me</a></li>`);
    if (p.linkedin) rows.push(`<li><a href="${esc(p.linkedin)}" target="_blank" rel="noopener">LinkedIn</a></li>`);
    if (p.phone) rows.push(`<li><a href="tel:${esc(p.phone.replace(/\s/g, ""))}">${esc(p.phone)}</a></li>`);
    if (p.behance) rows.push(`<li><a href="${esc(p.behance)}" target="_blank" rel="noopener">Behance</a></li>`);
    return rows.join("");
  }

  /* Split title: first half (ink) from the left, second half (accent) from the right; optional layer between them */
  function splitTitle(a, b, between, id) {
    return `<div class="split-stage" id="${id}">
      <h2 class="split-title xl" aria-label="${esc(a)} ${esc(b)}"><span class="st-a" aria-hidden="true">${esc(a)}</span><span class="st-b" aria-hidden="true">${esc(b)}</span></h2>
      ${between}
    </div>`;
  }

  /* Chapter: pill label, a statement that reveals word by word, then a numbered row with two paragraphs and a CTA */
  function chapter(n, name, label, statement, paras, cta) {
    const words = esc(statement).split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(" ");
    return `<div class="chapter">
      <span class="pill">${esc(label)}</span>
      <p class="t-display statement">${words}</p>
      <div class="ch-row">
        <div class="ch-name"><span class="ch-no">${n}</span><b>${esc(name)}</b></div>
        <div class="ch-body">${paras.map((t) => `<p>${esc(t)}</p>`).join("")}${cta ? `<a class="btn" href="${esc(cta[1])}"${cta[1].startsWith("#allwork") ? ' data-jump="allwork"' : ""}>${esc(cta[0])}</a>` : ""}</div>
      </div>
    </div>`;
  }

  function row(c) {
    const feat = ["sky-habitat", "elysium", "lt-realty", "ncc-urban-retreat", "edition", "chantero", "constellation", "usquare"].includes(c.slug);
    return `<a class="row${feat ? " featured" : ""}" href="#${c.slug}" data-series="${series(c)}" data-peek="${small(c.cover)}">
      <span class="no">${c.sheet}</span>
      <span class="ttl xl">${esc(c.title)}</span>
      <span class="cl">${esc(c.client)}<br>${esc(c.year)}</span>
      <img class="rthumb" src="${small(c.cover)}" alt="" loading="lazy">
    </a>`;
  }

  /* YouTube Music: one public playlist per mood; the player loads only when asked */
  const ytList = (url) => { try { return new URL(url).searchParams.get("list"); } catch (e) { return null; } };
  function musicSection() {
    const list = (S.music || []).filter(([, url]) => url && /(music\.)?youtube\.com/.test(url) && ytList(url));
    if (!list.length) return "";
    return `<section class="sheet dark section full-only" id="music"><div class="wrap">
      <div class="r-head light"><h2 class="xl">On repeat</h2><p>What's playing while I work. Pick a mood.</p></div>
      <div class="moods">${list.map(([m, url], i) => `<button type="button" data-mood="${esc(url)}" aria-pressed="${i === 0}">${esc(m)}</button>`).join("")}</div>
      <div class="player" id="player"><button type="button" class="btn" data-play>Play “${esc(list[0][0])}”</button><a class="more" id="ytOpen" href="${esc(list[0][1])}" target="_blank" rel="noopener">Open in YouTube Music</a></div>
    </div></section>`;
  }

  function home() {
    const h = S.hero, p = S.person, f = S.feature && S.cases.find((c) => c.slug === S.feature.slug);
    const story = work.filter((c) => c.images.length >= 4);
    const floats = [["sky-habitat", 1], ["elysium", 0], ["chantero", 1], ["ncc-urban-retreat", 3], ["constellation", 0], ["edition", 4], ["usquare", 0], ["cove-lane", 0]]
      .map(([s, k]) => { const c = S.cases.find((x) => x.slug === s); return c && c.images[k] ? c.images[k][0] : null; }).filter(Boolean);
    const POS = [[4, 12, 22, .35], [72, 8, 20, .6], [10, 62, 18, .8], [78, 58, 19, .45], [40, 2, 16, 1.0], [30, 78, 17, .55], [58, 82, 15, .9], [88, 34, 13, .7]];

    const name = [...p.name.toUpperCase()].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("");
    const cutout = p.photo && /\.(webp|png)$/i.test(p.photo);
    // Hero projects shown as stacked cards in Full; the rest live in the index rows
    const FEATURED = ["sky-habitat", "elysium", "lt-realty", "ncc-urban-retreat", "edition", "chantero", "constellation", "usquare"];
    const featured = FEATURED.map((s) => S.cases.find((c) => c.slug === s)).filter(Boolean);
    // Kinetic index: word, filter series (or case slug), two images for the hover loop
    const img = (slug, k) => { const c = S.cases.find((x) => x.slug === slug); return c && c.images[k] ? c.images[k][0] : ""; };
    const kin = [
      ["Launches", "A", img("sky-habitat", 1), img("ncc-urban-retreat", 0)],
      ["Identities", "B", img("bio-valley", 1), img("kuber", 1)],
      ["Brands", "C", img("chantero", 1), img("cove-lane", 0)],
      ["Buildings", "D", img("usquare", 0), img("thesis", 1)],
      ["Systems", "#creative-os", img("creative-os", 0), img("creative-os", 1)],
    ];
    const arch = [["Usquare", "#usquare", img("usquare", 0), img("usquare", 8)], ["Thesis", "#thesis", img("thesis", 1), img("thesis", 3)]];
    const kRow = ([w, target, a, b], i) => `<a class="k-row${i % 2 ? " right" : ""}" href="${target.startsWith("#") ? target : "#allwork"}"${target.startsWith("#") ? "" : ` data-filter="${target}"`}>
        <span class="k-word xl">${esc(w)}</span><span class="k-thumb">${pic(a, "", "132px")}${pic(b, "", "132px")}</span></a>`;
    const logoN = S.brands.length;

    const html = `
    <section class="sheet stick r-hero" id="hero">
      <div class="wrap"><p class="hello" id="hello">${hello()}</p></div>
      <div class="name-bleed"><h1 class="r-name xl" aria-label="${esc(p.name)}"><span class="mask"><span class="name-in">${esc(p.name)}</span></span></h1></div>
      <div class="wrap">
        <p class="r-line"><span class="mask"><span class="line-in">Creative lead for <span class="rotor" id="rotor">${esc(h.rotor[0])}</span></span></span></p>
        <div class="r-cols">${h.columns.map(([t, d]) => `<div><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join("")}</div>
        <div class="r-foot"><p>${esc(h.line)}</p><span class="badge">${esc(p.available)}</span></div>
      </div>
    </section>

    <section class="sheet stick r-work" id="work">
      ${splitTitle("Selected", "Work", "", "workStage")}
      <div class="wrap">
      <div class="cards full-only">${featured.map((c) => `<a class="card" href="#${c.slug}">
        ${pic(c.cover, "", "(max-width: 640px) 100vw, 1200px")}
        <span class="card-meta"><span class="t-label">${esc(c.client)}, ${esc(c.year)}</span><b class="t-display">${esc(c.title)}</b></span>
        <span class="card-cta">View project</span></a>`).join("")}</div>
      ${chapter(1, "Work", "Projects I've led",
        `${work.length} projects across launches, identities, brands and buildings. Every idea and strategy here is mine.`,
        ["Real estate launches for L&T Realty, Urbanrise, Sumadhura and more, from teaser to OOH to performance.", "Freelance work for D2C, fashion, furniture and event brands, plus identity systems and my architecture practice."],
        ["Quick look at all work", "#allwork"])}
      <div class="r-head" id="allwork"><h3 class="t-display"><span class="full-only">More projects</span><span class="quick-only">All work</span></h3><p>Open any project for the brief, the idea and the work.</p></div>
      <div class="seg" role="group" aria-label="Filter work">
        <button type="button" data-f="all" aria-pressed="true">All</button>
        ${Object.keys(SERIES).map((k) => `<button type="button" data-f="${k}" aria-pressed="false">${SERIES[k]}</button>`).join("")}
      </div>
      <div class="rows">${work.map(row).join("")}</div>
    </div></section>

    <section class="sheet stick alt who" id="about">
      ${splitTitle("Who", "Am I?", p.photo ? `<div class="portrait" id="portrait"><img src="${p.photo}" alt="Portrait of ${esc(p.name)}" width="786" height="1106" loading="lazy" decoding="async"></div>` : "", "whoStage")}
      <div class="wrap">
        ${chapter(2, "Practice", "Who's behind the work?",
          "An architect who learned to sell buildings before they were built, and now leads the campaigns that launch them.",
          [S.about.paragraphs[0], S.about.paragraphs[1]],
          ["See the architecture", "#usquare"])}
        <div class="timeline">${S.about.timeline.map(([y, t, d]) => `<div><span class="yr">${esc(y)}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join("")}</div>
        <div class="chips">${S.about.skills.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
      </div>
    </section>

    <section class="sheet collage full-only" id="collage"><div class="collage-stick">
      ${floats.map((src, i) => { const [x, y, w, d] = POS[i % POS.length]; return `<div class="float" data-depth="${d}" style="left:${x}%;top:${y}%;width:${w}vw;aspect-ratio:4/5">${pic(src, "", "22vw")}</div>`; }).join("")}
      <h2><span>Concept.</span><span>Craft.</span><span>Launch.</span></h2>
    </div></section>

    <section class="sheet stick dark section full-only" id="make"><div class="wrap">
      <div class="r-head light"><h2 class="t-display">What I make</h2><p>Five kinds of work, one way of thinking. Pick one to filter the work.</p></div>
      <div class="kinetic">${kin.map(kRow).join("")}</div>
      <p class="k-sub t-label">Architecture</p>
      <div class="kinetic">${arch.map((r, i) => kRow(r, i + 1)).join("")}</div>
    </div></section>

    ${f ? `<section class="zoom full-only" id="zoom"><div class="zoom-clip">${pic(S.feature.image, f.title + ", " + f.client, "100vw")}</div>
      <a class="zoom-cap" href="#${f.slug}"><span class="t-label">${esc(f.client)}, ${esc(f.year)}</span><b class="t-display">${esc(f.title)}</b></a></section>` : ""}

    <section class="sheet dark section stories full-only" id="stories"><div class="wrap">
      <div class="r-head light"><h2 class="xl">Stories</h2><p>Every campaign, told in a few taps.</p></div>
      <div class="rings">${story.map((c) => `<button type="button" class="ring" data-story="${c.slug}"><i><img src="${small(c.cover)}" alt="" loading="lazy" decoding="async" width="96" height="96"></i><span>${esc(c.client.split(/ [·×] /)[0])}</span></button>`).join("")}</div>
    </div></section>

    ${system ? `<section class="sheet alt section" id="system"><div class="wrap">
      ${chapter(3, "Systems", "Creative OS", system.insight,
        ["A brief becomes a structured campaign brain, AI proposes routes, and nothing is produced until a person approves one.", "Brand, legal and RERA layers stay locked, so teams spend less time resizing and more time thinking."],
        ["See how it works", "#" + system.slug])}
      <a href="#${system.slug}">${pic(system.cover, "Creative OS layered editor", "(max-width: 640px) 100vw, 1200px", { cls: "os-shot" })}</a>
      <p class="os-more"><a class="more" href="#${system.slug}">See how it works</a></p>
    </div></section>` : ""}

    <section class="sheet section" id="brands"><div class="wrap">
      <div class="bignum"><b class="xl">${logoN}+</b><p>Brands I've designed for, from India's biggest developers to D2C labels and my own architecture practice.</p></div>
      <div class="logos">${(S.logos || []).map(([n, src]) => `<div class="logo"><img src="${src}" alt="${esc(n)}" loading="lazy"${/l&t|stihl/i.test(n) ? ' class="keep"' : ""}></div>`).join("")}</div>
      <p class="also">Also: ${S.brands.filter((b) => !(S.logos || []).some(([n]) => b.toLowerCase().includes(n.toLowerCase().split(" ")[0]))).map(esc).join(", ")}.</p>
    </div></section>

    ${musicSection()}

    <section class="sheet alt section" id="more"><div class="wrap">
      <div class="r-head"><h2 class="xl">More</h2><p>Selected singles.</p></div>
      <div class="wall">${S.more.map(([src, cap], i) => `<figure${lbAttr(src, i, "more")}>${media(src, cap)}<figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div>
    </div></section>

    <footer class="sheet dark contact" id="contact">
      <div class="dash wrap">
        <div class="dash-title">
          <div class="ch-name"><span class="ch-no">4</span><b>Contact</b></div>
          <h2 class="split-title xl" aria-label="Let's talk"><span class="st-a" aria-hidden="true">Let's</span><span class="st-b" aria-hidden="true">Talk</span></h2>
          <a class="btn cta-main" href="mailto:${esc(p.email)}?subject=${encodeURIComponent("Let's start a project")}">Start a project</a>
        </div>
        <div class="dash-grid">
          <div class="panel"><span class="t-label">Availability</span><p class="avail">${esc(p.available.replace(" · ", ", "))}</p><p>Associate Creative Director or Creative Lead roles.</p></div>
          <div class="panel"><span class="t-label">Reach out if…</span><ul class="ticks"><li>You're hiring a creative lead who can think and make</li><li>You have a launch that needs one big idea</li><li>You want creative automation that keeps taste human</li></ul></div>
          <div class="panel"><span class="t-label">Email and socials</span><ul class="links">${contactList()}</ul></div>
          <div class="panel"><span class="t-label">Explored</span><p class="explored"><b class="xl" id="exploredPct">0%</b></p><p id="exploredNote">Scroll the whole site to unlock a hidden theme.</p><button type="button" class="btn ghost" id="themeToggle" hidden>Try the Blueprint theme</button></div>
        </div>
      </div>
      <p class="foot wrap">${esc(p.name)}, ${esc(p.city)}. <button type="button" data-reintro>Change how you browse</button></p>
    </footer>`;
    window.__homeHTML = html; // read by the prerender step
    // First paint comes from the prerendered HTML in index.html. Reuse it only if its fingerprint matches what
    // content.js produces now; a stale prerender (content changed, prerender not re-run) is replaced.
    const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    window.__homeHash = hash(html);
    if (app.dataset.prerendered === "home" && app.dataset.hash === window.__homeHash) {
      delete app.dataset.prerendered; const hl = document.getElementById("hello"); if (hl) hl.innerHTML = hello();
    } else { delete app.dataset.prerendered; app.innerHTML = html; }

    bindGalleries(S.more);
    lazyVideos();
    bindFilter();
    bindStories();
    bindRows();
    bindMusic();
    startRotor();
    fitName();
    explored();
    sheetStack();
    heroMotion();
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
      <div class="tags">${c.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <figure class="case-hero" data-lb="case" data-i="0">${pic(c.images[0][0], c.images[0][1], "(max-width: 640px) 100vw, 1200px", { eager: true })}</figure>
      <div class="specs">
        ${spec("The brief", c.brief)}${spec("The insight", c.insight)}
        ${spec("The idea", c.idea, "big")}
        ${spec("My role", c.role)}${spec("What we made", c.made)}
        ${spec("Result", c.result, "result")}
      </div>
      <div class="gallery">${rest.map(([src, cap], k) => `<figure${lbAttr(src, k + 1, "case")}>${media(src, cap)}<figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div>
      <a class="next-case" href="#${next.slug}"><span>Next</span><strong class="xl">${esc(next.title)}</strong><span class="more">See the work</span></a>
      <div class="case-end"></div>
    </div></section>`;
    bindGalleries(c.images);
    // Title lines rise from their masks once the wipe has lifted
    if (!reduced && Motion.gsap && window.SplitText) {
      const h1 = app.querySelector(".case-top h1");
      const split = SplitText.create(h1, { type: "lines", mask: "lines", aria: "none" });
      gsap.from(split.lines, { yPercent: 110, duration: .9, ease: "expo.out", stagger: .08, delay: wiping ? .75 : .1 });
    }
  }

  /* ---------- Filter (segmented control) ---------- */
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
    });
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

  /* ---------- Explored %: sections seen (IntersectionObserver), remembered per visitor; 100% unlocks Blueprint ---------- */
  function setTheme(t) { t ? document.documentElement.setAttribute("data-theme", t) : document.documentElement.removeAttribute("data-theme"); store.set("theme", t || null); }
  if (store.get("theme")) setTheme(store.get("theme"));
  let seenIO;
  function explored() {
    seenIO && seenIO.disconnect();
    const pct = document.getElementById("exploredPct"); if (!pct) return;
    let seen; try { seen = new Set(JSON.parse(store.get("seen") || "[]")); } catch (e) { seen = new Set(); }
    const sections = [...app.querySelectorAll(".sheet[id], .zoom[id]")].filter((s) => s.offsetParent !== null || getComputedStyle(s).display !== "none");
    const ids = sections.map((s) => s.id);
    const btn = document.getElementById("themeToggle"), note = document.getElementById("exploredNote");
    const render = () => {
      const n = ids.filter((id) => seen.has(id)).length, v = Math.round((n / ids.length) * 100);
      pct.textContent = v + "%";
      const done = v >= 100 || store.get("theme");
      btn.hidden = !done;
      note.textContent = done ? "You've seen everything. Here's a reward." : "Scroll the whole site to unlock a hidden theme.";
      btn.textContent = document.documentElement.getAttribute("data-theme") === "blueprint" ? "Back to the original theme" : "Try the Blueprint theme";
    };
    // Seen = a quarter of the section, or 40% of the screen filled by it (tall sections can't show 25% at once)
    seenIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting && e.intersectionRect.height >= Math.min(e.boundingClientRect.height * 0.25, innerHeight * 0.4)) {
        if (!seen.has(e.target.id)) { seen.add(e.target.id); store.set("seen", JSON.stringify([...seen])); render(); }
      }
    }), { threshold: [0, 0.02, 0.05, 0.1, 0.15, 0.25, 0.5] });
    sections.forEach((s) => seenIO.observe(s));
    btn.onclick = () => { setTheme(document.documentElement.getAttribute("data-theme") === "blueprint" ? null : "blueprint"); render(); };
    render();
  }

  /* Hero: name + line rise from their masks after the loader; name drifts at 0.85x on scroll */
  function heroMotion() {
    const hero = document.getElementById("hero"); if (!hero || reduced || !Motion.gsap) return;
    const delay = document.querySelector(".loader") ? 1.1 : 0.1;
    gsap.from(hero.querySelector(".name-in"), { yPercent: 110, duration: .9, ease: "expo.out", delay });
    gsap.from(hero.querySelector(".line-in"), { yPercent: 110, duration: .9, ease: "expo.out", delay: delay + .2 });
    gsap.to(hero.querySelector(".r-name"), { yPercent: 15, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
  }

  /* ---------- Rotating word: crossfade + 12px rise every 2.4s, paused while the hero is off screen ---------- */
  let rotorTimer, rotorIO;
  function startRotor() {
    clearInterval(rotorTimer); rotorIO && rotorIO.disconnect();
    const el = document.getElementById("rotor"), words = S.hero.rotor || [];
    if (!el || reduced || words.length < 2) return;
    let n = 0;
    const tick = () => {
      if (!document.body.contains(el)) return clearInterval(rotorTimer);
      n = (n + 1) % words.length;
      // Slides through its line mask (no opacity dip, so contrast never drops)
      el.animate([{ transform: "none" }, { transform: "translateY(-110%)" }], { duration: 260, easing: "cubic-bezier(.78,.01,.32,1)" }).onfinish = () => {
        el.textContent = words[n];
        el.animate([{ transform: "translateY(110%)" }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(.16,1,.3,1)" });
      };
    };
    rotorIO = new IntersectionObserver(([e]) => { clearInterval(rotorTimer); if (e.isIntersecting) rotorTimer = setInterval(tick, 2400); });
    rotorIO.observe(el);
  }

  /* ---------- Sheet stack: sticky sheets; the one being covered scales to .94 and dims over the last 30% ---------- */
  function sheetStack() {
    const sheets = [...app.querySelectorAll(".sheet")];
    const place = () => sheets.forEach((s) => { if (s.classList.contains("stick")) s.style.top = Math.min(0, innerHeight - s.offsetHeight) + "px"; });
    place();
    if (!sheetStack.bound) {
      sheetStack.bound = true;
      addEventListener("resize", () => sheetStack.place && sheetStack.place());
      if (Motion.gsap) ScrollTrigger.addEventListener("refresh", () => sheetStack.place && sheetStack.place());
    }
    sheetStack.place = place;
    if (reduced || !Motion.gsap || matchMedia("(max-width: 640px)").matches) return;
    sheets.forEach((s, i) => {
      const next = sheets[i + 1];
      if (!next || !s.classList.contains("stick")) return;
      gsap.fromTo(s, { scale: 1, "--dim": 0 }, { scale: .94, "--dim": .4, ease: "none", immediateRender: false,
        scrollTrigger: { trigger: next, start: "top bottom", end: () => "top " + Math.max(0, innerHeight * 0.3) + "px", scrub: true, invalidateOnRefresh: true } });
    });
  }

  /* ---------- Music (YouTube Music playlist, loaded on demand) ---------- */
  function bindMusic() {
    const sec = document.getElementById("music"); if (!sec) return;
    const player = sec.querySelector("#player");
    let url = sec.querySelector("[data-mood]").dataset.mood, live = false;
    const embed = (u) => `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(ytList(u))}&autoplay=1&rel=0`;
    const load = () => { live = true; player.innerHTML = `<div class="yt-frame"><iframe title="YouTube Music playlist" src="${embed(url)}" width="100%" height="100%" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><a class="more" href="${esc(url)}" target="_blank" rel="noopener">Open in YouTube Music</a>`; };
    sec.addEventListener("click", (e) => {
      const m = e.target.closest("[data-mood]");
      if (m) {
        sec.querySelectorAll("[data-mood]").forEach((x) => x.setAttribute("aria-pressed", x === m));
        url = m.dataset.mood;
        if (live) load(); else { player.querySelector("[data-play]").textContent = `Play “${m.textContent}”`; const o = player.querySelector("#ytOpen"); if (o) o.href = url; }
      }
      if (e.target.closest("[data-play]")) load();
    });
  }

  /* ---------- Scroll-driven effects, all on ScrollTrigger (one system, driven by Lenis) ---------- */
  function scrollFx() {
    const col = document.getElementById("collage"), por = document.getElementById("portrait");
    const lines = col ? [...col.querySelectorAll("h2 span")] : [];
    const setQ = (q) => { if (por) { por.style.setProperty("--q", q); por.parentElement.style.setProperty("--q", q); } };
    if (reduced || !Motion.gsap) { lines.forEach((l) => l.classList.add("on")); setQ(1); return; }
    if (col) {
      col.querySelectorAll(".float").forEach((el) => {
        const d = +el.dataset.depth;
        gsap.fromTo(el, { yPercent: 60 * d * 5, rotate: -3 * d }, { yPercent: -60 * d * 5, rotate: 3 * d, ease: "none", scrollTrigger: { trigger: col, start: "top top", end: "bottom bottom", scrub: true } });
      });
      ScrollTrigger.create({ trigger: col, start: "top top", end: "bottom bottom", onUpdate: (s) => lines.forEach((l, i) => l.classList.toggle("on", s.progress > (i + 0.5) / (lines.length + 1))) });
    }
    // Split titles: pinned for one viewport on desktop; halves scrub in from opposite sides, portrait settles between
    const desktop = matchMedia("(min-width: 641px)").matches;
    app.querySelectorAll(".split-stage").forEach((stage) => {
      const a = stage.querySelector(".st-a"), b = stage.querySelector(".st-b"), mid = stage.querySelector(".portrait");
      if (desktop) {
        const tl = gsap.timeline({ scrollTrigger: { trigger: stage, start: "top top", end: "+=100%", pin: true, scrub: true, anticipatePin: 1 } });
        tl.fromTo(a, { xPercent: -30 }, { xPercent: 0, ease: "none" }, 0).fromTo(b, { xPercent: 30 }, { xPercent: 0, ease: "none" }, 0);
        if (mid) tl.fromTo(mid, { "--q": 0 }, { "--q": 1, ease: "none" }, 0);
      } else {
        gsap.from([a, b], { yPercent: 40, opacity: 0, duration: .8, ease: "expo.out", stagger: .06, scrollTrigger: { trigger: stage, start: "top 80%" } });
        setQ(1);
      }
    });
    // Kinetic rows: each word slides in 8% from its own side as the row crosses 80% of the viewport
    app.querySelectorAll(".k-row").forEach((r) => {
      gsap.from(r.querySelector(".k-word"), { xPercent: r.classList.contains("right") ? 8 : -8, opacity: 0, duration: .8, ease: "expo.out", scrollTrigger: { trigger: r, start: "top 80%" } });
    });
    // Zoom-to-card: pinned full-bleed visual clips down to a rounded card while the image counter-scales
    const zoom = document.getElementById("zoom");
    if (zoom) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: zoom, start: "top top", end: "+=120%", pin: true, scrub: true, anticipatePin: 1 } });
      tl.fromTo(zoom.querySelector(".zoom-clip"), { clipPath: "inset(0% 0% 0% 0% round 0px)" }, { clipPath: desktop ? "inset(12% 18% 12% 18% round 28px)" : "inset(10% 6% 10% 6% round 20px)", ease: "none" }, 0)
        .fromTo(zoom.querySelector(".zoom-clip img"), { scale: 1.15 }, { scale: 1, ease: "none" }, 0)
        .fromTo(zoom.querySelector(".zoom-cap"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, ease: "none" }, .6);
    }
    // Project cards: sticky; each arriving card pushes the previous one down to .95
    const cards = [...app.querySelectorAll(".card")];
    cards.forEach((card, i) => {
      const next = cards[i + 1]; if (!next) return;
      gsap.fromTo(card, { scale: 1 }, { scale: .95, ease: "none", immediateRender: false, scrollTrigger: { trigger: next, start: "top bottom", end: "top 76px", scrub: true } });
    });
    // Chapter statements reveal word by word, scrubbed
    // (grey → ink per word, so the text stays readable at every point of the reveal)
    app.querySelectorAll(".statement").forEach((st) => {
      const ws = [...st.querySelectorAll(".w")];
      ScrollTrigger.create({ trigger: st, start: "top 85%", end: "bottom 45%", onUpdate: (s) => { const n = Math.round(s.progress * ws.length); ws.forEach((w, i) => w.classList.toggle("on", i < n)); } });
    });
  }

  /* ---------- Story viewer ---------- */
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
  const st = document.getElementById("story"), stImg = st.querySelector(".story-img"), stBars = st.querySelector(".story-bars"), stCap = st.querySelector(".story-cap");
  let sCase = null, sI = 0, sTimer = 0, sList = [];
  const DUR = 4500;
  function storyShow(n) {
    clearTimeout(sTimer);
    if (n < 0) n = 0;
    if (n >= sCase.images.length) { const k = sList.indexOf(sCase); return k < sList.length - 1 ? storyOpen(sList[k + 1]) : storyClose(); }
    sI = n;
    stImg.src = small(sCase.images[n][0], 1400); stImg.alt = sCase.images[n][1]; stCap.textContent = sCase.images[n][1];
    stImg.style.animation = "none"; void stImg.offsetWidth; stImg.style.animation = "";
    [...stBars.children].forEach((b, i) => { b.className = i < n ? "done" : i === n ? "" : ""; });
    void stBars.offsetWidth; stBars.children[n].className = "run";
    if (!reduced) sTimer = setTimeout(() => storyShow(sI + 1), DUR);
  }
  function storyOpen(c) {
    sCase = c;
    st.querySelector(".story-head img").src = c.cover;
    st.querySelector(".story-head b").textContent = c.client;
    st.querySelector(".story-head span").textContent = c.title;
    st.querySelector(".story-open").href = "#" + c.slug;
    stBars.innerHTML = c.images.map(() => "<span><i></i></span>").join("");
    stBars.style.setProperty("--dur", DUR + "ms");
    if (st.hidden) { Motion.lockScroll(true); opener = document.activeElement; }
    st.hidden = false;
    st.querySelector(".story-close").focus();
    storyShow(0);
  }
  function storyClose() { clearTimeout(sTimer); if (!st.hidden) { st.hidden = true; Motion.lockScroll(false); refocus(); } }
  function bindStories() {
    sList = work.filter((c) => c.images.length >= 4);
    app.querySelectorAll("[data-story]").forEach((b) => b.addEventListener("click", () => storyOpen(S.cases.find((c) => c.slug === b.dataset.story))));
  }
  st.querySelector(".story-tap.next").addEventListener("click", () => storyShow(sI + 1));
  st.querySelector(".story-tap.prev").addEventListener("click", () => storyShow(sI - 1));
  st.querySelector(".story-close").addEventListener("click", storyClose);
  st.querySelector(".story-open").addEventListener("click", storyClose);
  let tx0 = 0;
  st.addEventListener("touchstart", (e) => { tx0 = e.touches[0].clientX; st.classList.add("paused"); clearTimeout(sTimer); }, { passive: true });
  st.addEventListener("touchend", (e) => { st.classList.remove("paused"); const dx = e.changedTouches[0].clientX - tx0; if (Math.abs(dx) > 50) storyShow(sI + (dx < 0 ? 1 : -1)); else if (!reduced) sTimer = setTimeout(() => storyShow(sI + 1), DUR / 2); });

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
    if (!st.hidden) { if (e.key === "Tab") trapTab(st, e); if (e.key === "Escape") storyClose(); if (e.key === "ArrowRight") storyShow(sI + 1); if (e.key === "ArrowLeft") storyShow(sI - 1); return; }
    if (lb.hidden) return;
    if (e.key === "Tab") trapTab(lb, e);
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowRight") show(lbI + 1);
    if (e.key === "ArrowLeft") show(lbI - 1, -1);
  });

  /* ---------- Routing ---------- */
  function route(jumpTo) {
    const slug = location.hash.slice(1);
    const c = S.cases.find((x) => x.slug === slug);
    if (!c && slug && !jumpTo) jumpTo = slug; // shared section links like #contact land on that section
    closeLb(); storyClose(); peek.classList.remove("on");
    Motion.reset();
    if (c) { caseView(c); Motion.top(); document.title = `${c.title} · ${S.person.name}`; }
    else { home(); document.title = `${S.person.name} Portfolio`; Motion.top(); }
    requestAnimationFrame(() => {
      Motion.refresh();
      const t = jumpTo && document.getElementById(jumpTo);
      if (t) Motion.scrollTo(t, { immediate: true });
      document.dispatchEvent(new CustomEvent("routed"));
    });
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-forget]")) { store.set("vName", null); store.set("vCompany", null); const h = document.getElementById("hello"); if (h) h.innerHTML = ""; return; }
    if (e.target.closest("[data-reintro]")) { openIntro(); return; }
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
  /* Page transition: a black sheet rises (900ms, radius 28→0), the page swaps behind it, then it lifts and the title lines rise */
  const curtain = Object.assign(document.createElement("div"), { className: "wipe" });
  document.body.appendChild(curtain);
  let lastHash = location.hash, wiping = false;
  function navigate() {
    if (location.hash === lastHash) return; lastHash = location.hash;
    const isCase = S.cases.some((c) => "#" + c.slug === location.hash);
    if (reduced || !Motion.gsap || wiping || !(isCase || app.querySelector(".case-top"))) return route();
    wiping = true;
    gsap.timeline({ onComplete: () => { wiping = false; } })
      .fromTo(curtain, { yPercent: 100, borderTopLeftRadius: 28, borderTopRightRadius: 28, visibility: "visible" }, { yPercent: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, duration: .9, ease: "expo.inOut" })
      .add(() => route())
      .to(curtain, { yPercent: -100, duration: .7, ease: "expo.inOut", delay: .05 })
      .set(curtain, { visibility: "hidden" });
  }
  window.addEventListener("hashchange", navigate);
  window.addEventListener("popstate", navigate);

  if (!location.hash && !store.get("introSeen")) openIntro();
  route();
})();
