/* Tokyo Drift: diecast car models, built in code with three.js (r128).
   Each car is a set of numbers: x runs nose(+) to tail(-) in metres, y is up, z is across. */
const buildCar = (() => {
  const T = THREE, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
  // smooth curve through [x,y] points, x ascending
  const curve = p => {
    const m = p.map((q, i) => i && i < p.length - 1 ? (p[i + 1][1] - p[i - 1][1]) / (p[i + 1][0] - p[i - 1][0]) : 0);
    return x => {
      if (x <= p[0][0]) return p[0][1];
      for (let i = 1; i < p.length; i++) if (x <= p[i][0]) {
        const [x0, y0] = p[i - 1], [x1, y1] = p[i], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i - 1] + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * m[i];
      }
      return p[p.length - 1][1];
    };
  };
  const std = o => new T.MeshStandardMaterial(o);
  const M = {
    chrome: std({ color: 0xe8e8e8, metalness: 1, roughness: .12 }),
    glass: new T.MeshPhysicalMaterial({ color: 0x020303, roughness: .04, metalness: .3, clearcoat: 1 }),
    black: std({ color: 0x030303, roughness: .6 }),
    tyre: std({ color: 0x050505, roughness: .9 }),
    rim: std({ color: 0xb9bcbd, metalness: 1, roughness: .28 }),
    line: std({ color: 0x020202, roughness: 1 }),
    lamp: std({ color: 0xfff2d0, emissive: 0xffd68a, emissiveIntensity: .75, roughness: .15 }),
    tail: std({ color: 0x8a0303, emissive: 0xa00000, emissiveIntensity: .55, roughness: .2 }),
    amber: std({ color: 0xff8a1f, emissive: 0xc85000, emissiveIntensity: .4, roughness: .3 })
  };
  const grid = (rows, close) => { // rows of equal-length [x,y,z] arrays
    const n = rows[0].length, pos = [], idx = [];
    rows.forEach(r => r.forEach(p => pos.push(...p)));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const wheel = (r, w, spokes, rimMat) => {
    const g = new T.Group(), h = w / 2, V = (a, b) => new T.Vector2(a, b);
    const tyre = new T.Mesh(new T.LatheGeometry([V(r * .66, -h), V(r * .9, -h), V(r * .98, -h * .8), V(r, -h * .5), V(r, h * .5), V(r * .98, h * .8), V(r * .9, h), V(r * .66, h)], 48), M.tyre);
    const rim = new T.Mesh(new T.LatheGeometry([V(r * .72, h * .7), V(r * .7, h * 1.03), V(r * .66, h * 1.03), V(r * .6, h * .5), V(r * .58, -h * .2)], 48), rimMat);
    const dish = new T.Mesh(new T.CircleGeometry(r * .62, 32), M.black); dish.rotation.x = -Math.PI / 2; dish.position.y = -h * .1;
    g.add(tyre, rim, dish);
    for (let i = 0; i < spokes; i++) {
      const s = new T.Mesh(new T.BoxGeometry(r * .56, h * .3, r * (spokes > 6 ? .07 : .17)), rimMat), a = i / spokes * Math.PI * 2;
      s.position.set(Math.cos(a) * r * .35, h * .62, Math.sin(a) * r * .35); s.rotation.y = -a; s.rotation.z = .12; g.add(s);
    }
    const hub = new T.Mesh(new T.CylinderGeometry(r * .13, r * .16, h * .5, 20), rimMat); hub.position.y = h * .68; g.add(hub);
    return g;
  };

  return (c, color, stripeColor) => {
    const car = new T.Group(), N = c.nose, E = -c.tail, r = c.r, Ra = r * 1.16;
    const paint = new T.MeshPhysicalMaterial({ color, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide });
    const accent = new T.MeshPhysicalMaterial({ color: stripeColor || 0xf4efe6, roughness: .35, clearcoat: 1, side: T.DoubleSide });
    const top = curve(c.deck), mid = c.mid, md = x => Math.min(mid, top(x) - .12), e = c.box || 4.2, rad = c.round || .09;
    const W = x => { const s = x > 0 ? x / N : x / E; return c.w * (1 - (x > 0 ? c.tn : c.tt) * Math.pow(Math.abs(s), 4)) + (c.flare || 0) * (Math.exp(-(((x - c.xf) / .4) ** 2)) + Math.exp(-(((x - c.xr) / .42) ** 2))) };
    const sideZ = (x, y) => { // half width of the skin at height y
      const w = W(x), mid = md(x); if (y <= mid) return w * (1 - (c.tuck || .07) * ((mid - y) / mid) ** 1.6);
      return w * Math.pow(Math.max(0, 1 - ((y - mid) / (top(x) - mid)) ** e), 1 / e);
    };
    const bend = (x, y, z) => { // plan curve and rake of nose and tail
      const f = smooth(N - .55, N, x), b = smooth(E + .5, E, x), q = Math.min(1, Math.abs(z) / c.w);
      return [x - f * ((c.cn || .16) * q ** 3 + (c.rn || 0) * (y - .5)) + b * ((c.ct || .09) * q ** 3 + (c.rt || 0) * (y - .5)), y, z];
    };
    const bot = x => { for (const w of [c.xf, c.xr]) { const d = Math.abs(x - w); if (d < Ra) return r + Math.sqrt(Ra * Ra - d * d) } return c.clear || .19 };
    // body shell
    const xs = []; for (let i = 0; i <= 130; i++) xs.push(lerp(N, E, i / 130));
    for (let i = 1; i < 7; i++) { const d = rad * (1 - Math.cos(i / 7 * Math.PI / 2)); xs.push(N - d, E + d) }
    for (const w of [c.xf, c.xr]) for (let i = 0; i <= 20; i++) { const a = Math.PI * i / 20; xs.push(w + Math.cos(a) * Ra * .99999) } 
    for (const w of [c.xf, c.xr]) xs.push(w + Ra + 1e-4, w - Ra - 1e-4);
    xs.sort((a, b) => b - a);
    const section = x => {
      const d = Math.min(N - x, x - E), t = clamp(1 - d / rad, 0, 1), ins = rad * (1 - Math.sqrt(1 - t * t)), yT = top(x), y0 = bot(x), mid = md(x), half = [];
      const yS = Math.max(mid, y0 + .015), zb = sideZ(x, y0);
      half.push([y0 + .01, zb - .1]); half.push([y0, zb - .012]);
      for (let i = 0; i <= 8; i++) { const y = lerp(y0 + .008, yS, i / 8); half.push([y, sideZ(x, y)]) }
      const a0 = Math.asin(clamp(((yS - mid) / (yT - mid)), 0, 1) ** (e / 2));
      for (let i = 1; i <= 22; i++) { const a = lerp(a0, Math.PI / 2, i / 22); half.push([mid + (yT - mid) * Math.sin(a) ** (2 / e), Math.max(0, W(x) * Math.max(0, Math.cos(a)) ** (2 / e))]) }
      const o = half.map(([y, z]) => [y > mid ? y - ins * (y - mid) / (yT - mid) : y + ins * clamp((mid - y) / mid, 0, 1), Math.max(0, z - ins * Math.min(1, z / .3))]);
      const full = [...o.map(([y, z]) => bend(x, y, z)), ...o.slice(0, -1).reverse().map(([y, z]) => bend(x, y, -z))];
      return full;
    };
    const rows = xs.map(section), body = new T.Mesh(grid(rows), paint); car.add(body);
    for (const x of [N, E]) { // end caps
      const s = section(x), n = (s.length + 1) / 2, cap = [];
      for (let i = 0; i < n; i++) { const p = s[i], q = []; for (let j = 0; j <= 14; j++) { const z = lerp(p[2], -p[2], j / 14); q.push(bend(x, p[1], z)) } cap.push(q) }
      const m = new T.Mesh(grid(cap), paint); car.add(m);
    }
    // cabin
    const g = c.cabin, plan = [], rc = g.rc || .2, base = [];
    { // rounded rectangle, perimeter-sampled, in -1..1
      const seg = 44, k = rc; const P = [[1, -1 + k, 1, 1 - k], [0, 0], [1 - k, 1, -1 + k, 1], [0, 0], [-1, 1 - k, -1, -1 + k], [0, 0], [-1 + k, -1, 1 - k, -1], [0, 0]], C = [[1 - k, 1 - k, 0], [-1 + k, 1 - k, 1], [-1 + k, -1 + k, 2], [1 - k, -1 + k, 3]];
      for (let i = 0; i < 4; i++) {
        const l = P[i * 2], q = C[i];
        for (let j = 0; j < seg; j++) plan.push([lerp(l[0], l[2], j / seg), lerp(l[1], l[3], j / seg)]);
        for (let j = 0; j < 10; j++) { const a = (q[2] + j / 10) * Math.PI / 2; plan.push([q[0] + Math.cos(a) * k, q[1] + Math.sin(a) * k]) }
      }
      plan.push(plan[0]);
    }
    const vs = [0, .1, .13, .3, .5, .7, .88, .91, 1], ss = [.97, .92, .82, .65, .4, .15, 0], ring = [];
    const at = (px, pz, v) => {
      const xb = lerp(g.x1, g.x0, (px + 1) / 2), xt = lerp(g.t1, g.t0, (px + 1) / 2), bow = (g.bow || .07) * (1 - pz * pz) * px * (1 - v * .4);
      const x = lerp(xb, xt, v) + bow, z = pz * lerp(Math.min(g.wb, W(xb) * .97), g.wt, v ** (g.curve || 1.25));
      return [x, lerp(top(clamp(xb, E, N)) - .05, g.h - .05, v ** (g.vy || 1)), z];
    };
    vs.forEach(v => ring.push(plan.map(([a, b]) => at(a, b, v))));
    const ctr = (g.t0 + g.t1) / 2;
    ss.forEach(s => ring.push(plan.map(([a, b]) => { const p = at(a, b, 1); return [lerp(ctr, p[0], s), g.h - .05 + .05 * (1 - s ** 3), p[2] * s] })));
    const cab = grid(ring), n = plan.length, glassI = [], paintI = [], src = cab.index.array, sideFrom = g.c || -.62;
    for (let q = 0; q < src.length / 6; q++) {
      const i = Math.floor(q / (n - 1)), j = q % (n - 1), a = (plan[j][0] + plan[j + 1][0]) / 2, b = Math.abs(plan[j][1] + plan[j + 1][1]) / 2;
      const inV = i >= 2 && i < 6, wind = Math.abs(a) > .985 && b < 1 - rc && !(a < 0 && g.blank);
      const side = b > .985 && a < .8 && a > sideFrom && !(g.b || []).some(k => Math.abs(a - k) < .022);
      (inV && (wind || side) ? glassI : paintI).push(...src.slice(q * 6, q * 6 + 6));
    }
    cab.setIndex([...glassI, ...paintI]); cab.addGroup(0, glassI.length, 0); cab.addGroup(glassI.length, paintI.length, 1);
    const cabin = new T.Mesh(cab, [Object.assign(M.glass, { side: T.DoubleSide }), c.roof ? accent : paint]); car.add(cabin);
    // underbody, wheels
    const add = (geo, mat, x, y, z, fn) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); fn && fn(m); car.add(m); return m };
    const lid = Math.min(.61, top(N - .25) - .13); add(new T.BoxGeometry(N - E - .5, lid - .19, c.w * 2 - .62), M.black, (N + E) / 2, (lid + .19) / 2, 0);
    add(new T.BoxGeometry(c.xf - c.xr - Ra * 2 - .02, .3, c.w * 2 - .2), M.black, (c.xf + c.xr) / 2, .33, 0);
    const rimM = c.rim ? std({ color: c.rim, metalness: .7, roughness: .3 }) : M.rim;
    for (const x of [c.xf, c.xr]) for (const s of [1, -1]) { const w = wheel(r, .23, c.spokes || 5, rimM); w.rotation.x = s * Math.PI / 2; w.position.set(x, r, s * (sideZ(x, r) - .13)); car.add(w) }
    // panel lines and side stripe follow the skin
    const strip = (pts, wd, mat, off = .003) => { for (const s of [1, -1]) { const A = [], B = []; pts.forEach(([x, y], i) => { const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * wd / 2, ny = (x1 - x0) / l * wd / 2; const f = (X, Y) => { const p = bend(X, Y, s * (sideZ(X, Y) + off)); return p }; A.push(f(x + nx, y + ny)); B.push(f(x - nx, y - ny)) }); const m = new T.Mesh(grid([A, B]), mat); mat.side = T.DoubleSide; car.add(m) } };
    const vline = (x, y0, y1, k = 0) => strip([...Array(14)].map((_, i) => [x + k * i / 13, lerp(y0, y1, i / 13)]), .011, M.line);
    for (const d of c.doors) { vline(d, .27, top(d) - .05, 0) }
    for (let i = 0; i + 1 < c.doors.length; i++) strip([[c.doors[i], .27], [lerp(c.doors[i], c.doors[i + 1], .5), .27], [c.doors[i + 1], .27]], .011, M.line);
    for (const d of c.doors.slice(1)) strip([[d + .1, mid + .08], [d + .24, mid + .08]], .025, M.chrome, .014);
    if (c.sideStripe) { const [y, w, x0, x1] = c.sideStripe; strip([...Array(40)].map((_, i) => [lerp(x0, x1, i / 39), y]), w, accent, .004) }
    if (c.sideStripe2) { const [y, w, x0, x1] = c.sideStripe2; strip([...Array(40)].map((_, i) => [lerp(x0, x1, i / 39), y]), w, accent, .004) }
    // racing stripes laid over the car from above
    if (c.stripes) {
      car.updateMatrixWorld(true); const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), o = new T.Vector3();
      body.material.side = T.DoubleSide;
      for (const s of [1, -1]) { let R = [[], [], []]; const lay = () => { if (R[0].length > 1) car.add(new T.Mesh(grid(R), accent)); R = [[], [], []] }; for (let i = 0; i <= 90; i++) { const x = lerp(N - .1, E + .1, i / 90); const hit = [.07, .17, .27].map(z => { o.set(x, 3, s * z); ray.set(o, down); return ray.intersectObjects([body, cabin])[0] }); if (hit.some(h => !h || h.object === cabin && h.face.materialIndex === 0)) { lay(); continue } hit.forEach((h, k) => R[k].push([x, h.point.y + .005, s * [.07, .17, .27][k]])) } lay() }
    }
    // nose and tail
    const nose = (y, z, o = 0) => { const p = bend(N, y, z); return [p[0] + o, y, z] }, rear = (y, z, o = 0) => { const p = bend(E, y, z); return [p[0] - o, y, z] };
    const bar = (fn, y, zw, h, d, mat, o = 0) => { // a curved bar that hugs nose or tail
      const f = [[], [], [], [], []]; for (let i = 0; i <= 24; i++) { const z = lerp(-zw, zw, i / 24), s = fn === nose ? 1 : -1, p = fn(y, z, o); f[0].push([p[0] - s * .1, y + h / 2, z]); f[1].push([p[0] + s * d, y + h / 2, z]); f[2].push([p[0] + s * d * 1.25, y, z]); f[3].push([p[0] + s * d, y - h / 2, z]); f[4].push([p[0] - s * .1, y - h / 2, z]) }
      mat.side = T.DoubleSide; car.add(new T.Mesh(grid(f), mat));
    };
    const F = c.front, B = c.back, wn = W(N);
    if (F.grille) bar(nose, F.grille[0], F.grille[1], F.grille[2], .006, M.black);
    if (F.trim) { bar(nose, F.grille[0] + F.grille[2] / 2, F.grille[1], .018, .016, M.chrome); bar(nose, F.grille[0] - F.grille[2] / 2, F.grille[1], .018, .016, M.chrome) }
    if (F.intake) bar(nose, F.intake[0], F.intake[1], F.intake[2], .008, M.black);
    if (F.bumper) bar(nose, F.bumper[0], wn * .97, F.bumper[1], .06, F.body ? paint : M.chrome);
    const lamp = (x, y, z, R, s) => { add(new T.CylinderGeometry(R * 1.16, R * 1.16, .05, 36), M.chrome, x, y, z, m => m.rotation.z = -s * Math.PI / 2); add(new T.SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.lamp, x + s * .018, y, z, m => { m.rotation.z = -s * Math.PI / 2; m.scale.y = .35 }) };
    for (const s of [1, -1]) {
      if (F.round) for (const z of F.round.z) { const p = nose(F.round.y, z * s); lamp(p[0] + .004, p[1], p[2], F.round.r, 1) }
      if (F.slim) { const p = nose(F.slim[0], s * F.slim[1]); add(new T.BoxGeometry(.05, F.slim[3], F.slim[2]), M.lamp, p[0] - .012, p[1], p[2], m => m.rotation.y = s * (F.turn || .42)) }
      if (F.amber) { const p = nose(F.amber[0], s * F.amber[1]); add(new T.BoxGeometry(.05, .06, .15), M.amber, p[0] - .005, p[1], p[2], m => m.rotation.y = s * .3) }
      if (B.round) for (const z of B.round.z) { const p = rear(B.round.y, z * s); add(new T.CylinderGeometry(B.round.r, B.round.r, .04, 28), M.tail, p[0], p[1], p[2], m => m.rotation.z = Math.PI / 2) }
      if (B.box) for (const z of B.box.z) { const p = rear(B.box.y, z * s); add(new T.BoxGeometry(.05, B.box.h, B.box.w), M.tail, p[0], p[1], p[2], m => m.rotation.y = -s * .15) }
      const p = rear(.24, s * c.w * .55); add(new T.CylinderGeometry(.035, .035, .16, 18), M.chrome, p[0] - .01, .23, p[2], m => m.rotation.z = Math.PI / 2);
      const mx = g.x0 - .22; add(new T.SphereGeometry(.1, 20, 14), c.roof ? accent : paint, mx, top(mx) + .1, s * (c.w + .06), m => m.scale.set(.55, .6, 1)); add(new T.BoxGeometry(.04, .03, .2), M.black, mx, top(mx) + .04, s * (c.w - .06));
    }
    if (B.bar) bar(rear, B.bar[0], B.bar[1], B.bar[2], .01, M.tail);
    if (B.bumper) bar(rear, B.bumper[0], W(E) * .97, B.bumper[1], .06, F.body ? paint : M.chrome);
    { const p = rear(.42, 0, .03); add(new T.BoxGeometry(.02, .11, .36), M.black, p[0] - (B.bumper ? .06 : 0), .43, 0) }
    if (c.wing) { const [x, y, d] = c.wing; add(new T.BoxGeometry(d, .03, c.w * 1.9), M.black, x, y, 0, m => m.rotation.z = -.12); for (const s of [1, -1]) { const h = y - top(x) + .06; add(new T.BoxGeometry(.12, h, .025), M.black, x, y - h / 2, s * c.w * .55); add(new T.BoxGeometry(d + .05, .13, .02), M.black, x, y, s * c.w * .95) } }
    if (c.lip) add(new T.BoxGeometry(.16, .03, c.w * 1.75), paint, E + .1, top(E + .1) + .035, 0, m => m.rotation.z = -.3);
    if (c.splitter) add(new T.BoxGeometry(.3, .025, c.w * 1.86), M.black, N - .17, .17, 0);
    if (c.scoop) { const x = c.scoop; add(new T.BoxGeometry(.4, .07, .36), M.black, x, top(x) + .03, 0) }
    if (c.rack) { const y = g.h + .09, x0 = g.t0 - .25, x1 = g.t1 + .25; for (const z of [-.55, .55]) add(new T.CylinderGeometry(.018, .018, x0 - x1, 10), M.chrome, (x0 + x1) / 2, y, z, m => m.rotation.z = Math.PI / 2); for (let i = 0; i < 6; i++) { add(new T.CylinderGeometry(.014, .014, 1.1, 10), M.chrome, lerp(x0, x1, i / 5), y, 0, m => m.rotation.x = Math.PI / 2) } for (const z of [-.55, .55]) for (const x of [x0, x1]) add(new T.CylinderGeometry(.016, .016, .12, 8), M.chrome, x, y - .06, z) }
    car.traverse(m => { if (m.isMesh) m.castShadow = true });
    car.position.x = -(N + E) / 2; const root = new T.Group(); root.add(car); root.paint = paint; root.len = N - E;
    return root;
  };
})();
