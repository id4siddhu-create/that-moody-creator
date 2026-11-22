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

  const isVid = (src) => /\.mp4$/i.test(src);
  const media = (src, alt) => isVid(src)
    ? `<video src="${src}" poster="${src.replace(/\.mp4$/i, ".jpg")}" controls playsinline preload="none" aria-label="${esc(alt)}"></video>`
    : `<img src="${src}" alt="${esc(alt)}" loading="lazy">`;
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
    if (reduced) { intro.hidden = true; document.body.style.overflow = ""; return route(); }
    intro.classList.add("out");
    setTimeout(() => { intro.hidden = true; intro.classList.remove("out"); document.body.style.overflow = ""; }, 600);
    route();
  }
  function openIntro() {
    stepPace.hidden = false; stepName.hidden = true; intro.hidden = false; document.body.style.overflow = "hidden";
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

  function row(c) {
    return `<a class="row" href="#${c.slug}" data-series="${series(c)}" data-peek="${c.cover}">
      <span class="no">${c.sheet}</span>
      <span class="ttl xl">${esc(c.title)}</span>
      <span class="cl">${esc(c.client)}<br>${esc(c.year)}</span>
      <img class="rthumb" src="${c.cover}" alt="" loading="lazy">
    </a>`;
  }

  /* YouTube Music: one public playlist per mood; the player loads only when asked */
  const ytList = (url) => { try { return new URL(url).searchParams.get("list"); } catch (e) { return null; } };
  function musicSection() {
    const list = (S.music || []).filter(([, url]) => url && /(music\.)?youtube\.com/.test(url) && ytList(url));
    if (!list.length) return "";
    return `<section class="section r-dark full-only" id="music"><div class="wrap">
      <div class="r-head light"><h2 class="xl">On repeat</h2><p style="color:#a1a1a6">What's playing while I work. Pick a mood.</p></div>
      <div class="moods">${list.map(([m, url], i) => `<button type="button" data-mood="${esc(url)}" aria-pressed="${i === 0}">${esc(m)}</button>`).join("")}</div>
      <div class="player" id="player"><button type="button" class="btn" data-play>Play “${esc(list[0][0])}”</button><a class="more" style="color:#2997ff;margin-left:16px" id="ytOpen" href="${esc(list[0][1])}" target="_blank" rel="noopener">Open in YouTube Music</a></div>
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
    const stack = [["sky-habitat", "Launches"], ["bio-valley", "Identities"], ["chantero", "Brands"], ["usquare", "Buildings"], ["creative-os", "Systems"]]
      .map(([s, w]) => { const c = S.cases.find((x) => x.slug === s); return c ? [c, w] : null; }).filter(Boolean);
    const logoN = S.brands.length;

    app.innerHTML = `
    <section class="r-hero"><div class="wrap">
      <p class="hello" id="hello" style="text-align:left">${hello()}</p>
      <h1 class="r-name xl" aria-label="${esc(p.name)}">${name}</h1>
      <p class="r-line">Creative lead for <span class="rotor" id="rotor">${esc(h.rotor[0])}</span></p>
      <div class="r-cols">${h.columns.map(([t, d]) => `<div><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join("")}</div>
      <div class="r-foot"><p>${esc(h.line)}</p><span class="badge">${esc(p.available)}</span></div>
    </div></section>

    <section class="who" id="about"><div class="wrap">
      <div class="who-stage" id="whoStage">
        <span class="w1 xl" aria-hidden="true">Who</span>
        ${p.photo ? `<div class="portrait${cutout ? " cut" : ""}" id="portrait"><img src="${p.photo}" alt="${esc(p.name)}"></div>` : ""}
        <span class="w2 xl" aria-hidden="true">Am I?</span>
        <p class="note">Architect by training. Creative lead by choice.</p>
      </div>
      <div class="about-card">
        <div>
          <p><span class="pill">A bit about me</span>${esc(S.about.paragraphs[0])}</p>
          ${S.about.paragraphs.slice(1).map((t) => `<p>${esc(t)}</p>`).join("")}
          <div class="chips">${S.about.skills.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
        </div>
        <div class="timeline">${S.about.timeline.map(([y, t, d]) => `<div><span class="yr">${esc(y)}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join("")}</div>
      </div>
    </div></section>

    <section class="collage full-only" id="collage"><div class="collage-stick">
      ${floats.map((src, i) => { const [x, y, w, d] = POS[i % POS.length]; return `<div class="float" data-depth="${d}" style="left:${x}%;top:${y}%;width:${w}vw;aspect-ratio:4/5"><img src="${src}" alt="" loading="lazy"></div>`; }).join("")}
      <h2><span>Concept.</span><span>Craft.</span><span>Launch.</span></h2>
    </div></section>

    <section class="section r-dark full-only" style="margin-top:10px"><div class="wrap">
      <div class="r-head light"><h2 class="xl">What I make</h2><p style="color:#a1a1a6">Five kinds of work, one way of thinking.</p></div>
      <div class="stack">${stack.map(([c, w]) => `<a href="#${c.slug}"><img src="${c.cover}" alt="" loading="lazy"><span class="xl">${esc(w)}</span></a>`).join("")}</div>
    </div></section>

    <section class="section r-work" id="work"><div class="wrap">
      <div class="r-head"><h2 class="xl">Work</h2><p>${work.length} projects. Hover to preview, click to open.</p></div>
      <div class="seg" role="group" aria-label="Filter work">
        <button type="button" data-f="all" aria-pressed="true">All</button>
        ${Object.keys(SERIES).map((k) => `<button type="button" data-f="${k}" aria-pressed="false">${SERIES[k]}</button>`).join("")}
      </div>
      <div class="rows">${work.map(row).join("")}</div>
    </div></section>

    <section class="section r-dark stories full-only" id="stories"><div class="wrap">
      <div class="r-head light"><h2 class="xl">Stories</h2><p style="color:#a1a1a6">Every campaign, told in a few taps.</p></div>
      <div class="rings">${story.map((c) => `<button type="button" class="ring" data-story="${c.slug}"><i><img src="${c.cover}" alt="" loading="lazy"></i><span>${esc(c.client.split(/ [·×] /)[0])}</span></button>`).join("")}</div>
    </div></section>

    ${system ? `<section class="section"><div class="wrap">
      <div class="r-head"><h2 class="xl">${esc(system.title)}</h2><p>${esc(system.insight)}</p></div>
      <a href="#${system.slug}"><img src="${system.cover}" alt="Creative OS layered editor" loading="lazy" style="border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.15)"></a>
      <p style="margin-top:18px"><a class="more" href="#${system.slug}">See how it works</a></p>
    </div></section>` : ""}

    <section class="section mist" style="border-radius:24px;margin:0 10px"><div class="wrap">
      <div class="bignum"><b class="xl">${logoN}+</b><p>Brands I've designed for, from India's biggest developers to D2C labels and my own architecture practice.</p></div>
      <div class="logos">${(S.logos || []).map(([n, src]) => `<div class="logo"><img src="${src}" alt="${esc(n)}" loading="lazy"${/l&t|stihl/i.test(n) ? ' class="keep"' : ""}></div>`).join("")}</div>
      <p class="also">Also: ${S.brands.filter((b) => !(S.logos || []).some(([n]) => b.toLowerCase().includes(n.toLowerCase().split(" ")[0]))).map(esc).join(", ")}.</p>
    </div></section>

    ${musicSection()}

    <section class="section"><div class="wrap">
      <div class="r-head"><h2 class="xl">More</h2><p>Selected singles.</p></div>
      <div class="wall">${S.more.map(([src, cap], i) => `<figure${lbAttr(src, i, "more")}>${media(src, cap)}<figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div>
    </div></section>

    <footer class="contact" id="contact"><div class="wrap">
      <h2 class="xl" style="font-size:clamp(72px,14vw,210px);letter-spacing:-.01em">Let's build the next launch.</h2>
      <p>${esc(p.available)}</p>
      <ul>${contactList()}</ul>
      <p class="foot">${esc(p.name)}, ${esc(p.city)}. <button type="button" data-reintro>Change how you browse</button></p>
    </div></footer>`;

    bindGalleries(S.more);
    bindFilter();
    bindStories();
    bindRows();
    bindMusic();
    startRotor();
    fitName();
    scrollFx();
  }

  /* ---------- Case page ---------- */
  function caseView(c) {
    const i = S.cases.indexOf(c), next = S.cases[(i + 1) % S.cases.length];
    const spec = (label, text, cls = "") => (text ? `<div class="spec ${cls}"><h4>${label}</h4><p>${esc(text)}</p></div>` : "");
    const rest = c.images.slice(1);
    app.innerHTML = `
    <section class="case-top"><div class="wrap">
      <a class="back" href="#" data-home>All work</a>
      <p class="kicker">${esc(c.client)}, ${esc(c.year)}</p>
      <h1>${esc(c.title)}</h1>
      <p class="proj">${esc(c.project)}</p>
      <div class="tags">${c.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <figure class="case-hero" data-lb="case" data-i="0"><img src="${c.images[0][0]}" alt="${esc(c.images[0][1])}"></figure>
      <div class="specs">
        ${spec("The brief", c.brief)}${spec("The insight", c.insight)}
        ${spec("The idea", c.idea, "big")}
        ${spec("My role", c.role)}${spec("What we made", c.made)}
        ${spec("Result", c.result, "result")}
      </div>
      <div class="gallery">${rest.map(([src, cap], k) => `<figure${lbAttr(src, k + 1, "case")}>${media(src, cap)}<figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div>
      <a class="next-case" href="#${next.slug}"><span>Next</span><strong>${esc(next.title)}</strong><span class="more">See the work</span></a>
      <div class="case-end"></div>
    </div></section>`;
    bindGalleries(c.images);
  }

  /* ---------- Filter (segmented control) ---------- */
  function bindFilter() {
    const seg = app.querySelector(".seg"); if (!seg) return;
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
  function fitName() {
    const el = app.querySelector(".r-name"); if (!el) return;
    const fit = () => { el.style.fontSize = "100px"; const w = el.parentElement.clientWidth - parseFloat(getComputedStyle(el.parentElement).paddingLeft) * 2; el.style.fontSize = Math.min(340, 100 * w / el.scrollWidth) + "px"; };
    fit(); document.fonts && document.fonts.ready.then(fit);
    if (!fitName.bound) { fitName.bound = true; addEventListener("resize", () => { const n = app.querySelector(".r-name"); if (n) fitName(); }); }
  }

  /* ---------- Rotating word ---------- */
  let rotorTimer;
  function startRotor() {
    clearInterval(rotorTimer);
    const el = document.getElementById("rotor"), words = S.hero.rotor || [];
    if (!el || reduced || words.length < 2) return;
    let n = 0;
    rotorTimer = setInterval(() => {
      if (!document.body.contains(el)) return clearInterval(rotorTimer);
      n = (n + 1) % words.length; el.textContent = words[n];
      el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap");
    }, 2200);
  }

  /* ---------- Music (YouTube Music playlist, loaded on demand) ---------- */
  function bindMusic() {
    const sec = document.getElementById("music"); if (!sec) return;
    const player = sec.querySelector("#player");
    let url = sec.querySelector("[data-mood]").dataset.mood, live = false;
    const embed = (u) => `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(ytList(u))}&autoplay=1&rel=0`;
    const load = () => { live = true; player.innerHTML = `<div style="width:100%;max-width:820px;aspect-ratio:16/9"><iframe title="YouTube Music playlist" src="${embed(url)}" width="100%" height="100%" frameborder="0" style="border-radius:16px" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><a class="more" style="color:#2997ff;margin-top:14px;display:inline-block" href="${esc(url)}" target="_blank" rel="noopener">Open in YouTube Music</a>`; };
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

  /* ---------- Scroll-driven effects: feature grow, collage depth, word highlight, portrait ---------- */
  let fxBound = false;
  function scrollFx() {
    const feat = document.getElementById("feature"), col = document.getElementById("collage"), txt = document.getElementById("aboutText"), por = document.getElementById("portrait");
    const floats = col ? [...col.querySelectorAll(".float")] : [], lines = col ? [...col.querySelectorAll("h2 span")] : [], words = txt ? [...txt.querySelectorAll("span")] : [];
    function tick() {
      const vh = innerHeight;
      if (feat) { const r = feat.getBoundingClientRect(); const p = Math.min(1, Math.max(0, -r.top / (r.height - vh) * 1.4)); feat.style.setProperty("--p", p.toFixed(3)); }
      if (col && !reduced) {
        const r = col.getBoundingClientRect(), prog = Math.min(1, Math.max(0, -r.top / (r.height - vh)));
        floats.forEach((el) => { const d = +el.dataset.depth; el.style.transform = `translateY(${(0.5 - prog) * d * 120}vh) rotate(${(prog - .5) * d * 6}deg)`; });
        lines.forEach((l, i) => l.classList.toggle("on", prog > (i + 0.5) / (lines.length + 1)));
      } else lines.forEach((l) => l.classList.add("on"));
      if (txt) { const r = txt.getBoundingClientRect(); const prog = reduced ? 1 : Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35))); const n = Math.round(prog * words.length); words.forEach((w, i) => w.classList.toggle("on", i < n)); }
      if (por) { const r = por.getBoundingClientRect(); const q = reduced ? 1 : Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.8))); por.style.setProperty("--q", q.toFixed(3)); por.parentElement.style.setProperty("--q", q.toFixed(3)); }
    }
    tick();
    window.__fx = tick;
    if (!fxBound) { fxBound = true; let ticking = false; addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; window.__fx && window.__fx(); }); } }, { passive: true }); addEventListener("resize", () => window.__fx && window.__fx()); }
  }

  /* ---------- Story viewer ---------- */
  const st = document.getElementById("story"), stImg = st.querySelector(".story-img"), stBars = st.querySelector(".story-bars"), stCap = st.querySelector(".story-cap");
  let sCase = null, sI = 0, sTimer = 0, sList = [];
  const DUR = 4500;
  function storyShow(n) {
    clearTimeout(sTimer);
    if (n < 0) n = 0;
    if (n >= sCase.images.length) { const k = sList.indexOf(sCase); return k < sList.length - 1 ? storyOpen(sList[k + 1]) : storyClose(); }
    sI = n;
    stImg.src = sCase.images[n][0]; stImg.alt = sCase.images[n][1]; stCap.textContent = sCase.images[n][1];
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
    st.hidden = false; document.body.style.overflow = "hidden";
    storyShow(0);
  }
  function storyClose() { clearTimeout(sTimer); st.hidden = true; document.body.style.overflow = ""; }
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
    lbImg.src = lbList[lbI][0]; lbImg.alt = lbList[lbI][1]; lbCap.textContent = lbList[lbI][1];
  }
  function bindGalleries(list) {
    app.querySelectorAll("[data-lb]").forEach((el) => el.addEventListener("click", () => { lbList = list; show(+el.dataset.i); lb.hidden = false; lb.querySelector(".lb-close").focus(); }));
  }
  const closeLb = () => { lb.hidden = true; };
  lb.querySelector(".lb-close").addEventListener("click", closeLb);
  lb.querySelector(".lb-prev").addEventListener("click", () => show(lbI - 1, -1));
  lb.querySelector(".lb-next").addEventListener("click", () => show(lbI + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", (e) => {
    if (!st.hidden) { if (e.key === "Escape") storyClose(); if (e.key === "ArrowRight") storyShow(sI + 1); if (e.key === "ArrowLeft") storyShow(sI - 1); return; }
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowRight") show(lbI + 1);
    if (e.key === "ArrowLeft") show(lbI - 1, -1);
  });

  /* ---------- Routing ---------- */
  function route(jumpTo) {
    const slug = location.hash.slice(1);
    const c = S.cases.find((x) => x.slug === slug);
    closeLb(); storyClose(); window.__fx = null; peek.classList.remove("on");
    if (c) { caseView(c); window.scrollTo(0, 0); document.title = `${c.title} · ${S.person.name}`; }
    else {
      home(); document.title = `${S.person.name} Portfolio`;
      const t = jumpTo && document.getElementById(jumpTo);
      t ? t.scrollIntoView() : window.scrollTo(0, 0);
    }
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-forget]")) { store.set("vName", null); store.set("vCompany", null); const h = document.getElementById("hello"); if (h) h.innerHTML = ""; return; }
    if (e.target.closest("[data-reintro]")) { openIntro(); return; }
    const home = e.target.closest("[data-home]"), jump = e.target.closest("[data-jump]");
    if (!home && !jump) return;
    e.preventDefault();
    const id = jump && jump.dataset.jump;
    if (location.hash) { history.pushState(null, "", location.pathname); route(id); }
    else if (id) document.getElementById(id)?.scrollIntoView();
    else window.scrollTo(0, 0);
  });
  window.addEventListener("hashchange", () => route());
  window.addEventListener("popstate", () => route());

  if (!location.hash && !store.get("introSeen")) openIntro();
  route();
})();
