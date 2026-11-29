/* автопарк: модели со Sketchfab (CC-BY 4.0), версии с обвесами и заниженные. массы, база, моторы и коробки близко к паспортным */
(function (root) {
  root.KZCars = [
    { id: 'camry', name: 'Toyota Camry', gen: 'XV80 · 2.5', url: 'models/camry/scene.json', paint: ['BODY.001', 'BLACK12.001'], glass: ['GLASS1.001'], plateY: [.42, .62], fixNormals: true,
      m: 1560, wb: 2.83, fr: .61, h: .55, drive: 'fwd', tq: 250, peak: .72, red: 6800, idle: 750, gears: [3.3, 1.95, 1.38, 1.0, .79, .64], fd: 3.9, wr: .34, cd: .36, mu: 1.0, lock: .62,
      hp: 200, vmax: 210, cyl: 4, snd: 'i4', idleSnd: 'i4_idle', credit: '«toyota camry v80», s122' },
    { id: 'm5', name: 'BMW M5 Competition', gen: 'F90 · V8 4.4 битурбо', url: 'models/m5/scene.json', paint: ['Carpaint', 'EXT_BODY_2'], glass: ['EXt_GLASS'], plateY: [.33, .58],
      m: 1940, wb: 2.98, fr: .53, h: .5, drive: 'rwd', tq: 750, peak: .38, red: 7000, idle: 750, gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, .82, .64], fd: 3.15, wr: .35, cd: .37, mu: 1.05, lock: .64,
      hp: 625, vmax: 305, cyl: 8, snd: 'v8', idleSnd: 'v8_idle', credit: '«BMW F90 M5 COMPETITON», Casacade Models' },
    { id: 'brabus', name: 'Mercedes G 63 Brabus', gen: 'W463 · V8 4.0 битурбо', url: 'models/brabus/scene.json', paint: ['bodypaint.001'], glass: ['ExtWindowsGlass.001', 'ExtWindowsGlass_0.001', 'ExtWindowsGlass_1.001'], plateY: [.55, .62],
      m: 2560, wb: 2.89, fr: .52, h: .8, drive: 'awd', tq: 1000, peak: .4, red: 6500, idle: 700, gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, .86, .72, .6], fd: 3.0, wr: .43, cd: .74, mu: .95, lock: .6,
      hp: 800, vmax: 240, cyl: 8, snd: 'v8', idleSnd: 'v8_idle', idleRate: .9, credit: '«Mercesdes_ Benz G-class Brabus», Es-star kings' },
    { id: 'dps', name: 'Mercedes G 63 ДПС', gen: 'полиция Грозного · V8 битурбо', url: 'models/brabus/scene.json', police: true, paint: ['bodypaint.001'], glass: ['ExtWindowsGlass.001', 'ExtWindowsGlass_0.001', 'ExtWindowsGlass_1.001'], plateY: [.55, .62],
      m: 2560, wb: 2.89, fr: .52, h: .8, drive: 'awd', tq: 850, peak: .45, red: 6500, idle: 700, gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, .86, .72, .6], fd: 3.0, wr: .43, cd: .74, mu: .95, lock: .6,
      hp: 585, vmax: 220, cyl: 8, snd: 'v8', idleSnd: 'v8_idle', idleRate: .9, credit: '«Mercesdes_ Benz G-class Brabus», Es-star kings' },
    { id: 'w222', name: 'Mercedes S 65 AMG', gen: 'W222 · V12 6.0 битурбо', url: 'models/w222/scene.json', paint: ['sw222_paint'], glass: ['sw222_glass'], plateY: [.4, .6],
      m: 2250, wb: 3.17, fr: .52, h: .55, drive: 'rwd', tq: 1000, peak: .4, red: 6200, idle: 650, gears: [4.38, 2.86, 1.92, 1.37, 1.0, .82, .73], fd: 2.65, wr: .36, cd: .42, mu: 1.0, lock: .62,
      hp: 630, vmax: 250, cyl: 12, snd: 'v12', idleSnd: 'v8_idle', idleRate: 1.15, credit: '«Mersedes-Benz s65 w222», Black Snow' },
    { id: 'cls', name: 'Mercedes CLS 63 AMG', gen: 'W218 · тюнинг', url: 'models/cls/scene.json', paint: ['METAL_PIANO'], glass: ['GLASS'], glassMinY: .8, plateY: [.38, .62],
      m: 1945, wb: 2.87, fr: .53, h: .5, drive: 'rwd', tq: 850, peak: .4, red: 6500, idle: 700, gears: [4.38, 2.86, 1.92, 1.37, 1.0, .82, .73], fd: 2.65, wr: .35, cd: .36, mu: 1.0, lock: .64,
      hp: 650, vmax: 300, cyl: 8, snd: 'v8', idleSnd: 'v8_idle', credit: '«2013 Mercedes-Benz CLS 63 AMG Tuned (W218)», DisneyCars' },
    { id: 'lx570', name: 'Lexus LX 570', gen: 'URJ201 · V8 5.7', url: 'models/lx570/scene.json', paint: ['body_color'], glass: ['window'], plateY: [.52, .75],
      m: 2700, wb: 2.85, fr: .53, h: .85, drive: 'awd', tq: 530, peak: .55, red: 5600, idle: 650, gears: [4.81, 2.81, 1.84, 1.41, 1.15, .88, .7, .58], fd: 3.9, wr: .41, cd: .8, mu: .93, lock: .6,
      hp: 367, vmax: 220, cyl: 8, snd: 'v8', idleSnd: 'v8_idle', idleRate: .85, credit: '«Lexus LX 570», vladgolik13' },
    { id: 'vaz2107', name: 'ВАЗ-2107', gen: 'тюнинг · 1.6', url: 'models/vaz2107/scene.json', paint: ['Body', 'Body2'], glass: ['Glass', 'F_Glass_2', 'Rear_Glass', 'Glass_2'], plateY: [.42, .55],
      m: 1030, wb: 2.42, fr: .53, h: .55, drive: 'rwd', tq: 140, peak: .6, red: 6600, idle: 850, gears: [3.67, 2.1, 1.36, 1.0, .82], fd: 4.1, wr: .29, cd: .45, mu: .95, lock: .66,
      hp: 110, vmax: 165, cyl: 4, snd: 'i4', idleSnd: 'i4_idle', idleRate: .9, credit: '«Lada 2107 tun», Aslan' },
    { id: 'priora', name: 'Lada Priora', gen: 'ВАЗ-2170 · низкая', url: 'models/priora/scene.json', paint: ['material_1'], glass: ['material_0'], glassMinY: .75, plateY: [.36, .6],
      m: 1090, wb: 2.49, fr: .62, h: .5, drive: 'fwd', tq: 145, peak: .65, red: 6400, idle: 850, gears: [3.64, 1.95, 1.36, .94, .78], fd: 3.9, wr: .29, cd: .36, mu: .95, lock: .64,
      hp: 106, vmax: 183, cyl: 4, snd: 'i4', idleSnd: 'i4_idle', credit: '«Priora (2) низкий», Саша' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
