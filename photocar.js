/* Cars shown with real photos instead of a 3D model.
   The photos are stored as 40 frames on 5 sheets (8 frames each, 2 across, 1400x560 per frame):
   frames 0-21 the bonnet opens, frames 22-39 the car turns to the rear. */
const PhotoCar = (() => {
  const W = 1400, H = 560, OPEN = 21, LAST = 39, store = {};
  const sheet = (p, n) => {
    const key = p.photo.folder + n; if (store[key]) return store[key];
    const img = new Image, s = store[key] = { img, ok: false }; img.src = p.photo.folder + (n + 1) + '.webp';
    s.wait = img.decode().then(() => { s.ok = true }).catch(() => { delete store[key] }); return s;
  };
  const all = p => Promise.all([0, 1, 2, 3, 4].map(n => sheet(p, n).wait));
  // draws frame f (fractions blend two neighbours) into a box; false while its photos are still loading
  const paint = (x, p, f, X, Y, w) => {
    const a = Math.min(LAST, Math.max(0, Math.floor(f))), k = f - a, h = w * H / W;
    const one = i => { const s = sheet(p, i >> 3), j = i & 7; if (!s.ok) return false; x.drawImage(s.img, (j & 1) * W, (j >> 1) * H, W, H, X, Y, w, h); return true };
    if (!sheet(p, a >> 3).ok) return false;
    x.clearRect(X, Y, w, h); one(a); if (k > .02 && a < LAST) { x.globalAlpha = k; one(a + 1); x.globalAlpha = 1 } return true;
  };
  // small still picture for cards, the car strip, the cart and the view buttons
  const still = async (c, p, f = 0) => {
    const w = Math.max(2, Math.round((c.clientWidth || 160) * Math.min(2, devicePixelRatio || 1))), h = Math.round(w * (c.clientHeight / c.clientWidth || .75));
    const s = sheet(p, Math.min(LAST, Math.floor(f)) >> 3); c.want = f; if (!s.ok) { await s.wait; if (c.want !== f) return }
    if (!s.ok) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    const x = c.getContext('2d'), y = (h - w * H / W) / 2 + h * .05; x.clearRect(0, 0, w, h);
    paint(x, p, f, 0, y, w);
    x.save(); x.globalCompositeOperation = 'destination-over'; x.translate(w / 2, y + w * .365); x.scale(1, .1); const g = x.createRadialGradient(0, 0, 0, 0, 0, w * .46); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.6, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-w / 2, -w / 2, w, w); x.restore();
  };
  // plays by itself: bonnet opens, car turns, comes back, bonnet closes
  const player = calm => {
    const steps = [[OPEN, 1.7, .9], [LAST, 1.15, 1.9], [OPEN, 1.15, .8], [0, 1.5, 1.8]]; let f = 0, from = 0, i = 0, t = -1.1, clock = 0, rest = 0, goal = null;
    const ease = k => k * k * (3 - 2 * k);
    return {
      get f() { return f }, get sway() { return calm ? 0 : .13 * Math.sin(clock * .7 - 1.2) },
      get yaw() { return -.6 + 1.15 * Math.max(0, f - OPEN) / (LAST - OPEN) + this.sway },
      go(dt, held) {
        clock += dt; if (held) { rest = 2.5; return }
        if (goal !== null) { const d = goal - f, m = dt * 20; f = calm || Math.abs(d) <= m ? goal : f + Math.sign(d) * m; if (f === goal) { goal = null; rest = 4 } return }
        if (calm) return; if (rest > 0) { rest -= dt; from = f; t = 0; if (rest <= 0) i = f < 1 ? 0 : f > LAST - 1 ? 2 : f >= OPEN ? 1 : 0; return }
        t += dt; const [to, time, hold] = steps[i]; if (t > 0) f = from + (to - from) * ease(Math.min(1, t / time)); if (t > time + hold) { i = (i + 1) % 4; from = f; t = 0 }
      },
      nudge(d) { goal = null; f = Math.min(LAST, Math.max(0, f + d)) },
      seek(n) { if (n < 0) { f = from = i = rest = 0; t = -1.1; goal = null } else goal = n }
    };
  };
  // the version that stands on the 3D turntable
  const stand = (T, p, blob, calm) => {
    const g = new T.Group, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; map.generateMipmaps = false; map.minFilter = T.LinearFilter;
    const card = new T.Mesh(new T.PlaneGeometry(5.2, 2.08), new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); card.position.y = .82; card.renderOrder = 5;
    const dark = new T.Mesh(new T.PlaneGeometry(5, 2.5), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); dark.rotation.x = -Math.PI / 2; dark.position.y = .006; dark.renderOrder = 4;
    const swing = new T.Group; swing.add(card); g.add(dark, swing); g.paint = { color: new T.Color }; g.film = player(calm); card.visible = false;
    let ready = false, drawn = -1; all(p).then(() => { ready = true });
    g.run = (dt, held) => { if (ready) g.film.go(dt, held); const f = Math.round(g.film.f * 50) / 50; if (f !== drawn && paint(x, p, f, 0, 0, W)) { drawn = f; map.needsUpdate = true; card.visible = true } return g.film.yaw };
    g.face = turned => { swing.rotation.y = g.film.sway - turned - g.rotation.y };
    return g;
  };
  return { still, stand, LAST };
})();