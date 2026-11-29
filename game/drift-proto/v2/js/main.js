/* KAVKAZ Drift: сцена, машина, гараж, езда, интерфейс */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (!window.THREE || !THREE.GLTFLoader || !THREE.BufferGeometryUtils) { $('fail').hidden = false; $('load').hidden = true; $('garage').hidden = true; return; }
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  function angLerp(a, b, t) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t; }
  var LS = { get: function (k, d) { try { var v = localStorage.getItem('kzd2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem('kzd2.' + k, JSON.stringify(v)); } catch (e) { } } };
  var mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(innerWidth, innerHeight) < 900);

  // ---------- рендер и свет ----------
  var DPR = window.devicePixelRatio || 1;
  var renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: DPR < 2, powerPreference: 'high-performance' });
  var prMax = Math.min(DPR, mobile ? 2 : 2), pr = Math.min(DPR, mobile ? 1.75 : 2);
  renderer.setPixelRatio(pr);
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var scene = new THREE.Scene();
  (function () {
    var c = document.createElement('canvas'); c.width = 4; c.height = 512; var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#2f5f98'); gr.addColorStop(.45, '#7ea6cf'); gr.addColorStop(.72, '#c9d6e0'); gr.addColorStop(1, '#e8dfcf');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 512); var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; scene.background = t;
  })();
  scene.fog = new THREE.Fog(0xaebdcc, 900, 6000);
  var cam = new THREE.PerspectiveCamera(58, 1, .1, 7000);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x5a4a38, .42));
  var SUN = new THREE.Vector3(-.55, .6, -.58).normalize();
  var sun = new THREE.DirectionalLight(0xffeed6, 1.55); sun.castShadow = true;
  var SM = mobile ? 1024 : 2048; sun.shadow.mapSize.set(SM, SM); var sc = sun.shadow.camera; sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 400; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(sun); scene.add(sun.target);
  // окружение для отражений на краске и стекле: то же небо + яркое солнце
  (function () {
    var es = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 16), p = geo.attributes.position, cl = [], col = new THREE.Color();
    for (var i = 0; i < p.count; i++) { var y = p.getY(i) / 50; if (y > 0) col.setRGB(.55, .68, .86).lerp(new THREE.Color(.22, .38, .62), Math.pow(y, .6)); else col.setRGB(.36, .32, .27).multiplyScalar(1 + y * .4); cl.push(col.r, col.g, col.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); es.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    var s = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 7) })); s.position.copy(SUN).multiplyScalar(44); es.add(s);
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(es, .03).texture;
  })();

  var city = KZCity.build(scene, renderer);
  var loader = new THREE.GLTFLoader();
  loader.load('models/stella/scene.json', function (g) { var m = g.scene; m.position.set(city.stela.x, 0, city.stela.z); m.rotation.y = Math.PI / 2; m.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(m); });

  // ---------- машина ----------
  var CARS = KZCars, RIDE = [-.11, -.055, 0, .09], RIDEN = ['Лежит', 'Низко', 'Сток', 'Высоко'];
  var PAINTS = [['Чёрный', 0x030304, .1, .16, 1], ['Белый перламутр', 0xdcdcd6, .15, .28, 1], ['Серебро', 0xa6aaaf, .9, .3, 1], ['Мокрый асфальт', 0x3a3f45, .8, .3, 1],
    ['Тёмно-синий', 0x101d36, .75, .3, 1], ['Вишня', 0x470b13, .65, .3, 1], ['Чёрный мат', 0x131313, .05, .62, 0], ['Хаки мат', 0x575640, .05, .68, 0]];
  var TINTS = [['Завод', .32], ['35%', .58], ['70%', .82], ['Глухая', .965]];
  var STAGES = [['Сток', 1], ['1 ступень', 1.15], ['2 ступень', 1.3], ['3 ступень', 1.5]];
  var ci = clamp(LS.get('car', 0), 0, CARS.length - 1), spec = CARS[ci], tune;
  var carRoot = new THREE.Group(), tilt = new THREE.Group(), bodyG = new THREE.Group(); carRoot.add(tilt); tilt.add(bodyG); scene.add(carRoot);
  var model = null, wheels = [], wheelR = .34, carLen = 4.9, carW = 1.95, carH = 1.45, wbVis = 2.9;
  var paintMat = new THREE.MeshPhysicalMaterial({ color: 0x08090b, metalness: .55, roughness: .28, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide, envMapIntensity: .7 });
  var glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0d11, metalness: .25, roughness: .04, transparent: true, opacity: .58, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
  var phys = new KZPhys.Car(spec);

  // номер: российский стандарт 520 x 112 мм, шрифт номеров проекта
  var pc = document.createElement('canvas'); pc.width = 1040; pc.height = 224;
  var plateTex = new THREE.CanvasTexture(pc); plateTex.encoding = THREE.sRGBEncoding; plateTex.anisotropy = 8;
  var plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: .4, metalness: .15 }), plates = [];
  var CYR = 'АВЕКМНОРСТУХ', LAT2CYR = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', Y: 'У', X: 'Х' };
  function normPlate(s) { s = (s || '').toUpperCase().replace(/[A-Z]/g, function (ch) { return LAT2CYR[ch] || ''; }).replace(/\s/g, ''); var out = '';
    var pat = 'LDDDLL'; for (var i = 0, j = 0; i < s.length && j < 6; i++) { var ch = s[i], need = pat[j]; if (need === 'L' && CYR.indexOf(ch) >= 0) { out += ch; j++; } else if (need === 'D' && /\d/.test(ch)) { out += ch; j++; } } return out; }
  function drawPlate() {
    var g = pc.getContext('2d'), txt = (tune.plate + '      ').slice(0, 6), reg = tune.reg || '95';
    g.clearRect(0, 0, 1040, 224); g.fillStyle = '#f5f5f1'; g.beginPath(); g.moveTo(16, 0); g.arcTo(1040, 0, 1040, 224, 16); g.arcTo(1040, 224, 0, 224, 16); g.arcTo(0, 224, 0, 0, 16); g.arcTo(0, 0, 1040, 0, 16); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(9, 9, 1022, 206); g.fillRect && g.fillRect(782, 9, 5, 206);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var F = '"KZPlate", "Arial Narrow", Arial, sans-serif';
    g.font = '150px ' + F; [txt[0], txt[4], txt[5]].forEach(function (ch, i) { g.fillText(ch, [96, 594, 706][i], 186); });
    g.font = '196px ' + F; [txt[1], txt[2], txt[3]].forEach(function (ch, i) { g.fillText(ch, 232 + i * 116, 192); });
    g.font = (reg.length > 2 ? '118px ' : '132px ') + F; g.fillText(reg, 910, 128);
    g.font = '700 38px Arial, sans-serif'; g.fillText('RUS', 872, 196);
    [['#fff', 0], ['#1c4ca0', 1], ['#d52b1e', 2]].forEach(function (s) { g.fillStyle = s[0]; g.fillRect(930, 164 + s[1] * 12, 62, 12); }); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.strokeRect(930, 164, 62, 36);
    plateTex.needsUpdate = true;
  }
  var plateFontOk = false;
  if (window.FontFace) new FontFace('KZPlate', 'url(fonts/plate-font.woff2)').load().then(function (f) { document.fonts.add(f); plateFontOk = true; if (tune) drawPlate(); }, function () { });

  // скрытки: синий и красный стробы в решётке и под задним стеклом
  var flareTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  var strobes = [], spill = [];
  function mkStrobe(color, side, back) {
    var core = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    core.scale.set(.16, .16, 1); halo.scale.set(.75, .75, 1); var g = new THREE.Group(); g.add(halo); g.add(core); bodyG.add(g);
    return { g: g, core: core, halo: halo, c: new THREE.Color(color), side: side, back: back };
  }
  // слева синий, справа красный; спереди решётка и верх лобового, сзади верх заднего стекла
  [[0x2f66ff, 1, 0], [0xff2b2b, -1, 0], [0x2f66ff, 1, 0], [0xff2b2b, -1, 0], [0x2f66ff, 1, 1], [0xff2b2b, -1, 1]].forEach(function (d) { strobes.push(mkStrobe(d[0], d[1], d[2])); });
  var spillTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  [0x2f66ff, 0xff2b2b].forEach(function (c, i) { var m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spillTex, color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(i ? -1.6 : 1.6, .03, 2.6); carRoot.add(m); spill.push(m); });
  var sirenOn = false;

  var ride = { f: 0, r: 0, tf: 0, tr: 0, init: false };
  function defaultTune() { return { f: 2, r: 2, paint: 0, tint: 1, plate: 'А777АА', reg: '95', stage: 0, kpp: 0, strobe: 0 }; }
  function applyTune() {
    var p = PAINTS[tune.paint]; paintMat.color.setHex(p[1]); paintMat.metalness = p[2]; paintMat.roughness = p[3]; paintMat.clearcoat = p[4]; paintMat.clearcoatRoughness = p[4] ? .04 : .5;
    glassMat.opacity = TINTS[tune.tint][1];
    var hf = RIDE[tune.f], hr = RIDE[tune.r];
    var move = Math.max(Math.abs(hf - ride.f), Math.abs(hr - ride.r));
    if (move > .005 && ride.init) KZAudio.hiss(.6 + move * 14);
    ride.tf = hf; ride.tr = hr; if (!ride.init) { ride.f = hf; ride.r = hr; ride.init = true; }
    phys.tune.h = (hf + hr) / 2; phys.tune.gripF = 1 - hf * .3; phys.tune.gripR = 1 - hr * .3;
    phys.tune.power = STAGES[tune.stage][1]; phys.tune.manual = tune.kpp === 1;
    $('shift').hidden = tune.kpp !== 1; $('toStrobe').classList.toggle('on', !!tune.strobe);
    drawPlate(); LS.set('tune.' + spec.id, tune);
  }

  function disposeModel() {
    if (!model) return;
    bodyG.remove(model); wheels.forEach(function (w) { carRoot.remove(w.pivot); });
    model.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); if (o.material !== paintMat && o.material !== glassMat && o.material !== plateMat) { [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); } } });
    wheels.forEach(function (w) { w.spin.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); } }); });
    plates.forEach(function (p) { bodyG.remove(p); p.geometry.dispose(); }); plates = []; wheels = []; model = null;
  }
  var loading = false;
  function loadCar(i, onDone) {
    loading = true; ci = i; spec = CARS[i]; LS.set('car', i);
    tune = Object.assign(defaultTune(), LS.get('tune.' + spec.id, {}));
    showLoad('Загружаю ' + spec.name, 0);
    loader.load(spec.url, function (g) {
      disposeModel();
      var keepP = carRoot.position.clone(), keepR = carRoot.rotation.y;
      carRoot.position.set(0, 0, 0); carRoot.rotation.set(0, 0, 0); tilt.rotation.set(0, 0, 0); bodyG.position.set(0, 0, 0); bodyG.rotation.set(0, 0, 0);
      model = g.scene; bodyG.add(model);
      var corners = { FL: [], FR: [], RL: [], RR: [] };
      model.traverse(function (o) {
        if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
        var mt = /^(FL|FR|RL|RR)_/.exec(o.name); if (mt) corners[mt[1]].push(o);
        if (mt && o.material && !/tire|rubber|gum/i.test(o.material.name)) { o.material = o.material.clone(); o.material.metalness = .92; o.material.roughness = .26; o.material.color.multiplyScalar(.6); o.material.envMapIntensity = 1.1; }
        var n = o.material && o.material.name;
        if (spec.fixNormals && o.geometry.index) o.geometry.computeVertexNormals();
        if (spec.paint.indexOf(n) >= 0) o.material = paintMat;
        else if (spec.glass.indexOf(n) >= 0) o.material = glassMat;
        else if (o.material) { o.material.envMapIntensity = 1; if (o.material.transparent) o.material.depthWrite = false; }
      });
      carRoot.updateMatrixWorld(true);
      var bb = new THREE.Box3().setFromObject(model), sz = bb.getSize(new THREE.Vector3()); carLen = sz.z; carW = sz.x; carH = sz.y;
      var cz = {};
      ['FL', 'FR', 'RL', 'RR'].forEach(function (k) {
        var b = new THREE.Box3(); corners[k].forEach(function (o) { b.expandByObject(o); }); if (b.isEmpty()) return;
        var c = b.getCenter(new THREE.Vector3()), r = (b.max.y - b.min.y) / 2; if (r > .2 && r < .6) wheelR = r; cz[k] = c.z;
        var pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.copy(c); carRoot.add(pivot); pivot.add(spin); carRoot.updateMatrixWorld(true);
        corners[k].forEach(function (o) { spin.attach(o); });
        wheels.push({ pivot: pivot, spin: spin, front: k[0] === 'F' });
      });
      wbVis = (cz.FL !== undefined && cz.RL !== undefined) ? Math.abs(cz.FL - cz.RL) : spec.wb;
      // номера: ищем бампер лучом спереди и сзади
      var ray = new THREE.Raycaster();
      [[1, spec.plateY[0]], [-1, spec.plateY[1]]].forEach(function (pp) {
        ray.set(new THREE.Vector3(0, pp[1], pp[0] * 20), new THREE.Vector3(0, 0, -pp[0]));
        var hit = null; [-.24, 0, .24].forEach(function (dx) { ray.set(new THREE.Vector3(dx, pp[1], pp[0] * 20), new THREE.Vector3(0, 0, -pp[0])); var h = ray.intersectObject(model, true)[0]; if (h && (!hit || h.point.z * pp[0] > hit.point.z * pp[0])) hit = h; });
        var edge = pp[0] > 0 ? bb.max.z : bb.min.z, hz = hit ? hit.point.z : edge - pp[0] * .1;
        if ((edge - hz) * pp[0] > .2) hz = edge - pp[0] * .16;
        var m = new THREE.Mesh(new THREE.PlaneGeometry(.52, .112), plateMat); m.position.set(0, pp[1], hz + pp[0] * .03); if (pp[0] < 0) m.rotation.y = Math.PI;
        bodyG.add(m); plates.push(m);
      });
      // места стробов
      var zf = bb.max.z, zr = bb.min.z;
      strobes[0].g.position.set(.3, spec.plateY[0] + .14, zf - .14); strobes[1].g.position.set(-.3, spec.plateY[0] + .14, zf - .14);
      // верх лобового и заднего стекла: ищем крышу лучом сверху
      var rayT = new THREE.Raycaster(); rayT.set(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0)); var top = rayT.intersectObject(model, true)[0], roofY = top ? top.point.y : carH * .9;
      strobes[2].g.position.set(.22, roofY - .1, carLen * .12); strobes[3].g.position.set(-.22, roofY - .1, carLen * .12);
      strobes[4].g.position.set(.22, roofY - .12, -carLen * .2); strobes[5].g.position.set(-.22, roofY - .12, -carLen * .2);
      spill[0].position.z = spill[1].position.z = zf + 1.6;
      carRoot.position.copy(keepP); carRoot.rotation.y = keepR;
      phys = new KZPhys.Car(spec); phys.place(carRoot.position.x, carRoot.position.z, keepR);
      ride.init = false; applyTune(); KZAudio.setCar(spec); buildGauge(); renderGarage();
      hideLoad(); loading = false; if (onDone) onDone();
    }, function (e) { if (e.total) showLoad('Загружаю ' + spec.name, e.loaded / e.total); }, function () { hideLoad(); loading = false; toast('Машина не загрузилась, проверь интернет', 'bad'); });
  }
  function showLoad(t, p) { $('load').hidden = false; $('loadTxt').textContent = t; $('loadPct').textContent = Math.round(p * 100) + '%'; }
  function hideLoad() { $('load').hidden = true; }

  // ---------- след шин и дым ----------
  var SK = 1400, skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(.24, .5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SK);
  var dm = new THREE.Object3D(); dm.scale.set(0, 0, 0); dm.updateMatrix(); for (var i = 0; i < SK; i++) skid.setMatrixAt(i, dm.matrix); skid.frustumCulled = false; scene.add(skid); var skI = 0;
  var smokeTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  var smoke = []; for (var j = 0; j < 90; j++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xe4e4e2, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); smoke.push({ s: sp, age: 0, life: 1, vx: 0, vy: 0, vz: 0 }); }
  var smI = 0;
  function puff(p, vx, vz, k) { var q = smoke[smI++ % smoke.length]; q.age = 0; q.life = 1.4 + Math.random() * .8; q.vx = vx * .2 + (Math.random() - .5) * 1.5; q.vy = .5 + Math.random() * .8; q.vz = vz * .2 + (Math.random() - .5) * 1.5; q.k = k; q.s.position.copy(p); q.s.visible = true; }

  // ---------- ввод ----------
  var inp = { left: false, right: false, gas: false, brake: false, hand: false, up: false, down: false };
  var KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', KeyE: 'up', KeyQ: 'down' };
  addEventListener('keydown', function (e) { var k = KEYS[e.code]; if (k && mode === 'drive') { inp[k] = true; e.preventDefault(); } if (e.code === 'KeyR' && mode === 'drive') respawn(); });
  addEventListener('keyup', function (e) { var k = KEYS[e.code]; if (k) { inp[k] = false; e.preventDefault(); } });
  document.querySelectorAll('[data-k]').forEach(function (b) {
    var k = b.getAttribute('data-k');
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); inp[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) { } if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) { } });
    var up = function () { inp[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var shiftLatch = { up: false, down: false }, steerAxis = 0, steerTouch = null;
  (function () {
    var w = $('wheel'), k = $('wheelKnob');
    function setFrom(x) { var r = w.getBoundingClientRect(), half = r.width / 2 - 36; steerAxis = clamp(-(x - (r.left + r.width / 2)) / half, -1, 1); k.style.transform = 'translateX(' + (-steerAxis * half).toFixed(1) + 'px)'; }
    w.addEventListener('pointerdown', function (e) { e.preventDefault(); steerTouch = e.pointerId; w.classList.add('on'); try { w.setPointerCapture(e.pointerId); } catch (_) { } setFrom(e.clientX); });
    w.addEventListener('pointermove', function (e) { if (e.pointerId === steerTouch) setFrom(e.clientX); });
    var end = function (e) { if (e.pointerId !== steerTouch) return; steerTouch = null; steerAxis = 0; w.classList.remove('on'); k.style.transform = ''; };
    w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end); w.addEventListener('lostpointercapture', end);
  })();
  document.addEventListener('pointerdown', function () { KZAudio.init(); }, { once: true });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false }); });
  document.addEventListener('touchmove', function (e) { if (e.touches.length > 1 || !e.target.closest('input,.tabs,#sgu')) e.preventDefault(); }, { passive: false });
  var lastTap = 0; document.addEventListener('touchend', function (e) { var t = Date.now(); if (t - lastTap < 320 && !e.target.closest('input')) e.preventDefault(); lastTap = t; }, { passive: false });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });

  // ---------- столкновения с городом ----------
  var stamp = 0;
  function collide() {
    var st = Math.sin(phys.th), ct = Math.cos(phys.th), half = Math.max(.5, carLen / 2 - carW / 2), rad = carW / 2 - .05;
    stamp++;
    for (var k = -1; k <= 1; k++) {
      var px = phys.x + st * half * k, pz = phys.z + ct * half * k, seen = [];
      [[-rad, -rad], [rad, -rad], [-rad, rad], [rad, rad]].forEach(function (o) { city.query(px + o[0], pz + o[1]).forEach(function (c) { if (c._s !== stamp + k * .1) { c._s = stamp + k * .1; seen.push(c); } }); });
      for (var i = 0; i < seen.length; i++) {
        var c = seen[i], nx, nz, pen, qx, qz;
        if (c.t === 'c') { var dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz), rr = rad + c.r; if (d >= rr || d < 1e-4) continue; nx = dx / d; nz = dz / d; pen = rr - d; qx = c.x + nx * c.r; qz = c.z + nz * c.r; }
        else {
          qx = clamp(px, c.x0, c.x1); qz = clamp(pz, c.z0, c.z1); var ex = px - qx, ez = pz - qz, e = Math.hypot(ex, ez);
          if (e >= rad) continue;
          if (e > 1e-4) { nx = ex / e; nz = ez / e; pen = rad - e; }
          else { var l = px - c.x0, r = c.x1 - px, b = pz - c.z0, t = c.z1 - pz, m = Math.min(l, r, b, t); nx = m === l ? -1 : m === r ? 1 : 0; nz = m === b ? -1 : m === t ? 1 : 0; pen = m + rad; }
        }
        hit(nx, nz, pen, qx, qz);
      }
    }
    var B = city.bound; if (Math.abs(phys.x) > B) hit(-Math.sign(phys.x), 0, Math.abs(phys.x) - B, phys.x, phys.z); if (Math.abs(phys.z) > B) hit(0, -Math.sign(phys.z), Math.abs(phys.z) - B, phys.x, phys.z);
  }
  var shake = 0;
  function hit(nx, nz, pen, px, pz) { var imp = phys.collide(nx, nz, pen, px, pz); if (imp > 3) { shake = Math.min(1, imp * .05); if (chain.on) { toast('Удар: цепочка сгорела', 'bad'); chain.on = false; chain.pts = 0; chain.t = 0; } } }

  // ---------- очки ----------
  var score = 0, best = LS.get('best', 0), chain = { on: false, pts: 0, t: 0, idle: 0, mul: 1, ang: 0 };
  function scoreStep(dt) {
    var sp = phys.speed(), b = Math.abs(phys.beta()), drifting = sp > 8 && b > .26 && b < 1.6 && phys.u > 2;
    if (drifting) { chain.on = true; chain.t += dt; chain.idle = 0; chain.mul = Math.min(1 + Math.floor(chain.t / 2) * .5, 5); chain.pts += dt * sp * b * 12 * chain.mul; chain.ang = b; }
    else if (chain.on) { chain.idle += dt; if (chain.idle > .9) { var add = Math.round(chain.pts); score += add; toast('+' + add.toLocaleString('ru-RU') + ' за занос', 'ok'); if (score > best) { best = score; LS.set('best', best); } chain.on = false; chain.pts = 0; chain.t = 0; } }
  }

  // ---------- тахометр ----------
  var G = { needle: null, spd: null, gear: null, max: 8000 };
  function buildGauge() {
    var max = Math.ceil(spec.red / 1000) * 1000 + 1000, cx = 88, cy = 84, R = 72, a0 = -225, a1 = 45;
    function pt(a, r) { var t = a * Math.PI / 180; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; }
    function arc(f0, f1, r) { var A = a0 + (a1 - a0) * f0, B = a0 + (a1 - a0) * f1, p0 = pt(A, r), p1 = pt(B, r); return 'M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + 'A' + r + ' ' + r + ' 0 ' + (B - A > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1); }
    var s = '<svg viewBox="0 0 176 150"><path d="' + arc(0, 1, R) + '" fill="none" stroke="rgba(242,243,245,.22)" stroke-width="3"/>' +
      '<path d="' + arc(spec.red / max, 1, R) + '" fill="none" stroke="#e5534b" stroke-width="5"/>';
    for (var r = 0; r <= max; r += 500) { var f = r / max, A = a0 + (a1 - a0) * f, big = r % 1000 === 0, p0 = pt(A, R - (big ? 11 : 6)), p1 = pt(A, R - 1);
      s += '<line x1="' + p0[0].toFixed(1) + '" y1="' + p0[1].toFixed(1) + '" x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '" stroke="' + (r >= spec.red ? '#e5534b' : '#f2f3f5') + '" stroke-width="' + (big ? 2.2 : 1.2) + '"/>';
      if (big) { var tp = pt(A, R - 22); s += '<text x="' + tp[0].toFixed(1) + '" y="' + (tp[1] + 4).toFixed(1) + '" fill="rgba(242,243,245,.75)" font-size="12" font-weight="600" text-anchor="middle">' + (r / 1000) + '</text>'; } }
    s += '<g id="gN"><path d="M' + (cx - 2.2) + ' ' + cy + 'L' + cx + ' ' + (cy - R + 6) + 'L' + (cx + 2.2) + ' ' + cy + 'Z" fill="#3dcc5c"/></g><circle cx="' + cx + '" cy="' + cy + '" r="5" fill="#f2f3f5"/>' +
      '<text id="gS" x="' + cx + '" y="' + (cy + 40) + '" fill="#f2f3f5" font-size="38" font-weight="700" font-style="italic" text-anchor="middle" style="font-family:Saira,Onest,sans-serif;font-variant-numeric:tabular-nums">0</text>' +
      '<text x="' + cx + '" y="' + (cy + 56) + '" fill="rgba(242,243,245,.65)" font-size="12" font-weight="600" text-anchor="middle">км/ч</text>' +
      '<text id="gG" x="' + (cx + 46) + '" y="' + (cy + 40) + '" fill="#3dcc5c" font-size="18" font-weight="800" text-anchor="middle">1</text></svg>';
    $('gauge').innerHTML = s; G.needle = $('gN'); G.spd = $('gS'); G.gear = $('gG'); G.max = max; G.cx = cx; G.cy = cy; G.a0 = a0; G.a1 = a1;
  }
  function gaugeUpdate() {
    if (!G.needle) return; var f = clamp(phys.rpm / G.max, 0, 1), a = G.a0 + (G.a1 - G.a0) * f + 90;
    G.needle.setAttribute('transform', 'rotate(' + a.toFixed(1) + ' ' + G.cx + ' ' + G.cy + ')');
    G.spd.textContent = Math.round(phys.speed() * 3.6); G.gear.textContent = phys.gear === -1 ? 'R' : phys.gear;
  }

  // ---------- гараж ----------
  var TABS = [['ride', 'Пневма'], ['paint', 'Цвет'], ['tint', 'Тонировка'], ['plate', 'Номер'], ['stage', 'Двигатель'], ['kpp', 'КПП'], ['strobe', 'Скрытки']], tab = 'ride';
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function seg(list, cur, fn) { var row = el('div', 'row'); list.forEach(function (t, i) { var b = el('button', 'seg' + (i === cur ? ' on' : ''), t); b.onclick = function () { fn(i); }; row.appendChild(b); }); return row; }
  function renderGarage() {
    $('carName').textContent = spec.name; $('carSpec').textContent = spec.gen + ' · ' + spec.hp + ' л.с. · ' + ({ fwd: 'передний', rwd: 'задний', awd: 'полный' })[spec.drive] + ' привод · ' + spec.m + ' кг';
    $('credit').textContent = 'Модель: ' + spec.credit;
    var tabs = $('tabs'); tabs.innerHTML = ''; TABS.forEach(function (t) { var b = el('button', 'tab' + (t[0] === tab ? ' on' : ''), t[1]); b.onclick = function () { tab = t[0]; renderGarage(); }; tabs.appendChild(b); });
    var o = $('opts'); o.innerHTML = '';
    if (tab === 'ride') {
      var r1 = el('div', 'row'); r1.appendChild(el('span', 'lbl', 'Перед')); r1.appendChild(seg(RIDEN, tune.f, function (i) { tune.f = i; applyTune(); renderGarage(); })); o.appendChild(r1);
      var r2 = el('div', 'row'); r2.appendChild(el('span', 'lbl', 'Зад')); r2.appendChild(seg(RIDEN, tune.r, function (i) { tune.r = i; applyTune(); renderGarage(); })); o.appendChild(r2);
    } else if (tab === 'paint') {
      var row = el('div', 'row'); PAINTS.forEach(function (p, i) { var b = el('button', 'sw' + (i === tune.paint ? ' on' : '')); b.style.setProperty('--c', '#' + p[1].toString(16).padStart(6, '0')); b.title = p[0]; b.setAttribute('aria-label', p[0]); b.onclick = function () { tune.paint = i; applyTune(); renderGarage(); }; row.appendChild(b); });
      row.appendChild(el('span', 'swname', PAINTS[tune.paint][0])); o.appendChild(row);
    } else if (tab === 'tint') o.appendChild(seg(TINTS.map(function (t) { return t[0]; }), tune.tint, function (i) { tune.tint = i; applyTune(); renderGarage(); }));
    else if (tab === 'plate') {
      var row2 = el('div', 'row'), a = el('input', 'pin'), b2 = el('input', 'pin reg'), ok = el('button', 'seg on', 'Поставить'), rn = el('button', 'seg', 'Случайный');
      a.id = 'plateIn'; a.maxLength = 8; a.value = tune.plate; a.setAttribute('aria-label', 'Номер, например А777АА'); b2.id = 'regIn'; b2.maxLength = 3; b2.inputMode = 'numeric'; b2.value = tune.reg; b2.setAttribute('aria-label', 'Регион');
      ok.onclick = function () { var p = normPlate(a.value); if (p.length !== 6) { toast('Номер как А777АА: буквы А В Е К М Н О Р С Т У Х', 'bad'); return; } var r = (b2.value || '').replace(/\D/g, ''); if (r.length < 2) { toast('Регион: две или три цифры', 'bad'); return; } tune.plate = p; tune.reg = r; applyTune(); renderGarage(); toast('Номер поставлен', 'ok'); };
      rn.onclick = function () { var L = function () { return CYR[Math.random() * CYR.length | 0]; }, d = Math.random() < .3 ? String(111 * (1 + (Math.random() * 9 | 0))) : String(100 + (Math.random() * 900 | 0)); tune.plate = L() + d + L() + L(); tune.reg = ['95', '05', '06', '07', '09', '15', '20', '26'][Math.random() * 8 | 0]; applyTune(); renderGarage(); };
      [a, b2, ok, rn].forEach(function (x) { row2.appendChild(x); }); o.appendChild(row2);
      [a, b2].forEach(function (x) { x.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); });
    } else if (tab === 'stage') o.appendChild(seg(STAGES.map(function (s) { return s[0]; }), tune.stage, function (i) { tune.stage = i; applyTune(); renderGarage(); }));
    else if (tab === 'kpp') o.appendChild(seg(['Автомат', 'Механика'], tune.kpp, function (i) { tune.kpp = i; applyTune(); renderGarage(); }));
    else if (tab === 'strobe') o.appendChild(seg(['Выкл', 'Вкл'], tune.strobe, function (i) { tune.strobe = i; applyTune(); renderGarage(); }));
  }
  $('prev').onclick = function () { if (!loading) loadCar((ci + CARS.length - 1) % CARS.length); };
  $('next').onclick = function () { if (!loading) loadCar((ci + 1) % CARS.length); };

  // ---------- режимы ----------
  var mode = 'garage', camMode = 0, orbit = { a: 2.4, drag: false, lx: 0 };
  function toGarage() { mode = 'garage'; $('hud').hidden = true; $('garage').hidden = false; closeSgu(); if (window.KZSgu && KZSgu.state.power) KZSgu.power(false); var g = city.spawns.garage; phys.place(g.x, g.z, g.th); renderGarage(); for (var k in inp) inp[k] = false; }
  function respawn() { var s = city.spawns.plaza; phys.place(s.x, s.z, s.th); chain.on = false; chain.pts = 0; }
  $('go').onclick = function () { if (loading) return; KZAudio.init(); mode = 'drive'; $('garage').hidden = true; $('hud').hidden = false; respawn(); };
  $('toGarage').onclick = toGarage;
  $('toCam').onclick = function () { camMode = (camMode + 1) % 2; };
  $('toSound').onclick = function () { var m = KZAudio.on; KZAudio.mute(m); this.classList.toggle('on', !m); };
  $('toStrobe').onclick = function () { tune.strobe = tune.strobe ? 0 : 1; applyTune(); };
  var sguMounted = false;
  function closeSgu() { $('sguBox').hidden = true; $('toSgu').classList.remove('on'); }
  $('toSgu').onclick = function () {
    var box = $('sguBox'); box.hidden = !box.hidden; this.classList.toggle('on', !box.hidden);
    if (!sguMounted) { sguMounted = true; KZSgu.mount(box, function (on) { sirenOn = on; }).catch(function () { toast('Пульт не загрузился', 'bad'); sguMounted = false; }); }
  };
  // гараж: машину можно крутить пальцем
  $('c').addEventListener('pointerdown', function (e) { if (mode === 'garage') { orbit.drag = true; orbit.lx = e.clientX; } });
  addEventListener('pointermove', function (e) { if (orbit.drag) { orbit.a -= (e.clientX - orbit.lx) * .008; orbit.lx = e.clientX; } });
  addEventListener('pointerup', function () { orbit.drag = false; });

  var toastT = 0; function toast(t, cls) { var e = $('toast'); e.textContent = t; e.className = 'toast sh show ' + (cls || ''); toastT = 1.8; }

  // ---------- цикл ----------
  function resize() { var w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  // резкость под устройство: держим ~60 кадров, не опускаемся ниже 1.1
  var fpsAcc = 0, fpsN = 0, prT = 0;
  function adapt(dt) { fpsAcc += dt; fpsN++; prT += dt; if (prT < 2) return; var fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; prT = 0;
    var np = pr; if (fps < 48 && pr > 1.1) np = Math.max(1.1, pr - .25); else if (fps > 58 && pr < prMax) np = Math.min(prMax, pr + .125);
    if (np !== pr) { pr = np; renderer.setPixelRatio(pr); resize(); } }
  var last = performance.now(), hudT = 0, camYaw = 0, spinA = 0, spinR = 0, tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), dum = new THREE.Object3D(), fovNow = 58, strobeT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var rawDt = (now - last) / 1000, dt = Math.min(rawDt, 1 / 20); last = now; if (rawDt < .5) adapt(rawDt);
    if (mode === 'drive' && !loading) {
      var n = Math.ceil(dt / (1 / 240)), sdt = dt / n;
      var up = inp.up && !shiftLatch.up, down = inp.down && !shiftLatch.down; shiftLatch.up = inp.up; shiftLatch.down = inp.down;
      var I = { steer: steerTouch !== null ? steerAxis : (inp.left ? 1 : 0) - (inp.right ? 1 : 0), thr: inp.gas ? 1 : 0, brk: inp.brake ? 1 : 0, hb: inp.hand ? 1 : 0, up: up, down: down };
      for (var s = 0; s < n; s++) { phys.step(sdt, I); I.up = I.down = false; collide(); }
      scoreStep(dt);
    }
    var sp = phys.speed();
    // пневма: воздух выпускается быстрее (~13 см/с), накачивается медленнее (~8 см/с), с мягким разгоном и торможением
    ['f', 'r'].forEach(function (a) { var d = ride['t' + a] - ride[a], v = d > 0 ? .08 : .13; ride[a] += clamp(d, -v * dt, v * dt) * (Math.abs(d) < .01 ? .6 : 1); });
    bodyG.position.y = (ride.f + ride.r) / 2; bodyG.rotation.x = Math.atan2(ride.r - ride.f, wbVis);
    carRoot.position.set(phys.x, 0, phys.z); carRoot.rotation.y = phys.th;
    var kr = .0065 * (phys.spec.h + phys.tune.h) / .55;
    tilt.rotation.z = lerp(tilt.rotation.z, clamp(phys.ay * kr, -.075, .075), 1 - Math.exp(-dt * 7));
    tilt.rotation.x = lerp(tilt.rotation.x, clamp(-phys.ax * .0045, -.05, .05), 1 - Math.exp(-dt * 7));
    spinA += phys.u / wheelR * dt; spinR += (phys.u + (phys.spinR && inp.gas ? 14 : 0) * (phys.u >= 0 ? 1 : -1)) / wheelR * dt * (inp.hand && mode === 'drive' ? 0 : 1);
    wheels.forEach(function (w) { w.spin.rotation.x = w.front ? spinA : (phys.spec.drive === 'fwd' ? spinA : spinR); if (w.front) w.pivot.rotation.y = phys.delta; });
    carRoot.updateMatrixWorld(true);
    // след и дым от задних колёс (и передних, если скользят)
    if (mode === 'drive') {
      var rearSlide = phys.slipR > 2.2 || (phys.spinR && sp > 1.2), frontSlide = phys.slipF > 3;
      wheels.forEach(function (w) {
        if (w.front ? !frontSlide : !rearSlide) return;
        w.pivot.getWorldPosition(tmp); dum.position.set(tmp.x, .012, tmp.z); dum.rotation.set(0, Math.atan2(phys.vx || 0, phys.vz || 0), 0); dum.scale.set(1, 1, 1); dum.updateMatrix(); skid.setMatrixAt(skI++ % SK, dum.matrix);
        if (!w.front && (phys.slipR > 4 || phys.spinR) && Math.random() < .55) { tmp.y = .3; puff(tmp, phys.vx || 0, phys.vz || 0); }
      });
      skid.instanceMatrix.needsUpdate = true;
    }
    smoke.forEach(function (q) { if (!q.s.visible) return; q.age += dt; var k = q.age / q.life; if (k >= 1) { q.s.visible = false; return; } q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt; var s = 1 + k * 5; q.s.scale.set(s, s, 1); q.s.material.opacity = .42 * (1 - k) * Math.min(1, q.age * 6); });
    // скрытки
    // тройная вспышка: синий слева три раза по 35 мс, пауза, красный справа; цикл 0.62 с
    strobeT += dt; var act = !!tune && (!!tune.strobe || sirenOn), ph = strobeT % .62;
    function flash(t0) { for (var q = 0; q < 3; q++) { var t = t0 + q * .075; if (ph >= t && ph < t + .035) return 1; } return 0; }
    var fb = act ? flash(0) : 0, fr = act ? flash(.31) : 0;
    strobes.forEach(function (s) { var o = s.side > 0 ? fb : fr; s.core.material.opacity = o; s.halo.material.opacity = o * .85; });
    spill[0].material.opacity = fb * .55; spill[1].material.opacity = fr * .55;
    paintMat.emissive.setRGB(fb * .03 + fr * .05, fr * .004, fb * .07); glassMat.emissive && glassMat.emissive.setRGB(fb * .05 + fr * .08, 0, fb * .1);
    // камера
    if (mode === 'garage') {
      if (!orbit.drag) orbit.a += dt * .18; var rr = carLen * .95 + 2.6;
      cam.position.set(phys.x + Math.sin(orbit.a) * rr, 1.55, phys.z + Math.cos(orbit.a) * rr); cam.lookAt(phys.x, .62, phys.z);
      var vh0 = innerHeight; cam.setViewOffset(innerWidth, vh0, 0, vh0 * .17, innerWidth, vh0);
      fovNow = lerp(fovNow, innerWidth < innerHeight ? 62 : 44, .1); cam.fov = fovNow; cam.updateProjectionMatrix();
    } else {
      if (cam.view && cam.view.enabled) cam.clearViewOffset();
      var vh = Math.atan2(phys.vx || 0, phys.vz || 0), target = sp > 4 && phys.u > 0 ? angLerp(phys.th, vh, .45) : phys.th;
      camYaw = angLerp(camYaw, target, 1 - Math.exp(-dt * 3.4));
      var far = camMode === 1, d = (far ? 10.5 : 6.2) + (carLen - 4.8) + sp * .035, h = (far ? 4.2 : 2.15) + sp * .008, sk = shake; shake *= Math.exp(-dt * 6);
      cam.position.set(phys.x - Math.sin(camYaw) * d + (Math.random() - .5) * sk, h + (Math.random() - .5) * sk * .5, phys.z - Math.cos(camYaw) * d + (Math.random() - .5) * sk);
      cam.lookAt(phys.x + Math.sin(camYaw) * 2.5, .95, phys.z + Math.cos(camYaw) * 2.5);
      var fov = (innerWidth < innerHeight ? 70 : 56) + Math.min(sp, 60) * .25; if (Math.abs(fov - fovNow) > .1) { fovNow = lerp(fovNow, fov, .2); cam.fov = fovNow; cam.updateProjectionMatrix(); }
    }
    sun.position.set(phys.x + SUN.x * 160, SUN.y * 160, phys.z + SUN.z * 160); sun.target.position.set(phys.x, 0, phys.z);
    KZAudio.update({ running: mode === 'drive', rpm: phys.rpm, thr: mode === 'drive' && inp.gas ? 1 : 0, gear: phys.gear, slip: Math.max(phys.slipR, phys.slipF * .7) / 10 + (phys.spinR && inp.gas && sp > 1 ? .4 : 0) });
    toastT -= dt; if (toastT < 0 && toastT > -1) { $('toast').classList.remove('show'); toastT = -2; }
    hudT += dt;
    if (mode === 'drive' && hudT > .066) {
      hudT = 0; gaugeUpdate(); $('score').textContent = score.toLocaleString('ru-RU'); $('best').textContent = best.toLocaleString('ru-RU');
      $('live').classList.toggle('on', chain.on);
      if (chain.on) { $('lPts').textContent = '+' + Math.round(chain.pts).toLocaleString('ru-RU'); $('lMul').textContent = '×' + String(chain.mul).replace('.', ','); $('lAng').textContent = Math.round(chain.ang * 57.3) + '°'; }
    }
    renderer.render(scene, cam);
  }
  window.__kz = { plate: pc, phys: function () { return phys; }, inp: inp, go: function () { $('go').click(); }, load: loadCar, chain: chain, score: function () { return score; }, tune: function () { return tune; }, apply: function () { applyTune(); renderGarage(); } };
  var g0 = city.spawns.garage; carRoot.position.set(g0.x, 0, g0.z); carRoot.rotation.y = g0.th; phys.place(g0.x, g0.z, g0.th);
  loadCar(ci);
  requestAnimationFrame(frame);
})();
