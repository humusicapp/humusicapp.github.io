// hum website: animated waves (same style as the app's visualizer), effects demo, scroll reveals.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // only skips the big tilts, the music motion stays

  // ───────── a made-up song: kick drum, hi-hats, a vocal line, all as 48 frequency bands
  const N = 48, BEAT = 60 / 112;
  const seed = Array.from({ length: N }, (_, i) => ({ f: 0.6 + ((i * 7919) % 97) / 40, p: (i * 3571) % 628 / 100 }));
  const FX = {
    off:    { name: 'Normal',         desc: 'The song as it was mixed.',                     bass: 1,   kick: 1,   mid: 1,   high: 1,   spin: 0 },
    bass:   { name: 'Bass boost',     desc: 'Deep, punchy low end you can feel.',            bass: 1.35, kick: 1.45, mid: .95, high: .95, spin: 0 },
    max:    { name: 'Bass boost max', desc: 'Everything shakes. Clean, not crackly.',        bass: 1.6, kick: 1.9, mid: .9,  high: .9,  spin: 0 },
    vocal:  { name: 'Vocals',         desc: 'Voices step forward, the mud steps back.',      bass: .8,  kick: .85, mid: 1.6, high: 1.1, spin: 0 },
    eightd: { name: '8D audio',       desc: 'The sound slowly circles around your head.',    bass: 1,   kick: 1,   mid: 1,   high: 1,   spin: 1 },
  };
  let fx = FX.off, mix = { ...FX.off };

  function spectrum(t) {
    const ph = t % BEAT, kick = Math.exp(-ph / 0.11), hat = Math.exp(-((t + BEAT / 2) % BEAT) / 0.045);
    const snare = Math.exp(-((t + BEAT) % (BEAT * 2)) / 0.09) * (Math.floor(t / BEAT) % 2);
    const sing = 0.5 + 0.5 * Math.sin(t * 1.7) * Math.sin(t * 0.43 + 1);
    const out = new Array(N);
    for (let i = 0; i < N; i++) {
      const x = i / N, s = seed[i];
      let v = 0.42 * Math.pow(1 - x, 1.4) + 0.06 + 0.07 * Math.sin(t * s.f * 2 + s.p);
      if (x < 0.16) v += kick * 0.55 * mix.kick * (1 - x / 0.16) + 0.12 * (mix.bass - 1);
      if (x < 0.22) v *= mix.bass;
      if (x > 0.25 && x < 0.62) v += (0.22 * sing + 0.08 * Math.sin(t * 6 + i)) * Math.sin(Math.PI * (x - 0.25) / 0.37) * mix.mid;
      if (x > 0.3 && x < 0.55) v += snare * 0.25;
      if (x > 0.6) v += hat * 0.3 * (x - 0.6) / 0.4 * mix.high;
      v = Math.max(0, v);
      out[i] = v < .62 ? v : .62 + .36 * Math.tanh((v - .62) / .36); // soft ceiling, so loud bass stays round
    }
    return out;
  }

  // ───────── smoothing, like the app: quick to rise, slow to fall, plus a lazy layer
  const fast = new Array(N).fill(0), slow = new Array(N).fill(0);
  function step(t) {
    for (const k in mix) if (typeof mix[k] === 'number') mix[k] += (fx[k] - mix[k]) * 0.06; // glide between effects
    const src = spectrum(t);
    for (let i = 0; i < N; i++) {
      const v = Math.pow(src[i], 1.2);
      fast[i] = v > fast[i] ? fast[i] + (v - fast[i]) * 0.5 : fast[i] * 0.9;
      slow[i] = v > slow[i] ? slow[i] + (v - slow[i]) * 0.15 : slow[i] * 0.96;
    }
  }

  // mirror (bass in the middle), smooth, fade the edges
  function shape(lv) {
    const half = lv.map((v, i) => ((lv[i - 1] ?? v) + v * 2 + (lv[i + 1] ?? v)) / 4);
    const pts = [...half.slice().reverse(), ...half];
    return pts.map((v, i) => v * Math.pow(Math.sin(Math.PI * (i + 0.5) / pts.length), 0.6));
  }
  // smooth curve; `c` is where the middle sits (0..1), so 8D can swing it left and right
  function curve(g, w, base, maxH, pts, c, close) {
    const half = pts.length / 2, X = i => i < half ? (i / half) * c * w : c * w + ((i - half) / (half - 1)) * (1 - c) * w;
    g.beginPath(); g.moveTo(0, base);
    let px = 0, py = base - pts[0] * maxH; g.lineTo(px, py);
    for (let i = 1; i < pts.length; i++) {
      const x = X(i), y = base - pts[i] * maxH;
      g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); px = x; py = y;
    }
    g.lineTo(w, py); g.lineTo(w, base);
    if (close) g.closePath();
  }
  const GLOW = '244, 200, 166', VIOLET = '200, 150, 255';
  function wave(g, w, h, pts, c, maxH, col, fillA, lineA, blur, lw) {
    const f = g.createLinearGradient(0, h, 0, h - maxH);
    f.addColorStop(0, `rgba(${col}, ${fillA})`); f.addColorStop(1, `rgba(${col}, 0)`);
    curve(g, w, h, maxH, pts, c, true); g.fillStyle = f; g.fill();
    if (!lineA) return;
    g.save(); g.shadowColor = `rgba(${col}, .9)`; g.shadowBlur = blur;
    curve(g, w, h, maxH, pts, c, false); g.strokeStyle = `rgba(${col}, ${lineA})`; g.lineWidth = lw; g.stroke(); g.restore();
  }

  // ───────── canvases
  function fit(cv) {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    return [g, w, h];
  }
  const bg = $('#bgWave'), mini = $('#miniWave'), stage = $('#fxWave');
  const onScreen = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  const center = t => 0.5 + 0.3 * Math.sin(t * 1.6) * mix.spin;
  function draw(t) {
    const F = shape(fast), S = shape(slow), c = center(t);
    { const [g, w, h] = fit(bg); wave(g, w, h, S.map(v => v * 1.1), c, h * .95, VIOLET, .10, 0); wave(g, w, h, F, c, h * .8, GLOW, .12, .35, 24, 2); }
    if (onScreen(mini)) { const [g, w, h] = fit(mini); wave(g, w, h, F.map(v => Math.min(1, v * 1.3)), c, h * .95, GLOW, .42, .95, 14, 2); }
    if (onScreen(stage)) {
      const [g, w, h] = fit(stage);
      wave(g, w, h, S.map(v => v * 1.15), c, h * .8, VIOLET, .18, 0);
      wave(g, w, h, F, c, h * .66, GLOW, .26, .7, 22, 2.5);
    }
  }

  // ───────── player preview: songs change, progress moves, cover and play button pulse with the kick
  const songs = $$('.tile').map(t => ({ el: t, title: t.querySelector('b').textContent, artist: t.querySelector('span').textContent,
    a: t.querySelector('i').style.getPropertyValue('--a'), b: t.querySelector('i').style.getPropertyValue('--b') }));
  let song = 0, total = 204, pos = 72;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function playSong(i) {
    song = i % songs.length; const s = songs[song];
    songs.forEach(x => x.el.classList.toggle('playing', x === s));
    const txt = $('#nowTxt'); txt.classList.add('swap');
    setTimeout(() => {
      $('#nowTitle').textContent = s.title; $('#nowArtist').textContent = s.artist;
      $('#nowArt').style.setProperty('--a', s.a); $('#nowArt').style.setProperty('--b', s.b);
      txt.classList.remove('swap');
    }, 380);
    pos = 0; total = 170 + Math.round(Math.random() * 70);
    $('#tTotal') && ($('#tTotal').textContent = clock(total));
  }
  playSong(0); pos = 72;
  setInterval(() => playSong(song + 1), 7000);
  function player(dt) {
    pos = Math.min(total, pos + dt * 3); // a bit faster than real time, so you can see it move
    $('#progFill').style.width = (pos / total * 100).toFixed(2) + '%';
    $('#tCur').textContent = clock(pos);
  }

  // ───────── search box in the preview types by itself
  const queries = ['drake', 'lofi beats to study', 'bass boosted', 'the weeknd', 'slowed + reverb', 'gym playlist'];
  (async function type() {
    const el = $('#typed'), wait = ms => new Promise(r => setTimeout(r, ms));
    for (let q = 0; ; q = (q + 1) % queries.length) {
      for (const ch of queries[q]) { el.textContent += ch; await wait(60 + Math.random() * 70); }
      await wait(1700);
      while (el.textContent) { el.textContent = el.textContent.slice(0, -1); await wait(28); }
      await wait(400);
    }
  })();

  // ───────── everything that moves to the beat
  const beats = $$('.mark.beat'), final = $('.final'), art = $('#nowArt'), playBtn = $('#playBtn');
  function pulse(t) {
    const kick = Math.exp(-(t % BEAT) / 0.12) * Math.min(1.6, mix.kick);
    const lv = [fast[3], fast[14], fast[30]];
    beats.forEach(m => m.querySelectorAll('i').forEach((b, i) => b.style.setProperty('--s', (0.45 + Math.min(1, lv[i] * 1.25) * 0.6).toFixed(3))));
    art.style.setProperty('--k', (1 + kick * 0.05).toFixed(3));
    playBtn.style.setProperty('--k', (1 + kick * 0.08).toFixed(3));
    final.style.setProperty('--k', (1 + kick * 0.12).toFixed(3));
  }

  // ───────── scroll: progress bar, app preview tilts flat as it comes into view
  const bar = $('#scrollBar'), app = $('.app');
  app.style.transition = 'opacity .9s var(--ease)';
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    if (calm) return;
    const r = app.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * 0.75)));
    app.style.transform = `perspective(1600px) rotateX(${(16 * (1 - p)).toFixed(2)}deg) scale(${(0.92 + 0.08 * p).toFixed(3)})`;
  }

  // ───────── mouse: soft light follows, download buttons lean toward the cursor
  const spot = $('#spot'); let mx = innerWidth / 2, my = innerHeight / 3, sx = mx, sy = my;
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; document.body.classList.add('mouse'); }, { passive: true });
  document.addEventListener('pointerleave', () => document.body.classList.remove('mouse'));
  if (!calm) $$('.magnet').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });

  // ───────── one loop for everything
  let last = performance.now() / 1000;
  function frame(now) {
    const t = now / 1000, dt = Math.min(0.1, t - last); last = t;
    step(t); draw(t); player(dt); pulse(t); onScroll();
    sx += (mx - sx) * 0.12; sy += (my - sy) * 0.12; spot.style.transform = `translate(${sx}px, ${sy}px)`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ───────── effects demo
  $$('.fx').forEach(b => b.addEventListener('click', () => {
    fx = FX[b.dataset.fx];
    $$('.fx').forEach(x => x.classList.toggle('on', x === b));
    $('#fxName').textContent = fx.name; $('#fxDesc').textContent = fx.desc;
    $('#miniFx').textContent = b.dataset.fx === 'off' ? 'Effects' : fx.name;
  }));

  // ───────── headline: split into words that rise in one after another
  $$('.split').forEach(h => {
    let n = 0;
    const wrap = node => [...node.childNodes].forEach(c => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement('span'); w.className = 'w'; w.textContent = part;
          w.style.transitionDelay = `${120 + n++ * 110}ms`; frag.append(w);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') wrap(c);
    });
    wrap(h);
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add('in')));
  });

  // ───────── scroll reveals
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: 0.12 });
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = el.closest('.hero') ? `${300 + i * 90}ms` : '0ms'; rv.observe(el); });
  $$('.grid .card, .steps li, .faq details').forEach((el, i) => el.style.transitionDelay = `${(i % 3) * 110}ms`);
  rv.observe($('#steps'));

  // ───────── cards: glow and border light follow the mouse
  $$('.card').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  // ───────── download buttons: friendly message if hum.exe isn't uploaded next to this page yet
  const toast = msg => { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3600); };
  let missing = false;
  if (location.protocol.startsWith('http')) fetch('hum.exe', { method: 'HEAD' }).then(r => { missing = !r.ok; }).catch(() => {});
  $$('[data-download]').forEach(a => a.addEventListener('click', e => {
    if (missing) { e.preventDefault(); toast('The download is being updated. Try again in a minute.'); }
    else toast('Downloading hum.exe. Open it when it finishes.');
  }));
})();
