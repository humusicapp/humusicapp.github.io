// hum website: animated waves (same style as the app's visualizer), effects demo, scroll reveals.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  const onScreen = el => { const r = el.getBoundingClientRect(); return still || (r.bottom > 0 && r.top < innerHeight); };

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

  // ───────── player preview: moving progress bar
  const total = 204; let pos = 72;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function player(dt) {
    pos = (pos + dt) % total;
    $('#progFill').style.width = (pos / total * 100).toFixed(2) + '%';
    $('#tCur').textContent = clock(pos);
  }

  let last = performance.now() / 1000;
  function frame(now) {
    const t = now / 1000, dt = Math.min(0.1, t - last); last = t;
    step(t); draw(t); player(dt);
    requestAnimationFrame(frame);
  }
  if (still) { for (let i = 0; i < 40; i++) step(1 + i / 60); draw(1.6); } else requestAnimationFrame(frame);
  addEventListener('resize', () => still && draw(1.6));

  // ───────── effects demo
  $$('.fx').forEach(b => b.addEventListener('click', () => {
    fx = FX[b.dataset.fx];
    $$('.fx').forEach(x => x.classList.toggle('on', x === b));
    $('#fxName').textContent = fx.name; $('#fxDesc').textContent = fx.desc;
    $('#miniFx').textContent = b.dataset.fx === 'off' ? 'Effects' : fx.name;
    if (still) { for (let i = 0; i < 40; i++) { mix = { ...fx }; step(1 + i / 60); } draw(1.6); }
  }));

  // ───────── scroll reveals
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: 0.12 });
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = el.closest('.hero') ? `${i * 70}ms` : '0ms'; rv.observe(el); });
  $$('.grid .card, .steps li').forEach((el, i) => el.style.transitionDelay = `${(i % 3) * 90}ms`);

  // ───────── cards: glow follows the mouse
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
