'use strict';
/* ---------- renderer, atmosphere, post ---------- */
const QUAL = { low: { px: .62, sh: 1024, grass: 78, flowers: 30, ms: 0, far: .7 }, medium: { px: .85, sh: 1536, grass: 120, flowers: 42, ms: 2, far: 1 }, high: { px: 1, sh: 2048, grass: 160, flowers: 54, ms: 4, far: 1 } };
const E = { inside: null, atm: {}, fade: 1, hurt: 0, t: 0, frame: 0 };
function initEngine(canvas, qn) {
  THREE.ColorManagement.enabled = false; const q = E.q = QUAL[qn] || QUAL.medium; E.qn = qn;
  const R = E.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false; R.info.autoReset = false;
  if (!R.capabilities.isWebGL2) throw new Error('This world needs WebGL 2.');
  const s = synthTextures(R); U.tArr.value = s.arr; U.tNoise.value = s.noise; makeMaterials(q.sh);
  E.scene = new THREE.Scene(); E.scene.matrixWorldAutoUpdate = true; E.out = new THREE.Group(); E.inn = new THREE.Group(); E.com = new THREE.Group(); E.scene.add(E.com, E.out, E.inn); W.group = E.out; POOL.root = new THREE.Group(); E.com.add(POOL.root);
  E.cam = new THREE.PerspectiveCamera(72, 1, .11, 7000);
  E.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), MATS.sky); E.sky.frustumCulled = false; E.sky.renderOrder = -100; E.scene.add(E.sky);
  E.shCam = new THREE.OrthographicCamera(-70, 70, 70, -70, 1, 420); E.shCam.layers.set(1);
  E.shRT = new THREE.WebGLRenderTarget(q.sh, q.sh, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.tShadow.value = E.shRT.texture;
  const mk = fs => new THREE.ShaderMaterial({ vertexShader: G_VQ, fragmentShader: fs, uniforms: { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, uFade: { value: 1 }, uHurt: { value: 0 }, uSat: { value: 1.32 }, uT: { value: 0 }, uSharp: { value: .42 } }, depthTest: false, depthWrite: false }); E.fx = { bright: mk(FX.bright), blur: mk(FX.blur), final: mk(FX.final) }; E.qs = new THREE.Scene(); E.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), E.fx.final); E.quad.frustumCulled = false; E.qs.add(E.quad); E.qc = new THREE.Camera();
  const mg = new THREE.BufferGeometry(), n = 420, ap = new Float32Array(n * 4), r = RNG(3); for (let i = 0; i < n * 4; i++)ap[i] = r(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); mg.setAttribute('aP', new THREE.BufferAttribute(ap, 4)); E.motes = new THREE.Points(mg, MATS.mote); E.motes.frustumCulled = false; E.motes.renderOrder = 21; E.scene.add(E.motes);
  resize();
}
function resize(w = innerWidth, h = innerHeight) {
  const p = Math.min(devicePixelRatio || 1, 1.5) * E.q.px, W0 = Math.max(16, Math.round(w * p)), H0 = Math.max(16, Math.round(h * p)); E.r.setPixelRatio(1); E.r.setSize(W0, H0, false); E.w = W0; E.h = H0; for (const k of ['rt', 'b1', 'b2']) E[k] && E[k].dispose();
  E.rt = new THREE.WebGLRenderTarget(W0, H0, { type: THREE.HalfFloatType, samples: E.q.ms }); const o = { type: THREE.HalfFloatType, depthBuffer: false }; E.b1 = new THREE.WebGLRenderTarget(W0 >> 2, H0 >> 2, o); E.b2 = new THREE.WebGLRenderTarget(W0 >> 2, H0 >> 2, o); E.cam.aspect = W0 / H0; E.cam.updateProjectionMatrix(); U.uPx.value = H0 / (2 * Math.tan(E.cam.fov * PI / 360));
}
function addMesh(geo, mat = 'obj', cast = true, parent) { const m = new THREE.Mesh(geo, MATS[mat]); if (cast) { m.layers.enable(1); m.userData.d = MATS.objD; } m.matrixAutoUpdate = false; if (!parent) { /* the graphics card keeps the copy; let go of ours */ if (!geo.boundingSphere && geo.attributes.position) geo.computeBoundingSphere(); for (const a in geo.attributes) geo.attributes[a].onUpload && geo.attributes[a].onUpload(freeA); geo.index && geo.index.onUpload(freeA); } (parent || E.out).add(m); return m; }
function freeA() { this.array = null; }
const _c = [0, 0, 0], ATM = { A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0], P: [0, 0, 0, 0], F: [0, 0, 0], FP: [0, 0, 0], K: [0, 0, 0], S: [0, 0, 0], G: [0, 0, 0], D: [0, 0, 0], M: [0, 0, 0, 0], MC: [0, 0, 0], storm: 0 };
PROV.forEach(p => { p._ = { A: rgb(p.sky[0]), B: rgb(p.sky[1]), C: rgb(p.sky[2]), P: p.p, F: rgb(p.fog[0]), FP: [p.fog[1], p.fog[2], p.fog[3]], K: rgb(p.key[0]).map(v => v * p.key[1]), S: rgb(p.amb[0]), G: rgb(p.amb[1]), D: p.kd, M: p.mote.slice(0, 4), MC: rgb(p.mote[4]) }; });
function atmosphere(x, z, k) { _ak = k;
  const w = weightsAt(clamp(x, -2040, 2040), clamp(z, -2040, 2040), _pw), T0 = {}; for (const q in ATM) if (q !== 'storm') { const a = ATM[q]; for (let i = 0; i < a.length; i++) { let v = 0; for (let j = 0; j < NP; j++)if (w[j] > .002) v += w[j] * PROV[j]._[q][i]; a[i] = lerp(a[i], v, k); } } ATM.storm = lerp(ATM.storm, w[PI_.glow], k);
  siteAir(x, z); const I = E.inside && E.inside.atm, s = (u, a) => u.value.set(a[0], a[1], a[2]), D = U.uDawn.value; s(U.uSkyA, ATM.A); s(U.uSkyB, ATM.B); s(U.uSkyC, ATM.C); U.uSkyP.value.set(...ATM.P); U.uSkyQ.value.set(.30, AIR.aurora, 0, 0); U.uMo.value.set(...ATM.M); s(U.uMc, ATM.MC); U.uSpDir.value.set(-.12, .62, 1).normalize();
  if (I) { s(U.uFogC, I.fog); U.uFogP.value.set(I.den || .006, 0, 0, 0); s(U.uKey, I.key || [0, 0, 0]); s(U.uAmbS, I.amb); s(U.uAmbG, I.gnd || I.amb.map(v => v * .5)); U.uKeyDir.value.set(...(I.dir || [.3, .8, .4])).normalize(); s(U.uRim, I.rim || I.amb); U.uMo.value.set(.1, .3, 1, .05); if (I.mote) s(U.uMc, I.mote); }
  else { const D = W.id ? 0 : U.uDawn.value; s(U.uFogC, D ? ATM.F.map((v, i) => lerp(v, [.62, .40, .46][i], D * .8)) : ATM.F); U.uFogP.value.set(ATM.FP[0], ATM.FP[1], ATM.FP[2], 0); s(U.uKey, D ? ATM.K.map((v, i) => lerp(v, [1.35, .92, .62][i], D)) : ATM.K); s(U.uAmbS, D ? ATM.S.map((v, i) => lerp(v, [.42, .36, .52][i], D)) : ATM.S); s(U.uAmbG, D ? ATM.G.map((v, i) => lerp(v, [.26, .19, .2][i], D)) : ATM.G); U.uKeyDir.value.copy(MOON.dir); U.uRim.value.set(ATM.B[0] * .5 + ATM.C[0] * .25, ATM.B[1] * .5 + ATM.C[1] * .25, ATM.B[2] * .5 + ATM.C[2] * .25); }
}
/* local weather around the wild places, eased in as you walk */
const AIR = { aurora: 0 }, MOON = { dir: V3(.4, .6, .5).normalize() };
let ATM0 = null; function siteAir(x, z) { AIR.aurora = 0; for (const s of SITES) { const a = s.atm; if (!a || s.realm !== W.id) continue; const R = a.r || s.R + 46, d = hyp(x - s.x, z - s.z); if (d > R) continue; const w = smooth(R, R * .55, d); if (s.sky) { s._sky = s._sky || s.sky.map(rgb); [ATM.A, ATM.B, ATM.C].forEach((q, j) => { for (let i = 0; i < 3; i++) q[i] = lerp(q[i], s._sky[j][i], _ak === 1 ? w : w * .12); }); } if (a.fog) for (let i = 0; i < 3; i++)ATM.F[i] = lerp(ATM.F[i], a.fog[i], _ak === 1 ? w : w * .12); if (a.den) ATM.FP[0] *= lerp(1, a.den, w) ** _ak; if (a.mist) ATM.FP[1] = lerp(ATM.FP[1], a.mist, w * _ak); if (a.key !== undefined) for (let i = 0; i < 3; i++)ATM.K[i] *= lerp(1, a.key, w) ** _ak; if (a.amb) for (let i = 0; i < 3; i++)ATM.S[i] *= lerp(1, a.amb[i], w) ** _ak; if (a.mote) ATM.MC = ATM.MC.map((v, i) => lerp(v, a.mote[i], w * _ak)); if (a.aurora) AIR.aurora = w * a.aurora; } }
let _ak = 1, _flash = 0, _nf = 3;
function shadowPass(c) {
  const S = E.shCam, d = U.uKeyDir.value, t = 140 / E.q.sh, f = V3(c.x, c.y, c.z); S.position.copy(f).addScaledVector(d, 190); S.up.set(0, 1, 0); S.lookAt(f); S.updateMatrixWorld(); S.matrixWorldInverse.copy(S.matrixWorld).invert(); const o = f.clone().applyMatrix4(S.matrixWorldInverse), dx = Math.round(o.x / t) * t - o.x; const m = S.matrixWorldInverse, q = V3(0, 0, 0).applyMatrix4(m); m.elements[12] += Math.round(q.x / t) * t - q.x; m.elements[13] += Math.round(q.y / t) * t - q.y; S.matrixWorld.copy(m).invert(); S.matrix.copy(S.matrixWorld); S.matrix.decompose(S.position, S.quaternion, S.scale);
  const sw = []; E.scene.traverseVisible(o => { if (o.userData.d) { sw.push(o, o.material); o.material = o.userData.d; } }); E.sky.visible = false; E.r.setRenderTarget(E.shRT); E.r.setClearColor(0xffffff, 1); E.r.clear(); E.r.render(E.scene, S); for (let i = 0; i < sw.length; i += 2)sw[i].material = sw[i + 1]; E.sky.visible = true; U.uShadowM.value.multiplyMatrices(S.projectionMatrix, S.matrixWorldInverse);
}
function render(dt, focus) {
  E.t += dt; E.frame++; const c = E.cam, R = E.r; c.updateMatrixWorld(); U.uTime.value = E.t; U.uCam.value.copy(c.position); U.uPl.value.copy(focus); FR.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  if (ATM.storm > .3 && !E.inside) { _nf -= dt; if (_nf < 0) { _flash = 1; _nf = 2 + Math.random() * 7; E.onflash && E.onflash(); } } _flash *= Math.exp(-dt * 5); U.uFlash.value = _flash * (.6 + .4 * Math.sin(E.t * 60)) * ATM.storm; U.uIn.value = E.inside ? 1 : 0; E.out.visible = E.com.visible = !E.inside; E.inn.visible = !!E.inside;
  if (!E.inside && (E.frame % 9 === 1 || E.recull)) { E.recull = 0; for (const [m, x, z, R] of W.sm || []) m.visible = hyp(x - c.position.x, z - c.position.z) < R; }
  if (!E.inside) { updateTerrain(c.position); updateProps(c.position, c.getWorldDirection(V3())); } pickLights(focus, E.inside && E.inside.lights, E.t); updateGlows(E.scene, E.inside);
  R.info.reset(); if (E.frame % 2 || dt > .06) { if (E.inside) U.uShadowOn.value = 0; else { U.uShadowOn.value = 1; shadowPass(focus); } }
  R.setRenderTarget(E.rt); R.setClearColor(0, 1); R.clear(); R.render(E.scene, c);
  const F = E.fx, pass = (m, t, dst, px, py, b) => { m.uniforms.t.value = t; m.uniforms.b.value = b || null; m.uniforms.px.value.set(px, py); E.quad.material = m; R.setRenderTarget(dst); R.render(E.qs, E.qc); }; const w = E.b1.width, h = E.b1.height;
  pass(F.bright, E.rt.texture, E.b1, 1 / E.w, 1 / E.h); pass(F.blur, E.b1.texture, E.b2, 1 / w, 0); pass(F.blur, E.b2.texture, E.b1, 0, 1 / h); pass(F.blur, E.b1.texture, E.b2, 2.6 / w, 0); pass(F.blur, E.b2.texture, E.b1, 0, 2.6 / h);
  F.final.uniforms.uFade.value = E.fade; F.final.uniforms.uHurt.value = E.hurt; F.final.uniforms.uT.value = E.t % 7; pass(F.final, E.rt.texture, null, 1 / E.w, 1 / E.h, E.b1.texture);
}
