{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const local = ["", "localhost", "127.0.0.1"].includes(location.hostname);
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, small = matchMedia("(max-width:820px)"), mouse = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const go = v => v.play().catch(() => {});
  /* taking a video off the page does not stop its download; this does */
  const drop = v => { if (!v) return; v.remove(); if (v.tagName == "VIDEO") { v.pause(); v.removeAttribute("src"); v.load(); } };

  $$("[data-name]").forEach(e => e.textContent = SITE.name);
  document.title = `${SITE.name}, video editor`;
  if (local && !SITE.whatsapp && !SITE.email) {
    $("#setup").textContent = "Only you see this. Add your WhatsApp number or email in config.js so enquiries reach you.";
    $("#setup").hidden = false;
  }

  /* Opening reel: the timeline scrubs real footage */
  const shots = SITE.shots, total = shots.reduce((t, s) => Math.max(t, s[1] + s[2]), 0);
  const clip = `previews/opening${small.matches ? "-small" : ""}.mp4?v=2`;
  const film = $("#open"), scrub = $("#scrub");
  /* everything heavy waits until he is on screen */
  const bring = () => {
    if (film.poster) return;
    film.poster = $("#demo").poster = "images/opening.jpg";
    $$(".orb img[data-src]").forEach(i => { i.src = i.dataset.src; i.removeAttribute("data-src"); });
  };
  setTimeout(() => bring(), 6000);
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); film.src = clip; if (wanted && filmSeen) start(); } }, { rootMargin: "90% 0px" });
  near.observe(film);
  $("#strip").innerHTML = shots.map((s, i) => `<i style="flex:${s[2]} 1 0;background-position-x:${i / (shots.length - 1) * 100}%"></i>`).join("");
  const groups = [];
  shots.forEach((s, i) => groups.at(-1)?.[0] == s[0] ? (groups.at(-1)[1] += s[2], groups.at(-1)[2] = i) : groups.push([s[0], s[2], i]));
  $("#names").innerHTML = groups.map(g => `<span style="flex:${g[1]} 1 0">${esc(g[0])}</span>`).join("");
  const thumbs = [...$("#strip").children], names = [...$("#names").children];
  const at = t => { let i = shots.length - 1; while (i && t < shots[i][1]) i--; return i; };
  let now = -1, held = false;
  const paint = t => {
    $("#head").style.left = t / total * 100 + "%";
    const i = at(t);
    if (i == now) return;
    now = i;
    thumbs.forEach((e, j) => e.classList.toggle("on", j == i));
    const g = groups.findIndex(g => i <= g[2]);
    names.forEach((e, j) => e.classList.toggle("on", j == g));
    scrub.setAttribute("aria-valuetext", shots[i][0]);
  };
  const loop = () => { if (!held && !film.seeking) { paint(film.currentTime); scrub.value = film.currentTime / total * 1000; } if (!film.paused) requestAnimationFrame(loop); };
  const icon = () => {
    $("#play path").setAttribute("d", film.paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z");
    $("#play").setAttribute("aria-label", film.paused ? "Play" : "Pause");
  };
  /* Sound: off until asked, because browsers and visitors both prefer it that way */
  const start = () => film.getAttribute("src") && film.play().catch(e => { if (!film.muted && e.name == "NotAllowedError") { film.muted = true; tell(); go(film); } });
  const tell = () => {
    $("#sound span").textContent = film.muted ? "Tap for sound" : "Mute"; $("#sound").classList.toggle("on", !film.muted);
    $("#sound path").setAttribute("d", film.muted ? "M4 9h4l5-4v14l-5-4H4zM16 9.5l5 5M21 9.5l-5 5" : "M4 9h4l5-4v14l-5-4H4zM16 9q3 3 0 6M18.5 6.5q5.5 5.5 0 11");
  };
  let heard = false;
  $("#sound").onclick = () => {
    film.muted = !film.muted; tell(); if (film.muted) return;
    if (!heard) { heard = true; film.currentTime = 0; }   // first time: picture and song begin together
    const t0 = performance.now(), up = () => { const k = Math.min(1, (performance.now() - t0) / 400); film.volume = k * .9; if (k < 1) requestAnimationFrame(up); };
    film.volume = 0; up(); wanted = true; start();
  };
  tell();
  document.addEventListener("visibilitychange", () => { if (document.hidden) film.pause(); else if (wanted && filmSeen && !document.querySelector("dialog[open]")) start(); });
  film.onplay = () => { icon(); loop(); }; film.onpause = icon;
  let wanted = !calm, target = null;
  const seek = () => { if (target != null && !film.seeking) { film.currentTime = target; target = null; } };
  film.onseeked = seek;
  scrub.oninput = () => { held = true; film.pause(); target = Math.min(scrub.value / 1000 * total, total - .05); paint(target); seek(); };
  scrub.onchange = () => { held = false; if (wanted) start(); };
  $("#play").onclick = () => { wanted = film.paused; wanted ? start() : film.pause(); };
  paint(0); icon();
  let filmSeen = false;
  new IntersectionObserver(([e]) => { filmSeen = e.intersectionRatio > .24; if (filmSeen) bring(); filmSeen ? wanted && start() : film.pause(); }, { threshold: [0, .25] }).observe(film);

  /* Players */
  const box = $("#player"), view = $("#view");
  /* A film nobody opened lately takes the server seconds to find. Two bytes, asked for early, wake it up */
  const woken = new Set(), full = f => f.link || `videos/${f.id}.mp4`;
  const wake = f => { if (!f || f.drive || f.link || woken.has(f.id)) return; woken.add(f.id); fetch(full(f), { headers: { Range: "bytes=0-1" } }).then(r => r.body?.cancel()).catch(() => {}); };
  let spare = null;
  const warm = (f, much) => { if (!f || f.drive || f.link || spare?.f == f || box.open) return; drop(spare?.el); spare = { f, el: Object.assign(document.createElement("video"), { preload: much ? "auto" : "metadata", src: full(f) }) }; };
  const watch = f => {
    let cover;
    let el;
    const y = (f.link?.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{11})/) || [])[1], v = (f.link?.match(/vimeo\.com\/(\d+)/) || [])[1];
    if (f.drive || y || v) {
      el = document.createElement("iframe");
      el.src = f.drive ? `https://drive.google.com/file/d/${encodeURIComponent(f.drive)}/preview` : y ? `https://www.youtube-nocookie.com/embed/${y}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${v}?autoplay=1`;
      el.allow = "autoplay; fullscreen; picture-in-picture"; el.allowFullscreen = true; el.title = f.title;
    } else {
      el = spare?.f == f ? spare.el : Object.assign(document.createElement("video"), { src: full(f) });
      if (spare?.f != f) drop(spare?.el); spare = null; Object.assign(el, { poster: `images/${f.id}.jpg`, preload: "auto", controls: true, autoplay: true, playsInline: true });
      if (!f.link) {   // his short preview plays until the film itself is moving
        cover = document.createElement("div"); cover.className = "cover"; cover.innerHTML = "<span>Loading the full film</span>";
        if (!calm) { const p = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, poster: el.poster, src: `previews/${f.id}.mp4` }); cover.prepend(p); go(p); }
        const c = cover, gone = () => { drop(c.querySelector("video")); c.remove(); }, off = () => { if (el.currentTime > 0 || el.error) { gone(); el.removeEventListener("timeupdate", off); el.removeEventListener("error", off); } };
        el.addEventListener("timeupdate", off); el.addEventListener("error", off); el.addEventListener("canplay", () => setTimeout(() => el.paused && gone(), 400), { once: true });
      }
    }
    $("#ptitle").textContent = f.title;
    box.classList.toggle("tall", !!f.tall);
    stopTile(); view.replaceChildren(...[el, cover].filter(Boolean)); film.pause(); box.showModal(); if (cover) go(el);
  };
  $("#close").onclick = () => box.close();
  box.onclick = e => { if (e.target == box) box.close(); };
  box.onclose = () => { view.querySelectorAll("video").forEach(drop); view.replaceChildren(); if (wanted && filmSeen) start(); };

  if (calm) document.documentElement.classList.add("calm");
  const all = [...SITE.films, ...SITE.reels, ...SITE.other, ...SITE.news], find = id => all.find(f => f.id == id);
  document.addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) watch(find(b.dataset.id)); });

  /* The stage: one character behind the whole page. Each section sets his face and the camera */
  const scene = { face: "smile", zoom: 1, x: .5, y: .45, touch: true, el: null };
  const stops = $$("[data-face]"), links = $$("#nav a"), pill = $("#pill");
  const place = () => {
    const mid = innerHeight * .5;
    const el = stops.findLast(s => s.getBoundingClientRect().top < mid) || stops[0];
    const back = Math.min(scrollY / innerHeight, 1);
    $("#ghost").style.transform = `translate(-50%,-50%) translateX(${-back * 18}%)`; $("#shade").style.opacity = 1 - back;
    if (el == scene.el) return;
    scene.el = el; scene.face = el.dataset.face; scene.touch = el == stops[0] ? 2 : el.id == "orbit" ? 1 : 0; $("#stage").classList.toggle("ring", el.id == "orbit");
    if (!calm) { for (const k of ["zoom", "x", "y"]) scene[k] = +el.dataset[k]; if (el.id == "orbit" && innerWidth > 820) scene.zoom = Math.min(innerHeight * .95, innerWidth * .9) / Math.min(innerHeight * .95, innerWidth * .72); }
    $("#dock").classList.toggle("off", el.id == "contact");
    const a = links.find(l => l.hash == "#" + el.id);
    links.forEach(l => l == a ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current"));
    pill.style.opacity = a?.offsetWidth ? 1 : 0; if (a) { pill.style.width = a.offsetWidth + "px"; pill.style.transform = `translateX(${a.offsetLeft}px)`; }
  };
  addEventListener("scroll", place, { passive: true }); addEventListener("resize", () => { scene.el = null; place(); });
  /* The opening: red edge light, eyes open, a smile, then the name. Any tap, key or scroll skips it */
  const root = document.documentElement.classList, skips = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"];
  let opening = root.contains("opening"), beats = [];
  const endOpening = () => {
    if (!opening) return; opening = false; beats.forEach(clearTimeout);
    root.remove("opening", "dark"); scene.sleep = false; scene.light = 1; scene.face = scene.el.dataset.face;
    skips.forEach(k => removeEventListener(k, endOpening));
  };
  const playOpening = () => {
    if (!opening) return; beats.forEach(clearTimeout);
    try { sessionStorage.opened = 1; } catch {}
    const beat = (ms, f) => beats.push(setTimeout(f, ms));
    beat(850, () => { root.remove("dark"); scene.sleep = false; scene.light = 1; });
    beat(1350, () => scene.face = "hovered");
    beat(1550, () => { root.add("reveal"); root.remove("opening"); });
    beat(2700, endOpening);
    setTimeout(() => root.remove("reveal"), 3600);
  };
  if (opening) {
    scene.sleep = true; scene.light = .03; beats.push(setTimeout(endOpening, Math.max(900, 3000 - performance.now())));   // slow connection: don't keep anyone waiting
    skips.forEach(k => addEventListener(k, endOpening, { passive: true }));
  }
  startSquish($("#stage"), $("#squish"), { base: "images/face", scene, idle: true, hairClick: true, debug: location.hash == "#debug",
    onFaces: bring,
    onReady: () => { $("#stage").classList.add("ready"); playOpening(); setTimeout(bring, 3500); },
    onRelease: done => { $("#dare").textContent = done ? "Okay, enough. Watch my work." : "Do it again"; } });

  /* My videos circle around him: behind his head, then across in front */
  if (calm) $("#orbit").remove(); else {
    const sec = $("#orbit"), work = SITE.circle.map(find).filter(Boolean), n = work.length;
    $("#stage").insertAdjacentHTML("beforeend", work.map(f => `<button type="button" class="orb" data-id="${esc(f.id)}" aria-label="Play ${esc(f.title)}, ${esc(f.kind)}"><span class="pic"><img data-src="images/${esc(f.id)}.jpg" alt="" draggable="false"></span><strong>${esc(f.title)}</strong></button>`).join(""));
    const orbs = $$(".orb"), lim = v => Math.max(0, Math.min(1, v)), ease = t => t * t * (3 - 2 * t);
    let drift = 0, push = 0, goal = null, rest = 0, shown = 0, drag = null, moved = 0, on = false, t0 = 0;
    const gap = Math.PI * 2 / n;
    const film = (o, play) => {
      const v = o.querySelector("video"); if (!play) return drop(v); if (v || find(o.dataset.id).link) return;
      const c = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, src: `previews/${o.dataset.id}.mp4` });
      c.onplaying = () => c.classList.add("live"); o.querySelector(".pic").append(c); go(c);
    };
    const hide = () => orbs.forEach(o => { o.style.visibility = "hidden"; film(o, false); });
    const step = t => {
      if (!on) return hide();
      const dt = Math.min(.05, (t - t0) / 1000 || .016); t0 = t;
      const r = sec.getBoundingClientRect(), W = innerWidth, H = innerHeight, s = small.matches;
      const come = ease(lim((H * .75 - r.top) / (H * .75))), leave = ease(lim((r.bottom - H * .35) / (H * .65))), show = Math.min(come, leave);
      shown = show;
      /* it turns by itself, by swipe or by the arrows; never by scrolling */
      if (goal != null) { drift += (goal - drift) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - drift) < .004) { drift = goal; goal = null; rest = t + 2500; } }
      else if (!drag) { push *= Math.exp(-dt * 2.2); drift += push * dt; if (t > rest && !box.open && !orbs.some(o => mouse && o.matches(":hover"))) drift -= .24 * dt; }
      const turn = drift;
      const w = s ? W * .42 : Math.min(W * .15, H * .19), RX = (s ? W * .66 : Math.min(W * .39, H * .74, W / 2 - 74 - w * .42)) * (1 + (1 - show) * .9), RY = H * .03, P = W <= 820, size = P ? Math.min(W * 1.42, H * .66) : Math.min(H * .95, W * .9);
      /* around his shoulders: the cards start a clear gap below his chin on every screen */
      const chin = (P ? 58 : Math.max(H * .42 - size * .4, H - size)) + size * .615, tall = (w * .625 + 46) * 1.04;
      const cy = Math.max(P ? H * .605 : 0, chin + size * .055 + tall / 2 - RY);
      orbs.forEach((o, i) => {
        const a = i / n * Math.PI * 2 + turn, z = Math.cos(a), x = Math.sin(a), k = .8 + z * .24, seen = show > .02, near = z > .1 && show > .6;
        o.style.visibility = seen ? "visible" : "hidden"; o.style.width = w + "px"; o.style.zIndex = z > 0 ? 10 + Math.round(z * 20) : 1;
        o.style.opacity = show * (z < 0 ? 1 + z * .5 : 1); o.classList.toggle("far", z < .1); o.style.pointerEvents = near ? "auto" : "none"; o.tabIndex = near ? 0 : -1;
        o.style.transform = `translate(${W / 2 + x * RX}px,${cy + z * RY}px) translate(-50%,-50%) perspective(1100px) rotateY(${x * 32}deg) scale(${k})`;
        o.style.setProperty("--dim", z > 0 ? 0 : -z * .55);
        if (!seen || z < .55 || box.open) film(o, false); else if (z > (s ? .85 : .7)) { film(o, true); wake(find(o.dataset.id)); }
      });
      requestAnimationFrame(step);
    };
    hide();
    new IntersectionObserver(([e]) => { const w = on; on = e.isIntersecting; if (on && !w) requestAnimationFrame(step); }).observe(sec);
    const spin = d => { push = 0; goal = (Math.round((goal ?? drift) / gap) + d) * gap; };
    $("#prev").onclick = () => spin(1); $("#next").onclick = () => spin(-1);
    /* swipe or drag anywhere around him; the mouse can still grab his face */
    addEventListener("pointerdown", e => {
      if (!on || shown < .6 || box.open || !e.target.closest("#stage") || (!e.target.closest(".orb") && ($("#stage").style.cursor == "grabbing" || e.pointerType == "mouse" && $("#stage").style.cursor))) return;
      drag = { x: e.clientX, t: performance.now() }; moved = 0; push = 0; goal = null;
    });
    addEventListener("wheel", e => {   // two-finger swipe on a trackpad
      if (!on || shown < .6 || box.open || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); goal = null; push = 0; drift -= e.deltaX / (innerWidth * .42); rest = performance.now() + 1500;
    }, { passive: false });
    orbs.forEach(o => {
      o.onclick = e => { if (e.detail && moved > 7) e.stopPropagation(); };
    });
    addEventListener("pointermove", e => { if (!drag) return; const d = e.clientX - drag.x, q = d / (innerWidth * .42), now = performance.now(); moved += Math.abs(d); drift += q; push = push * .6 + q / Math.max(.008, (now - drag.t) / 1000) * .4; drag = { x: e.clientX, t: now }; }, { passive: true });
    for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => { if (drag) push = Math.max(-5, Math.min(5, push)); drag = null; });
  }

  /* Films and reels: a still that starts moving when you point at it */
  const tile = f => `<button type="button" class="tile" data-id="${esc(f.id)}"><span class="pic"><img src="images/${esc(f.id)}.jpg" alt="" loading="lazy"></span><strong>${esc(f.title)}</strong><small>${esc(f.kind)}, ${esc(f.time)}</small>${f.role ? `<em>${esc(f.role)}</em>` : ""}</button>`;
  const more = [...SITE.other, ...SITE.reels];
  $("#filmlist").innerHTML = SITE.films.map(tile).join(""); $("#reellist").innerHTML = more.map(tile).join(""); $("#newslist").innerHTML = SITE.news.map(tile).join("");
  $("#nf").textContent = SITE.films.length; $("#nr").textContent = more.length; $("#nn").textContent = SITE.news.length;
  let live = null;
  const stopTile = t => { if (t && t != live) return; drop(live?.querySelector("video")); live = null; };
  let soon;
  const startTile = t => {
    clearTimeout(soon); soon = setTimeout(() => live == t && warm(find(t.dataset.id), mouse), mouse ? 200 : 900);
    if (t == live || calm) return; stopTile(); live = t; if (find(t.dataset.id).link) return;   // no short preview for YouTube videos
    const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, src: `previews/${t.dataset.id}.mp4` });
    v.onplaying = () => v.classList.add("live"); t.querySelector(".pic").append(v); go(v);
  };
  { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { wake(find(e.target.dataset.id)); io.unobserve(e.target); } }), { rootMargin: "300px 0px" }); $$(".tile").forEach(t => io.observe(t)); }
  if (mouse) $$(".tile").forEach(t => { t.onpointerenter = () => startTile(t); t.onpointerleave = () => stopTile(t); });
  else { const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? startTile(e.target) : stopTile(e.target)), { rootMargin: "-46% 0px -46% 0px" }); $$(".tile").forEach(t => io.observe(t)); }
  $$(".tile").forEach(t => { t.onfocus = () => { if (t.matches(":focus-visible")) startTile(t); }; t.onblur = () => stopTile(t); });

  /* Panels lean in as they arrive */
  if (!calm) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    $$("main .glass:not(.facts),.tile,section:not(.hero) h2").forEach(e => { e.classList.add("rise"); io.observe(e); }); }

  /* The ID badge: a pendulum you can pull */
  {
    const b = $("#badge"), strap = b.querySelector(".strap"), card = b.querySelector(".card");
    let a = calm ? 0 : .5, va = 0, d = 0, vd = 0, hold = null, was = scrollY, on = false, t0 = 0;
    const step = t => {
      const dt = Math.min(.033, (t - t0) / 1000 || .016); t0 = t;
      if (hold) { a += (hold.a - a) * .35; d += (hold.d - d) * .35; va = vd = 0; }
      else { va += (-26 * a - 1.1 * va) * dt; a += va * dt; vd += (-190 * d - 9 * vd) * dt; d += vd * dt; }
      const sway = calm ? 0 : Math.sin(t / 1300) * .025;
      b.style.transform = `rotate(${a + sway}rad)`; strap.style.transform = `scaleY(${1 + d / strap.offsetHeight})`; card.style.transform = `translateY(${d}px) rotate(${-va * .03}rad)`;
      if (on) requestAnimationFrame(step);
    };
    new IntersectionObserver(([e]) => { const w = on; on = e.isIntersecting; if (on && !w) requestAnimationFrame(step); }).observe($(".hero"));
    if (!calm) addEventListener("scroll", () => { va += Math.max(-1.2, Math.min(1.2, (scrollY - was) * .006)); was = scrollY; }, { passive: true });
    let g = null;
    const pullTo = e => { const p = b.parentElement.getBoundingClientRect(), ox = p.left + b.offsetLeft + b.offsetWidth / 2, x = e.clientX - ox, y = Math.max(40, e.clientY - p.top); return [Math.atan2(-x, y), Math.hypot(x, y)]; };
    /* pull it, let go, and the card grows into cutme.js: visitors slice their way through who he is */
    const FAR = 70, tug = $("#tug");
    const meet = () => { film.pause(); startCutMe({ from: card.getBoundingClientRect(), tilt: a, calm, onTalk: () => $("#contact").scrollIntoView({ behavior: calm ? "auto" : "smooth" }), onClose: () => { if (wanted && filmSeen) start(); } }); };
    let far = false, moved = 0, sx = 0, sy = 0;
    const cue = v => { if (v == far) return; far = v; b.classList.toggle("far", v); tug.textContent = v ? "Let go" : "Pull me"; if (v) navigator.vibrate?.(12); };
    card.onpointerenter = () => startCutMe.warm();
    card.onkeydown = e => { if (e.key == "Enter" || e.key == " ") { e.preventDefault(); meet(); } };
    card.onpointerdown = e => { if (e.button) return; startCutMe.warm(); moved = 0; sx = e.clientX; sy = e.clientY; card.setPointerCapture(e.pointerId); const [q, l] = pullTo(e); g = { q: a - q, l: d - l }; hold = { a, d }; e.preventDefault(); };
    card.onpointermove = e => { if (!hold) return; const [q, l] = pullTo(e); hold.a = Math.max(-1.2, Math.min(1.2, q + g.q)); hold.d = Math.max(-20, Math.min(150, l + g.l)); moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); cue(hold.d > FAR); };
    card.onpointerup = () => { if (!hold) return; const play = far; hold = null; cue(false); if (play) meet(); };
    card.onclick = () => { if (moved < 6) meet(); };   // a plain tap works too
    card.onpointercancel = () => { hold = null; cue(false); };
  }

  /* Dock and cursor */
  {
    const n = SITE.whatsapp.replace(/\D/g, "");
    const I = {
      wa: '<path d="M4 20l1.2-4.1A8.2 8.2 0 1 1 8.3 19z"/><path d="M9 8.6c-.3 2.7 3.7 6.7 6.4 6.4l.8-1.5-2-1.1-.9.8c-.9-.4-1.7-1.2-2.1-2.1l.8-.9-1.1-2z" fill="currentColor" stroke="none"/>',
      ig: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.7"/><circle cx="16.6" cy="7.4" r="1" fill="currentColor" stroke="none"/>',
      yt: '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.5 9.5l4 2.5-4 2.5z" fill="currentColor"/>',
      film: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 9.7h4M4 14.3h4M16 9.7h4M16 14.3h4"/>',
      pen: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>'
    };
    $("#dock").innerHTML = [[n && `https://wa.me/${n}`, "WhatsApp", "wa"], [SITE.instagram, "Instagram", "ig"], ["https://www.youtube.com/@kulmation", "Kulmation on YouTube", "yt"], ["#films", "Watch my work", "film"], ["#contact", "Enquire", "pen"]]
      .filter(l => l[0]).map(([h, t, i]) => `<a href="${esc(h)}" aria-label="${esc(t)}"${h[0] == "#" ? "" : ' target="_blank" rel="noopener"'}><svg viewBox="0 0 24 24" aria-hidden="true">${I[i]}</svg><span aria-hidden="true">${esc(t)}</span></a>`).join("");
    if (mouse && !calm) {
      const items = [...$("#dock").children], dot = $("#dot"); let x = 0, y = 0, cx = 0, cy = 0, run = false;
      $("#dock").onpointermove = e => items.forEach(a => { const r = a.getBoundingClientRect(), q = Math.max(0, 1 - Math.abs(e.clientX - r.left - r.width / 2) / 110); a.style.setProperty("--s", 1 + q * .32); });
      $("#dock").onpointerleave = () => items.forEach(a => a.style.setProperty("--s", 1));
      const chase = () => { cx += (x - cx) * .2; cy += (y - cy) * .2; dot.style.transform = `translate(${cx}px,${cy}px)`; run = Math.abs(x - cx) + Math.abs(y - cy) > .3; if (run) requestAnimationFrame(chase); };
      addEventListener("pointermove", e => { x = e.clientX; y = e.clientY; dot.classList.add("on"); dot.classList.toggle("wide", !!e.target.closest?.("a,button,input,select,textarea,.badge")); if (!run) { run = true; requestAnimationFrame(chase); } }, { passive: true });
      document.documentElement.addEventListener("pointerleave", () => dot.classList.remove("on"));
    }
  }
  place(); document.fonts?.ready.then(() => { scene.el = null; place(); });

  /* Picking a service also sets the form */
  $$("#jobs [data-kind]").forEach(a => a.onclick = () => { $("#f-kind").value = a.dataset.kind; asks(); });
  /* a website needs different questions from a film */
  const filmHint = $("#f-msg").placeholder;
  const asks = () => {
    const web = $("#f-kind").value == "Interactive website";
    $("#l-date").hidden = web; if (web) $("#f-date").value = "";
    $("#l-msg").textContent = web ? "About your business" : "About the footage";
    $("#f-msg").placeholder = web ? "What you do, what the site should show, and when you need it" : filmHint;
    $("#l-talk").textContent = web ? "Tell me what you do, what the website should show and when you need it." : "Share the date, how much footage there is and when you need the film.";
  };
  $("#f-kind").onchange = asks;
  /* a shared link such as /#website lands properly once the page has its full height */
  if (location.hash == "#website") {
    let mine = true; const land = () => { if (mine) $("#website").scrollIntoView({ behavior: "instant" }); };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(e => addEventListener(e, () => { mine = false; }, { once: true, passive: true }));
    requestAnimationFrame(land); [300, 1000, 2500].forEach(t => setTimeout(land, t)); addEventListener("load", () => setTimeout(land, 100));
  }

  /* Pace and look */
  const demo = $("#demo"), looks = [["As delivered", "none"], ["Black and white", "grayscale(1) contrast(1.12)"], ["Faded film", "sepia(.38) saturate(.8) contrast(.88) brightness(1.08)"], ["Rich colour", "saturate(1.45) contrast(1.12)"]];
  let look = 0, every = 2, shot = 0, since = 0, on = false;
  $("#looks").innerHTML = looks.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${!i}"><span style="filter:${l[1]}"></span>${l[0]}</button>`).join("");
  $("#looks").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    look = +b.dataset.l; demo.style.filter = looks[look][1];
    $$("#looks button").forEach((x, i) => x.setAttribute("aria-pressed", i == look));
  };
  const cutTo = i => {
    shot = i % shots.length; since = performance.now();
    demo.currentTime = shots[shot][1] + .04;
    demo.playbackRate = Math.max(.35, Math.min(1, (shots[shot][2] - .1) / every));
    [...$("#marks").children].forEach((m, j) => m.classList.toggle("on", j == shot));
  };
  const mood = () => every > 2.1 ? "slow and emotional" : every > 1.2 ? "balanced" : every > .7 ? "energetic" : "full party";
  const pace = () => {
    every = 3 * (0.4 / 3) ** ($("#pace").value / 100);
    $("#read").textContent = `A cut every ${every.toFixed(1)} seconds`;
    $("#pace").setAttribute("aria-valuetext", mood());
    $("#marks").innerHTML = shots.map((_, j) => `<i class="${j == shot ? "on" : ""}" style="width:${every * 34}px"></i>`).join("");
  };
  $("#pace").oninput = () => { pace(); moodFace(); }; pace();
  // his face follows the pace: soft for slow, gritted teeth for a full party
  function moodFace() { const f = every > 2.1 ? "kiss" : every > 1.2 ? "hovered" : every > .7 ? "held" : "pulled"; $("#cut").dataset.face = f; if (scene.el == $("#cut")) scene.face = f; }
  moodFace();
  const beat = t => { if (!on) return; if (t - since > every * 1000) cutTo(shot + 1); requestAnimationFrame(beat); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting == on) return;
    on = e.isIntersecting;
    if (on) { if (!demo.src) demo.src = clip; go(demo); cutTo(shot); requestAnimationFrame(beat); } else demo.pause();
  }, { threshold: .3 }).observe(demo);
  $("#use").onclick = () => {
    const line = `Feel: ${mood()}, a cut about every ${every.toFixed(1)} seconds, ${looks[look][0].toLowerCase()} look.`, m = $("#f-msg"); if ($("#f-kind").value == "Interactive website") { $("#f-kind").selectedIndex = 0; asks(); }
    m.value = [line, ...m.value.split("\n").filter(l => l && !l.startsWith("Feel: "))].join("\n");
  };

  /* Contact */
  const wa = SITE.whatsapp.replace(/\D/g, "");
  $("#city").textContent = SITE.city; $("#city").hidden = !SITE.city;
  $("#links").innerHTML = [[wa && `https://wa.me/${wa}`, "WhatsApp"], [SITE.email && `mailto:${SITE.email}`, SITE.email], [SITE.instagram, "Instagram"], [SITE.youtube, "YouTube"]]
    .filter(l => l[0]).map(([h, t]) => `<li><a href="${esc(h)}"${/^http/.test(h) ? ' target="_blank" rel="noopener"' : ""}>${esc(t)}</a></li>`).join("");
  if (SITE.instagram) { $("#insta").href = SITE.instagram; $("#insta").hidden = false; }
  $("#send").textContent = wa ? "Send on WhatsApp" : SITE.email ? "Send by email" : "Send enquiry";
  $("#form").onsubmit = e => {
    e.preventDefault();
    const d = new FormData(e.target), date = d.get("date");
    const text = [`Hi ${SITE.name}, I'm ${d.get("name")}.`, `I need: ${d.get("kind")}`, date && `Event date: ${date.split("-").reverse().join("/")}`, d.get("msg")].filter(Boolean).join("\n");
    if (wa) open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    else if (SITE.email) location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(d.get("kind") + " enquiry")}&body=${encodeURIComponent(text)}`;
    $("#contact").dataset.face = scene.face = "kiss";
    $("#status").textContent = wa ? "WhatsApp is opening with your message. Press send there." : SITE.email ? "Your email app is opening with the message." : "Enquiries aren't connected yet. Add a WhatsApp number or email in config.js.";
  };
}
