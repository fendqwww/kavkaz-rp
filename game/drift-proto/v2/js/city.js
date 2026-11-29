/* KAVKAZ Drift: Грозный, проспект Путина. всё строится кодом: бежевые дома с арками и магазинами на первом этаже,
   бульвар с деревьями и фонарями, Грозный-Сити в конце проспекта, мечеть с куполом и четырьмя минаретами, площадь для дрифта.
   оси: проспект идёт вдоль z (с юга z<0 на север z>0). */
(function (root) {
  var T;
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  var R = rnd(20261129);
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, rx, ry, aniso) {
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding;
    t.anisotropy = aniso || 4; if (rx) t.repeat.set(rx, ry); return t;
  }
  function noise(g, w, h, n, a, b, alpha) { for (var i = 0; i < n; i++) { var v = a + R() * (b - a) | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } }

  // ---------- текстуры ----------
  function asphalt() { var c = canvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#3a3b3d'; g.fillRect(0, 0, 512, 512); noise(g, 512, 512, 26000, 30, 95, .45); noise(g, 512, 512, 1500, 110, 150, .25); return c; }
  function roadTile() { // полоса проспекта: 3 ряда по 3.5 м, плитка 10.5 x 24 м
    var c = canvas(448, 1024), g = c.getContext('2d'); g.drawImage(asphalt(), 0, 0, 448, 512); g.drawImage(asphalt(), 0, 512, 448, 512);
    var m = 448 / 10.5; g.fillStyle = 'rgba(236,236,230,.9)';
    [3.5, 7].forEach(function (x) { for (var z = 0; z < 24; z += 12) g.fillRect(x * m - 3, z * (1024 / 24), 6, 3 * (1024 / 24)); });
    g.fillRect(.25 * m, 0, 6, 1024); g.fillRect(10.2 * m, 0, 6, 1024); return c;
  }
  function crossTile() { var c = canvas(512, 512), g = c.getContext('2d'); g.drawImage(asphalt(), 0, 0); g.fillStyle = 'rgba(236,236,230,.85)'; g.fillRect(253, 0, 6, 180); g.fillRect(253, 330, 6, 182); return c; }
  function paving() { // плитка тротуара 4 x 4 м
    var c = canvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, 512, 512);
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { var v = 170 + R() * 26 | 0; g.fillStyle = 'rgb(' + v + ',' + (v - 6) + ',' + (v - 16) + ')'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
    noise(g, 512, 512, 9000, 120, 200, .25); return c;
  }
  function grass() { var c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#5b7340'; g.fillRect(0, 0, 256, 256); for (var i = 0; i < 9000; i++) { g.fillStyle = 'rgba(' + (60 + R() * 50 | 0) + ',' + (90 + R() * 60 | 0) + ',' + (40 + R() * 30 | 0) + ',.6)'; g.fillRect(R() * 256, R() * 256, 1, 2 + R() * 3); } return c; }
  function ground() { var c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#5f6247'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 8000, 90, 150, .35); return c; }
  // фасад: модуль 3.6 м x 3.3 м (этаж), окно с белой рамой, отражение неба в стекле, подоконник, межэтажный пояс
  function facade(wall, frame, glassTop, glassBot, balcony) {
    var W = 256, H = 236, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = wall; g.fillRect(0, 0, W, H); noise(g, W, H, 2500, 150, 230, .12);
    g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, H - 14, W, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, H - 11, W, 5);
    var wx = 70, wy = 46, ww = 116, wh = 140;
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 16, H); g.fillRect(W - 16, 0, 16, H); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(16, 0, 3, H); g.fillRect(W - 19, 0, 3, H);
    g.fillStyle = frame; g.fillRect(wx - 16, wy - 30, ww + 32, 12); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(wx - 16, wy - 18, ww + 32, 3);
    g.fillStyle = frame; g.fillRect(wx - 9, wy - 9, ww + 18, wh + 22);
    var gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, glassTop); gr.addColorStop(.55, glassBot); gr.addColorStop(1, '#1e2630');
    g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(wx, wy + 30); g.lineTo(wx + 60, wy); g.lineTo(wx + 85, wy); g.lineTo(wx, wy + 60); g.fill();
    g.fillStyle = frame; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + 44, ww, 6);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(wx - 12, wy + wh + 12, ww + 24, 6);
    if (balcony) { g.fillStyle = 'rgba(30,30,32,.85)'; for (var i = 0; i < 13; i++) g.fillRect(wx - 6 + i * 10, wy + wh - 44, 3, 44); g.fillRect(wx - 8, wy + wh - 46, ww + 16, 5); g.fillRect(wx - 8, wy + wh - 4, ww + 16, 4); }
    return c;
  }
  function attic(wall, frame) {
    var W = 256, H = 236, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = wall; g.fillRect(0, 0, W, H); noise(g, W, H, 2500, 150, 230, .12);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 16, H); g.fillRect(W - 16, 0, 16, H);
    var wx = 76, wy = 70, ww = 104, wh = 120, r = ww / 2;
    g.fillStyle = frame; g.beginPath(); g.moveTo(wx - 9, wy + wh + 9); g.lineTo(wx - 9, wy + r); g.arc(wx + r, wy + r, r + 9, Math.PI, 0); g.lineTo(wx + ww + 9, wy + wh + 9); g.fill();
    var gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#b7cbdc'); gr.addColorStop(1, '#2a3440'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + r); g.arc(wx + r, wy + r, r, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.fill();
    g.fillStyle = frame; g.fillRect(wx + r - 3, wy + 10, 6, wh - 10); g.fillRect(wx, wy + r + 6, ww, 5);
    return c;
  }
  // первый этаж: арка 3.6 x 4.5 м, за ней витрина с тёплым светом
  function arcade(wall) {
    var W = 256, H = 320, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = wall; g.fillRect(0, 0, W, H); noise(g, W, H, 3000, 140, 220, .12);
    for (var y = 0; y < H; y += 26) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, y, W, 2); }
    var ax = 34, aw = W - 68, top = 70, r = aw / 2;
    g.fillStyle = '#2b2622'; g.beginPath(); g.moveTo(ax, H); g.lineTo(ax, top + r); g.arc(ax + r, top + r, r, Math.PI, 0); g.lineTo(ax + aw, H); g.fill();
    var gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, '#6f6a62'); gr.addColorStop(.5, '#d9b77e'); gr.addColorStop(1, '#8a6c45');
    g.fillStyle = gr; g.beginPath(); g.moveTo(ax + 12, H); g.lineTo(ax + 12, top + r); g.arc(ax + r, top + r, r - 12, Math.PI, 0); g.lineTo(ax + aw - 12, H); g.fill();
    g.fillStyle = 'rgba(40,36,32,.9)'; g.fillRect(ax + r - 3, top + 40, 6, H - top - 40); g.fillRect(ax + 12, top + r + 20, aw - 24, 5);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(ax + 22, top + r + 34, 30, H - top - r - 50);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 8; g.beginPath(); g.arc(ax + r, top + r, r + 4, Math.PI, 0); g.stroke();
    return c;
  }
  function panel() { // панельный дом позади проспекта: модуль 3 x 2.8 м
    var W = 128, H = 120, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#c9c1b2'; g.fillRect(0, 0, W, H); noise(g, W, H, 900, 150, 220, .15);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, H);
    g.fillStyle = '#eceae4'; g.fillRect(30, 26, 68, 64);
    var gr = g.createLinearGradient(0, 30, 0, 86); gr.addColorStop(0, '#8b9db0'); gr.addColorStop(1, '#2f3a46'); g.fillStyle = gr; g.fillRect(35, 31, 58, 54);
    g.fillStyle = '#eceae4'; g.fillRect(62, 31, 4, 54); return c;
  }
  function curtain() { // стеклянная стена Грозный-Сити: модуль 3 x 3.6 м
    var W = 128, H = 154, c = canvas(W, H), g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#7f97ad'); gr.addColorStop(.5, '#3d5164'); gr.addColorStop(1, '#5f778c');
    g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#c7ccd1'; g.fillRect(0, 0, W, 6); g.fillRect(0, 0, 4, H); g.fillRect(W / 2 - 2, 0, 4, H);
    g.fillStyle = 'rgba(20,28,36,.55)'; g.fillRect(4, 6, W - 4, 26); return c;
  }
  function marble() { // стена мечети: белый мрамор с арочными окнами, модуль 4 x 8 м
    var W = 128, H = 256, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#f1eee7'; g.fillRect(0, 0, W, H); noise(g, W, H, 2000, 190, 240, .2);
    g.fillStyle = '#9fb3c3'; g.beginPath(); g.moveTo(34, 220); g.lineTo(34, 90); g.quadraticCurveTo(64, 30, 94, 90); g.lineTo(94, 220); g.fill();
    g.strokeStyle = '#d8cfb8'; g.lineWidth = 6; g.stroke(); return c;
  }

  // ---------- геометрия с UV по метрам (одна текстура на много домов) ----------
  function boxUV(w, h, d, tw, th, x, y, z, noTop) {
    var geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv;
    var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tw, uv.getY(i) * dims[f][1] / th); }
    if (noTop) { // крышу и дно не рисуем в текстуре фасада: сжимаем в угол текстуры
      for (var f2 = 2; f2 < 4; f2++) for (var k2 = 0; k2 < 4; k2++) uv.setXY(f2 * 4 + k2, .02, .02);
    }
    geo.translate(x, y + h / 2, z); return geo;
  }
  function merge(list) { return T.BufferGeometryUtils.mergeBufferGeometries(list, false); }

  function build(scene, renderer) {
    T = root.THREE; var aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    var colliders = [], trees = [], lamps = [];
    var std = function (o) { var m = new T.MeshStandardMaterial(o); if (o.metalness === undefined || o.metalness < .5) m.envMapIntensity = .4; return m; };

    // земля вокруг
    var gt = tex(ground(), 300, 300, aniso);
    var gm = new T.Mesh(new T.PlaneGeometry(3600, 3600), std({ map: gt, roughness: 1 }));
    gm.rotation.x = -Math.PI / 2; gm.position.y = -.03; gm.receiveShadow = true; scene.add(gm);

    var Z0 = -520, Z1 = 520, LEN = Z1 - Z0;
    // проспект: две проезжие части по 10.5 м, газон-разделитель 4 м
    var road = tex(roadTile(), 1, LEN / 24, aniso);
    [-1, 1].forEach(function (sd) {
      var m = new T.Mesh(new T.PlaneGeometry(10.5, LEN), std({ map: road, roughness: .92 }));
      m.rotation.x = -Math.PI / 2; m.position.set(sd * 7.25, 0, (Z0 + Z1) / 2); if (sd < 0) m.rotation.z = Math.PI; m.receiveShadow = true; scene.add(m);
    });
    // поперечные улицы и площади
    var asphaltC = asphalt();
    function asphaltRect(x0, x1, z0, z1) {
      var t = tex(asphaltC, (x1 - x0) / 8, (z1 - z0) / 8, aniso);
      var m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), std({ map: t, roughness: .92 }));
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .004, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
    }
    var CROSS = [-330, -110, 110, 330];
    CROSS.forEach(function (z) { asphaltRect(-170, 170, z - 9, z + 9); });
    asphaltRect(-170, 170, Z1, Z1 + 26); // проспект Кадырова поперёк на севере
    asphaltRect(-95, 95, Z0 - 190, Z0 + 2); // площадь для дрифта на юге
    // газон-разделитель с бордюром
    var gr = tex(grass(), 1, LEN / 4, aniso);
    var med = new T.Mesh(new T.BoxGeometry(4, .18, LEN), [std({ color: 0xb8b5ae, roughness: .8 }), std({ color: 0xb8b5ae }), std({ map: gr, roughness: 1 }), std({ color: 0x888888 }), std({ color: 0xb8b5ae }), std({ color: 0xb8b5ae })]);
    med.position.set(0, .09, (Z0 + Z1) / 2); med.receiveShadow = true; scene.add(med);
    // тротуары
    var pv = tex(paving(), 1, 1, aniso), sideGeo = [];
    function sidewalk(x0, x1, z0, z1) { sideGeo.push(boxUV(x1 - x0, .16, z1 - z0, 4, 4, (x0 + x1) / 2, 0, (z0 + z1) / 2)); }
    var cutZ = CROSS.concat([]);
    [-1, 1].forEach(function (sd) {
      var zs = [Z0].concat(CROSS.reduce(function (a, z) { return a.concat([z - 9, z + 9]); }, [])).concat([Z1]);
      for (var i = 0; i < zs.length; i += 2) sidewalk(sd > 0 ? 12.5 : -24, sd > 0 ? 24 : -12.5, zs[i], zs[i + 1]);
    });
    var swm = new T.Mesh(merge(sideGeo), std({ map: pv, roughness: .9 })); swm.receiveShadow = true; scene.add(swm);

    // ---------- дома проспекта ----------
    var schemes = [
      { wall: '#cdb48c', frame: '#f3efe6', roof: 0x6b3f2e },
      { wall: '#d8c7a6', frame: '#fbfaf6', roof: 0x55606b },
      { wall: '#c2a27c', frame: '#f1ece2', roof: 0x6b3f2e },
      { wall: '#d3bc9c', frame: '#f8f5ef', roof: 0x4c4f53 }
    ];
    var mats = schemes.map(function (s, i) {
      return {
        up: std({ map: tex(facade(s.wall, s.frame, '#a9c0d4', '#4b5d70', false), 1, 1, aniso), roughness: .85 }),
        bal: std({ map: tex(facade(s.wall, s.frame, '#b3c7d8', '#526477', true), 1, 1, aniso), roughness: .85 }),
        gf: std({ map: tex(arcade(s.wall), 1, 1, aniso), roughness: .85 }),
        att: std({ map: tex(attic(s.wall, s.frame), 1, 1, aniso), roughness: .85 }),
        dome: std({ color: [0x3c5a4a, 0x8a9096, 0x6b3f2e, 0x4c4f53][i], roughness: .45, metalness: .5 }),
        trim: std({ color: new T.Color(s.frame), roughness: .7 }),
        roof: std({ color: s.roof, roughness: .6, metalness: .25 }),
        top: std({ color: 0x8d8a84, roughness: .95 }),
        g: { up: [], bal: [], gf: [], trim: [], roof: [], top: [], att: [], slab: [], dome: [] }
      };
    });
    var signs = []; // вывески
    var SIGN = ['Кафе «Грозный»', 'Аптека', 'Банк', 'Цветы', 'Ювелирный', 'Связь', 'Кондитерская', 'Одежда', 'Ресторан «Нохчи»', 'Книги', 'Электроника', 'Чайхана', 'Обувь', 'Пекарня', 'Мебель', 'Кофейня'];
    var sc = canvas(1024, 1024), sg = sc.getContext('2d');
    SIGN.forEach(function (t, i) {
      var x = (i % 4) * 256, y = (i / 4 | 0) * 256;
      sg.fillStyle = ['#1f3b2c', '#2a2f3a', '#5a1f24', '#1d2f4a'][i % 4]; sg.fillRect(x + 4, y + 96, 248, 64);
      sg.fillStyle = '#f2e6c8'; sg.font = '600 30px Onest, Arial, sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText(t, x + 128, y + 129, 236);
    });
    var signMat = std({ map: tex(sc, 1, 1, aniso), roughness: .6 });
    function signQuad(x, y, z, side, idx) {
      var gq = new T.PlaneGeometry(4.6, 1.2), uv = gq.attributes.uv, u0 = (idx % 4) / 4, v0 = 1 - ((idx / 4 | 0) + 1) / 4;
      for (var i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * .25, v0 + (96 + 64 * uv.getY(i) * 1 + 0) / 1024 * 1 + 0);
      // точная полоса вывески 96..160 пикселей внутри клетки
      for (var j = 0; j < 4; j++) uv.setXY(j, u0 + (j % 2) * .25, v0 + (j < 2 ? (256 - 96) / 1024 : (256 - 160) / 1024));
      if (side > 0) gq.rotateY(-Math.PI / 2); else gq.rotateY(Math.PI / 2);
      gq.translate(x, y, z); signs.push(gq);
    }
    function cyl(r, h, x, z) { var g = new T.CylinderGeometry(r, r, h, 24, 1, true), uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r / 3.6, uv.getY(i) * h / 3.3); g.translate(x, h / 2, z); return g; }
    function cylG(r, h, x, y, z) { var g = new T.CylinderGeometry(r, r, h, 24); g.translate(x, y, z); return g; }
    function house(x0, z0, len, depth, floors, sch, side, corner) {
      // side: +1 дом справа от проспекта (фасад смотрит на -x), -1 слева
      var M = mats[sch], gfH = 4.5, fh = 3.3, up = floors - 1, H = gfH + up * fh;
      var cx = x0 + side * depth / 2, cz = z0 + len / 2;
      M.g.gf.push(boxUV(depth, gfH, len, 3.6, gfH, cx, 0, cz, true));
      // верхние этажи: через этаж балконы
      for (var f = 0; f < up; f++) (f === up - 1 ? M.g.att : f % 2 ? M.g.bal : M.g.up).push(boxUV(depth, fh, len, 3.6, fh, cx, gfH + f * fh, cz, true));
      // балконные плиты над этажами с балконами (настоящий вынос 0.7 м)
      var bays = Math.floor(len / 3.6);
      for (var f2 = 1; f2 < up - 1; f2 += 2) for (var bI = 0; bI < bays; bI++) {
        var bz = z0 + (bI + .5) * len / bays, by = gfH + f2 * fh + .35;
        M.g.slab.push(boxUV(.8, .14, 2.3, 1, 1, x0 - side * .4, by, bz));
      }
      M.g.trim.push(boxUV(depth + .5, .5, len + .5, 1, 1, cx, gfH - .25, cz)); // пояс над первым этажом
      M.g.trim.push(boxUV(depth + .9, .7, len + .9, 1, 1, cx, H, cz)); // карниз
      // крыша: вальмовая
      var roof = new T.ConeGeometry(1, 3.2, 4, 1); roof.rotateY(Math.PI / 4); roof.scale((depth + .6) / 1.414, 1, (len + .6) / 1.414); roof.translate(cx, H + .7 + 1.6, cz);
      M.g.roof.push(roof);
      if (corner) { // угловая башенка-ротонда с куполом
        var tx = x0 + side * 5.5, tz = corner > 0 ? z0 + len - 5.5 : z0 + 5.5, th2 = H + 4;
        M.g.up.push(cyl(5.6, th2, tx, tz)); M.g.trim.push(cylG(6.1, .7, tx, th2, tz));
        var dg = new T.SphereGeometry(5.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 1.25, 1); dg.translate(tx, th2 + .6, tz); M.g.dome.push(dg);
      }
      // вывески над арками
      var n = Math.max(1, Math.floor(len / 14));
      if (false) for (var i = 0; i < n; i++) signQuad(x0 - side * .06, gfH - .9 - .1, z0 + (i + .5) * len / n, side, (R() * SIGN.length) | 0);
      colliders.push({ t: 'r', x0: Math.min(x0, x0 + side * depth), x1: Math.max(x0, x0 + side * depth), z0: z0, z1: z0 + len });
      return H;
    }
    var blocks = [[Z0 + 6, -339], [-321, -119], [-101, 101], [119, 321], [339, Z1 - 6]];
    [-1, 1].forEach(function (side) {
      blocks.forEach(function (b, bi) {
        var z = b[0], first = true;
        while (z < b[1] - 18) {
          var len = Math.min(b[1] - z, 32 + R() * 30 | 0); if (b[1] - z - len < 20) len = b[1] - z;
          var last = z + len >= b[1] - .1, corner = first && bi > 0 ? -1 : last && bi < blocks.length - 1 ? 1 : 0;
          house(side * 24, z, len, 16, (corner ? 7 : 5 + (R() * 3 | 0)), (R() * 4) | 0, side, corner);
          z += len; first = false;
        }
      });
    });
    // второй ряд: панельки 9-12 этажей
    var pm = std({ map: tex(panel(), 1, 1, aniso), roughness: .9 }), pg = [];
    [-1, 1].forEach(function (side) {
      for (var z = Z0 + 30; z < Z1 - 40; z += 70 + R() * 30) {
        var len = 50 + R() * 20, d = 13, fl = 9 + (R() * 4 | 0), x0 = side * (64 + R() * 20);
        pg.push(boxUV(d, fl * 2.8, len, 3, 2.8, x0 + side * d / 2, 0, z + len / 2));
        colliders.push({ t: 'r', x0: Math.min(x0, x0 + side * d), x1: Math.max(x0, x0 + side * d), z0: z, z1: z + len });
      }
    });
    var pmesh = new T.Mesh(merge(pg), pm); pmesh.castShadow = false; pmesh.receiveShadow = true; scene.add(pmesh);
    mats.forEach(function (M) {
      M.slab = M.trim; M.g.trim = M.g.trim.concat(M.g.slab); M.g.slab = [];
      ['up', 'bal', 'gf', 'trim', 'roof', 'att', 'dome'].forEach(function (k) { if (!M.g[k].length) return; var mesh = new T.Mesh(merge(M.g[k]), M[k]); mesh.castShadow = k !== 'trim'; mesh.receiveShadow = true; scene.add(mesh); });
    });
    if (signs.length) scene.add(new T.Mesh(merge(signs), signMat));

    // ---------- деревья и фонари ----------
    function treeAt(x, z, s) { trees.push([x, z, s]); colliders.push({ t: 'c', x: x, z: z, r: .35 }); }
    function lampAt(x, z) { lamps.push([x, z]); colliders.push({ t: 'c', x: x, z: z, r: .25 }); }
    for (var z = Z0 + 8; z < Z1 - 4; z += 12) {
      var nearCross = CROSS.some(function (c) { return Math.abs(z - c) < 13; });
      if (nearCross) continue;
      treeAt(0, z + 6, .9 + R() * .3);
      treeAt(15.2, z, .9 + R() * .35); treeAt(-15.2, z, .9 + R() * .35);
      if ((z - Z0) % 24 < 12) { lampAt(13.2, z + 6); lampAt(-13.2, z + 6); lampAt(0, z); }
    }

    // ---------- улица: скамейки, клумбы, остановки, светофоры, ограда газона ----------
    function inst(geo, mat, list, shadow) { if (!list.length) return; var im = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(); list.forEach(function (p, i) { o.position.set(p[0], p[1] || 0, p[2]); o.rotation.set(0, p[3] || 0, 0); o.scale.setScalar(p[4] || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = !!shadow; im.receiveShadow = true; scene.add(im); return im; }
    var benches = [], planters = [], fence = [];
    for (var zb = Z0 + 14; zb < Z1 - 10; zb += 24) {
      if (CROSS.some(function (c) { return Math.abs(zb - c) < 14; })) continue;
      benches.push([19.6, 0, zb + 3, -Math.PI / 2]); benches.push([-19.6, 0, zb + 3, Math.PI / 2]);
      planters.push([17.4, 0, zb + 9, 0]); planters.push([-17.4, 0, zb + 9, 0]);
    }
    for (var zf = Z0 + 2; zf < Z1 - 2; zf += 3) { if (CROSS.some(function (c) { return Math.abs(zf - c) < 11; })) continue; fence.push([1.95, .18, zf, 0]); fence.push([-1.95, .18, zf, 0]); }
    var benchG = merge([new T.BoxGeometry(.5, .08, 1.8).translate(0, .45, 0), new T.BoxGeometry(.08, .45, 1.8).translate(-.23, .72, 0), new T.BoxGeometry(.4, .45, .08).translate(0, .22, .8), new T.BoxGeometry(.4, .45, .08).translate(0, .22, -.8)]);
    inst(benchG, std({ color: 0x5a4334, roughness: .8 }), benches, true);
    benches.forEach(function (b) { colliders.push({ t: 'c', x: b[0], z: b[2], r: .5 }); });
    inst(new T.BoxGeometry(1.4, .55, 3.2).translate(0, .28, 0), std({ color: 0x9a948a, roughness: .9 }), planters, true);
    var fl = new T.InstancedMesh(new T.IcosahedronGeometry(.55, 0).scale(1.1, .45, 2.6).translate(0, .68, 0), std({ color: 0xffffff, roughness: .9, flatShading: true }), planters.length), o2 = new T.Object3D(), fc = new T.Color();
    planters.forEach(function (p, i) { o2.position.set(p[0], 0, p[2]); o2.updateMatrix(); fl.setMatrixAt(i, o2.matrix); fl.setColorAt(i, fc.setHSL([.98, .08, .13, .85][i % 4], .6, .5)); }); scene.add(fl);
    planters.forEach(function (p) { colliders.push({ t: 'r', x0: p[0] - .7, x1: p[0] + .7, z0: p[2] - 1.6, z1: p[2] + 1.6 }); });
    inst(new T.BoxGeometry(.05, .45, 3).translate(0, .22, 0), std({ color: 0x1b1c1e, roughness: .5, metalness: .6 }), fence, false);
    // остановки: каркас, стеклянная крыша и стенка
    var stopG = merge([new T.BoxGeometry(.1, 2.6, .1).translate(0, 1.3, -2), new T.BoxGeometry(.1, 2.6, .1).translate(0, 1.3, 2), new T.BoxGeometry(.1, 2.6, .1).translate(1.4, 1.3, -2), new T.BoxGeometry(.1, 2.6, .1).translate(1.4, 1.3, 2), new T.BoxGeometry(1.8, .12, 4.4).translate(.7, 2.65, 0), new T.BoxGeometry(.4, .06, 3.6).translate(.9, .5, 0)]);
    var stops = [[20.8, 0, -230, 0], [-20.8, 0, 230, Math.PI], [20.8, 0, 230, 0], [-20.8, 0, -230, Math.PI]];
    inst(stopG, std({ color: 0x2a2c30, roughness: .4, metalness: .6 }), stops, true);
    inst(new T.BoxGeometry(.04, 2.2, 4).translate(1.4, 1.4, 0), new T.MeshStandardMaterial({ color: 0x9fb4c4, transparent: true, opacity: .35, roughness: .05, metalness: .3 }), stops, false);
    stops.forEach(function (p) { colliders.push({ t: 'r', x0: p[0] - 1, x1: p[0] + 1.6, z0: p[2] - 2.2, z1: p[2] + 2.2 }); });
    // светофоры на перекрёстках
    var tl = [], tlh = [];
    CROSS.forEach(function (z) { [[13, z - 10, 0], [-13, z + 10, Math.PI], [13, z + 10, Math.PI / 2], [-13, z - 10, -Math.PI / 2]].forEach(function (p) { tl.push([p[0], 0, p[1], p[2]]); colliders.push({ t: 'c', x: p[0], z: p[1], r: .2 }); }); });
    inst(new T.CylinderGeometry(.08, .1, 4.2, 8).translate(0, 2.1, 0), std({ color: 0x1b1c1e, metalness: .6, roughness: .5 }), tl, true);
    inst(new T.BoxGeometry(.36, 1.05, .3).translate(0, 3.7, .18), std({ color: 0x111214, roughness: .6 }), tl, false);
    inst(new T.SphereGeometry(.1, 10, 6).translate(0, 4.02, .34), new T.MeshBasicMaterial({ color: 0x5a1210 }), tl, false);
    inst(new T.SphereGeometry(.1, 10, 6).translate(0, 3.7, .34), new T.MeshBasicMaterial({ color: 0x5a4a10 }), tl, false);
    inst(new T.SphereGeometry(.1, 10, 6).translate(0, 3.38, .34), new T.MeshBasicMaterial({ color: 0x3dff6a }), tl, false);
    // фонтан на площади
    var fx = 0, fz = Z0 - 70, stone = std({ color: 0xd9d2c4, roughness: .7 });
    var bowl = new T.Mesh(merge([new T.CylinderGeometry(8, 8.3, .7, 48, 1, true).translate(fx, .35, fz), new T.TorusGeometry(8.1, .25, 8, 48).rotateX(Math.PI / 2).translate(fx, .72, fz), new T.CylinderGeometry(1.2, 1.6, 2.2, 24).translate(fx, 1.1, fz), new T.CylinderGeometry(2.6, 1.2, .4, 24).translate(fx, 2.4, fz)]), stone);
    bowl.castShadow = true; scene.add(bowl);
    var water = new T.Mesh(new T.CircleGeometry(7.9, 48).rotateX(-Math.PI / 2).translate(fx, .5, fz), new T.MeshStandardMaterial({ color: 0x4f7690, roughness: .05, metalness: .2, transparent: true, opacity: .85 })); scene.add(water);
    var jets = []; for (var jj = 0; jj < 12; jj++) { var ja = jj / 12 * Math.PI * 2; jets.push([fx + Math.cos(ja) * 5.5, 0, fz + Math.sin(ja) * 5.5, 0]); }
    inst(new T.CylinderGeometry(.05, .12, 2.6, 6).translate(0, 1.6, 0), new T.MeshStandardMaterial({ color: 0xe6f2fb, transparent: true, opacity: .55, roughness: .1 }), jets, false);
    inst(new T.CylinderGeometry(.08, .25, 3.6, 8).translate(0, 4.2, 0), new T.MeshStandardMaterial({ color: 0xe6f2fb, transparent: true, opacity: .5, roughness: .1 }), [[fx, 0, fz, 0]], false);
    colliders.push({ t: 'c', x: fx, z: fz, r: 8.4 });
    for (var ka = 0; ka < 16; ka++) { var aa = ka / 16 * Math.PI * 2; lampAt(fx + Math.cos(aa) * 14, fz + Math.sin(aa) * 14); }

    // ---------- застройка до горизонта ----------
    var fillUp = [], fillPanel = [];
    for (var gx = -620; gx <= 620; gx += 64) for (var gz = -900; gz <= 960; gz += 64) {
      if (Math.abs(gx) < 110 && gz > Z0 - 220 && gz < Z1 + 60) continue;
      if (gx > 20 && gx < 170 && gz > 540 && gz < 720) continue;
      if (gx < -20 && gx > -200 && gz > 520 && gz < 730) continue;
      if (Math.abs(gx) < 120 && gz < Z0 - 210 && gz > Z0 - 330) continue;
      if (Math.abs(gx) < 230 && CROSS.concat([Z1 + 13]).some(function (c) { return Math.abs(gz - c) < 34; })) continue;
      if (Math.abs(gx) < 300 && gz < Z0 + 60) { if (R() < .7) for (var tp = 0; tp < 6; tp++) trees.push([gx + (R() - .5) * 60, gz + (R() - .5) * 60, 1 + R() * .5]); continue; }
      if (R() < .18) continue;
      var w2 = 26 + R() * 22, d2 = 22 + R() * 22, hgt = (Math.abs(gx) < 200 ? 15 : 18) + R() * (R() < .2 ? 55 : 22), cx2 = gx + (R() - .5) * 10, cz2 = gz + (R() - .5) * 10;
      (R() < .55 ? fillPanel : fillUp).push(boxUV(w2, hgt, d2, R() < .5 ? 3 : 3.6, R() < .5 ? 2.8 : 3.3, cx2, 0, cz2));
      colliders.push({ t: 'r', x0: cx2 - w2 / 2, x1: cx2 + w2 / 2, z0: cz2 - d2 / 2, z1: cz2 + d2 / 2 });
      if (R() < .6) for (var tq = 0; tq < 3; tq++) trees.push([cx2 + (R() - .5) * 50, cz2 + d2 / 2 + 6 + R() * 6, .9 + R() * .5]);
    }
    if (fillPanel.length) { var fpm = new T.Mesh(merge(fillPanel), pm); fpm.receiveShadow = true; scene.add(fpm); }
    if (fillUp.length) { var fum = new T.Mesh(merge(fillUp), mats[0].up); fum.receiveShadow = true; scene.add(fum); }

    var trunkG = new T.CylinderGeometry(.16, .24, 3.2, 6); trunkG.translate(0, 1.6, 0);
    var crownG = new T.IcosahedronGeometry(2.4, 1); crownG.scale(1, 1.15, 1); crownG.translate(0, 5.2, 0);
    var tm = new T.InstancedMesh(trunkG, std({ color: 0x4a3b2f, roughness: 1 }), trees.length);
    var cm = new T.InstancedMesh(crownG, std({ color: 0x4f7a3a, roughness: .95, flatShading: true }), trees.length);
    var d = new T.Object3D(), col = new T.Color();
    trees.forEach(function (t, i) { d.position.set(t[0], 0, t[1]); d.rotation.set(0, R() * 6, 0); d.scale.setScalar(t[2]); d.updateMatrix(); tm.setMatrixAt(i, d.matrix); cm.setMatrixAt(i, d.matrix); cm.setColorAt(i, col.setHSL(.26 + R() * .05, .38, .3 + R() * .08)); });
    cm.castShadow = true; tm.castShadow = true; scene.add(tm); scene.add(cm);
    // фонарь: чёрный столб, перекладина, два фонаря-шара
    var lp = [new T.CylinderGeometry(.09, .14, 7.5, 8).translate(0, 3.75, 0), new T.CylinderGeometry(.25, .3, .6, 8).translate(0, .3, 0), new T.BoxGeometry(2.4, .08, .08).translate(0, 7.1, 0)];
    var lampPost = merge(lp), lampHead = merge([new T.SphereGeometry(.28, 12, 8).translate(-1.1, 6.85, 0), new T.SphereGeometry(.28, 12, 8).translate(1.1, 6.85, 0)]);
    var lpm = new T.InstancedMesh(lampPost, std({ color: 0x141516, roughness: .5, metalness: .6 }), lamps.length);
    var lhm = new T.InstancedMesh(lampHead, std({ color: 0xf6f0e0, emissive: 0x332a18, roughness: .3 }), lamps.length);
    lamps.forEach(function (l, i) { d.position.set(l[0], 0, l[1]); d.rotation.set(0, Math.PI / 2, 0); d.scale.setScalar(1); d.updateMatrix(); lpm.setMatrixAt(i, d.matrix); lhm.setMatrixAt(i, d.matrix); });
    lpm.castShadow = true; scene.add(lpm); scene.add(lhm);
    // ---------- Грозный-Сити (северо-восток) ----------
    var glass = std({ map: tex(curtain(), 1, 1, aniso), roughness: .12, metalness: .85 }), tg = [], crown = [];
    [[70, 600, 26, 145], [105, 640, 22, 110], [60, 655, 20, 92], [110, 585, 18, 78]].forEach(function (t) {
      tg.push(boxUV(t[2], t[3], t[2], 3, 3.6, t[0], 0, t[1]));
      var c = new T.CylinderGeometry(t[2] * .32, t[2] * .62, 14, 4); c.rotateY(Math.PI / 4); c.translate(t[0], t[3] + 7, t[1]); crown.push(c);
      colliders.push({ t: 'r', x0: t[0] - t[2] / 2, x1: t[0] + t[2] / 2, z0: t[1] - t[2] / 2, z1: t[1] + t[2] / 2 });
    });
    var towers = new T.Mesh(merge(tg), glass); towers.castShadow = true; scene.add(towers);
    scene.add(new T.Mesh(merge(crown), std({ color: 0xc9ced3, roughness: .3, metalness: .7 })));
    asphaltRect(40, 140, 560, 680);

    // ---------- мечеть (северо-запад): квадратный зал, купол, четыре минарета ----------
    var mx = -95, mz = 625, mm = std({ map: tex(marble(), 1, 1, aniso), roughness: .55 }), white = std({ color: 0xf2efe8, roughness: .5 });
    var dome = std({ color: 0xdfe5ea, roughness: .25, metalness: .35 }), gold = std({ color: 0xd8b25a, roughness: .25, metalness: .9 });
    var hall = new T.Mesh(boxUV(52, 20, 52, 4, 8, mx, 0, mz), mm); hall.castShadow = true; scene.add(hall);
    var drum = new T.Mesh(new T.CylinderGeometry(15, 15, 6, 32).translate(mx, 23, mz), white); drum.castShadow = true; scene.add(drum);
    var dg = new T.SphereGeometry(15.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 1.15, 1); dg.translate(mx, 26, mz);
    var dm = new T.Mesh(dg, dome); dm.castShadow = true; scene.add(dm);
    scene.add(new T.Mesh(new T.CylinderGeometry(.25, .6, 6, 8).translate(mx, 46, mz), gold));
    [[-30, -30], [30, -30], [-30, 30], [30, 30]].forEach(function (o) {
      var x = mx + o[0], z = mz + o[1], parts = [];
      parts.push(new T.CylinderGeometry(2.2, 2.6, 56, 16).translate(x, 28, z));
      parts.push(new T.CylinderGeometry(3.2, 3.2, .8, 16).translate(x, 34, z));
      parts.push(new T.CylinderGeometry(3.2, 3.2, .8, 16).translate(x, 48, z));
      var mn = new T.Mesh(merge(parts), white); mn.castShadow = true; scene.add(mn);
      var cap = new T.Mesh(new T.ConeGeometry(2.3, 8, 16).translate(x, 60, z), dome); scene.add(cap);
      scene.add(new T.Mesh(new T.CylinderGeometry(.12, .3, 3, 6).translate(x, 65.5, z), gold));
      colliders.push({ t: 'c', x: x, z: z, r: 2.7 });
    });
    colliders.push({ t: 'r', x0: mx - 26, x1: mx + 26, z0: mz - 26, z1: mz + 26 });
    var lawn = tex(grass(), 40, 40, aniso), lw = new T.Mesh(new T.PlaneGeometry(170, 170), std({ map: lawn, roughness: 1 }));
    lw.rotation.x = -Math.PI / 2; lw.position.set(mx, .01, mz); lw.receiveShadow = true; scene.add(lw);

    // ---------- горы на горизонте ----------
    var mg = [], mc = [];
    for (var i = 0; i < 70; i++) {
      var a = i / 70 * Math.PI * 2 + R() * .05, Rr = 2300 + R() * 700, H = 110 + R() * 260, r = 260 + R() * 220;
      if (Math.cos(a) > -.3) H *= .35; // большие горы только на юге, как в Грозном; на севере холмы
      var cg = new T.ConeGeometry(r, H, 9, 5), p = cg.attributes.position, cl = [];
      for (var k = 0; k < p.count; k++) {
        var y = p.getY(k); if (y < H / 2 - .1) { p.setX(k, p.getX(k) * (.85 + R() * .3)); p.setZ(k, p.getZ(k) * (.85 + R() * .3)); p.setY(k, y + (R() - .5) * H * .08); }
        var hh = (p.getY(k) + H / 2) / H, sn = H < 150 ? 0 : hh > .8 ? 1 : hh > .7 ? (hh - .7) * 10 : 0;
        var c0 = (hh < .35 ? new T.Color(0x4a5a46) : new T.Color(0x5b6676)).lerp(new T.Color(0xdfe6ee), sn); cl.push(c0.r, c0.g, c0.b);
      }
      cg.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); cg.computeVertexNormals();
      cg.translate(Math.sin(a) * Rr, H / 2 - 10, Math.cos(a) * Rr); mg.push(cg);
    }
    scene.add(new T.Mesh(merge(mg), std({ vertexColors: true, flatShading: true, roughness: 1 })));

    // сетка коллайдеров для быстрого поиска
    var CELL = 24, grid = {};
    colliders.forEach(function (c) {
      var x0 = c.t === 'r' ? c.x0 : c.x - c.r, x1 = c.t === 'r' ? c.x1 : c.x + c.r, z0 = c.t === 'r' ? c.z0 : c.z - c.r, z1 = c.t === 'r' ? c.z1 : c.z + c.r;
      for (var gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) for (var gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) (grid[gx + ',' + gz] = grid[gx + ',' + gz] || []).push(c);
    });
    function query(x, z) { return grid[Math.floor(x / CELL) + ',' + Math.floor(z / CELL)] || []; }

    return {
      query: query, bound: 900,
      spawns: { plaza: { x: -7.25, z: Z0 + 20, th: 0 }, avenue: { x: -7.25, z: Z0 + 20, th: 0 }, garage: { x: -7.25, z: Z0 + 70, th: Math.PI * .85 } },
      stela: { x: 0, z: Z0 - 186, th: 0 }
    };
  }
  root.KZCity = { build: build };
})(typeof window !== 'undefined' ? window : globalThis);
