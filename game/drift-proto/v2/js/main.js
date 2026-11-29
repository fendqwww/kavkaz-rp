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
  var renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  var prMax = Math.min(DPR, 2.5), pr = Math.min(DPR, 2);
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
  var cityReady = false;
  city.load(loader, function (p) { if (!loading) showLoad('Загружаю Грозный', p); }).then(function () { cityReady = true; if (!loading) hideLoad(); });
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
  var pc = document.createElement('canvas'); pc.width = 2080; pc.height = 448;
  var plateTex = new THREE.CanvasTexture(pc); plateTex.encoding = THREE.sRGBEncoding; plateTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  var plateMat = new THREE.MeshPhysicalMaterial({ map: plateTex, roughness: .32, metalness: .05, clearcoat: .6, clearcoatRoughness: .2 }), plateEdge = new THREE.MeshStandardMaterial({ color: 0xd6d8da, roughness: .4, metalness: .7 }), frameMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .55 }), plates = [];
  var CYR = 'АВЕКМНОРСТУХ', LAT2CYR = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', Y: 'У', X: 'Х' };
  function normPlate(s) { s = (s || '').toUpperCase().replace(/[A-Z]/g, function (ch) { return LAT2CYR[ch] || ''; }).replace(/\s/g, ''); var out = '';
    var pat = 'LDDDLL'; for (var i = 0, j = 0; i < s.length && j < 6; i++) { var ch = s[i], need = pat[j]; if (need === 'L' && CYR.indexOf(ch) >= 0) { out += ch; j++; } else if (need === 'D' && /\d/.test(ch)) { out += ch; j++; } } return out; }
  function emboss(g, draw) { g.save(); g.fillStyle = 'rgba(0,0,0,.28)'; g.translate(2.5, 3); draw(); g.restore(); g.save(); g.fillStyle = 'rgba(255,255,255,.35)'; g.translate(-1, -1.2); draw(); g.restore(); draw(); }
  function bolts(g, col) { [[60, 26], [980, 26]].forEach(function (b) { var r = g.createRadialGradient(b[0] - 2, b[1] - 2, 1, b[0], b[1], 9); r.addColorStop(0, '#f2f2f2'); r.addColorStop(1, col); g.fillStyle = r; g.beginPath(); g.arc(b[0], b[1], 9, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(b[0] - 5, b[1]); g.lineTo(b[0] + 5, b[1]); g.stroke(); }); }
  function drawPolicePlate() {
    var g = pc.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); var txt = ((tune.plate || 'А0095') + '     ').slice(0, 5), reg = tune.reg || '95', F = '"KZPlate", "Arial Narrow", Arial, sans-serif';
    g.clearRect(0, 0, 1040, 224); g.fillStyle = '#1b3f95'; g.beginPath(); g.moveTo(16, 0); g.arcTo(1040, 0, 1040, 224, 16); g.arcTo(1040, 224, 0, 224, 16); g.arcTo(0, 224, 0, 0, 16); g.arcTo(0, 0, 1040, 0, 16); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(9, 9, 1022, 206); g.fillStyle = '#fff'; g.fillRect(782, 9, 5, 206);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '196px ' + F; g.fillStyle = '#fff'; emboss(g, function () { g.fillText(txt[0], 100, 192); for (var i = 1; i < 5; i++) g.fillText(txt[i], 200 + (i - 1) * 140, 192); });
    bolts(g, '#8a94a8'); g.fillStyle = '#fff';
    g.font = (reg.length > 2 ? '118px ' : '132px ') + F; g.fillText(reg, 910, 128); g.font = '700 38px Arial, sans-serif'; g.fillText('RUS', 910, 196);
    plateTex.needsUpdate = true;
  }
  function drawPlate() {
    if (spec.police) return drawPolicePlate();
    var g = pc.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); var txt = (tune.plate + '      ').slice(0, 6), reg = tune.reg || '95';
    g.clearRect(0, 0, 1040, 224); g.fillStyle = '#f5f5f1'; g.beginPath(); g.moveTo(16, 0); g.arcTo(1040, 0, 1040, 224, 16); g.arcTo(1040, 224, 0, 224, 16); g.arcTo(0, 224, 0, 0, 16); g.arcTo(0, 0, 1040, 0, 16); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(9, 9, 1022, 206); g.fillRect && g.fillRect(782, 9, 5, 206);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var F = '"KZPlate", "Arial Narrow", Arial, sans-serif';
    var gr = g.createLinearGradient(0, 0, 0, 224); gr.addColorStop(0, 'rgba(255,255,255,.0)'); gr.addColorStop(.5, 'rgba(0,0,0,.035)'); gr.addColorStop(1, 'rgba(0,0,0,.06)'); g.fillStyle = gr; g.fillRect(10, 10, 1020, 204); g.fillStyle = '#111';
    emboss(g, function () { g.font = '150px ' + F; [txt[0], txt[4], txt[5]].forEach(function (ch, i) { g.fillText(ch, [96, 594, 706][i], 186); }); g.font = '196px ' + F; [txt[1], txt[2], txt[3]].forEach(function (ch, i) { g.fillText(ch, 232 + i * 116, 192); }); g.font = (reg.length > 2 ? '118px ' : '132px ') + F; g.fillText(reg, 910, 128); });
    g.fillStyle = '#111';
    g.font = '700 38px Arial, sans-serif'; g.fillText('RUS', 872, 196);
    [['#fff', 0], ['#1c4ca0', 1], ['#d52b1e', 2]].forEach(function (s) { g.fillStyle = s[0]; g.fillRect(930, 164 + s[1] * 12, 62, 12); }); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.strokeRect(930, 164, 62, 36);
    bolts(g, '#9aa0a6');
    plateTex.needsUpdate = true;
  }
  var plateFontOk = false;
  if (window.FontFace) new FontFace('KZPlate', 'url(fonts/plate-font.woff2)').load().then(function (f) { document.fonts.add(f); plateFontOk = true; if (tune) drawPlate(); }, function () { });

  // скрытки: синий и красный стробы в решётке и под задним стеклом
  var flareTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  var strobes = [], spill = [], police = { g: null, lamps: [], flares: [] };
  function livTex() { // полоса ДПС: синяя лента, белая надпись, герб-щит без выдумок — только текст
    var c = document.createElement('canvas'); c.width = 1024; c.height = 128; var g = c.getContext('2d');
    g.fillStyle = '#1d47b8'; g.fillRect(0, 22, 1024, 84); g.fillStyle = '#e7eefb'; g.fillRect(0, 14, 1024, 6); g.fillRect(0, 108, 1024, 6);
    g.fillStyle = '#ffffff'; g.font = '800 62px Onest, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ДПС', 300, 66); g.fillText('ПОЛИЦИЯ', 690, 66);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }
  function hoodTex() { var c = document.createElement('canvas'); c.width = 512; c.height = 128; var g = c.getContext('2d'); g.clearRect(0, 0, 512, 128); g.fillStyle = '#1d47b8'; g.font = '800 92px Onest, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ДПС', 256, 68);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  var livMat = null, hoodMat = null;
  function buildPolice(bb) {
    if (police.g) { bodyG.remove(police.g); police.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); police.g = null; police.lamps = []; police.flares = []; }
    if (!spec.police) return;
    livMat = livMat || new THREE.MeshStandardMaterial({ map: livTex(), roughness: .35, metalness: .1, polygonOffset: true, polygonOffsetFactor: -4 });
    hoodMat = hoodMat || new THREE.MeshStandardMaterial({ map: hoodTex(), transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
    var G = new THREE.Group(); police.g = G; bodyG.add(G);
    var ray = new THREE.Raycaster(), y = carH * .46;
    [1, -1].forEach(function (sd) { ray.set(new THREE.Vector3(sd * 5, y, 0), new THREE.Vector3(-sd, 0, 0)); var h = ray.intersectObject(model, true)[0]; var x = h ? h.point.x : sd * carW * .46;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(carLen * .78, carH * .17), livMat); m.position.set(x + sd * .012, y, -.05); m.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; G.add(m); });
    ray.set(new THREE.Vector3(0, 6, carLen * .36), new THREE.Vector3(0, -1, 0)); var hh = ray.intersectObject(model, true)[0];
    if (hh) { var hm = new THREE.Mesh(new THREE.PlaneGeometry(.9, .22), hoodMat); hm.rotation.x = -Math.PI / 2; hm.position.set(0, hh.point.y + .012, carLen * .36); G.add(hm); }
    // люстра: корпус, по 4 секции синего и красного
    ray.set(new THREE.Vector3(0, 8, 0), new THREE.Vector3(0, -1, 0)); var top = ray.intersectObject(model, true)[0], ry = top ? top.point.y : carH;
    var base = new THREE.Mesh(new THREE.BoxGeometry(1.25, .1, .32), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .4, metalness: .5 })); base.position.set(0, ry + .06, .2); base.castShadow = true; G.add(base);
    for (var i = 0; i < 8; i++) { var blue = i < 4, mat = new THREE.MeshBasicMaterial({ color: blue ? 0x0a1640 : 0x400a0a, transparent: true, opacity: .9 });
      var lamp = new THREE.Mesh(new THREE.BoxGeometry(.14, .09, .3), mat); lamp.position.set(-.53 + i * .152, ry + .155, .2); G.add(lamp);
      var fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: blue ? 0x3a6dff : 0xff3030, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); fl.scale.set(.9, .9, 1); fl.position.copy(lamp.position); G.add(fl);
      police.lamps.push({ m: mat, blue: blue, i: i }); police.flares.push(fl); }
  }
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
  function defaultTune() { return spec && spec.police ? { f: 2, r: 2, paint: 1, tint: 2, plate: 'А0095', reg: '95', stage: 0, kpp: 0, strobe: 0, bar: 0 } : { f: 2, r: 2, paint: 0, tint: 1, plate: 'А777АА', reg: '95', stage: 0, kpp: 0, strobe: 0 }; }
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
    $('toBar').hidden = !spec.police; $('toPA').hidden = !spec.police; $('toBar').classList.toggle('on', !!tune.bar);
    drawPlate(); LS.set('tune.' + spec.id, tune);
  }

  function disposeModel() {
    if (!model) return;
    bodyG.remove(model); wheels.forEach(function (w) { carRoot.remove(w.pivot); });
    model.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); if (o.material !== paintMat && o.material !== glassMat && o.material !== plateMat) { [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); } } });
    wheels.forEach(function (w) { w.spin.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); } }); });
    plates.forEach(function (p) { bodyG.remove(p); p.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }); plates = []; wheels = []; model = null;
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
      carRoot.updateMatrixWorld(true);
      var corners = { FL: [], FR: [], RL: [], RR: [] };
      model.traverse(function (o) {
        if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;

        var mt = /^(FL|FR|RL|RR)_/.exec(o.name); if (mt) corners[mt[1]].push(o);
        if (mt && o.material && !/tire|rubber|gum/i.test(o.material.name)) { o.material = o.material.clone(); o.material.metalness = .92; o.material.roughness = .26; o.material.color.multiplyScalar(.6); o.material.envMapIntensity = 1.1; }
        var n = o.material && o.material.name;
        if (spec.fixNormals && o.geometry.index) { o.geometry.deleteAttribute('normal'); o.geometry.computeVertexNormals(); }
        if (spec.paint.indexOf(n) >= 0) o.material = paintMat;
        else if (spec.glass.indexOf(n) >= 0 && (!spec.glassMinY || new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).y > spec.glassMinY)) o.material = glassMat;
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
        var m = new THREE.Group(), pl = new THREE.Mesh(new THREE.BoxGeometry(.52, .112, .004), [plateEdge, plateEdge, plateEdge, plateEdge, plateMat, plateEdge]); pl.position.z = .007;
        var fr = new THREE.Mesh(new THREE.BoxGeometry(.545, .132, .008), frameMat); m.add(fr); m.add(pl); fr.castShadow = true;
        m.position.set(0, pp[1], hz + pp[0] * .035); if (pp[0] < 0) m.rotation.y = Math.PI; bodyG.add(m); plates.push(m);
      });
      // места стробов
      var zf = bb.max.z, zr = bb.min.z;
      strobes[0].g.position.set(.3, spec.plateY[0] + .14, zf - .14); strobes[1].g.position.set(-.3, spec.plateY[0] + .14, zf - .14);
      // верх лобового и заднего стекла: ищем крышу лучом сверху
      var rayT = new THREE.Raycaster(); rayT.set(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0)); var top = rayT.intersectObject(model, true)[0], roofY = top ? top.point.y : carH * .9;
      strobes[2].g.position.set(.22, roofY - .1, carLen * .12); strobes[3].g.position.set(-.22, roofY - .1, carLen * .12);
      strobes[4].g.position.set(.22, roofY - .12, -carLen * .2); strobes[5].g.position.set(-.22, roofY - .12, -carLen * .2);
      spill[0].position.z = spill[1].position.z = zf + 1.6;
      buildPolice(bb);
      carRoot.position.copy(keepP); carRoot.rotation.y = keepR;
      phys = new KZPhys.Car(spec); phys.place(carRoot.position.x, carRoot.position.z, keepR);
      ride.init = false; applyTune(); KZAudio.setCar(spec); buildGauge(); renderGarage();
      loading = false; if (cityReady) hideLoad(); else showLoad('Загружаю Грозный', 0); if (onDone) onDone();
    }, function (e) { if (e.total) showLoad('Загружаю ' + spec.name, e.loaded / e.total); }, function () { hideLoad(); loading = false; toast('Машина не загрузилась, проверь интернет', 'bad'); });
  }
  function showLoad(t, p) { $('load').hidden = false; $('loadTxt').textContent = t; $('loadPct').textContent = Math.round(p * 100) + '%'; }
  function hideLoad() { $('load').hidden = true; }

  // ---------- след шин и дым ----------
  var SK = 1400, skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(.24, .5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SK);
  var dm = new THREE.Object3D(); dm.scale.set(0, 0, 0); dm.updateMatrix(); for (var i = 0; i < SK; i++) skid.setMatrixAt(i, dm.matrix); skid.frustumCulled = false; scene.add(skid); var skI = 0;
  var smokeTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d');
    for (var i = 0; i < 70; i++) { var a = Math.random() * 6.28, d = Math.pow(Math.random(), .7) * 78, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 22 + Math.random() * 40, gr = g.createRadialGradient(x, y, 0, x, y, r), v = 200 + Math.random() * 45 | 0; gr.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',.16)'); gr.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; })();
  var smoke = []; for (var j = 0; j < 90; j++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xd8d8d6, transparent: true, opacity: 0, depthWrite: false, rotation: Math.random() * 6.28 })); sp.visible = false; scene.add(sp); smoke.push({ s: sp, age: 0, life: 1, vx: 0, vy: 0, vz: 0 }); }
  var smI = 0;
  function puff(p, vx, vz, k) { var q = smoke[smI++ % smoke.length]; q.age = 0; q.life = 2.2 + Math.random() * 1.2; q.vx = vx * .2 + (Math.random() - .5) * 1.5; q.vy = .5 + Math.random() * .8; q.vz = vz * .2 + (Math.random() - .5) * 1.5; q.k = k; q.s.position.copy(p); q.s.visible = true; }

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
  var ICON = {
    ride: '<path d="M8 7l4-4 4 4M8 17l4 4 4-4M12 3v18"/>',
    paint: '<path d="M12 21a9 9 0 0 1 0-18c5 0 9 3.6 9 8 0 1.1-.5 2.1-1.3 2.8-.8.8-2 1.2-3.2 1.2h-2.5a2 2 0 0 0-1 3.8 1.3 1.3 0 0 1-1 2.2"/><circle cx="8.5" cy="10.5" r="1"/><circle cx="12.5" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/>',
    tint: '<path d="M4 15l2-6h12l2 6v3H4z"/><path d="M6 9l1.5-3h9L18 9"/><path d="M4 15h16"/>',
    plate: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 12h6M15 10v4M18 10v4"/>',
    stage: '<path d="M3 10v6M12 5v3M10 5h4M5 13H3M6 10h2l2-2h3.4a1 1 0 0 1 .9.6l1.4 2.8a1 1 0 0 0 .9.6H18v-2h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2v-2h-3v2a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-.8-.4L8 16H6z"/>',
    kpp: '<circle cx="5" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><path d="M5 8v8M12 8v8M19 8v2a2 2 0 0 1-2 2H5"/>',
    strobe: '<path d="M7 12a5 5 0 0 1 10 0v6H7z"/><path d="M5 20h14v2H5zM12 2v2M4.9 4.9l1.4 1.4M19.1 4.9l-1.4 1.4"/>'
  };
  var TABS = [['ride', 'Пневма'], ['paint', 'Цвет'], ['tint', 'Тонировка'], ['plate', 'Номер'], ['stage', 'Мотор'], ['kpp', 'КПП'], ['strobe', 'Свет']], tab = '';
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function seg(list, cur, fn) { var row = el('div', 'row'); list.forEach(function (t, i) { var b = el('button', 'seg' + (i === cur ? ' on' : ''), t); b.onclick = function () { fn(i); }; row.appendChild(b); }); return row; }
  function renderFleet() {
    var f = $('fleet'), keep = f.scrollTop; f.innerHTML = ''; var maxHp = 0; CARS.forEach(function (c) { maxHp = Math.max(maxHp, c.hp); });
    CARS.forEach(function (c, i) {
      var b = el('button', 'card' + (i === ci ? ' on' : '')), t = el('b', null, c.name); if (c.police) t.appendChild(el('span', 'pol', 'ДПС'));
      b.appendChild(t); b.appendChild(el('small', null, c.gen));
      var bars = el('div', 'bars'), acc = Math.min(1, c.hp / c.m * 3.3), hand = Math.max(.1, Math.min(1, c.mu * 1.15 - (c.h - .5) * .6 - c.m / 9000));
      [['Мощность', c.hp / maxHp], ['Разгон', acc], ['Управление', hand]].forEach(function (r) { bars.appendChild(el('span', null, r[0])); var bb = el('div', 'bar'), ii = el('i'); ii.style.width = Math.round(Math.max(.08, r[1]) * 100) + '%'; bb.appendChild(ii); bars.appendChild(bb); });
      b.appendChild(bars); b.onclick = function () { if (!loading && i !== ci) loadCar(i); }; f.appendChild(b);
    });
    f.scrollTop = keep;
  }
  function renderGarage() {
    $('carName').textContent = spec.name; $('carSpec').textContent = spec.hp + ' л.с. · ' + ({ fwd: 'передний', rwd: 'задний', awd: 'полный' })[spec.drive] + ' привод · ' + spec.m + ' кг';
    $('credit').textContent = 'Модель: ' + spec.credit + ', CC-BY 4.0';
    renderFleet();
    var tabs = $('tabs'); tabs.innerHTML = '';
    TABS.forEach(function (t) { var b = el('button', 'tab' + (t[0] === tab ? ' on' : '')); b.innerHTML = '<svg viewBox="0 0 24 24">' + ICON[t[0]] + '</svg>'; b.appendChild(el('span', null, t[0] === 'strobe' && spec.police ? 'Маяки' : t[1])); b.onclick = function () { tab = tab === t[0] ? '' : t[0]; renderGarage(); }; tabs.appendChild(b); });
    var o = $('opts'); o.innerHTML = '';
    if (tab === 'ride') {
      var r1 = el('div', 'row'); r1.appendChild(el('span', 'lbl', 'Перед')); r1.appendChild(seg(RIDEN, tune.f, function (i) { tune.f = i; applyTune(); renderGarage(); })); o.appendChild(r1);
      var r2 = el('div', 'row'); r2.appendChild(el('span', 'lbl', 'Зад')); r2.appendChild(seg(RIDEN, tune.r, function (i) { tune.r = i; applyTune(); renderGarage(); })); o.appendChild(r2);
    } else if (tab === 'paint') {
      var row = el('div', 'row'); PAINTS.forEach(function (p, i) { var b = el('button', 'sw' + (i === tune.paint ? ' on' : '')); b.style.setProperty('--c', '#' + p[1].toString(16).padStart(6, '0')); b.setAttribute('aria-label', p[0]); b.onclick = function () { tune.paint = i; applyTune(); renderGarage(); }; row.appendChild(b); });
      row.appendChild(el('span', 'swname', PAINTS[tune.paint][0])); o.appendChild(row);
    } else if (tab === 'tint') o.appendChild(seg(TINTS.map(function (t) { return t[0]; }), tune.tint, function (i) { tune.tint = i; applyTune(); renderGarage(); }));
    else if (tab === 'plate') {
      var row2 = el('div', 'row'), a = el('input', 'pin'), b2 = el('input', 'pin reg'), ok = el('button', 'seg on', 'Поставить'), rn = el('button', 'seg', 'Случайный');
      a.id = 'plateIn'; a.maxLength = 8; a.value = tune.plate; a.setAttribute('aria-label', spec.police ? 'Номер, например А0095' : 'Номер, например А777АА'); b2.id = 'regIn'; b2.maxLength = 3; b2.inputMode = 'numeric'; b2.value = tune.reg; b2.setAttribute('aria-label', 'Регион');
      ok.onclick = function () { var p = spec.police ? normPolice(a.value) : normPlate(a.value); if (p.length !== (spec.police ? 5 : 6)) { toast(spec.police ? 'Номер ДПС: буква и 4 цифры, например А0095' : 'Номер как А777АА: буквы А В Е К М Н О Р С Т У Х', 'bad'); return; } var r = (b2.value || '').replace(/\D/g, ''); if (r.length < 2) { toast('Регион: две или три цифры', 'bad'); return; } tune.plate = p; tune.reg = r; applyTune(); renderGarage(); toast('Номер поставлен', 'ok'); };
      rn.onclick = function () { var L = function () { return CYR[Math.random() * CYR.length | 0]; }, d = Math.random() < .3 ? String(111 * (1 + (Math.random() * 9 | 0))) : String(100 + (Math.random() * 900 | 0)); tune.plate = spec.police ? L() + String(1000 + (Math.random() * 9000 | 0)) : L() + d + L() + L(); tune.reg = ['95', '05', '06', '07', '09', '15', '20', '26'][Math.random() * 8 | 0]; applyTune(); renderGarage(); };
      [a, b2, ok, rn].forEach(function (x) { row2.appendChild(x); }); o.appendChild(row2);
      [a, b2].forEach(function (x) { x.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); });
    } else if (tab === 'stage') o.appendChild(seg(STAGES.map(function (s) { return s[0]; }), tune.stage, function (i) { tune.stage = i; applyTune(); renderGarage(); }));
    else if (tab === 'kpp') o.appendChild(seg(['Автомат', 'Механика'], tune.kpp, function (i) { tune.kpp = i; applyTune(); renderGarage(); }));
    else if (tab === 'strobe') {
      var r3 = el('div', 'row'); r3.appendChild(el('span', 'lbl', 'Скрытки')); r3.appendChild(seg(['Выкл', 'Вкл'], tune.strobe, function (i) { tune.strobe = i; applyTune(); renderGarage(); })); o.appendChild(r3);
      if (spec.police) { var r4 = el('div', 'row'); r4.appendChild(el('span', 'lbl', 'Маяки')); r4.appendChild(seg(['Выкл', 'Вкл'], tune.bar || 0, function (i) { tune.bar = i; applyTune(); renderGarage(); })); o.appendChild(r4); }
    }
  }
  function normPolice(s) { s = (s || '').toUpperCase().replace(/[A-Z]/g, function (ch) { return LAT2CYR[ch] || ''; }).replace(/\s/g, ''); var out = ''; for (var i = 0, j = 0; i < s.length && j < 5; i++) { var ch = s[i]; if (j === 0 && CYR.indexOf(ch) >= 0) { out += ch; j++; } else if (j > 0 && /\d/.test(ch)) { out += ch; j++; } } return out; }

  // ---------- режимы ----------
  var mode = 'garage', camMode = 0, orbit = { a: 2.4, drag: false, lx: 0 };
  function toGarage() { mode = 'garage'; $('hud').hidden = true; $('garage').hidden = false; closeSgu(); if (window.KZSgu && KZSgu.state.power) KZSgu.power(false); var g = city.spawns.garage; phys.place(g.x, g.z, g.th); renderGarage(); for (var k in inp) inp[k] = false; }
  function respawn() { var s = city.spawns.plaza; phys.place(s.x, s.z, s.th); chain.on = false; chain.pts = 0; }
  $('go').onclick = function () { if (loading) return; KZAudio.init(); mode = 'drive'; $('garage').hidden = true; $('hud').hidden = false; respawn(); applySet(); if (spec.police && $('sguBox').hidden) $('toSgu').click(); };
  var SET = Object.assign({ ctrl: 0, assist: 1, gfx: 1, snd: 1 }, LS.get('set', {}));
  function applySet() {
    $('arrows').hidden = SET.ctrl !== 0; $('wheel').hidden = SET.ctrl !== 1; phys.tune.assist = !!SET.assist; KZAudio.mute(!SET.snd);
    prMax = Math.min(DPR, [1.5, 2, 3][SET.gfx]); if (pr < prMax && SET.gfx === 2) { pr = prMax; renderer.setPixelRatio(pr); resize(); } if (pr > prMax) { pr = prMax; renderer.setPixelRatio(pr); resize(); }
    sun.castShadow = SET.gfx > 0; LS.set('set', SET);
    document.querySelectorAll('.sw2').forEach(function (g) { var k = g.getAttribute('data-set'); g.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-v') === SET[k]); }); });
  }
  document.querySelectorAll('.sw2 button').forEach(function (b) { b.onclick = function () { SET[b.parentNode.getAttribute('data-set')] = +b.getAttribute('data-v'); applySet(); }; });
  function openModal(id, on) { $(id).hidden = !on; }
  $('toPause').onclick = function () { openModal('pause', true); };
  $('pResume').onclick = function () { openModal('pause', false); };
  $('pRespawn').onclick = function () { openModal('pause', false); respawn(); };
  $('pGarage').onclick = function () { openModal('pause', false); toGarage(); };
  $('pSet').onclick = function () { openModal('pause', false); openModal('settings', true); };
  $('gSet').onclick = function () { openModal('settings', true); };
  $('sClose').onclick = function () { openModal('settings', false); };
  $('toBar').onclick = function () { tune.bar = tune.bar ? 0 : 1; applyTune(); };
  var PA = ['Водитель, примите вправо и остановитесь', 'Внимание, освободите полосу', 'Водитель, сбавьте скорость', 'Пропустите специальный транспорт'], paI = 0;
  $('toPA').onclick = function () { try { var u = new SpeechSynthesisUtterance(PA[paI++ % PA.length]); u.lang = 'ru-RU'; u.rate = 1.05; u.pitch = .8; u.volume = 1; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { toast('Громкая связь недоступна', 'bad'); } };

  $('toCam').onclick = function () { camMode = (camMode + 1) % 2; };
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
  function resize() { var cv = $('c'), w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  // резкость под устройство: держим ~60 кадров, не опускаемся ниже 1.1
  var fpsAcc = 0, fpsN = 0, prT = 0;
  function adapt(dt) { fpsAcc += dt; fpsN++; prT += dt; if (prT < 2) return; var fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; prT = 0;
    var np = pr; if (fps < 38 && pr > 1.25) np = Math.max(1.25, pr - .25); else if (fps > 56 && pr < prMax) np = Math.min(prMax, pr + .25);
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
    smoke.forEach(function (q) { if (!q.s.visible) return; q.age += dt; var k = q.age / q.life; if (k >= 1) { q.s.visible = false; return; } q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt; q.vx *= .985; q.vz *= .985; q.vy *= .99; var s = 1.4 + Math.sqrt(k) * 6.5; q.s.scale.set(s, s, 1); q.s.material.rotation += dt * .25; q.s.material.opacity = .55 * Math.pow(1 - k, 1.6) * Math.min(1, q.age * 5); });
    // скрытки
    // тройная вспышка: синий слева три раза по 35 мс, пауза, красный справа; цикл 0.62 с
    strobeT += dt; var act = !!tune && (!!tune.strobe || sirenOn), ph = strobeT % .62;
    function flash(t0) { for (var q = 0; q < 3; q++) { var t = t0 + q * .075; if (ph >= t && ph < t + .035) return 1; } return 0; }
    var fb = act ? flash(0) : 0, fr = act ? flash(.31) : 0;
    strobes.forEach(function (s) { var o = s.side > 0 ? fb : fr; s.core.material.opacity = o; s.halo.material.opacity = o * .85; });
    spill[0].material.opacity = fb * .55; spill[1].material.opacity = fr * .55;
    if (police.g) { var barOn = !!tune.bar || sirenOn, ph2 = strobeT % (sirenOn ? .5 : .8), half = ph2 < (sirenOn ? .25 : .4);
      police.lamps.forEach(function (L, i) { var on = barOn && (L.blue ? half : !half) && (Math.floor(strobeT * (sirenOn ? 16 : 10)) + i) % 2 === 0;
        L.m.color.setHex(on ? (L.blue ? 0x5a8cff : 0xff4a4a) : (L.blue ? 0x0a1640 : 0x400a0a)); police.flares[i].material.opacity = on ? 1 : 0; });
      if (barOn) { spill[0].material.opacity = Math.max(spill[0].material.opacity, half ? .45 : 0); spill[1].material.opacity = Math.max(spill[1].material.opacity, half ? 0 : .45); } }

    // камера
    if (window.__freeCam) { } else if (mode === 'garage') {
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
    KZAudio.update({ running: mode === 'drive', rpm: phys.rpm, thr: mode === 'drive' && inp.gas ? 1 : 0, gear: phys.gear, slip: Math.max(phys.slipR, phys.slipF * .7) / 10 + (phys.spinR && inp.gas && sp > 1 ? .4 : 0), lat: sp > 3 ? Math.max(phys.slipR, phys.slipF * .8) : 0, spin: (phys.spinR && inp.gas && sp < 25) || (inp.hand && sp > 4) });
    toastT -= dt; if (toastT < 0 && toastT > -1) { $('toast').classList.remove('show'); toastT = -2; }
    hudT += dt;
    if (mode === 'drive' && hudT > .066) {
      hudT = 0; gaugeUpdate(); $('score').textContent = score.toLocaleString('ru-RU'); $('best').textContent = best.toLocaleString('ru-RU');
      $('live').classList.toggle('on', chain.on);
      if (chain.on) { $('lPts').textContent = '+' + Math.round(chain.pts).toLocaleString('ru-RU'); $('lMul').textContent = '×' + String(chain.mul).replace('.', ','); $('lAng').textContent = Math.round(chain.ang * 57.3) + '°'; }
    }
    renderer.render(scene, cam);
  }
  window.__kz = { cam: cam, plate: pc, police: police, bodyG: bodyG, model: function () { return model; }, phys: function () { return phys; }, inp: inp, go: function () { $('go').click(); }, load: loadCar, chain: chain, score: function () { return score; }, tune: function () { return tune; }, apply: function () { applyTune(); renderGarage(); } };
  var g0 = city.spawns.garage; carRoot.position.set(g0.x, 0, g0.z); carRoot.rotation.y = g0.th; phys.place(g0.x, g0.z, g0.th);
  loadCar(ci);
  applySet();
  requestAnimationFrame(frame);
})();
