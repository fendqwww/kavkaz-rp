/* звук: мотор по оборотам и числу цилиндров (рядная четвёрка жужжит, V8 бубнит, V12 поёт), отстрелы при сбросе газа,
   турбина и сброс давления у битурбо, визг шин по скольжению. всё синтез Web Audio, без файлов. */
(function (root) {
  var ctx = null, N = {}, spec = null, on = true, last = { thr: 0, rpm: 0, gear: 1 }, popT = 0;
  function noiseBuf(c) { var b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function shaper(c, k) { var n = 1024, cv = new Float32Array(n); for (var i = 0; i < n; i++) { var x = i * 2 / n - 1; cv[i] = (1 + k) * x / (1 + k * Math.abs(x)); } var s = c.createWaveShaper(); s.curve = cv; return s; }
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    ctx = new AC(); var c = ctx;
    N.master = c.createGain(); N.master.gain.value = .9; N.master.connect(c.destination);
    N.eng = c.createGain(); N.eng.gain.value = 0;
    N.lp = c.createBiquadFilter(); N.lp.type = 'lowpass'; N.lp.Q.value = .9;
    N.sh = shaper(c, 6); N.am = c.createGain(); N.am.gain.value = 1;
    N.a = c.createOscillator(); N.a.type = 'sawtooth'; N.b = c.createOscillator(); N.b.type = 'sawtooth'; N.c = c.createOscillator(); N.c.type = 'square';
    N.ga = c.createGain(); N.gb = c.createGain(); N.gc = c.createGain();
    N.a.connect(N.ga); N.b.connect(N.gb); N.c.connect(N.gc); [N.ga, N.gb, N.gc].forEach(function (g) { g.connect(N.sh); });
    N.lfo = c.createOscillator(); N.lfoG = c.createGain(); N.lfo.connect(N.lfoG); N.lfoG.connect(N.am.gain);
    N.sh.connect(N.am); N.am.connect(N.lp); N.lp.connect(N.eng); N.eng.connect(N.master);
    var nb = noiseBuf(c);
    N.rasp = c.createBufferSource(); N.rasp.buffer = nb; N.rasp.loop = true; N.raspF = c.createBiquadFilter(); N.raspF.type = 'bandpass'; N.raspF.Q.value = 1.2; N.raspG = c.createGain(); N.raspG.gain.value = 0;
    N.rasp.connect(N.raspF); N.raspF.connect(N.raspG); N.raspG.connect(N.master);
    N.tire = c.createBufferSource(); N.tire.buffer = nb; N.tire.loop = true; N.tireF = c.createBiquadFilter(); N.tireF.type = 'bandpass'; N.tireF.frequency.value = 1500; N.tireF.Q.value = 2.2; N.tireG = c.createGain(); N.tireG.gain.value = 0;
    N.tireL = c.createOscillator(); N.tireL.frequency.value = 7; N.tireLG = c.createGain(); N.tireLG.gain.value = 260; N.tireL.connect(N.tireLG); N.tireLG.connect(N.tireF.frequency);
    N.tire.connect(N.tireF); N.tireF.connect(N.tireG); N.tireG.connect(N.master);
    N.turbo = c.createOscillator(); N.turbo.type = 'sine'; N.turboG = c.createGain(); N.turboG.gain.value = 0; N.turbo.connect(N.turboG); N.turboG.connect(N.master);
    N.nb = nb;
    N.gr = c.createGain(); N.grLP = c.createBiquadFilter(); N.grLP.type = 'lowpass'; N.grLP.frequency.value = 9000; N.grLP.Q.value = .5; N.grG = c.createGain(); N.grG.gain.value = 0;
    N.gr.connect(N.grLP); N.grLP.connect(N.grG); N.grG.connect(N.master);
    N.idleG = c.createGain(); N.idleG.gain.value = 0; N.idleG.connect(N.master);
    [N.a, N.b, N.c, N.lfo, N.rasp, N.tire, N.tireL, N.turbo].forEach(function (o) { o.start(); });
    setCar(spec);
  }
  var bufs = {}, G = { buf: null, idle: null, next: 0, idleSrc: null }, WIN = new Float32Array(32).map(function (_, i) { return Math.sin(Math.PI * i / 31); }), TIRE = { s: null, b: null };
  function getBuf(name) {
    if (bufs[name]) return bufs[name];
    bufs[name] = fetch('sounds/' + name + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (ok, no) { ctx.decodeAudioData(ab, ok, no); }); });
    return bufs[name];
  }
  function loadSamples(s) {
    if (!ctx || !s) return;
    G.buf = null; if (G.idleSrc) { try { G.idleSrc.stop(); } catch (e) { } G.idleSrc = null; }
    var want = s.snd;
    getBuf(s.snd).then(function (b) { if (spec && spec.snd === want) G.buf = b; }, function () { });
    getBuf(s.idleSnd).then(function (b) {
      if (!spec || spec.snd !== want) return;
      var src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.playbackRate.value = s.idleRate || 1; src.connect(N.idleG); src.start(); G.idleSrc = src;
    }, function () { });
  }
  function grain(t, pos, amp) {
    var L = .13, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = G.buf; g.gain.value = 0; g.gain.setValueCurveAtTime(WIN.map(function (v) { return v * amp; }), t, L);
    src.connect(g); g.connect(N.gr);
    var off = Math.max(0, Math.min(G.buf.duration - L - .01, pos + (Math.random() - .5) * .008));
    src.start(t, off, L + .01);
  }
  function tireLoops() {
    if (TIRE.s) return;
    TIRE.s = { g: ctx.createGain() }; TIRE.b = { g: ctx.createGain() }; TIRE.s.g.gain.value = 0; TIRE.b.g.gain.value = 0; TIRE.s.g.connect(N.master); TIRE.b.g.connect(N.master);
    [['tire', TIRE.s], ['burn', TIRE.b]].forEach(function (x) { getBuf(x[0]).then(function (b) { var src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = .15; src.loopEnd = b.duration - .15; src.connect(x[1].g); src.start(0, Math.random() * 1); x[1].src = src; }, function () { }); });
  }
  function setCar(s) {
    spec = s; if (!ctx || !s) return;
    var cyl = s.cyl;
    N.ga.gain.value = cyl >= 8 ? .55 : .5; N.gb.gain.value = cyl === 4 ? .18 : cyl === 8 ? .6 : .35; N.gc.gain.value = cyl === 4 ? .22 : cyl === 12 ? .25 : .08;
    N.lfoG.gain.value = cyl === 8 ? .38 : cyl === 4 ? .12 : .06; N.sh.curve = shaper(ctx, cyl === 4 ? 9 : 5).curve;
    loadSamples(s); tireLoops();
  }
  function pop(t0, big) {
    var s = ctx.createBufferSource(); s.buffer = N.nb; var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600 + Math.random() * 500; f.Q.value = 1.5;
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(big ? .55 : .3, t0 + .004); g.gain.exponentialRampToValueAtTime(.001, t0 + .07);
    s.connect(f); f.connect(g); g.connect(N.master); s.start(t0, Math.random()); s.stop(t0 + .1);
  }
  function blowoff(t0) {
    var s = ctx.createBufferSource(); s.buffer = N.nb; var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200;
    var g = ctx.createGain(); g.gain.setValueAtTime(.12, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .35); s.connect(f); f.connect(g); g.connect(N.master); s.start(t0); s.stop(t0 + .4);
  }
  function update(st) {
    if (!ctx || !spec) return; var t = ctx.currentTime, k = .03;
    var live = on && st.running;
    var rpm = st.rpm, thr = st.thr, f = rpm / 60 * spec.cyl / 2;
    N.a.frequency.setTargetAtTime(f, t, k); N.b.frequency.setTargetAtTime(f * .5, t, k); N.c.frequency.setTargetAtTime(f * 2, t, k);
    N.lfo.frequency.setTargetAtTime(Math.max(4, f / 4), t, k);
    var load = .35 + .65 * thr, cut = 260 + rpm * (.22 + .3 * thr);
    N.lp.frequency.setTargetAtTime(cut, t, k);
    var shifting = st.gear !== last.gear; if (shifting) { N.eng.gain.cancelScheduledValues(t); N.eng.gain.setValueAtTime(N.eng.gain.value, t); N.eng.gain.linearRampToValueAtTime(.02, t + .05); }
    var useS = !!G.buf;
    N.eng.gain.setTargetAtTime(live && !useS ? (.05 + .11 * load) * (rpm > spec.red * .99 ? .7 : 1) : 0, t + (shifting ? .12 : 0), .06);
    if (useS) {
      var fr = Math.max(0, Math.min(1, (rpm - spec.idle) / (spec.red - spec.idle))), pos = fr * (G.buf.duration - .12);
      var idleMix = 1 - Math.max(0, Math.min(1, (rpm - spec.idle) / 900));
      N.grG.gain.setTargetAtTime(live ? (.25 + .55 * thr) * (1 - idleMix * .85) * (shifting ? .2 : 1) : 0, t, .05);
      N.idleG.gain.setTargetAtTime(live ? .55 * idleMix + .05 : 0, t, .08);
      N.grLP.frequency.setTargetAtTime(thr > .2 ? 9000 : 1600 + rpm * .25, t, .08);
      if (G.next < t) G.next = t;
      while (G.next < t + .14) { grain(G.next, pos, .75); G.next += .065; }
    }
    N.raspF.frequency.setTargetAtTime(f * 3, t, k); N.raspG.gain.setTargetAtTime(live && !useS ? .015 + .04 * thr * rpm / spec.red : 0, t, .05);
    var turbo = spec.cyl >= 8 && spec.id !== 'bmw7';
    N.turbo.frequency.setTargetAtTime(3000 + rpm * .9, t, .1); N.turboG.gain.setTargetAtTime(live && turbo ? .006 * thr * rpm / spec.red : 0, t, .15);
    // сброс газа на высоких оборотах: отстрелы и «пшик» турбины
    if (live && last.thr > .6 && thr < .2 && rpm > spec.red * .55) { var n = 2 + Math.random() * 4 | 0; for (var i = 0; i < n; i++) pop(t + .05 + i * (.05 + Math.random() * .08), i === 0); if (turbo) blowoff(t + .02); }
    popT -= 1 / 60; if (live && thr < .1 && rpm > spec.red * .6 && popT <= 0 && Math.random() < .04) { pop(t, false); popT = .15; }
    var slip = st.slip, rec = !!(TIRE.s && TIRE.s.src);
    N.tireG.gain.setTargetAtTime(live && !rec ? Math.min(.16, Math.max(0, slip - .12) * .2) : 0, t, .05);
    if (rec) { TIRE.s.g.gain.setTargetAtTime(live ? Math.min(.55, Math.max(0, st.lat - .2) * .32) : 0, t, .06); TIRE.s.src.playbackRate.setTargetAtTime(.85 + Math.min(.35, st.lat * .04), t, .1);
      TIRE.b.g.gain.setTargetAtTime(live && st.spin ? .45 : 0, t, .08); }
    last.thr = thr; last.rpm = rpm; last.gear = st.gear;
  }
  root.KZAudio = { ctx: function () { return ctx; }, master: function () { return N.master; }, hiss: function (dur) { if (!ctx) return; var t = ctx.currentTime, b = ctx.createBufferSource(); b.buffer = N.nb; var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .05); g.gain.setTargetAtTime(0, t + dur * .7, dur * .25); b.connect(f); f.connect(g); g.connect(N.master); b.start(t, Math.random()); b.stop(t + dur + .6); }, init: init, setCar: setCar, update: update, mute: function (m) { on = !m; }, get on() { return on; } };
})(window);
