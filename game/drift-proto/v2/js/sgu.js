/* пульт СГУ Hazard 7007 в машине: та же лицевая панель и те же записи звука, что в проекте neon-surge, но компактно сбоку.
   ВКЛ — ручка OFF/VOL, режимы — точки HILO / YELP / WAIL / STANDBY или ручка справа, MAN и HORN — держать. */
(function (root) {
  var MODES = ['HI-LO', 'YELP', 'WAIL', 'STANDBY'], LABELS = ['HILO', 'YELP', 'WAIL', 'STANDBY'], ANG = [-42, -68, -94, -120], MC = { x: 452, y: 118 };
  var ALT = { 0: 'wail', 1: 'phaser', 2: 'yelp' }, SRC = { 0: 'tone', 1: 'yelp', 2: 'wail' };
  var st = { power: false, mode: 3, man: false, horn: false }, svg, ctx, out, buf = {}, meta = null, cur = null, horn = null, manSrc = null, hiloT = 0, loading = null;
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, a, p) { var n = document.createElementNS(NS, tag); for (var k in a) n.setAttribute(k, a[k]); if (p) p.appendChild(n); return n; }
  function mount(box, onChange) {
    return fetch('hazard/index.html').then(function (r) { return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html'), p = doc.getElementById('panel');
      svg = document.importNode(p, true); svg.removeAttribute('id'); svg.setAttribute('class', 'hz');
      // в машине нет тангенты и режимов PA/RADIO: прячем
      box.appendChild(svg);
      var marks = svg.querySelector('#modeMarks');
      LABELS.forEach(function (t, i) {
        var a = ANG[i] * Math.PI / 180, dx = MC.x + Math.sin(a) * 90, dy = MC.y - Math.cos(a) * 90;
        el('circle', { cx: dx, cy: dy, r: 4.2, class: 'mode-dot', 'data-i': i }, marks);
        var tx = el('text', { x: dx - 11, y: dy + 7, 'text-anchor': 'end', 'font-size': 19, class: 'gold-text' }, marks); tx.textContent = t;
        var hit = el('rect', { x: dx - t.length * 12 - 24, y: dy - 18, width: t.length * 12 + 34, height: 36, fill: 'transparent' }, marks);
        hit.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); setMode(i); });
      });
      function knurl(g, r1, r2, n) { for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; el('line', { x1: Math.cos(a) * r1, y1: Math.sin(a) * r1, x2: Math.cos(a) * r2, y2: Math.sin(a) * r2, stroke: i % 2 ? '#000' : '#3a3b40', 'stroke-width': 1.6 }, g); } }
      knurl(svg.querySelector('#volKnurl'), 40, 49, 60); knurl(svg.querySelector('#modeKnurl'), 51, 63, 80);
      svg.querySelector('#volKnob').addEventListener('pointerdown', function (e) { e.preventDefault(); power(!st.power); });
      svg.querySelector('#modeKnob').addEventListener('pointerdown', function (e) { e.preventDefault(); setMode((st.mode + 1) % 4); });
      [['#keyMan', 'man'], ['#keyHorn', 'horn']].forEach(function (k) {
        var g = svg.querySelector(k[0]);
        g.addEventListener('pointerdown', function (e) { e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (_) { } g.classList.add('down'); hold(k[1], true); });
        var up = function () { g.classList.remove('down'); hold(k[1], false); };
        g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); g.addEventListener('lostpointercapture', up);
      });
      // крупные кнопки под пультом: на телефоне по ручкам и мелким клавишам не попасть
      var row = document.createElement('div'); row.className = 'hzrow';
      [['WAIL', function () { if (!st.power) power(true); setMode(2); }], ['YELP', function () { if (!st.power) power(true); setMode(1); }], ['HI-LO', function () { if (!st.power) power(true); setMode(0); }], ['ВЫКЛ', function () { setMode(3); power(false); }]].forEach(function (b) {
        var e = document.createElement('button'); e.textContent = b[0]; e.className = 'hzb'; e.setAttribute('data-m', b[0]); e.addEventListener('pointerdown', function (ev) { ev.preventDefault(); b[1](); }); row.appendChild(e); });
      [['MAN', 'man'], ['HORN', 'horn']].forEach(function (b) { var e = document.createElement('button'); e.textContent = b[0]; e.className = 'hzb hold';
        e.addEventListener('pointerdown', function (ev) { ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch (_) { } e.classList.add('on'); if (!st.power) power(true); hold(b[1], true); });
        var up = function () { e.classList.remove('on'); hold(b[1], false); }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('lostpointercapture', up); row.appendChild(e); });
      box.appendChild(row);
      root.KZSgu._cb = onChange; draw();
    });
  }
  function draw() {
    if (!svg) return;
    svg.querySelector('#pwrLed').classList.toggle('on', st.power);
    svg.querySelector('#modeRot').style.transform = 'rotate(' + ANG[st.mode] + 'deg)';
    svg.querySelector('#volRot').style.transform = 'rotate(' + (st.power ? 90 : -150) + 'deg)';
    svg.querySelectorAll('.mode-dot').forEach(function (d) { d.classList.toggle('on', st.power && +d.getAttribute('data-i') === st.mode); });
    var names = ['HI-LO', 'YELP', 'WAIL']; document.querySelectorAll('.hzb[data-m]').forEach(function (b) { var m = b.getAttribute('data-m'); b.classList.toggle('on', m === 'ВЫКЛ' ? !st.power : st.power && names[st.mode] === m); });
    if (root.KZSgu._cb) root.KZSgu._cb(active());
  }
  function active() { return st.power && (st.mode < 3 || st.man); }
  function load() {
    if (loading) return loading;
    ctx = root.KZAudio.ctx(); if (!ctx) return Promise.reject();
    out = ctx.createGain(); out.gain.value = .55; var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 6500; out.connect(f); f.connect(root.KZAudio.master());
    loading = fetch('hazard/sounds/meta.json').then(function (r) { return r.json(); }).then(function (m) {
      meta = m; return Promise.all(['wail', 'yelp', 'phaser', 'horn', 'tone'].map(function (n) {
        return fetch('hazard/sounds/' + n + '.wav').then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (ok, no) { ctx.decodeAudioData(ab, ok, no); }); }).then(function (b) { buf[n] = b; });
      }));
    });
    return loading;
  }
  function voice(name, rate) {
    var s = ctx.createBufferSource(), g = ctx.createGain(), m = meta[name] || {};
    s.buffer = buf[name]; s.loop = true; s.loopStart = m.loopStart || 0; s.loopEnd = (m.loopStart || 0) + (m.dur || buf[name].duration); if (rate) s.playbackRate.value = rate;
    g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, s.loopStart); g.gain.setTargetAtTime(1, ctx.currentTime, .012);
    return { s: s, g: g, name: name };
  }
  function stop(v) { if (!v) return; var t = ctx.currentTime; v.g.gain.setTargetAtTime(0, t, .012); v.s.stop(t + .12); }
  function sound() {
    if (!ctx || !meta) return;
    var want = null;
    if (st.power && st.mode < 3) want = st.man ? ALT[st.mode] : SRC[st.mode];
    if (want !== (cur && cur.name) || (want === 'tone' && cur && cur.manual)) { stop(cur); cur = want ? voice(want) : null; hiloT = 0; }
    // ручная сирена на STANDBY: разгон ~4800 Гц/с, спад плавно
    if (st.power && st.mode === 3 && st.man && !manSrc) { manSrc = voice('tone', .35); manSrc.manual = true; manSrc.s.playbackRate.setTargetAtTime(1767 / 904.4, ctx.currentTime, .45); }
    if (manSrc && !(st.power && st.mode === 3 && st.man)) { var t = ctx.currentTime, m = manSrc; m.s.playbackRate.setTargetAtTime(.3, t, .8); m.g.gain.setTargetAtTime(0, t + 1.2, .3); m.s.stop(t + 2.6); manSrc = null; }
    if (st.horn && st.power && !horn) horn = voice('horn'); else if ((!st.horn || !st.power) && horn) { stop(horn); horn = null; }
  }
  function tick(dt) { // HI-LO: два тона попеременно
    if (cur && cur.name === 'tone' && !cur.manual) { hiloT += dt; var hi = (hiloT % 1.08) < .54; cur.s.playbackRate.setTargetAtTime((hi ? 1100 : 670) / 904.4, ctx.currentTime, .004); }
  }
  function power(on) { st.power = on; if (on) load().then(sound, function () { }); else sound(); draw(); }
  function setMode(i) { st.mode = i; if (st.power) load().then(sound, function () { }); draw(); }
  function hold(k, on) { st[k] = on; if (st.power) load().then(sound, function () { }); draw(); }
  root.KZSgu = { mount: mount, tick: tick, active: active, state: st, power: power };
})(window);
