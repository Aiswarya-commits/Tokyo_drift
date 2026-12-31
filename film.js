/* Scroll film: the opening still, then 96 video frames, drawn in WebGL.
   hd/  = 1920x1080 frames, used while the page is moving.
   uhd/ = 3840x2160 frames, swapped in the moment scrolling settles. */
{
  const COUNT = 96, $ = i => document.getElementById(i), film = $('film'), cv = $('screen'), pin = cv.parentElement;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, small = Math.min(screen.width, screen.height) < 600;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) };
  const name = i => String(i + 1).padStart(3, '0') + '.webp';
  const F0 = .2, F1 = .86; // the stretch of scroll in which the cover comes off
  const beats = [...document.querySelectorAll('.beat')].map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out }));
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}';
  const FS = `precision highp float;varying vec2 v;
  uniform sampler2D A,B,K,H,M,T;uniform float mixAB,k,hero,heroZ,lamp,rise,time;uniform vec4 fit,hfit;uniform vec2 ptr,res;uniform float feather;
  float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float edge(vec2 u,float s){vec2 e=smoothstep(vec2(0.),vec2(s),u)*smoothstep(vec2(0.),vec2(s),1.-u);return e.x*e.y;}
  vec3 film(vec2 q){vec3 c=mix(texture2D(A,q).rgb,texture2D(B,q).rgb,mixAB);return k>0.?mix(c,texture2D(K,q).rgb,k):c;}
  vec3 floorFill(vec2 q){                                                    // covers the small star with the floor around it; the video files are untouched
    vec3 c=film(q); vec2 px=vec2(1920.,1080.),s=vec2(1740.,900.)/px,d=(q-s)*px; float far=abs(d.x)+abs(d.y),R=50.;
    if(far<R){ vec4 w=1./vec4(R+d.x,R-d.x,R+d.y,R-d.y);
      vec3 f=film(vec2(s.x-R/px.x,q.y))*w.x+film(vec2(s.x+R/px.x,q.y))*w.y+film(vec2(q.x,s.y-R/px.y))*w.z+film(vec2(q.x,s.y+R/px.y))*w.w;
      c=mix(f/(w.x+w.y+w.z+w.w),c,smoothstep(41.,R,far)); }
    return c; }
  void main(){
    vec3 c=vec3(0.);
    if(hero<1.){
      vec2 u=(v-hfit.xy)/fit.zw/fit.zw*fit.zw; u=(v-fit.xy)/fit.zw+.5;
      float car=exp(-pow(length((u-vec2(.5,.58))*vec2(1.25,2.1)),4.)*3.);      // the car sits nearer than the wall
      u-=ptr*(.0035+.0095*car);
      float f=mix(1.,edge(u,.16),feather); vec2 q=clamp(u,.001,.999);
      c=floorFill(q);
      c*=f*hero_in;
    }
    if(hero>0.){
      vec2 u=(v-hfit.xy)/hfit.zw/heroZ+vec2(.5,.52);
      vec2 uc=u-ptr*.010, ut=u+ptr*.012;
      float in_=step(0.,uc.x)*step(uc.x,1.)*step(0.,uc.y)*step(uc.y,1.);
      vec3 img=texture2D(H,uc).rgb*in_*edge(clamp(uc,0.,1.),.05); float m=texture2D(M,uc).r*in_;
      vec2 t=vec2(ut.x,(ut.y+rise+.8)/1.8); vec4 ti=(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.)?texture2D(T,t):vec4(0.);
      vec3 s=mix(ti.rgb*ti.a,vec3(0.),m)+img;
      vec2 l=vec2(abs(uc.x-.5)-.216,uc.y-.474)*vec2(1.71,1.);
      float d=length(l*vec2(1.,1.5)); s+=lamp*(vec3(1.,.93,.8)*.0035/(d*d+.0015)+vec3(1.,.55,.2)*.05/(d+.12))+lamp*vec3(1.,.8,.5)*.0011/(abs(l.y)+.006)*exp(-abs(l.x)*3.);
      c+=s*hero;
    }
    c+=(h1(gl_FragCoord.xy*.731+fract(time)*7.)-.5)/90.;   // fine grain hides banding in the blacks
    gl_FragColor=vec4(c,1.);
  }`.replace('vec2 u=(v-hfit.xy)/fit.zw/fit.zw*fit.zw; u=', 'vec2 u=').replace('*hero_in', '*vin').replace('uniform float feather', 'uniform float vin,feather').replace('if(hero<1.)', 'if(vin>0.)');

  let L = {}, prog, ok = false;
  const tex = {}, unit = { A: 0, B: 1, K: 2, H: 3, M: 4, T: 5 };
  const put = (n, src) => { gl.activeTexture(gl.TEXTURE0 + unit[n]); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src) };
  const setup = () => {
    prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(prog, o) }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    L = new Proxy({}, { get: (o, n) => o[n] ??= gl.getUniformLocation(prog, n) });
    for (const n in unit) {
      tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit[n]); gl.bindTexture(gl.TEXTURE_2D, tex[n]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.uniform1i(L[n], unit[n]);
    }
  };

  // ---------- frame store: small files stay in memory, only a window of them is decoded
  const blobs = [], maps = new Map(), busy = new Set(), slot = { A: -1, B: -1 }, KEEP = small ? 12 : 22;
  let got = 0, sharp = { i: -1, a: 0, want: -1 }; const sharpBlobs = new Map();
  const grab = async (dir, i) => { const r = await fetch(dir + name(i)); if (!r.ok) throw Error(r.status); return r.blob() };
  const decode = async i => {
    if (!blobs[i] || maps.has(i) || busy.has(i)) return; busy.add(i);
    try { maps.set(i, await createImageBitmap(blobs[i], small ? { resizeWidth: 1280, resizeHeight: 720, resizeQuality: 'high' } : {})); poke() } catch (e) { } busy.delete(i);
    if (maps.size > KEEP) { const far = [...maps.keys()].sort((a, b) => Math.abs(b - cur) - Math.abs(a - cur)); for (const j of far.slice(0, maps.size - KEEP)) { maps.get(j).close(); maps.delete(j) } }
  };
  const near = i => { let b = -1; for (const j of maps.keys()) if (b < 0 || Math.abs(j - i) < Math.abs(b - i)) b = j; return b };
  const loadAll = async () => {
    const order = [], seen = new Set(); for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < COUNT; i += s) if (!seen.has(i)) { seen.add(i); order.push(i) }
    const run = async () => { while (order.length) { const i = order.shift(); for (let t = 0; t < 3; t++) try { blobs[i] = await grab('hd/', i); break } catch (e) { await new Promise(r => setTimeout(r, 500 * (t + 1))) } got++; $('loadBar').style.width = got / COUNT * 100 + '%'; if (Math.abs(i - cur) < 10) decode(i); poke() } };
    await Promise.all(Array.from({ length: 6 }, run)); $('load').classList.add('done');
  };
  const sharpen = async i => {
    if (small || cv.width < 1300 || sharp.want === i || sharp.i === i) return; sharp.want = i;
    try {
      const b = sharpBlobs.get(i) || await grab('uhd/', i); sharpBlobs.set(i, b); if (sharp.want !== i) return;
      const m = await createImageBitmap(b); if (sharp.want === i) { put('K', m); sharp.i = i; poke() } m.close();
    } catch (e) { sharp.want = -1 }
  };

  // ---------- title, painted once and set behind the car roof
  const title = () => {
    const c = document.createElement('canvas'), W = 2464, H = 1440, tall = aspect < .95; c.width = W; c.height = H * 1.8;
    const x = c.getContext('2d'), face = 'Poppins,Arial,sans-serif'; x.textBaseline = 'alphabetic';
    const O = '#ef6a1f', G = '#19a574', oy = H * .8;
    if (tall) { x.textAlign = 'center'; const w = 1420; for (const [t, col, y] of [['TOKYO', O, 100], ['DRIFT', G, 470]]) { x.font = '800 100px ' + face; const s = 100 * w / x.measureText(t).width; x.font = '800 ' + s + 'px ' + face; x.fillStyle = col; x.fillText(t, W / 2, oy + y) } }
    else { x.font = '800 100px ' + face; const s = 100 * 2060 / x.measureText('TOKYO DRIFT').width; x.font = '800 ' + s + 'px ' + face; const a = x.measureText('TOKYO ').width, l = (W - 2060) / 2; x.fillStyle = O; x.fillText('TOKYO', l, oy + 448); x.fillStyle = G; x.fillText('DRIFT', l + a, oy + 448) }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); put('T', c);
  };

  // ---------- drawing
  let cur = 0, pos = 0, target = 0, aspect = 1, px = 0, py = 0, tx = 0, ty = 0, last = 0, still = 0, raf = 0, on = true, wasTall;
  const size = () => {
    const w = pin.clientWidth, h = pin.clientHeight; if (!w) return; const d = Math.min(devicePixelRatio || 1, small ? 2 : 3, 3840 / w); cv.width = Math.round(w * d); cv.height = Math.round(h * d); aspect = w / h;
    gl.viewport(0, 0, cv.width, cv.height); if (wasTall !== aspect < .95 && ok) { wasTall = aspect < .95; title() } poke();
  };
  let asked = false;
  const read = () => { const r = film.getBoundingClientRect(), run = r.height - innerHeight; target = clamp(-r.top / run); on = r.bottom > 0; document.querySelector('.nav').classList.toggle('solid', r.bottom < 80); if (on && !asked) { asked = true; loadAll() } poke() };
  const poke = () => { if (!raf && on) raf = requestAnimationFrame(draw) };
  const draw = now => {
    raf = 0; const dt = Math.min(50, now - last || 16); last = now;
    const ease = calm ? 1 : 1 - Math.exp(-dt / 110); pos += (target - pos) * ease; if (Math.abs(target - pos) < 1e-5) pos = target;
    px += (tx - px) * ease * .6; py += (ty - py) * ease * .6;
    let f = clamp((pos - F0) / (F1 - F0)) * (COUNT - 1); const moving = Math.abs(target - pos) > .0006; still = moving ? 0 : still + dt;
    if (still) { const r = Math.round(f); f += (r - f) * ss(0, 240, still) }          // settle on a real frame, not a blend of two
    cur = f; const i = Math.floor(f), dir = target >= pos ? 1 : -1;
    for (const o of [0, 1, 2, 3, 4, 5, -1, -2]) { const j = i + (dir > 0 ? o : 1 - o); if (j >= 0 && j < COUNT) decode(j) }
    if (ok) {
      const a = maps.has(i) ? i : near(i), b = maps.has(i + 1) ? i + 1 : a;
      if (a >= 0) {
        if (slot.A !== a && slot.B === a) { [tex.A, tex.B] = [tex.B, tex.A]; [slot.A, slot.B] = [slot.B, slot.A]; for (const n of ['A', 'B']) { gl.activeTexture(gl.TEXTURE0 + unit[n]); gl.bindTexture(gl.TEXTURE_2D, tex[n]) } }
        if (slot.A !== a) { put('A', maps.get(a)); slot.A = a } if (slot.B !== b) { put('B', maps.get(b)); slot.B = b }
      }
      const snap = Math.round(f), rest = still > 260 && pos > F0 - .06; if (rest) sharpen(snap);
      sharp.a = rest && sharp.i === snap && Math.abs(f - snap) < .02 ? Math.min(1, sharp.a + dt / 220) : 0;
      const p = pos, hero = 1 - ss(.135, .19, p), punch = ss(0, .19, p), cover = Math.max(1, 16 / 9 / aspect), t = ss(F0, .8, p);
      const fw = aspect > 1.45 ? cover * (1.045 - .045 * t) : Math.min(cover, 2.3 + (1.28 - 2.3) * t), fh = fw * aspect / (16 / 9), pan = aspect > 1.45 ? 0 : (.16 * (1 - t) - .02) * Math.min(1, fw - .9);
      const hw = Math.max(1, aspect < 1.3 ? 1.38 : Math.min(1.08, 1.05 * 1.711 / aspect)), hh = hw * aspect / 1.711;
      gl.uniform1f(L.mixAB, slot.A === i && slot.B === i + 1 ? f - i : 0); gl.uniform1f(L.k, sharp.a);
      gl.uniform1f(L.hero, hero); gl.uniform1f(L.vin, ss(.165, .235, p)); gl.uniform1f(L.heroZ, 1 + .16 * punch + 1.1 * ss(.09, .19, p) ** 2);
      gl.uniform1f(L.lamp, .1 * ss(.01, .05, p) + 1.1 * ss(.05, .16, p) ** 2); gl.uniform1f(L.rise, -.0 + .34 * ss(.0, .13, p));
      gl.uniform4f(L.fit, .5 - pan, aspect > 1.45 ? .5 : .46, fw, fh); gl.uniform4f(L.hfit, .5, aspect < .95 ? .56 : .52, hw, hh);
      gl.uniform1f(L.feather, aspect > 1.45 ? 0 : ss(1.15, .95, fh)); gl.uniform1f(L.time, calm ? 1 : now / 1000 % 1000);
      gl.uniform2f(L.ptr, calm ? 0 : px, calm ? 0 : py); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    pin.style.setProperty('--join', ss(.9, .99, pos));   // fade the floor into the next section
    for (const { el, a, b } of beats) { const v = Math.min(a < 0 ? 1 : ss(a, a + .035, pos), 1 - ss(b, b + .035, pos)); el.style.opacity = v; el.style.visibility = v > .02 ? 'visible' : 'hidden' }
    if (on && !calm || moving || sharp.a < 1 && sharp.i === Math.round(f) || still < 500) poke();
  };

  const image = src => new Promise((r, j) => { const i = new Image; i.onload = () => r(i); i.onerror = j; i.src = src });
  if (gl) {
    setup(); addEventListener('scroll', read, { passive: true }); new ResizeObserver(size).observe(pin);
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; poke() } }, { passive: true });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false }); cv.addEventListener('webglcontextrestored', () => { slot.A = slot.B = sharp.i = sharp.want = -1; setup(); start() });
    const start = async () => { const [h, m] = await Promise.all([image('hero.webp'), image('mask.png'), document.fonts.load('800 100px Poppins', 'TOKYO DRIFT').catch(() => { })]); put('H', h); put('M', m); wasTall = aspect < .95; title(); ok = true; pin.classList.add('ready'); poke() };
    addEventListener('hashchange', () => { read(); pos = target }); read(); pos = target; start();
  } else $('loadText').textContent = 'This browser cannot play the scroll film';
}