/* KAVKAZ Drift: физика машины. «велосипедная» модель с переносом веса, шинами по упрощённой формуле Пасейки,
   комбинированным скольжением (газ съедает боковое сцепление), приводом FWD/RWD/AWD, ручником и коробкой передач.
   оси: u вперёд, v влево, r (рысканье) положительная влево. мир: нос по (sin th, cos th), лево по (cos th, -sin th). */
(function (root) {
  var G = 9.81;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(v, a, b) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  // боковая сила шины: пик около 9-10°, дальше спадает до ~75% (то, что даёт удерживать занос)
  function tire(alpha) { return Math.sin(1.45 * Math.atan(9.5 * alpha)); }

  function torqueAt(spec, rpm) {
    // кривая: от холостых ~62% до пика на 55-70% отсечки, к отсечке ~82%
    var x = rpm / spec.red, pk = spec.peak || .6;
    var f = x < pk ? .62 + .38 * Math.sin((x / pk) * Math.PI / 2) : 1 - .18 * ((x - pk) / (1 - pk));
    return spec.tq * f;
  }

  function Car(spec) {
    this.spec = spec;
    this.x = 0; this.z = 0; this.th = 0; this.u = 0; this.v = 0; this.r = 0;
    this.delta = 0; this.gear = 1; this.rpm = spec.idle; this.shiftT = 0; this.ax = 0; this.ay = 0;
    this.slipR = 0; this.slipF = 0; this.spinR = false; this.spinF = false; this.clutch = 1;
    this.tune = { power: 1, gripF: 1, gripR: 1, h: 0, manual: false, assist: true };
    this.recalc();
  }
  Car.prototype.recalc = function () {
    var s = this.spec;
    this.a = s.wb * (1 - s.fr); this.b = s.wb * s.fr;
    this.Iz = s.m * this.a * this.b * 0.95;
  };
  Car.prototype.place = function (x, z, th) { this.x = x; this.z = z; this.th = th; this.u = this.v = this.r = 0; this.gear = 1; this.rpm = this.spec.idle; };
  Car.prototype.speed = function () { return Math.hypot(this.u, this.v); };
  Car.prototype.beta = function () { return Math.abs(this.u) < .5 ? 0 : Math.atan2(this.v, Math.abs(this.u)); };
  Car.prototype.wheelRpm = function (g) { var s = this.spec; return Math.abs(this.u) / s.wr * s.gears[g - 1] * s.fd * 60 / (2 * Math.PI); };

  // inp: {steer:-1..1 (плюс = влево), thr:0..1, brk:0..1, hb:0/1, up/down: разовые нажатия для механики}
  Car.prototype.step = function (dt, inp) {
    var s = this.spec, t = this.tune, m = s.m, a = this.a, b = this.b, L = s.wb;
    var u = this.u, v = this.v, r = this.r, sp = Math.hypot(u, v);

    // руль: скорость поворота руля ограничена, на скорости ход уменьшается, но в заносе даём полный (контрруль)
    var beta = this.beta(), sliding = Math.abs(beta) > .12;
    var steerIn = clamp(inp.steer, -1, 1), thrIn = inp.thr;
    if (t.assist && u > 3) {
      // колёса сами встают по ходу машины (контрруль), игрок кнопкой добавляет или убирает угол
      if (Math.abs(beta) > .08) steerIn = clamp(beta / s.lock * .85 + steerIn * .35, -1, 1);
      if (Math.abs(beta) > 1.0 && beta * r < 0) thrIn = thrIn * .4;
    }
    var lock = s.lock * (sliding ? 1 : 1 / (1 + Math.pow(Math.max(u, 0) / 28, 2)));
    var target = steerIn * lock;
    var rate = (t.assist ? 5 : 3.4) * dt;
    this.delta += clamp(target - this.delta, -rate, rate);
    var d = this.delta;

    // коробка
    var gears = s.gears, ng = gears.length;
    if (this.shiftT > 0) this.shiftT -= dt;
    var reverse = this.gear === -1;
    if (!t.manual) {
      if (!reverse) {
        var wr = this.wheelRpm(this.gear);
        var drifting = this.spinR || Math.abs(this.beta()) > .2;
        if (wr > s.red * (drifting ? 1.02 : .94) && this.gear < ng && this.shiftT <= 0) { this.gear++; this.shiftT = .22; }
        else if (this.gear > 1 && this.wheelRpm(this.gear - 1) < s.red * .72 && wr < s.red * .45 && this.shiftT <= 0) { this.gear--; this.shiftT = .18; }
        if (inp.brk > .1 && u < .6 && inp.thr < .1) { this.gear = -1; }
      } else if (inp.thr > .1 && u > -.6) { this.gear = 1; }
    } else {
      if (inp.up && this.gear < ng && this.shiftT <= 0) { this.gear = this.gear === -1 ? 1 : this.gear + 1; this.shiftT = .15; }
      if (inp.down && this.shiftT <= 0) { if (this.gear > 1) { this.gear--; this.shiftT = .15; } else if (u < 1) this.gear = -1; }
    }
    reverse = this.gear === -1;

    // обороты и тяга (сцепление проскальзывает на старте)
    var gr = reverse ? gears[0] * 1.1 : gears[this.gear - 1];
    var wheelRpm = Math.abs(u) / s.wr * gr * s.fd * 60 / (2 * Math.PI);
    var thr = reverse ? (inp.brk > .1 ? inp.brk : 0) : thrIn;
    if (reverse && inp.thr > .1) thr = 0;
    var launch = s.idle + thr * s.red * .42;
    var rpm = Math.max(wheelRpm, this.gear <= 1 || reverse ? launch * (1 - smooth(wheelRpm, launch * .7, launch)) + wheelRpm * smooth(wheelRpm, launch * .7, launch) : s.idle);
    rpm = Math.max(rpm, s.idle);
    var limiter = rpm > s.red;
    if (limiter) rpm = s.red + Math.random() * 120;
    this.rpm += (rpm - this.rpm) * Math.min(1, dt * 18);
    var vlim = s.vmax && sp * 3.6 > s.vmax * (t.power > 1 ? 1.08 : 1);
    var Te = (this.shiftT > 0 || limiter || vlim) ? 0 : torqueAt(s, this.rpm) * thr * t.power;
    var Fdrive = Te * gr * s.fd * .9 / s.wr * (reverse ? -1 : 1);

    // нагрузка на оси с переносом веса
    var h = s.h + t.h * .5;
    var Fzf = m * G * s.fr - m * this.ax * h / L, Fzr = m * G * (1 - s.fr) + m * this.ax * h / L;
    Fzf = Math.max(Fzf, m * G * .08); Fzr = Math.max(Fzr, m * G * .08);
    var muF = s.mu * t.gripF, muR = s.mu * t.gripR;

    // тяга по осям
    var split = s.drive === 'fwd' ? 1 : s.drive === 'rwd' ? 0 : .38;
    var DxF = Fdrive * split, DxR = Fdrive * (1 - split);
    // тормоз: 62% перед
    var dir = u > .3 ? 1 : u < -.3 ? -1 : 0;
    var Bmax = s.mu * m * G * 1.05 * (reverse ? 0 : inp.brk);
    DxF -= dir * Bmax * .62; DxR -= dir * Bmax * .38;
    if (dir === 0 && inp.brk > .1 && !reverse) { this.u *= .9; u = this.u; }
    // ручник: зад блокирован
    var hb = inp.hb && Math.abs(u) > 1;
    if (hb) DxR = -Math.sign(u) * muR * Fzr * .85;

    // комбинированное скольжение: что ушло в продольную силу, то не достанется в бок
    function axle(Dx, mu, Fz, locked) {
      var cap = mu * Fz, spin = Math.abs(Dx) > cap * .97;
      var Fx = spin ? Math.sign(Dx) * cap * .92 : Dx;
      var lat = locked ? .28 : spin ? .42 : Math.sqrt(Math.max(.05, 1 - (Fx / cap) * (Fx / cap)));
      return { Fx: Fx, lat: lat, spin: spin };
    }
    var AF = axle(DxF, muF, Fzf, false), AR = axle(DxR, muR, Fzr, hb);
    this.spinF = AF.spin; this.spinR = AR.spin || hb;

    // углы увода
    var ua = Math.max(Math.abs(u), 1.2);
    var af = Math.atan2(v + a * r, ua) - d * (u >= 0 ? 1 : -1);
    var ar = Math.atan2(v - b * r, ua);
    var Fyf = -muF * Fzf * AF.lat * tire(af);
    var Fyr = -muR * Fzr * AR.lat * tire(ar);
    // на очень малой скорости шины «успокаиваем», чтобы не дрожало
    var lowS = smooth(sp, .4, 3);
    Fyf *= lowS; Fyr *= lowS;

    // сопротивление
    var Fdrag = -s.cd * u * Math.abs(u) - (Math.abs(u) > .2 ? Math.sign(u) * s.m * G * .013 : 0);
    var cd = Math.cos(d), sd = Math.sin(d);
    var Fx = AR.Fx + AF.Fx * cd - Fyf * sd + Fdrag;
    var Fy = Fyr + AF.Fx * sd + Fyf * cd;
    var Mz = a * (Fyf * cd + AF.Fx * sd) - b * Fyr;

    // помощь заноса: держит угол, пока жмёшь газ (держишь кнопку в сторону поворота — угол больше), без газа занос гаснет
    var A = Math.abs(beta), dA = (A - (this.prevA || 0)) / dt; this.prevA = A;
    if (t.assist && A > .12 && sp > 5) {
      var into = inp.steer * beta < -.1, against = inp.steer * beta > .1;
      var At = thrIn > .3 ? (into ? .66 : against ? .12 : .42) * (s.drive === 'fwd' ? .55 : 1) : .05;
      var sg = beta < 0 ? 1 : -1;
      Mz += this.Iz * sg * (5.5 * (At - A) - 1.4 * dA);
    }
    var du = Fx / m + v * r, dv = Fy / m - u * r, dr = Mz / this.Iz;
    this.ax += ((Fx / m) - this.ax) * Math.min(1, dt * 10);
    this.ay += ((Fy / m) - this.ay) * Math.min(1, dt * 10);
    u += du * dt; v += dv * dt; r += dr * dt;
    // малая скорость: плавный переход к кинематике (рысканье по рулю), без бокового дрейфа
    var k = 1 - lowS;
    if (k > 0) { r = r * (1 - k) + (u * Math.tan(d) / L) * k; v *= (1 - k * .5); }
    if (Math.abs(u) < .05 && thr < .05 && !reverse) u = 0;

    this.u = u; this.v = v; this.r = r;
    this.slipR = Math.abs(v - b * r); this.slipF = Math.abs(v + a * r - u * Math.tan(d));
    this.th += r * dt;
    var st = Math.sin(this.th), ct = Math.cos(this.th);
    this.vx = st * u + ct * v; this.vz = ct * u - st * v;
    this.x += this.vx * dt; this.z += this.vz * dt;
  };
  // толчок от столкновения: n — нормаль в мире (от стены), pen — глубина
  Car.prototype.collide = function (nx, nz, pen, px, pz) {
    this.x += nx * pen; this.z += nz * pen;
    var st = Math.sin(this.th), ct = Math.cos(this.th);
    var vx = st * this.u + ct * this.v, vz = ct * this.u - st * this.v;
    var vn = vx * nx + vz * nz;
    if (vn >= 0) return 0;
    var e = .25, jx = -(1 + e) * vn * nx, jz = -(1 + e) * vn * nz;
    vx += jx; vz += jz; vx *= .92; vz *= .92;
    // вращение от удара в угол
    var rx = px - this.x, rz = pz - this.z;
    this.r += (rx * jz - rz * jx) * .045 * (this.spec.m > 0 ? 1 : 0);
    this.u = st * vx + ct * vz; this.v = ct * vx - st * vz;
    return -vn;
  };
  root.KZPhys = { Car: Car, torqueAt: torqueAt, tire: tire };
})(typeof window !== 'undefined' ? window : globalThis);
