/* Turntable, catalogue, car pages, scale line-up and cart.
   Pages are chosen by the address: #catalog, #car-<id>, and anything else is home. */
{
  const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rs = n => '₹' + n.toLocaleString('en-IN'), div = s => +s.split(':')[1], byId = id => PRODUCTS.find(p => p.id === id);
  const real = p => p.car.nose + p.car.tail, mm = p => p.size || Math.round(real(p) * 1000 / div(p.scale)) + ' mm';
  let state = { cart: {}, car: 'jaguar-e-type', paint: 0 };
  try { const s = JSON.parse(localStorage.getItem('tokyo-drift') || '{}'); for (const k in state) if (k in s) state[k] = s[k]; if (!byId(state.car)) state.car = 'shuto'; for (const k in state.cart) if (!byId(k.split('/')[0])?.paints[k.split('/')[1]]) delete state.cart[k] } catch (e) { }
  const save = () => { try { localStorage.setItem('tokyo-drift', JSON.stringify(state)) } catch (e) { } };

  // ---------- 3D
  let shot = () => { }, show = () => { }, repaint = () => { }, look = () => { };
  const start3d = () => {
    const T = THREE, make = (canvas, keep) => { const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: keep }); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.setClearColor(0, 0); return r };
    const hex = c => new T.Color(c).convertSRGBToLinear();
    const studio = r => { // softboxes that the paint reflects
      const s = new T.Scene, box = (x, y, z, w, h, i, c = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) };
      s.add(new T.Mesh(new T.SphereGeometry(30, 24, 12), new T.MeshBasicMaterial({ color: 0x24221f, side: T.BackSide })));
      box(0, 9, 0, 12, 3.2, 9); box(0, 5, 10, 16, 1.6, 6); box(0, 5, -10, 16, 1.6, 6); box(12, 4, 3, 5, 5, 3, 0xffc48a); box(-12, 4, -3, 5, 5, 3, 0x9fe8cf); box(0, -6, 0, 30, 30, .25);
      const p = new T.PMREMGenerator(r), e = p.fromScene(s, .02).texture; p.dispose(); return e;
    };
    const lights = s => { const k = new T.DirectionalLight(0xffffff, 1.5); k.position.set(3, 7, 4); s.add(k); return k };
    const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.55, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c) })();
    const shadow = p => { const m = new T.Mesh(new T.PlaneGeometry(real(p) * 1.22, 2.7), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .004; return m };
    const cache = {}, get = p => cache[p.id] ||= p.photo ? PhotoCar.stand(T, p, blob, calm) : buildCar(p.car, hex(p.paints[0][1]), hex(p.stripe));

    // still pictures and hover spins, copied into ordinary canvases
    const tr = make(document.createElement('canvas'), true), ts = new T.Scene; ts.environment = studio(tr); lights(ts);
    const cam = new T.PerspectiveCamera(24, 4 / 3, .1, 60), ortho = new T.OrthographicCamera(-1, 1, 1, -1, .1, 60);
    shot = (cv, p, paint = 0, yaw = .62, side) => {
      if (p.photo) return PhotoCar.still(cv, p, PhotoCar.hover(p, yaw));   // hovering plays the photo frames
      const w = Math.max(2, Math.round((cv.clientWidth || 160) * Math.min(2, devicePixelRatio || 1))), h = Math.round(w * (cv.clientHeight / cv.clientWidth || .75)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
      tr.setSize(w, h, false); const car = get(p), was = car.paint.color.clone(), home = car.parent, y0 = car.rotation.y, pos = car.position.clone(); car.paint.color.copy(hex(p.paints[paint][1]));
      const sh = shadow(p), pivot = new T.Group; car.position.set(0, 0, 0); car.rotation.y = 0; pivot.add(car, sh); pivot.rotation.y = -yaw; ts.add(pivot); let c = cam;
      if (side) { pivot.rotation.y = 0; const a = real(p) / 2 * 1.01; Object.assign(ortho, { left: -a, right: a, top: a * 2 * h / w - .02, bottom: -.02 }); ortho.position.set(0, 0, 10); ortho.updateProjectionMatrix(); c = ortho }
      else { cam.aspect = w / h; const d = 3 / Math.min(1, cam.aspect / 1.333) + real(p) * 1.62; cam.position.set(0, 2.3, d); cam.lookAt(0, .56, 0); cam.updateProjectionMatrix() }
      tr.render(ts, c); const x = cv.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(tr.domElement, 0, 0);
      ts.remove(pivot); sh.geometry.dispose(); sh.material.dispose(); car.paint.color.copy(was); car.position.copy(pos); car.rotation.y = y0; if (home) home.add(car); else pivot.remove(car);
    };

    // the turntable
    const cv = $('stage3d'), r = make(cv), s = new T.Scene, c = new T.PerspectiveCamera(26, 1, .1, 80); s.environment = studio(r); const key = lights(s);
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
    const turn = new T.Group; s.add(turn);
    const disc = new T.Mesh(new T.CylinderGeometry(2.95, 3, .12, 128), new T.MeshStandardMaterial({ color: hex('#1a1714'), roughness: .85, metalness: 0, envMapIntensity: .3 })); disc.position.y = -.062; disc.receiveShadow = true; turn.add(disc);
    const lip = new T.Mesh(new T.TorusGeometry(2.955, .018, 10, 160), new T.MeshStandardMaterial({ color: hex('#19a574'), roughness: .4 })); lip.rotation.x = Math.PI / 2; turn.add(lip);
    const dots = new T.InstancedMesh(new T.BoxGeometry(.012, .004, .13), new T.MeshBasicMaterial({ color: hex('#f6f3ec') }), 72), o = new T.Object3D; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; o.position.set(Math.sin(a) * 2.75, .001, Math.cos(a) * 2.75); o.rotation.y = a; o.scale.z = i % 6 ? 1 : 2; o.updateMatrix(); dots.setMatrixAt(i, o.matrix) } turn.add(dots);
    let now, old, t = 1, yaw = -.7, pitch = .2, v = 0, drag, raf = 0, seen = false, last = 0, idle = 0, scrollYaw = 0, aim = null;
    const filmOn = () => now && now.film;
    const kick = () => { if (!raf && seen) raf = requestAnimationFrame(tick) };
    const frame = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix(); kick() };
    const tick = ms => {
      raf = 0; const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms;
      if (aim !== null) { yaw += (aim - yaw) * (calm ? 1 : Math.min(1, dt * 6)); if (Math.abs(aim - yaw) < .003) aim = null; idle = -5 } else if (!drag) { yaw += v * dt; v *= Math.exp(-dt * 2.4); idle += dt; if (!calm && idle > 1.2) yaw += dt * .22 * Math.min(1, idle - 1.2) }
      if (t < 1) { t = Math.min(1, t + dt / .75); const e = 1 - (1 - t) ** 3; now.position.set((1 - e) * 5.5, 0, (1 - e) * -2.2); now.rotation.y = (1 - e) * -1.5; if (old) { old.position.set(-e * e * 7, 0, -e * 2); old.rotation.y = e * 1.1; if (t === 1) { turn.remove(old); old = null } } }
      if (now.film) { yaw = now.run(dt, !!drag) - scrollYaw; pitch = now.film.pitch } turn.rotation.y = yaw + scrollYaw; for (const g of [now, old]) if (g && g.face) g.face(turn.rotation.y); const d = 11.6 / Math.min(1, c.aspect / 1.12) * (now.film ? 1 + Math.max(0, pitch - .8) * .22 : 1); c.position.set(0, Math.sin(pitch) * d + .6, Math.cos(pitch) * d); c.lookAt(0, .42, 0); r.render(s, c);
      if (drag || aim !== null || t < 1 || Math.abs(v) > .01 || !calm) kick();
    };
    look = a => { if (filmOn()) { filmOn().seek(a); return kick() } const now = yaw + scrollYaw; aim = yaw + Math.atan2(Math.sin(a - now), Math.cos(a - now)); v = 0; pitch = .2; kick() };
    repaint = () => { if (now) { now.paint.color.copy(hex(byId(state.car).paints[state.paint][1])); kick() } };
    show = first => { const n = get(byId(state.car)); if (n === now) return repaint(); if (old) turn.remove(old); old = now; now = n; now.position.set(0, 0, 0); now.rotation.y = 0; turn.add(now); t = first || calm ? 1 : 0; if (t === 1 && old) { turn.remove(old); old = null } repaint() };
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; v = 0; aim = null; cv.setPointerCapture(e.pointerId); $('hint').classList.add('off'); kick() });
    cv.addEventListener('pointermove', e => { if (!drag) return; const dx = (e.clientX - drag.x) * .008; if (now.film) now.film.nudge(dx * 9); yaw += dx; v = v * .6 + dx * 60 * .4; pitch = Math.min(1.1, Math.max(.04, pitch + (e.clientY - drag.y) * .004)); drag = { x: e.clientX, y: e.clientY } });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; idle = 0; kick() });
    cv.addEventListener('keydown', e => { const k = { ArrowLeft: -.2, ArrowRight: .2 }[e.key], q = { ArrowUp: .08, ArrowDown: -.08 }[e.key]; if (k || q) { e.preventDefault(); if (now.film) now.film.seek(Math.min(PhotoCar.last(byId(state.car)), Math.max(0, Math.round(now.film.f + (k || 0) * 20)))); yaw += k || 0; pitch = Math.min(1.1, Math.max(.04, pitch + (q || 0))); idle = 0; kick() } });
    if (!calm) addEventListener('scroll', () => { const b = cv.getBoundingClientRect(); scrollYaw = Math.max(-1, Math.min(1, b.top / innerHeight)) * 1.6 }, { passive: true });
    const seeStage = new IntersectionObserver(e => { seen = e[0].isIntersecting; kick() }, { rootMargin: '100px' }), stageSize = new ResizeObserver(frame); seeStage.observe(cv); stageSize.observe(cv);
    show(true);
  };
  try { start3d() } catch (e) { console.error(e); $('hint').textContent = 'This browser cannot show the 3D models' }

  // ---------- turntable panel
  const panel = () => {
    const p = byId(state.car), q = p.paints[state.paint] ? state.paint : 0; state.paint = q;
    $('sName').textContent = p.short || p.name; $('sNote').textContent = p.note; $('sScale').textContent = p.scale; $('sLen').textContent = mm(p); $('sPrice').textContent = rs(p.price); const no = p.stock === false; $('sAdd').disabled = no; $('sAdd').textContent = no ? 'Out of stock' : 'Add to cart'; $('paintName').textContent = p.paints[q][0];
    $('cPaintName').textContent = 'Paint: ' + p.paints[q][0]; for (const id of ['paints', 'cPaints']) $(id).innerHTML = p.paints.map(([n, c], i) => `<button style="--c:${c}" aria-label="${n}" title="${n}" aria-pressed="${i === q}" data-i="${i}"></button>`).join('');
    document.querySelectorAll('#picker button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === p.id)); save();
  };
  const pick = (id, first) => { if (id !== state.car) { state.car = id; state.paint = 0 } panel(); show(first) };
  $('picker').innerHTML = PRODUCTS.slice(0, 12).map(p => `<button data-id="${p.id}"><canvas></canvas>${p.short || p.name}</button>`).join('');
  $('picker').onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.id) };
  for (const id of ['paints', 'cPaints']) $(id).onclick = e => { const b = e.target.closest('button'); if (b) { state.paint = +b.dataset.i; panel(); repaint(); carPictures(); $(id).children[state.paint].focus({ preventScroll: true }) } };
  $('sAdd').onclick = () => add(state.car, state.paint);

  // ---------- pictures are drawn as they come near the screen
  const jobs = new Map, drawn = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { drawn.unobserve(e.target); queue.push(e.target); pump() } }), { rootMargin: '500px' }), queue = []; let pumping = false;
  const pump = () => { if (pumping) return; pumping = true; const step = () => { const c = queue.shift(); if (!c) { pumping = false; return } if (c.isConnected) jobs.get(c)?.(); requestAnimationFrame(step) }; requestAnimationFrame(step) };
  const picture = (c, fn) => { jobs.set(c, fn); drawn.observe(c) };
  document.querySelectorAll('#picker button').forEach(b => picture(b.firstChild, () => shot(b.firstChild, byId(b.dataset.id), 0, .62)));

  // ---------- cards, shared by home, catalogue and car pages
  const card = p => { const no = p.stock === false; return `<article class="card" data-id="${p.id}"><a class="see" href="#car-${p.id}"><canvas></canvas><h3>${p.title || p.name}</h3></a><p>${p.note}</p><div class="row"><strong>${rs(p.price)}</strong><span class="sc">${p.scale}</span><button class="add" ${no ? 'disabled' : ''} aria-label="${no ? p.name + ' is out of stock' : 'Add ' + p.name + ' to cart'}">${no ? 'Out of stock' : 'Add to cart'}</button></div></article>` };
  const cards = (box, a) => {
    box.innerHTML = a.map(card).join('');
    box.querySelectorAll('.card').forEach(el => {
      const c = el.querySelector('canvas'), p = byId(el.dataset.id); let yaw = .62, over = false, raf = 0, last;
      picture(c, () => shot(c, p, 0, yaw)); if (calm) return;
      const spin = t => { if (!c.isConnected || !c.clientWidth) { raf = 0; over = false; yaw = .62; return } const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (over) yaw += dt * 1.5; else { const home = .62 + Math.ceil((yaw - .62) / (Math.PI * 2) - .02) * Math.PI * 2; yaw += (home - yaw) * Math.min(1, dt * 5); if (Math.abs(home - yaw) < .004) { yaw = .62; shot(c, p, 0, yaw); raf = 0; return } } shot(c, p, 0, yaw); raf = requestAnimationFrame(spin) };
      c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = true; last = 0; raf ||= requestAnimationFrame(spin) } }); c.addEventListener('pointerleave', () => over = false);
    });
    box.onclick = e => { const b = e.target.closest('.add'); if (b) add(b.closest('.card').dataset.id, 0) };
  };
  cards($('grid'), PRODUCTS.slice(0, 9));

  // ---------- catalogue
  const blank = { q: '', scale: '', kind: '', price: '', stock: '', sort: '', shown: 12 }, prices = { '0-1000': 'Under ₹1,000', '1000-3000': '₹1,000 to ₹3,000', '3000-6000': '₹3,000 to ₹6,000', '6000-1e9': '₹6,000 and above' };
  let want = { ...blank }; try { want = { ...blank, ...JSON.parse(sessionStorage.getItem('tokyo-drift-find') || '{}') } } catch (e) { }
  const options = (id, all, pairs) => $(id).innerHTML = `<option value="">${all}</option>` + pairs.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  options('fScale', 'All scales', [...new Set(PRODUCTS.map(p => p.scale))].sort((a, b) => div(a) - div(b)).map(x => [x, x])); options('fKind', 'All types', [...new Set(PRODUCTS.map(p => p.kind))].sort().map(x => [x, x])); options('fPrice', 'Any price', Object.entries(prices));
  const catalog = () => {
    const words = want.q.toLowerCase().split(/\s+/).filter(Boolean), [lo, hi] = (want.price || '0-1e9').split('-').map(Number);
    const a = PRODUCTS.filter(p => { const t = [p.name, p.brand || '', p.kind, p.scale, p.note, ...p.paints.map(x => x[0])].join(' ').toLowerCase(); return words.every(w => t.includes(w)) && (!want.scale || p.scale === want.scale) && (!want.kind || p.kind === want.kind) && p.price >= lo && p.price < hi && (!want.stock || (p.stock === false) === (want.stock === 'out')) });
    const f = { up: (x, y) => x.price - y.price, down: (x, y) => y.price - x.price, big: (x, y) => div(x.scale) - div(y.scale), az: (x, y) => x.name.localeCompare(y.name) }[want.sort]; if (f) a.sort(f);
    for (const [id, k] of [['fScale', 'scale'], ['fKind', 'kind'], ['fPrice', 'price'], ['sort', 'sort'], ['find', 'q']]) if ($(id).value !== want[k]) $(id).value = want[k];
    $('fStock').innerHTML = [['', 'All'], ['in', 'In stock'], ['out', 'Out of stock']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === want.stock}">${t}</button>`).join('');
    if (a.length) cards($('all'), a.slice(0, want.shown)); else $('all').innerHTML = '<p class="none">No cars match. Try a shorter search or clear the filters.</p>';
    $('count').textContent = a.length === 1 ? '1 car' : a.length + ' cars'; $('clear').hidden = !(want.q || want.scale || want.kind || want.price || want.stock); $('seeMore').parentElement.hidden = a.length <= want.shown;
    try { sessionStorage.setItem('tokyo-drift-find', JSON.stringify(want)) } catch (e) { }
  };
  const ask = o => { want = { ...want, shown: 12, ...o }; catalog() };
  $('fScale').onchange = e => ask({ scale: e.target.value }); $('fKind').onchange = e => ask({ kind: e.target.value }); $('fPrice').onchange = e => ask({ price: e.target.value }); $('sort').onchange = e => ask({ sort: e.target.value });
  let typing; $('find').oninput = e => { clearTimeout(typing); typing = setTimeout(() => ask({ q: e.target.value.trim() }), 180) };
  $('fStock').onclick = e => { const b = e.target.closest('button'); if (b) { ask({ stock: b.dataset.v }); $('fStock').querySelector('[aria-pressed=true]').focus() } };
  $('clear').onclick = () => { ask({ ...blank, sort: want.sort }); $('find').value = ''; $('find').focus() };
  $('seeMore').onclick = () => { const n = want.shown; ask({ shown: n + 12 }); $('all').children[n]?.querySelector('a').focus({ preventScroll: true }) };

  // ---------- one car's page
  let many = 1; const sides = [['Front', -.95], ['Side', 0], ['Rear', .85]];
  const carPictures = () => { if ($('viewCar').hidden) return; const p = byId(state.car); if (p.photo) return $('angles').querySelectorAll('canvas').forEach((c, i) => PhotoCar.still(c, p, p.photo.views[i][1])); $('angles').querySelectorAll('canvas').forEach((c, i) => shot(c, p, state.paint, -sides[i][1])); shot($('cSide'), p, state.paint, 0, true) };
  const angleButtons = p => $('angles').innerHTML = (p.photo?.views || sides).map(([n], i) => `<button data-i="${i}"><canvas></canvas>${n}</button>`).join('');
  $('angles').onclick = e => { const b = e.target.closest('button'); if (b) look((byId(state.car).photo?.views || sides)[b.dataset.i][1]) };
  const amount = n => { many = Math.max(1, Math.min(10, n)); $('cN').textContent = many };
  $('cQty').onclick = e => { const b = e.target.closest('button'); if (b) amount(many + +b.dataset.d) };
  $('cAdd').onclick = () => { add(state.car, state.paint, many, true); amount(1); open(true) };
  if (document.fullscreenEnabled) { $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.querySelector('.look').requestFullscreen().catch(() => { $('full').hidden = true }); document.addEventListener('fullscreenchange', () => $('full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen') } else $('full').hidden = true;
  const carPage = p => {
    const no = p.stock === false, k = 1000 / div(p.scale), size = x => Math.round(x * k) + ' mm';
    angleButtons(p);
    $('cTags').textContent = (p.brand ? p.brand + ', ' : '') + p.kind + ', scale ' + p.scale; $('cName').textContent = p.name; $('cName').style.fontSize = p.name.length > 60 ? 'clamp(26px,2.5vw,36px)' : ''; $('cAbout').textContent = p.about || p.note; $('cPrice').textContent = rs(p.price); $('cStock').textContent = no ? 'Out of stock' : 'In stock'; $('cStock').className = no ? 'out' : '';
    $('cAdd').disabled = no; $('cAdd').textContent = no ? 'Out of stock' : 'Add to cart'; $('cQty').hidden = no; amount(1);
    $('cFacts').innerHTML = (p.facts || [['Type', p.kind], ['Scale', p.scale], ['Length', size(real(p))], ['Width', size(p.car.w * 2)], ['Height', size(p.car.cabin.h)], ['Paint choices', p.paints.map(x => x[0]).join(', ')], ['Product code', 'TD-' + String(PRODUCTS.filter(x => !x.code).indexOf(p) + 1).padStart(3, '0')]]).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('cSize').hidden = $('cSize').previousElementSibling.hidden = !!p.photo;
    if (!p.photo) { const mmLong = real(p) * k, unit = 66 / Math.max(mmLong, 110); $('cBox').style.width = mmLong * unit + '%'; document.querySelector('.coin i').style.width = 27 * unit / 100 * ($('cSize').clientWidth || 380) + 'px'; $('cLen').textContent = Math.round(mmLong) + ' mm long' }
    const rest = PRODUCTS.filter(x => x !== p), alike = x => (x.kind === p.kind) * 2 + (x.scale === p.scale) - (x.stock === false) * 3; cards($('also'), rest.sort((a, b) => alike(b) - alike(a)).slice(0, 4));
    pick(p.id, true); carPictures(); look(-.75);
  };

  // ---------- which page to show
  const spots = {}; let here = '', fresh = false; history.scrollRestoration = 'manual';
  const names = () => { const h = decodeURIComponent(location.hash.slice(1)), p = h.startsWith('car-') && byId(h.slice(4)); return p ? ['car', h, p] : h === 'catalog' ? ['catalog', h] : ['home', h] };
  addEventListener('scroll', () => { if (here) spots[here] = scrollY }, { passive: true });
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) fresh = a.id !== 'back' }, true);
  const route = first => {
    const [view, h, p] = names(), key = view === 'home' ? 'home' : h, same = key === here; if (same && !first) { fresh = false; return }
    if ($('cart').classList.contains('open')) open(false);
    here = ''; $('top').hidden = view !== 'home'; $('viewCatalog').hidden = view !== 'catalog'; $('viewCar').hidden = view !== 'car';
    const slot = view === 'car' ? $('carSlot') : $('homeSlot'); if ($('stage').parentElement !== slot) slot.append($('stage'));
    if (view === 'catalog') catalog(); if (view === 'car') carPage(p);
    document.title = view === 'car' ? p.name + ', Tokyo Drift' : view === 'catalog' ? 'All cars, Tokyo Drift' : 'Tokyo Drift diecast cars';
    const part = view === 'home' && h && h !== 'top' && $(h), go = !fresh && !first && spots[key] || 0;
    if (part && !go) part.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: go, behavior: 'instant' });
    here = key; if (!first && view !== 'home') document.querySelector(view === 'car' ? '#cName' : '#viewCatalog h1').focus({ preventScroll: true }); fresh = false; dispatchEvent(new Event('scroll'));
  };
  addEventListener('hashchange', () => route());

  // ---------- scale line-up: widths are the true proportions
  const S = [18, 24, 43, 64], sum = S.reduce((a, n) => a + 1 / n, 0);
  $('sizes').innerHTML = S.map(n => `<div style="width:${(100 / n / sum * .93).toFixed(2)}%"><canvas></canvas><b>1:${n}</b><span>${Math.round(4500 / n)} mm</span></div>`).join('');
  document.querySelectorAll('#sizes canvas').forEach(c => picture(c, () => shot(c, byId('touge'), 0, 0, true)));

  // ---------- cart
  let timer; const say = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(timer); timer = setTimeout(() => $('toast').classList.remove('on'), 2200) };
  const add = (id, i, n = 1, quiet) => { if (byId(id).stock === false) return; const k = id + '/' + i; state.cart[k] = (state.cart[k] || 0) + n; cart(); if (!quiet) say(byId(id).name + ' added to cart') };
  const cart = () => {
    const ks = Object.keys(state.cart); let n = 0, sum = 0;
    $('lines').innerHTML = ks.map(k => { const [id, i] = k.split('/'), p = byId(id), q = state.cart[k]; n += q; sum += q * p.price; return `<div class="line" data-k="${k}"><canvas></canvas><div><a href="#car-${id}">${p.name}</a><br>${p.paints[i][0]}, ${p.scale}<br>${rs(p.price * q)}<div class="qty"><button class="n" data-d="-1" aria-label="One fewer ${p.name}">−</button><span>${q}</span><button class="n" data-d="1" aria-label="One more ${p.name}">+</button><button data-d="0">Remove</button></div></div></div>` }).join('') || '<p class="empty">Nothing parked here yet.</p><a class="btn" href="#catalog">Explore all cars</a>';
    $('cartCount').textContent = n; $('total').textContent = rs(sum); $('checkout').hidden = !n; $('msg').textContent = ''; save(); if ($('cart').classList.contains('open')) pics();
  };
  const pics = () => document.querySelectorAll('.line').forEach(l => { const [id, i] = l.dataset.k.split('/'); shot(l.firstChild, byId(id), +i) });
  $('lines').onclick = e => { if (e.target.closest('a')) return open(false); const b = e.target.closest('[data-d]'); if (!b) return; const k = b.closest('.line').dataset.k, d = +b.dataset.d; if (d) state.cart[k] += d; if (!d || state.cart[k] < 1) delete state.cart[k]; cart(); (document.querySelector(`.line[data-k="${k}"] [data-d="${d}"]`) || $('cartClose')).focus() };
  const open = y => { $('cart').classList.toggle('open', y); $('cart').inert = !y; $('shade').hidden = !y; document.querySelectorAll('.view,.nav,footer').forEach(x => x.inert = y); if (y) { pics(); $('cartClose').focus() } else $('cartOpen').focus({ preventScroll: true }) };
  $('cartOpen').onclick = () => open(true); $('cartClose').onclick = $('shade').onclick = () => open(false); addEventListener('keydown', e => { if (e.key === 'Escape' && $('cart').classList.contains('open')) open(false) });
  $('checkout').onclick = () => $('msg').textContent = 'Checkout is not connected yet, so no order was placed. It needs a payment gateway account.';

  panel(); cart(); route(true);
}