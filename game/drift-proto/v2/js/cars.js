/* машины: реальные массы, база, развесовка, моторы и коробки (близко к паспортным) */
(function (root) {
  root.KZCars = [
    { id: 'camry', name: 'Toyota Camry', gen: 'XV80, 2.5', url: 'models/camry/scene.json',
      paint: ['BODY.001', 'BLACK12.001'], glass: ['GLASS1.001'], plateY: [.42, .62],
      m: 1560, wb: 2.83, fr: .61, h: .55, drive: 'fwd', tq: 250, peak: .72, red: 6800, idle: 750,
      gears: [3.3, 1.95, 1.38, 1.0, .79, .64], fd: 3.9, wr: .34, cd: .36, mu: 1.0, lock: .62,
      hp: 200, vmax: 210, snd: 'i4', idleSnd: 'i4_idle', cyl: 4, credit: '«toyota camry v80», s122, CC-BY 4.0', fixNormals: true },
    { id: 'bmw7', name: 'BMW 750Li', gen: 'F01, V8 4.4', url: 'models/bmw7/scene.json',
      paint: ['WhiteCar'], glass: ['Glass', 'Material.001'], plateY: [.36, .58],
      m: 1990, wb: 3.21, fr: .51, h: .55, drive: 'rwd', tq: 650, peak: .5, red: 6500, idle: 650,
      gears: [4.7, 3.13, 2.1, 1.67, 1.29, 1.0, .84, .67], fd: 2.81, wr: .35, cd: .4, mu: 1.0, lock: .62,
      hp: 450, vmax: 250, snd: 'v8', idleSnd: 'v8_idle', cyl: 8, credit: '«BMW 7-Series Sedan (F01)», Mona x Supercars, CC-BY 4.0' },
    { id: 'g63', name: 'Mercedes G 63', gen: 'W463, V8 4.0 битурбо', url: 'models/g63/scene.json',
      paint: ['jeep__paint'], glass: [], plateY: [.5, .6],
      m: 2560, wb: 2.89, fr: .52, h: .78, drive: 'awd', tq: 850, peak: .45, red: 6500, idle: 700,
      gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, .86, .72, .6], fd: 3.0, wr: .42, cd: .72, mu: .95, lock: .6,
      hp: 585, vmax: 220, snd: 'v8', idleSnd: 'v8_idle', idleRate: .92, cyl: 8, credit: '«Mercedes-Benz G-Class G63 AMG», pranav27, CC-BY 4.0' },
    { id: 'w222', name: 'Mercedes S 65', gen: 'W222, V12 6.0 битурбо', url: 'models/w222/scene.json',
      paint: ['sw222_paint'], glass: ['sw222_glass'], plateY: [.4, .6],
      m: 2250, wb: 3.17, fr: .52, h: .55, drive: 'rwd', tq: 1000, peak: .4, red: 6200, idle: 650,
      gears: [4.38, 2.86, 1.92, 1.37, 1.0, .82, .73], fd: 2.65, wr: .36, cd: .42, mu: 1.0, lock: .62,
      hp: 630, vmax: 250, snd: 'v12', idleSnd: 'v8_idle', idleRate: 1.15, cyl: 12, credit: '«Mersedes-Benz s65 w222», Black Snow, CC-BY 4.0' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
