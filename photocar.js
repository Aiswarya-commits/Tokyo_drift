/* Cars shown with real photos instead of a 3D model.
   The photos are stored as frames on sheets, 8 frames to a sheet, 2 across.
   A car's "photo" in products.js names its folder. Everything else has the Jaguar's values below
   unless the car sets its own:
   frames  how many             cell   [width, height] of the drawing area
   parts   [first sheet, frame width, frame height, distance from the top of the drawing area]
   start   frame shown at rest  steps  [go to frame, seconds, pause], repeated
   hover   frames to pass through on a card        curve  [frame, turntable angle, camera height]
   plane   [width, height, lift] of the picture on the turntable */
const PhotoCar = (() => {
  const store = {}, usual = { frames: 40, cell: [1400, 560], parts: [[0, 1400, 560, 0]], start: 0, steps: [[21, 1.7, .9], [39, 1.15, 1.9], [21, 1.15, .8], [0, 1.5, 1.8]], hover: [0, 39, 0], curve: [[0, -.6, .17], [21, -.6, .17], [39, .55, .17]], plane: [5.2, 2.08, .82] };
  const plan = p => p.photo.plan ||= { ...usual, ...p.photo };
  const ease = k => k * k * (3 - 2 * k);
  const sheet = (p, n) => {
    const key = p.photo.folder + n; if (store[key]) return store[key];
    const img = new Image, s = store[key] = { img, ok: false }; img.src = p.photo.folder + (n + 1) + '.webp';
    s.wait = img.decode().then(() => { s.ok = true }).catch(() => { delete store[key] }); return s;
  };
  const all = p => Promise.all(Array.from({ length: Math.ceil(plan(p).frames / 8) }, (_, n) => sheet(p, n).wait));
  // draws frame f (fractions blend two neighbours) into a box; false while its photos are still loading
  const paint = (x, p, f, X, Y, w) => {
    const { frames, cell: [W, H], parts } = plan(p), a = Math.min(frames - 1, Math.max(0, Math.floor(f))), k = f - a, h = w * H / W, z = w / W;
    const one = i => { const s = sheet(p, i >> 3), j = i & 7; if (!s.ok) return false; const [, fw, fh, top] = parts.filter(q => q[0] <= i >> 3).pop(); x.drawImage(s.img, (j & 1) * fw, (j >> 1) * fh, fw, fh, X, Y + top * z, w, fh * w / fw); return true };
    if (!sheet(p, a >> 3).ok) return false;
    x.clearRect(X, Y, w, h); one(a); if (k > .02 && a < frames - 1) { x.globalAlpha = k; one(a + 1); x.globalAlpha = 1 } return true;
  };
  // small still picture for cards, the car strip, the cart and the view buttons
  const still = async (c, p, f = plan(p).start) => {
    const { frames, cell: [W, H], start } = plan(p), tall = H / W > .5;
    const w = Math.max(2, Math.round((c.clientWidth || 160) * Math.min(2, devicePixelRatio || 1))), h = Math.round(w * (c.clientHeight / c.clientWidth || .75));
    const s = sheet(p, Math.min(frames - 1, Math.floor(f)) >> 3); c.want = f; if (!s.ok) { await s.wait; if (c.want !== f) return }
    if (!s.ok) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    const x = c.getContext('2d'), full = w * H / W, low = tall ? angle(p, f, 2) : .17, z = tall && full > h ? 1 - (1 - h / full) * Math.min(1, (low - .17) / .4) : 1, X = w * (1 - z) / 2, y = tall ? h / 2 - full * z * (.5 - .04 * (1 - Math.min(1, (low - .17) / .4))) : (h - full) / 2 + h * .05; x.clearRect(0, 0, w, h);
    paint(x, p, f, X, y, w * z);
    x.save(); x.globalCompositeOperation = 'destination-over'; x.translate(w / 2, tall ? y + full * z * .66 : y + w * .365); x.scale(z, Math.max(.1, Math.sin(low) * .6)); const g = x.createRadialGradient(0, 0, 0, 0, 0, w * .46); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.6, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-w / 2, -w / 2, w, w); x.restore();
  };
  // reads the turntable angle (1) or camera height (2) for a frame
  const angle = (p, f, n) => { const c = plan(p).curve; if (f <= c[0][0]) return c[0][n]; for (let i = 1; i < c.length; i++) if (f <= c[i][0]) return c[i - 1][n] + (c[i][n] - c[i - 1][n]) * (f - c[i - 1][0]) / (c[i][0] - c[i - 1][0]); return c[c.length - 1][n] };
  // frame to show on a card that is being hovered over; yaw runs from .62 through one full turn
  const hover = (p, yaw) => { const h = plan(p).hover, u = ((yaw - .62) / Math.PI / 2 % 1 + 1) % 1 * (h.length - 1), i = Math.min(h.length - 2, Math.floor(u)); return h[i] + (h[i + 1] - h[i]) * ease(u - i) };
  // plays by itself, step after step
  const player = (p, calm) => {
    const { steps, start, frames } = plan(p), LAST = frames - 1; let f = start, from = start, i = 0, t = -1.1, clock = 0, rest = 0, goal = null;
    const next = () => { for (let j = 0; j < steps.length; j++) { const a = j ? steps[j - 1][0] : start, b = steps[j][0]; if (Math.abs(f - b) > .5 && f >= Math.min(a, b) - .5 && f <= Math.max(a, b) + .5) return j } return 0 };
    return {
      get f() { return f }, get sway() { return calm ? 0 : .13 * Math.sin(clock * .7 - 1.2) },
      get yaw() { return angle(p, f, 1) + this.sway }, get pitch() { return angle(p, f, 2) },
      go(dt, held) {
        clock += dt; if (held) { rest = 2.5; return }
        if (goal !== null) { const d = goal - f, m = dt * 20; f = calm || Math.abs(d) <= m ? goal : f + Math.sign(d) * m; if (f === goal) { goal = null; rest = 4 } return }
        if (calm) return; if (rest > 0) { rest -= dt; from = f; t = 0; if (rest <= 0) i = next(); return }
        t += dt; const [to, time, hold] = steps[i]; if (t > 0) f = from + (to - from) * ease(Math.min(1, t / time)); if (t > time + hold) { i = (i + 1) % steps.length; from = f; t = 0 }
      },
      nudge(d) { goal = null; f = Math.min(LAST, Math.max(0, f + d)) },
      seek(n) { if (n < 0) { f = from = start; i = rest = 0; t = -1.1; goal = null } else goal = n }
    };
  };
  // the version that stands on the 3D turntable
  const stand = (T, p, blob, calm) => {
    const { cell: [W, H], plane: [pw, ph, lift] } = plan(p), g = new T.Group, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; map.generateMipmaps = false; map.minFilter = T.LinearFilter;
    const card = new T.Mesh(new T.PlaneGeometry(pw, ph), new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); card.position.y = lift; card.renderOrder = 5;
    const dark = new T.Mesh(new T.PlaneGeometry(5, 2.5), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); dark.rotation.x = -Math.PI / 2; dark.position.y = .006; dark.renderOrder = 4;
    const swing = new T.Group; swing.add(card); g.add(dark, swing); g.paint = { color: new T.Color }; g.film = player(p, calm); card.visible = false;
    let ready = false, drawn = -1; all(p).then(() => { ready = true });
    g.run = (dt, held) => { if (ready) g.film.go(dt, held); const f = Math.round(g.film.f * 50) / 50; if (f !== drawn && paint(x, p, f, 0, 0, W)) { drawn = f; map.needsUpdate = true; card.visible = true } return g.film.yaw };
    g.face = turned => { swing.rotation.y = g.film.sway - turned - g.rotation.y; card.rotation.x = .17 - g.film.pitch; card.position.y = lift * Math.cos(card.rotation.x); card.position.z = lift * Math.sin(-card.rotation.x) * -1 };
    return g;
  };
  return { still, stand, hover, last: p => plan(p).frames - 1 };
})();