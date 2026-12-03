/* KAVKAZ Drift: Грозный, проспект Путина. дома, деревья, фонари, остановки, небоскрёбы и мечеть — модели со Sketchfab (CC-BY 4.0),
   дороги, тротуары, бульвар и площадь строятся кодом. оси: проспект вдоль z (юг z<0, север z>0). */
(function (root) {
  var T;
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  var R = rnd(20261129);
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, rx, ry, aniso) { var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = aniso || 4; if (rx) t.repeat.set(rx, ry); return t; }
  function noise(g, w, h, n, a, b, alpha) { for (var i = 0; i < n; i++) { var v = a + R() * (b - a) | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } }
  function asphalt() { var c = canvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#38393b'; g.fillRect(0, 0, 512, 512); noise(g, 512, 512, 30000, 28, 90, .45); noise(g, 512, 512, 1800, 110, 150, .22); for (var i = 0; i < 6; i++) { g.strokeStyle = 'rgba(15,15,15,.25)'; g.lineWidth = 1 + R() * 2; g.beginPath(); var x = R() * 512, y = R() * 512; g.moveTo(x, y); for (var k = 0; k < 6; k++) { x += (R() - .5) * 80; y += (R() - .5) * 80; g.lineTo(x, y); } g.stroke(); } return c; }
  function roadTile() { var c = canvas(448, 1024), g = c.getContext('2d'); g.drawImage(asphalt(), 0, 0, 448, 512); g.drawImage(asphalt(), 0, 512, 448, 512);
    var m = 448 / 10.5; g.fillStyle = 'rgba(232,232,226,.88)'; [3.5, 7].forEach(function (x) { for (var z = 0; z < 24; z += 12) g.fillRect(x * m - 3, z * (1024 / 24), 6, 3 * (1024 / 24)); });
    g.fillRect(.25 * m, 0, 6, 1024); g.fillRect(10.2 * m, 0, 6, 1024); return c; }
  function paving() { var c = canvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#a9a294'; g.fillRect(0, 0, 512, 512);
    for (var y = 0; y < 16; y++) for (var x = 0; x < 8; x++) { var v = 160 + R() * 30 | 0, o = (y % 2) * 32; g.fillStyle = 'rgb(' + v + ',' + (v - 6) + ',' + (v - 18) + ')'; g.fillRect(x * 64 + 2 + o, y * 32 + 2, 60, 28); g.fillRect(x * 64 + 2 + o - 512, y * 32 + 2, 60, 28); }
    noise(g, 512, 512, 9000, 110, 190, .2); return c; }
  function grass() { var c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#4f6a37'; g.fillRect(0, 0, 256, 256); for (var i = 0; i < 9000; i++) { g.fillStyle = 'rgba(' + (55 + R() * 50 | 0) + ',' + (85 + R() * 60 | 0) + ',' + (35 + R() * 30 | 0) + ',.6)'; g.fillRect(R() * 256, R() * 256, 1, 2 + R() * 3); } return c; }
  function ground() { var c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#5c6044'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 8000, 70, 130, .3); return c; }
  function boxUV(w, h, d, tw, th, x, y, z) { var geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tw, uv.getY(i) * dims[f][1] / th); } geo.translate(x, y + h / 2, z); return geo; }
  function merge(list) { return T.BufferGeometryUtils.mergeBufferGeometries(list, false); }

  function build(scene, renderer) {
    T = root.THREE; var aniso = renderer.capabilities.getMaxAnisotropy();
    var colliders = [], CELL = 24, grid = {};
    function addCol(c) { colliders.push(c); var x0 = c.t === 'r' ? c.x0 : c.x - c.r, x1 = c.t === 'r' ? c.x1 : c.x + c.r, z0 = c.t === 'r' ? c.z0 : c.z - c.r, z1 = c.t === 'r' ? c.z1 : c.z + c.r;
      for (var gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) for (var gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) (grid[gx + ',' + gz] = grid[gx + ',' + gz] || []).push(c); }
    var std = function (o) { var m = new T.MeshStandardMaterial(o); m.envMapIntensity = .4; return m; };
    var Z0 = -520, Z1 = 560, LEN = Z1 - Z0, CROSS = [-300, -60, 180, 400];

    var gm = new T.Mesh(new T.PlaneGeometry(4000, 4000), std({ map: tex(ground(), 320, 320, aniso), roughness: 1 })); gm.rotation.x = -Math.PI / 2; gm.position.y = -.03; gm.receiveShadow = true; scene.add(gm);
    var road = tex(roadTile(), 1, LEN / 24, aniso);
    [-1, 1].forEach(function (sd) { var m = new T.Mesh(new T.PlaneGeometry(10.5, LEN), std({ map: road, roughness: .9 })); m.rotation.x = -Math.PI / 2; m.position.set(sd * 7.25, 0, (Z0 + Z1) / 2); if (sd < 0) m.rotation.z = Math.PI; m.receiveShadow = true; scene.add(m); });
    var aC = asphalt();
    function asphaltRect(x0, x1, z0, z1) { var m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), std({ map: tex(aC, (x1 - x0) / 8, (z1 - z0) / 8, aniso), roughness: .9 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .004, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); }
    CROSS.forEach(function (z) { asphaltRect(-260, 260, z - 9, z + 9); });
    asphaltRect(-260, 260, Z1, Z1 + 26);
    asphaltRect(-100, 100, Z0 - 200, Z0 + 2);
    var med = new T.Mesh(new T.BoxGeometry(4, .18, LEN), [std({ color: 0xb8b5ae }), std({ color: 0xb8b5ae }), std({ map: tex(grass(), 1, LEN / 4, aniso), roughness: 1 }), std({ color: 0x888888 }), std({ color: 0xb8b5ae }), std({ color: 0xb8b5ae })]);
    med.position.set(0, .09, (Z0 + Z1) / 2); med.receiveShadow = true; scene.add(med);
    var sideGeo = [];
    [-1, 1].forEach(function (sd) { var zs = [Z0].concat(CROSS.reduce(function (a, z) { return a.concat([z - 9, z + 9]); }, [])).concat([Z1]);
      for (var i = 0; i < zs.length; i += 2) sideGeo.push(boxUV(9.5, .16, zs[i + 1] - zs[i], 4, 4, sd * 17.25, 0, (zs[i] + zs[i + 1]) / 2)); });
    var swm = new T.Mesh(merge(sideGeo), std({ map: tex(paving(), 1, 1, aniso), roughness: .9 })); swm.receiveShadow = true; scene.add(swm);
    // ограда газона и светофоры
    function inst(geo, mat, list, shadow) { if (!list.length) return; var im = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(); list.forEach(function (p, i) { o.position.set(p[0], p[1] || 0, p[2]); o.rotation.set(0, p[3] || 0, 0); o.scale.setScalar(p[4] || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = !!shadow; im.receiveShadow = true; scene.add(im); return im; }
    var fence = []; for (var zf = Z0 + 2; zf < Z1 - 2; zf += 3) { if (CROSS.some(function (c) { return Math.abs(zf - c) < 11; })) continue; fence.push([1.95, .18, zf]); fence.push([-1.95, .18, zf]); }
    inst(new T.BoxGeometry(.05, .45, 3).translate(0, .22, 0), std({ color: 0x1b1c1e, roughness: .5, metalness: .6 }), fence, false);
    var tl = []; CROSS.forEach(function (z) { [[13, z - 10, 0], [-13, z + 10, Math.PI], [13, z + 10, Math.PI / 2], [-13, z - 10, -Math.PI / 2]].forEach(function (p) { tl.push([p[0], 0, p[1], p[2]]); addCol({ t: 'c', x: p[0], z: p[1], r: .2 }); }); });
    inst(new T.CylinderGeometry(.08, .1, 4.2, 8).translate(0, 2.1, 0), std({ color: 0x1b1c1e, metalness: .6, roughness: .5 }), tl, true);
    inst(new T.BoxGeometry(.36, 1.05, .3).translate(0, 3.7, .18), std({ color: 0x111214, roughness: .6 }), tl, false);
    inst(new T.SphereGeometry(.1, 10, 6).translate(0, 4.02, .34), new T.MeshBasicMaterial({ color: 0x5a1210 }), tl, false);
    inst(new T.SphereGeometry(.1, 10, 6).translate(0, 3.38, .34), new T.MeshBasicMaterial({ color: 0x3dff6a }), tl, false);
    // фонтан на площади
    var fx = 0, fz = Z0 - 80, stone = std({ color: 0xd9d2c4, roughness: .7 });
    var bowl = new T.Mesh(merge([new T.CylinderGeometry(9, 9.3, .8, 48, 1, true).translate(fx, .4, fz), new T.TorusGeometry(9.1, .3, 8, 48).rotateX(Math.PI / 2).translate(fx, .82, fz), new T.CylinderGeometry(1.3, 1.7, 2.4, 24).translate(fx, 1.2, fz), new T.CylinderGeometry(2.8, 1.3, .45, 24).translate(fx, 2.6, fz)]), stone); bowl.castShadow = true; scene.add(bowl);
    scene.add(new T.Mesh(new T.CircleGeometry(8.9, 48).rotateX(-Math.PI / 2).translate(fx, .55, fz), new T.MeshStandardMaterial({ color: 0x46708a, roughness: .04, metalness: .3, transparent: true, opacity: .88 })));
    var jets = []; for (var jj = 0; jj < 14; jj++) { var ja = jj / 14 * Math.PI * 2; jets.push([fx + Math.cos(ja) * 6.2, 0, fz + Math.sin(ja) * 6.2]); }
    inst(new T.CylinderGeometry(.05, .12, 2.8, 6).translate(0, 1.7, 0), new T.MeshStandardMaterial({ color: 0xe6f2fb, transparent: true, opacity: .5, roughness: .1 }), jets, false);
    addCol({ t: 'c', x: fx, z: fz, r: 9.4 });
    // горы на юге, холмы вокруг
    var mg = [];
    for (var i = 0; i < 70; i++) { var a = i / 70 * Math.PI * 2 + R() * .05, Rr = 2400 + R() * 700, H = 110 + R() * 260, r = 260 + R() * 220; if (Math.cos(a) > -.3) H *= .35;
      var cg = new T.ConeGeometry(r, H, 12, 6), p = cg.attributes.position, cl = [];
      for (var k = 0; k < p.count; k++) { var y = p.getY(k); if (y < H / 2 - .1) { p.setX(k, p.getX(k) * (.82 + R() * .36)); p.setZ(k, p.getZ(k) * (.82 + R() * .36)); p.setY(k, y + (R() - .5) * H * .1); }
        var hh = (p.getY(k) + H / 2) / H, sn = H < 150 ? 0 : hh > .8 ? 1 : hh > .7 ? (hh - .7) * 10 : 0; var c0 = (hh < .35 ? new T.Color(0x495a45) : new T.Color(0x5b6676)).lerp(new T.Color(0xdfe6ee), sn); cl.push(c0.r, c0.g, c0.b); }
      cg.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); cg.computeVertexNormals(); cg.translate(Math.sin(a) * Rr, H / 2 - 10, Math.cos(a) * Rr); mg.push(cg); }
    scene.add(new T.Mesh(merge(mg), std({ vertexColors: true, roughness: 1 })));

    // ---------- расстановка моделей ----------
    var place = {}; function put(name, x, z, rot, s) { (place[name] = place[name] || []).push([x, 0, z, rot || 0, s || 1]); }
    // деревья и фонари бульвара
    for (var z = Z0 + 8; z < Z1 - 4; z += 12) { if (CROSS.some(function (c) { return Math.abs(z - c) < 13; })) continue;
      put('tree', 0, z + 6, R() * 6, .55 + R() * .2); put('tree', 15.3, z, R() * 6, .6 + R() * .25); put('tree', -15.3, z, R() * 6, .6 + R() * .25);
      addCol({ t: 'c', x: 0, z: z + 6, r: .4 }); addCol({ t: 'c', x: 15.3, z: z, r: .4 }); addCol({ t: 'c', x: -15.3, z: z, r: .4 });
      if ((z - Z0) % 24 < 12) { put('lamp', 13.1, z + 6, -Math.PI / 2); put('lamp', -13.1, z + 6, Math.PI / 2); addCol({ t: 'c', x: 13.1, z: z + 6, r: .25 }); addCol({ t: 'c', x: -13.1, z: z + 6, r: .25 }); } }
    for (var kk = 0; kk < 18; kk++) { var aa = kk / 18 * Math.PI * 2; put('lamp', fx + Math.cos(aa) * 16, fz + Math.sin(aa) * 16, -aa); addCol({ t: 'c', x: fx + Math.cos(aa) * 16, z: fz + Math.sin(aa) * 16, r: .25 }); }
    [[20.6, -180, -Math.PI / 2], [-20.6, 40, Math.PI / 2], [20.6, 300, -Math.PI / 2], [-20.6, -420, Math.PI / 2]].forEach(function (b) { put('busstop', b[0], b[1], b[2]); addCol({ t: 'r', x0: b[0] - 1.2, x1: b[0] + 1.2, z0: b[1] - 1.8, z1: b[1] + 1.8 }); });
    // проспект: ереванские дома вдоль, длинной стороной к дороге; блоки между перекрёстками
    var AVE = ['y_tigran', 'y_orbeli', 'y_kajaz', 'y_moskov', 'y_agat', 'y_vardan', 'y_lemkin'];
    var blocks = [[Z0 + 4, CROSS[0] - 11], [CROSS[0] + 11, CROSS[1] - 11], [CROSS[1] + 11, CROSS[2] - 11], [CROSS[2] + 11, CROSS[3] - 11], [CROSS[3] + 11, Z1 - 4]];
    var plan = []; // [имя, сторона, z0, z1] — размеры подставим после загрузки
    [-1, 1].forEach(function (side) { blocks.forEach(function (b) { plan.push({ side: side, z0: b[0], z1: b[1] }); }); });
    // дальний план: панельки, высотки, кварталы
    var BG = ['h5', 'h5', 'h9', 'h9', 'panel70', 'y_union', 'y_poly', 'zhk'], bg = [];
    for (var gx = -900; gx <= 900; gx += 110) for (var gz = -1000; gz <= 1100; gz += 110) {
      var ax = Math.abs(gx); if (ax < 170 && gz > Z0 - 240 && gz < Z1 + 60) continue;
      if (gx > 20 && gx < 220 && gz > 560 && gz < 760) continue; if (gx < -20 && gx > -240 && gz > 560 && gz < 780) continue;
      if (ax < 280 && CROSS.concat([Z1 + 13]).some(function (c) { return Math.abs(gz - c) < 45; })) continue;
      if (R() < .15) continue; var nm = BG[(R() * BG.length) | 0]; if (nm === 'zhk' && R() < .5) nm = 'h9';
      bg.push([nm, gx + (R() - .5) * 20, gz + (R() - .5) * 20, ((R() * 4) | 0) * Math.PI / 2]);
      if (R() < .6) put('tree', gx + (R() - .5) * 90, gz + 55 + (R() - .5) * 12, R() * 6, .5 + R() * .3);
    }
    // Грозный-Сити и мечеть
    var specials = [['sky', 70, 620, 0, 1], ['sky', 112, 668, Math.PI / 2, .82], ['sky', 58, 690, Math.PI, .7], ['sky', 120, 600, -Math.PI / 2, .6], ['mosque', -120, 660, Math.PI / 2, 1]];

    var lawn = new T.Mesh(new T.PlaneGeometry(220, 220), std({ map: tex(grass(), 40, 40, aniso), roughness: 1 })); lawn.rotation.x = -Math.PI / 2; lawn.position.set(-120, .01, 660); lawn.receiveShadow = true; scene.add(lawn);
    asphaltRect(30, 170, 570, 740);

    var api = {
      query: function (x, z) { return grid[Math.floor(x / CELL) + ',' + Math.floor(z / CELL)] || []; }, bound: 1100,
      spawns: { plaza: { x: -7.25, z: Z0 + 20, th: 0 }, avenue: { x: -7.25, z: Z0 + 20, th: 0 }, garage: { x: -7.25, z: Z0 + 70, th: Math.PI * .85 } },
      stela: { x: 0, z: Z0 - 196, th: 0 }
    };
    // загрузка моделей города: каждая модель ставится копиями через InstancedMesh (один вызов отрисовки на деталь)
    api.load = function (loader, onProgress) {
      var names = {}; AVE.concat(BG, ['tree', 'lamp', 'busstop', 'sky', 'mosque']).forEach(function (n) { names[n] = 1; });
      var list = Object.keys(names), done = 0, models = {};
      return Promise.all(list.map(function (n) { return new Promise(function (ok) {
        loader.load('models/city/' + n + '.json', function (g) { models[n] = g.scene; done++; onProgress && onProgress(done / list.length); ok(); }, undefined, function () { done++; ok(); });
      }); })).then(function () {
        function size(n) { var b = new T.Box3().setFromObject(models[n]); return { sx: b.max.x - b.min.x, sz: b.max.z - b.min.z, cx: (b.max.x + b.min.x) / 2, cz: (b.max.z + b.min.z) / 2 }; }
        // проспект
        plan.forEach(function (p) { var z = p.z0;
          for (var guard = 0; guard < 6; guard++) { var n = AVE[(R() * AVE.length) | 0]; if (!models[n]) continue; var s = size(n), rot = s.sx > s.sz ? Math.PI / 2 : 0, lenZ = rot ? s.sx : s.sz, dep = rot ? s.sz : s.sx;
            if (z + lenZ > p.z1) { if (guard > 2) break; continue; }
            var cx = p.side * (23 + dep / 2), cz = z + lenZ / 2; put(n, cx, cz, rot + (p.side > 0 ? Math.PI : 0), 1);
            addCol({ t: 'r', x0: cx - dep / 2 + 1, x1: cx + dep / 2 - 1, z0: z + 1, z1: z + lenZ - 1 }); z += lenZ + 4; if (p.z1 - z < 40) break; } });
        bg.forEach(function (b) { var n = b[0]; if (!models[n]) return; var s = size(n), sw = Math.round(b[3] / (Math.PI / 2)) % 2 ? [s.sz, s.sx] : [s.sx, s.sz]; put(n, b[1], b[2], b[3], 1); addCol({ t: 'r', x0: b[1] - sw[0] / 2, x1: b[1] + sw[0] / 2, z0: b[2] - sw[1] / 2, z1: b[2] + sw[1] / 2 }); });
        specials.forEach(function (sp) { if (!models[sp[0]]) return; var s = size(sp[0]); put(sp[0], sp[1], sp[2], sp[3], sp[4]); var hw = Math.max(s.sx, s.sz) / 2 * sp[4] * .8; addCol({ t: 'r', x0: sp[1] - hw, x1: sp[1] + hw, z0: sp[2] - hw, z1: sp[2] + hw }); });
        // копии
        var P = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), V = new T.Vector3(), M = new T.Matrix4(), C = new T.Vector3();
        Object.keys(place).forEach(function (n) { var m = models[n]; if (!m) return; var pl = place[n]; m.updateMatrixWorld(true);
          var b = new T.Box3().setFromObject(m); b.getCenter(C); C.y = b.min.y;
          m.traverse(function (o) { if (!o.isMesh) return;
            var mat = o.material; if (mat) { mat.envMapIntensity = .5; if (mat.map) mat.map.anisotropy = aniso; if (n === 'tree') { mat.alphaTest = .45; mat.transparent = false; mat.side = T.DoubleSide; } }
            var im = new T.InstancedMesh(o.geometry, mat, pl.length);
            pl.forEach(function (q, i) { Q.setFromAxisAngle(new T.Vector3(0, 1, 0), q[3]); S.setScalar(q[4]); V.set(q[0], 0, q[2]);
              P.compose(V, Q, S); M.makeTranslation(-C.x, -C.y, -C.z); P.multiply(M).multiply(o.matrixWorld); im.setMatrixAt(i, P); });
            im.castShadow = n === 'lamp' || n === 'busstop' || AVE.indexOf(n) >= 0; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }); });
      });
    };
    return api;
  }
  root.KZCity = { build: build };
})(typeof window !== 'undefined' ? window : globalThis);
