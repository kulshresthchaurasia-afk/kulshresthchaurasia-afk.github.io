{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const local = ["", "localhost", "127.0.0.1"].includes(location.hostname);
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, small = matchMedia("(max-width:820px)");
  const go = v => v.play().catch(() => {});

  $$("[data-name]").forEach(e => e.textContent = SITE.name);
  document.title = `${SITE.name}, wedding film editor`;
  if (local && !SITE.whatsapp && !SITE.email) {
    $("#setup").textContent = "Only you see this. Add your WhatsApp number or email in config.js so enquiries reach you.";
    $("#setup").hidden = false;
  }

  /* Opening reel: the timeline scrubs real footage */
  const shots = SITE.shots, total = shots.reduce((t, s) => Math.max(t, s[1] + s[2]), 0);
  const clip = `previews/opening${small.matches ? "-small" : ""}.mp4`;
  const film = $("#open"), scrub = $("#scrub");
  film.src = clip;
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
  film.onplay = () => { icon(); loop(); }; film.onpause = icon;
  let wanted = !calm, target = null;
  const seek = () => { if (target != null && !film.seeking) { film.currentTime = target; target = null; } };
  film.onseeked = seek;
  scrub.oninput = () => { held = true; film.pause(); target = Math.min(scrub.value / 1000 * total, total - .05); paint(target); seek(); };
  scrub.onchange = () => { held = false; if (wanted) go(film); };
  $("#play").onclick = () => { wanted = film.paused; wanted ? go(film) : film.pause(); };
  paint(0); icon();
  new IntersectionObserver(([e]) => e.isIntersecting ? wanted && go(film) : film.pause(), { threshold: .15 }).observe(film);

  /* Players */
  const box = $("#player"), view = $("#view");
  const watch = f => {
    let el;
    const y = (f.link?.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{11})/) || [])[1], v = (f.link?.match(/vimeo\.com\/(\d+)/) || [])[1];
    if (f.drive || y || v) {
      el = document.createElement("iframe");
      el.src = f.drive ? `https://drive.google.com/file/d/${encodeURIComponent(f.drive)}/preview` : y ? `https://www.youtube-nocookie.com/embed/${y}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${v}?autoplay=1`;
      el.allow = "autoplay; fullscreen; picture-in-picture"; el.allowFullscreen = true; el.title = f.title;
    } else {
      el = document.createElement("video");
      Object.assign(el, { src: f.link || `videos/${f.id}.mp4`, poster: `images/${f.id}.jpg`, controls: true, autoplay: true, playsInline: true });
    }
    $("#ptitle").textContent = f.title;
    box.classList.toggle("tall", !!f.tall);
    view.replaceChildren(el); film.pause(); box.showModal();
  };
  $("#close").onclick = () => box.close();
  box.onclick = e => { if (e.target == box) box.close(); };
  box.onclose = () => { view.replaceChildren(); if (wanted && scrollY < innerHeight / 2) go(film); };

  const pic = f => `<span class="pic"><img src="images/${esc(f.id)}.jpg" alt="" loading="lazy"></span>`;
  const card = f => `<button type="button" class="card${f.tall ? " tall" : ""}" data-id="${esc(f.id)}">${pic(f)}<strong>${esc(f.title)}</strong><small>${esc(f.kind)}, ${esc(f.time)}</small></button>`;
  const all = [...SITE.films, ...SITE.reels, ...SITE.other];
  $("#list").innerHTML = SITE.films.map(f => `<li><button type="button" data-id="${esc(f.id)}">${pic(f)}<strong>${esc(f.title)}</strong><time>${esc(f.time)}</time><small>${esc(f.kind)}</small></button></li>`).join("");
  $("#rail").innerHTML = SITE.reels.map(card).join("");
  $("#tiles").innerHTML = SITE.other.map(card).join("");

  /* Loops load only when needed */
  const live = p => {
    if (calm) return;
    let v = p.querySelector("video");
    if (!v) {
      v = document.createElement("video");
      Object.assign(v, { muted: true, loop: true, playsInline: true, src: `previews/${p.closest("[data-id]").dataset.id}.mp4` });
      v.onplaying = () => v.classList.add("live"); p.append(v);
    }
    go(v);
  };
  const rest = p => { const v = p.querySelector("video"); if (v) { v.pause(); v.classList.remove("live"); } };
  if (matchMedia("(hover:hover)").matches) $$(".card").forEach(c => {
    const p = c.querySelector(".pic");
    c.onmouseenter = c.onfocus = () => live(p); c.onmouseleave = c.onblur = () => rest(p);
  });
  else {
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? live(e.target) : rest(e.target)), { threshold: .7 });
    $$(".pic").forEach(p => io.observe(p));
  }

  /* Film index: pointing at a name changes the big screen */
  const stage = $("#stage"), sv = stage.querySelector("video"), items = $$("#list button");
  let cur, seen = false;
  const choose = b => {
    if (cur == b) return; cur = b;
    items.forEach(x => x.classList.toggle("on", x == b));
    sv.poster = `images/${b.dataset.id}.jpg`; sv.src = `previews/${b.dataset.id}.mp4`;
    if (seen && !calm && !small.matches) go(sv);
  };
  items.forEach(b => b.onmouseenter = b.onfocus = () => choose(b));
  choose(items[0]);
  stage.onclick = () => watch(all.find(f => f.id == cur.dataset.id));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen && !calm ? go(sv) : sv.pause(); }).observe(stage);

  /* Reel rail: drag, wheel or arrows */
  const rail = $("#rail"); let down = null, moved = 0;
  rail.onpointerdown = e => { if (e.pointerType == "mouse" && !e.button) { down = [e.clientX, rail.scrollLeft]; moved = 0; } };
  addEventListener("pointermove", e => { if (!down) return; moved = Math.abs(e.clientX - down[0]); if (moved > 6) { rail.classList.add("drag"); rail.scrollLeft = down[1] - e.clientX + down[0]; } });
  addEventListener("pointerup", () => { down = null; setTimeout(() => { rail.classList.remove("drag"); moved = 0; }); });
  rail.ondragstart = e => e.preventDefault();
  const push = d => rail.scrollBy({ left: d * rail.clientWidth * .7, behavior: calm ? "auto" : "smooth" });
  $("#prev").onclick = () => push(-1); $("#next").onclick = () => push(1);
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-id]"); if (b && moved <= 6) watch(all.find(f => f.id == b.dataset.id));
  });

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
  $("#pace").oninput = pace; pace();
  const beat = t => { if (!on) return; if (t - since > every * 1000) cutTo(shot + 1); requestAnimationFrame(beat); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting == on) return;
    on = e.isIntersecting;
    if (on) { if (!demo.src) demo.src = clip; go(demo); cutTo(shot); requestAnimationFrame(beat); } else demo.pause();
  }, { threshold: .3 }).observe(demo);
  $("#use").onclick = () => {
    const line = `Feel: ${mood()}, a cut about every ${every.toFixed(1)} seconds, ${looks[look][0].toLowerCase()} look.`, m = $("#f-msg");
    m.value = [line, ...m.value.split("\n").filter(l => l && !l.startsWith("Feel: "))].join("\n");
  };

  /* Contact */
  const wa = SITE.whatsapp.replace(/\D/g, "");
  $("#city").textContent = SITE.city; $("#city").hidden = !SITE.city;
  $("#links").innerHTML = [[wa && `https://wa.me/${wa}`, "WhatsApp"], [SITE.email && `mailto:${SITE.email}`, SITE.email], [SITE.instagram, "Instagram"], [SITE.youtube, "YouTube"]]
    .filter(l => l[0]).map(([h, t]) => `<li><a href="${esc(h)}"${/^http/.test(h) ? ' target="_blank" rel="noopener"' : ""}>${esc(t)}</a></li>`).join("");
  $("#send").textContent = wa ? "Send on WhatsApp" : SITE.email ? "Send by email" : "Send enquiry";
  $("#form").onsubmit = e => {
    e.preventDefault();
    const d = new FormData(e.target), date = d.get("date");
    const text = [`Hi ${SITE.name}, I'm ${d.get("name")}.`, `I need: ${d.get("kind")}`, date && `Event date: ${date.split("-").reverse().join("/")}`, d.get("msg")].filter(Boolean).join("\n");
    if (wa) open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    else if (SITE.email) location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(d.get("kind") + " enquiry")}&body=${encodeURIComponent(text)}`;
    $("#status").textContent = wa ? "WhatsApp is opening with your message. Press send there." : SITE.email ? "Your email app is opening with the message." : "Enquiries aren't connected yet. Add a WhatsApp number or email in config.js.";
  };
}
