/* The introduction behind the hanging tag. Swipe to slice the screen; the halves fall and show the next layer.
   At the end the visitor's own cuts are played back as a film, on the beat of the song. */
const startCutMe = (() => {
  /* the song: a soft loop while they cut, then the swell at 31 s starts the film and its loudest hit, 36.5 s, is the fireworks */
  const BEAT = .55, QUIET = [2.1, 27.5], SWELL = 31, DIR = "cutme/", box = document.querySelector("#cutme"), cv = box.querySelector("canvas"), c = cv.getContext("2d"), $ = s => box.querySelector(s);
  const LAYERS = [
    { face: 1, say: "Hello, I’m Kulshresth.", how: "Swipe across me to cut" },
    { photo: 1, say: "This is the real me.", how: "Nice cut. Do it again" },
    { clip: "haldi", x: .42, small: "I keep every", big: "Haldi petal", how: "Keep cutting" },
    { clip: "sangeet", x: .53, small: "every", big: "Sangeet step", how: "Any direction you like" },
    { clip: "varmala", x: .44, small: "every", big: "Varmala", how: "One more after this" },
    { clip: "firework", x: .42, small: "to the very", big: "Last firework", how: "Make your final cut" },
    { black: 1, say: "Now watch your film.", how: "" }
  ];
  const pics = {}, clips = {};
  const pic = src => pics[src] ||= Object.assign(new Image(), { src });
  let ready = false;
  const warm = () => {
    if (ready) return; ready = true;
    ["smile", "held", "pulled", "dazed", "kiss", "hovered"].forEach(f => pic(`images/face/${f}.webp`)); pic("images/me-dog.jpg");
    LAYERS.forEach(l => l.clip && pic(DIR + l.clip + ".jpg"));
    song();
  };
  /* the moving clips only load once the intro is really open */
  const roomFor = () => LAYERS.forEach(l => { if (!l.clip || clips[l.clip]) return; const v = clips[l.clip] = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", src: DIR + l.clip + ".mp4" }); v.setAttribute("aria-hidden", "true"); box.append(v); });

  /* closing gives the connection back, or the next film a visitor opens waits behind these clips */
  const rest = () => { Object.keys(clips).forEach(k => { const v = clips[k]; v.pause(); v.remove(); v.removeAttribute("src"); v.load(); delete clips[k]; }); };

  /* Sound: the song starts muffled and opens up a little with every cut */
  let ac, buf, src, low, vol, quiet = false, asked;
  const song = () => asked ||= fetch(DIR + "song.m4a").then(r => r.arrayBuffer()).catch(() => null);
  const tune = async () => {
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
      if (!low) { low = ac.createBiquadFilter(); low.type = "lowpass"; vol = ac.createGain(); low.connect(vol).connect(ac.destination); }
      vol.gain.value = quiet ? 0 : .8;
      if (!buf) { const raw = await song(); if (raw) buf = await ac.decodeAudioData(raw.slice(0)); }
    } catch { /* no sound is fine */ }
  };
  const hush = () => { try { src?.stop(); } catch { } src = null; };
  const spin = (at, open, loud, end = QUIET[1]) => {
    if (!buf) return; hush();
    src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = QUIET[0]; src.loopEnd = end;
    const g = ac.createGain(); g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(loud, ac.currentTime + .5); src.connect(g).connect(low); src.fade = g;
    low.frequency.cancelScheduledValues(ac.currentTime); low.frequency.setValueAtTime(open, ac.currentTime); src.start(0, at);
  };
  const slice = () => {
    if (!ac || !vol) return; const t = ac.currentTime, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "bandpass"; f.Q.value = 1.4; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(7500, t + .16); g.gain.value = .35; n.buffer = b; n.connect(f).connect(g).connect(vol); n.start();
  };

  /* Drawing */
  let sharp = 1.75, pace = 16, W = 0, H = 0, R = 1, opts = {}, on = false, now = 0, idx = 0, shown = 0, falls = [], stroke = null, cuts = [], film = null, mood = "smile", ended = false;
  const size = () => { R = Math.min(devicePixelRatio || 1, sharp); W = box.clientWidth; H = box.clientHeight; cv.width = W * R; cv.height = H * R; };
  const ok = i => i.complete && i.naturalWidth;
  const cover = (im, iw, ih, z, px) => { const r = Math.max(W / iw, H / ih) * z, sw = W / r, sh = H / r; c.drawImage(im, (iw - sw) * px, (ih - sh) / 2, sw, sh, 0, 0, W, H); };
  const word = (s, x, y, px, font, al = "center") => { c.font = `${px}px ${font}`; c.textAlign = al; c.fillStyle = "#fff"; c.shadowColor = "#000a"; c.shadowBlur = 26 * R; c.fillText(s, x, y); c.shadowBlur = 0; };
  const TALL = 'Anton,Impact,"Arial Narrow",sans-serif', HAND = '"Kaushan Script",cursive';
  const fit = (s, w, max) => { c.font = `100px ${TALL}`; return Math.min(max, 100 * w / c.measureText(s).width); };
  const room = k => { c.fillStyle = "#120203"; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W / 2, H * .42, 10, W / 2, H * .42, Math.max(W * .6, H * .75)); g.addColorStop(0, "#cf121c"); g.addColorStop(.45, "#7d0a11"); g.addColorStop(1, "#120203"); c.save(); c.globalAlpha *= k; c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); };
  const title = (small, big, k, tallest = .24) => {
    const px = fit(big.toUpperCase(), Math.min(W * .9, 1100), H * tallest), y = H - 128, up = (1 - k) * 40;
    c.save(); c.globalAlpha *= k; word(big.toUpperCase(), W / 2, y + up, px, TALL); word(small, W / 2, y - px * .98 + up * 1.6, Math.max(34, px * .36), HAND); c.restore();
  };
  const paint = (i, age, words = true) => {
    const l = LAYERS[i], t = Math.min(1, age / .5), k = 1 - (1 - t) ** 3;
    c.save();
    if (l.face) {
      room(1); const s = Math.min(H * .98, W * 1.5), lift = H * .07, im = pic(`images/face/${mood}.webp`), bob = opts.calm ? 0 : Math.sin(now / 700) * 4;
      if (ok(im)) c.drawImage(im, W / 2 - s / 2, H - s - lift + bob, s, s);
      const g = c.createLinearGradient(0, H * .5, 0, H); g.addColorStop(0, "#12020300"); g.addColorStop(.84, "#120203"); c.fillStyle = g; c.fillRect(0, H * .5, W, H * .5);
      if (words) title("Hello, I’m", "Kulshresth", k, .15);
    } else if (l.photo) {
      room(.8); const im = pic("images/me-dog.jpg"), wide = W > H * 1.1, w = wide ? Math.min(H * .6, W * .42) : Math.min(W * .8, H * .5), h = w * 938 / 900, x = wide && words ? W * .32 : W / 2, y = wide ? H * .44 : H * .41, p = w * .035;
      c.save(); c.translate(x, y); c.rotate(-.045 + (1 - k) * .12); c.scale(1 + (1 - k) * .15, 1 + (1 - k) * .15); c.shadowColor = "#000b"; c.shadowBlur = 50 * R; c.shadowOffsetY = 24 * R; c.fillStyle = "#f6f1ec"; c.fillRect(-w / 2 - p, -h / 2 - p, w + p * 2, h + p * 4.4); c.shadowColor = "transparent"; if (ok(im)) c.drawImage(im, -w / 2, -h / 2, w, h); c.restore();
      if (words) { if (wide) { const px = fit("REAL ME", W * .34, H * .3); c.globalAlpha = k; word("This is the", W * .75, H * .47 - px * .62, px * .4, HAND); word("REAL ME", W * .75, H * .47 + px * .45, px, TALL); } else title("This is the", "Real me", k); }
    } else if (l.clip) {
      const v = clips[l.clip], p = pic(DIR + l.clip + ".jpg"), z = 1 + .14 * (1 - k) + Math.min(.06, age * .012); c.fillStyle = "#120203"; c.fillRect(0, 0, W, H);
      if (v?.readyState > 1) cover(v, v.videoWidth, v.videoHeight, z, l.x); else if (ok(p)) cover(p, p.naturalWidth, p.naturalHeight, z, l.x);
      if (words) { const g = c.createLinearGradient(0, H * .4, 0, H); g.addColorStop(0, "#12020300"); g.addColorStop(1, "#120203d9"); c.fillStyle = g; c.fillRect(0, H * .4, W, H * .6); title(l.small, l.big, k); }
    } else {
      room(.35); const px = fit("YOUR FILM", W * .86, H * .3); c.globalAlpha = k; word(`${cuts.length} cuts, all yours`, W / 2, H * .5 - px * .72, Math.max(30, px * .3), HAND); word("YOUR FILM", W / 2, H * .5 + px * .4, px, TALL);
    }
    c.restore();
  };
  /* one half of a sliced layer, on its way down */
  const half = (f, side) => {
    const t = (now - f.t0) / 1000 * f.speed, nx = -Math.sin(f.a), ny = Math.cos(f.a), L = W + H, d = (14 * Math.min(1, t * 14) + (opts.calm ? 0 : 1500 * t * t)) * side;
    c.save(); if (opts.calm) c.globalAlpha = Math.max(0, 1 - t * 2.5);
    c.translate(nx * d, ny * d + (opts.calm ? 0 : 900 * t * t)); c.translate(f.x, f.y); c.rotate(opts.calm ? 0 : side * f.spin * t * t); c.save(); c.rotate(f.a); c.beginPath(); c.rect(-L * 1.5, side > 0 ? 0 : -L * 1.5, L * 3, L * 1.5); c.restore();
    c.clip(); c.translate(-f.x, -f.y); paint(f.layer, 9, f.words); c.translate(f.x, f.y); c.rotate(f.a);
    c.strokeStyle = "#fff"; c.lineWidth = 5; c.globalAlpha *= .9; c.beginPath(); c.moveTo(-L, 0); c.lineTo(L, 0); c.stroke(); c.restore();
  };
  const sparks = [];
  const burst = (x, y, a) => { if (opts.calm) return; for (let i = 0; i < 46; i++) { const q = (Math.random() - .5) * Math.max(W, H), s = (Math.random() - .5) * 900; sparks.push({ x: x + Math.cos(a) * q, y: y + Math.sin(a) * q, vx: -Math.sin(a) * s, vy: Math.cos(a) * s - 160, t: now, l: 300 + Math.random() * 500 }); } };

  const say = () => { const l = LAYERS[idx]; $(".say").textContent = l.say || `${l.small} ${l.big}`; $(".how").textContent = l.how; [...$(".reelbar").children].forEach((e, i) => e.style.setProperty("--k", i < idx ? 1 : 0)); };
  const next = (x, y, a, speed, words) => {
    falls.push({ layer: idx, x, y, a, t0: now, speed, spin: .5 + Math.random() * .7, words }); burst(x, y, a);
    idx++; shown = now; const v = clips[LAYERS[idx].clip]; if (v && !opts.calm) { v.playbackRate = film ? 1 : .75; v.play().catch(() => { }); }
  };
  const cut = (x, y, a) => {
    if (film || ended || idx >= 6 || now - shown < 260) return;
    if (idx == 0) mood = "dazed"; cuts.push({ x: x / W, y: y / H, a }); slice(); navigator.vibrate?.(18); next(x, y, a, 1, true); say();
    if (low) low.frequency.linearRampToValueAtTime(900 + 900 * idx, ac.currentTime + .6);
    if (idx == 6) roll();
  };
  /* The playback: one bar to breathe, the drop, then two beats a shot, using the visitor's own cuts */
  const roll = () => {
    spin(SWELL - BEAT * 4, 18000, .9, 48.5); film = { t0: now, n: -1 }; box.classList.add("film"); $(".how").textContent = "";
  };
  const direct = () => {
    const b = (now - film.t0) / 1000 / BEAT - 4; if (b < 0) return;
    const n = Math.min(5, Math.floor(b / 2));
    [...$(".reelbar").children].forEach((e, i) => e.style.setProperty("--k", Math.max(0, Math.min(1, b / 2 - i))));
    if (n > film.n) {
      const q = cuts[Math.max(0, n - 1)] || cuts[0]; if (film.n < 0) { falls.push({ layer: 6, x: W / 2, y: H / 2, a: 0, t0: now, speed: 1.35, spin: .4, words: true }); idx = -1; } else falls.push({ layer: idx, x: q.x * W, y: q.y * H, a: q.a, t0: now, speed: 1.35, spin: .6, words: false });
      if (n) burst(q.x * W, q.y * H, q.a); film.n = idx = n; shown = now; mood = "kiss"; const v = clips[LAYERS[n].clip]; if (v && !opts.calm) { v.currentTime = 0; v.playbackRate = 1; v.play().catch(() => { }); }
    }
    if (b > 13 && !ended) { ended = true; box.classList.add("done"); $(".say").textContent = "You lived it once. I help you live it again."; $(".ends .red").focus({ preventScroll: true }); if (src?.fade) src.fade.gain.setTargetAtTime(.6, ac.currentTime + 3, 1.5); }
  };
  const frame = t => {
    if (!on) return;
    /* a slow phone gets a lighter picture instead of a jerky one */
    if (t - now < 200) { pace += (t - now - pace) * .05; if (pace > 27 && R > 1) { sharp = 1; pace = 16; size(); } }
    now = t; if (film) direct();
    c.setTransform(R, 0, 0, R, 0, 0); c.globalAlpha = 1; const age = (now - shown) / 1000;
    paint(idx, age, !film);
    if (ended) { const k = Math.min(1, ((now - film.t0) / 1000 / BEAT - 17) * .5), g = c.createLinearGradient(0, H * .3, 0, H); g.addColorStop(0, "#12020300"); g.addColorStop(1, "#120203e6"); c.save(); c.globalAlpha = k; c.fillStyle = g; c.fillRect(0, H * .3, W, H * .7); const px = fit("LIVE IT AGAIN", Math.min(W * .9, 960), H * .22), y = H - 160; word("LIVE IT AGAIN", W / 2, y, px, TALL); word("You lived it once. I help you", W / 2, y - px * 1.02, Math.min(px * .42, W * .068), HAND); c.restore(); }
    falls = falls.filter(f => (now - f.t0) / 1000 * f.speed < 1.15);
    for (let i = falls.length; i--;) { half(falls[i], 1); half(falls[i], -1); }
    for (let i = sparks.length; i--;) { const s = sparks[i], q = (now - s.t) / 1000; if (q * 1000 > s.l) { sparks.splice(i, 1); continue; } c.globalAlpha = 1 - q * 1000 / s.l; c.fillStyle = i % 3 ? "#ffd7a0" : "#fff"; c.fillRect(s.x + s.vx * q, s.y + s.vy * q + 700 * q * q, 3, 3); }
    c.globalAlpha = 1;
    /* a dashed line shows where to cut until the first one lands */
    if (!cuts.length && !film && !stroke && now - shown > 700) {
      const k = opts.calm ? 1 : Math.min(1, ((now - shown - 700) % 2600) / 1300), e = 1 - (1 - k) ** 3, x0 = W * .1, y0 = H * .6, x1 = W * .9, y1 = H * .3, x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
      c.setLineDash([14, 12]); c.lineWidth = 3; c.strokeStyle = "#fff"; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.fillStyle = "#ffffff40"; c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
    }
    if (stroke) { const p = stroke.p.filter(q => now - q[2] < 170); if (p.length > 1) { c.lineCap = "round"; for (let i = 1; i < p.length; i++) { const w = i / p.length; c.strokeStyle = "#ff5a50"; c.globalAlpha = .5 * w; c.lineWidth = 20 * w; c.beginPath(); c.moveTo(p[i - 1][0], p[i - 1][1]); c.lineTo(p[i][0], p[i][1]); c.stroke(); c.strokeStyle = "#fff"; c.globalAlpha = 1; c.lineWidth = 6 * w; c.stroke(); } } c.globalAlpha = 1; }
    requestAnimationFrame(frame);
  };

  /* Hands */
  const done = (x, y) => { const s = stroke, dx = x - s.x, dy = y - s.y; s.used = true; cut((x + s.x) / 2, (y + s.y) / 2, Math.hypot(dx, dy) < 24 ? -.5 + Math.random() : Math.atan2(dy, dx)); };
  cv.onpointerdown = e => { if (stroke || e.button) return; cv.setPointerCapture(e.pointerId); stroke = { id: e.pointerId, x: e.clientX, y: e.clientY, p: [[e.clientX, e.clientY, now]] }; if (idx == 0 && !film) mood = "held"; };
  cv.onpointermove = e => { if (stroke?.id != e.pointerId) return; const x = e.clientX, y = e.clientY; stroke.p.push([x, y, now]); if (stroke.used) return; const l = Math.hypot(x - stroke.x, y - stroke.y); if (idx == 0 && !film && l > 20) mood = "pulled"; if (l > Math.min(W, H) * .5) done(x, y); };
  cv.onpointerup = e => { if (stroke?.id != e.pointerId) return; if (!stroke.used) done(e.clientX, e.clientY); stroke = null; };
  cv.onpointercancel = () => { stroke = null; if (!cuts.length) mood = "smile"; };
  box.onkeydown = e => { if ((e.key == " " || e.key == "Enter") && !e.target.closest("button")) { e.preventDefault(); if (!e.repeat) cut(W / 2, H / 2, -1 + Math.random() * 2); } };
  addEventListener("resize", () => { if (on) size(); });
  document.addEventListener("visibilitychange", () => { if (on && ac) document.hidden ? ac.suspend() : ac.resume(); });

  const reset = () => { idx = 0; falls = []; cuts = []; film = null; ended = false; stroke = null; sparks.length = 0; mood = "smile"; now = shown = performance.now(); box.classList.remove("film", "done"); say(); spin(7, 900, .95); };
  $("[data-mute]").onclick = e => { quiet = !quiet; e.target.textContent = quiet ? "Sound off" : "Sound on"; if (vol) vol.gain.value = quiet ? 0 : .8; };
  $("[data-shut]").onclick = () => box.close();
  $(".ends .red").onclick = () => { box.close(); opts.onTalk?.(); };
  $(".ends .btn:not(.red)").onclick = () => { reset(); box.focus(); };
  box.onclose = () => { on = false; hush(); ac?.suspend(); rest(); opts.onClose?.(); };
  $(".reelbar").innerHTML = "<i></i>".repeat(6); box.tabIndex = -1;

  const open = async o => {
    if (box.open) return; opts = o; warm(); roomFor(); const t = tune(); box.showModal(); box.focus(); size(); reset(); on = true; requestAnimationFrame(frame);
    const r = o.from; if (!o.calm && r) box.animate([{ transform: `translate(${r.left + r.width / 2 - W / 2}px,${r.top + r.height / 2 - H / 2}px) rotate(${o.tilt}rad) scale(${r.width / W},${r.height / H})`, borderRadius: "60px" }, { transform: "none", borderRadius: "0" }], { duration: 520, easing: "cubic-bezier(.2,.9,.25,1)" });
    await t; if (on && !src && !film) spin(7, 900 + 900 * idx, .95);
  };
  open.warm = warm;
  /* the song and the first stills are small: fetch them once the page has settled, so the tag opens with sound */
  addEventListener("load", () => setTimeout(() => { if (navigator.connection?.saveData) return; song(); LAYERS.forEach(l => l.clip && pic(DIR + l.clip + ".jpg")); }, 2500));
  return open;
})();
