/* A small bouquet, drawn entirely from monospaced characters. No assets needed. */
(() => {
  'use strict';
  const canvas = document.getElementById('bouquet');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const WIDTH = 720;
  const HEIGHT = 850;
  const FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const ease = n => { n = clamp(n); return n * n * (3 - 2 * n); };
  let seed = 12897;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const point = (x, y) => ({ x, y });
  const cubic = (a, b, c, d, t) => {
    const u = 1 - t;
    return point(u*u*u*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t*t*t*d.x,
      u*u*u*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t*t*t*d.y);
  };
  function curve(start, segments) {
    const points = [start];
    let last = start;
    for (const [b, c, end] of segments) {
      for (let i = 1; i <= 18; i++) points.push(cubic(last, b, c, end, i / 18));
      last = end;
    }
    return points;
  }
  function inside(x, y, poly) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) hit = !hit;
    }
    return hit;
  }
  function distanceToEdge(x, y, poly) {
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const dx = b.x-a.x, dy = b.y-a.y;
      const t = clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy || 1));
      best = Math.min(best, Math.hypot(x-a.x-t*dx, y-a.y-t*dy));
    }
    return best;
  }
  function raster(poly, colors, kind, phase = 0) {
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const result = [];
    const stepX = kind === 'leaf' ? 7 : 7.4;
    const stepY = kind === 'leaf' ? 8.6 : 8.1;
    let row = 0;
    for (let y = minY + 3.4; y <= maxY; y += stepY, row++) {
      for (let x = minX + 2 + (row % 2)*1.2; x <= maxX; x += stepX) {
        if (!inside(x, y, poly)) continue;
        const edge = distanceToEdge(x, y, poly);
        const u = (x-minX)/(maxX-minX), v = (y-minY)/(maxY-minY);
        const highlight = clamp(.68 - .39*u + .23*(1-v) + .12*Math.sin(u*5+phase));
        const color = colors[Math.min(colors.length - 1, Math.floor(highlight*colors.length))];
        const symbols = kind === 'leaf' ? '/:;!|' : 'o0O*+';
        result.push({x, y, char: edge < 3.5 ? '.' : symbols[Math.floor(random()*symbols.length)],
          color, alpha: edge < 3.5 ? .64 : kind === 'leaf' ? .71 : .96,
          size: kind === 'leaf' ? 11.5 : 11.8, born: kind === 'leaf' ? .18 + .46*(1-v) : 0});
      }
    }
    return result;
  }
  function stroke(points, color, size = 12, opacity = .8, birth = true) {
    const result = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i], prev = points[Math.max(0, i-1)];
      const dx = p.x-prev.x, dy = p.y-prev.y;
      const char = Math.abs(dx) < Math.abs(dy)*.28 ? '|' : dx*dy < 0 ? '/' : '\\';
      result.push({ ...p, char, color, size, alpha: opacity, born: birth ? (i/points.length)*.62 : 0 });
    }
    return result;
  }
  function drawGlyphs(target, glyphs, progress = 1) {
    let lastColor = '', lastSize = 0;
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    for (const g of glyphs) {
      if (progress < g.born) continue;
      if (g.color !== lastColor) { target.fillStyle = g.color; lastColor = g.color; }
      if (g.size !== lastSize) { target.font = `${g.size}px ${FONT}`; lastSize = g.size; }
      target.globalAlpha = g.alpha * ease((progress-g.born)*9 + .08);
      target.fillText(g.char, g.x, g.y);
    }
    target.globalAlpha = 1;
  }
  // Cache the completed glyph work. Motion then needs only a few image composites.
  function sprite(glyphs) {
    const pad = 13;
    const x = Math.floor(Math.min(...glyphs.map(g => g.x)) - pad);
    const y = Math.floor(Math.min(...glyphs.map(g => g.y)) - pad);
    const w = Math.ceil(Math.max(...glyphs.map(g => g.x)) - x + pad);
    const h = Math.ceil(Math.max(...glyphs.map(g => g.y)) - y + pad);
    const image = document.createElement('canvas');
    const density = 1.8;
    image.width = Math.ceil(w*density); image.height = Math.ceil(h*density);
    const pen = image.getContext('2d');
    pen.setTransform(density, 0, 0, density, -x*density, -y*density);
    drawGlyphs(pen, glyphs);
    return { image, x, y, w, h };
  }
  const paintSprite = (pen, image) => pen.drawImage(image.image, image.x, image.y, image.w, image.h);

  const palettes = {
    pink: ['#935365', '#bf7c90', '#e4a7b9', '#f5c9d1'],
    rose: ['#84465f', '#b8718c', '#dfa0b7', '#f0c1ce'],
    peach: ['#98665f', '#c98e81', '#e9bbaa', '#f7d6bd'],
    cream: ['#8f876d', '#bcb191', '#dfd1b0', '#f4e9ce']
  };
  const green = ['#315b4e', '#426c5a', '#58876c', '#86aa87'];
  const backPetal = curve(point(-36, -58), [
    [point(-35,-92), point(-15,-104), point(-4,-117)],
    [point(10,-101), point(34,-84), point(34,-55)],
    [point(36,-24), point(13,-6), point(0,0)],
    [point(-24,-10), point(-39,-31), point(-36,-58)]
  ]);
  const leftPetal = curve(point(0,0), [
    [point(-39,-5), point(-57,-45), point(-54,-100)],
    [point(-32,-93), point(-8,-76), point(7,-53)],
    [point(25,-28), point(12,-9), point(0,0)]
  ]);
  const rightPetal = curve(point(-1,0), [
    [point(39,-8), point(56,-44), point(53,-105)],
    [point(29,-94), point(9,-76), point(-8,-53)],
    [point(-24,-30), point(-15,-10), point(-1,0)]
  ]);
  const specs = [
    { x:187, y:305, scale:.88, angle:-.32, palette:'pink',  leaf:[113,390], delay:.12 },
    { x:268, y:223, scale:.86, angle:-.10, palette:'cream', leaf:[210,328], delay:.30 },
    { x:458, y:217, scale:.91, angle:.18,  palette:'rose',  leaf:[489,331], delay:.42 },
    { x:371, y:264, scale:1.12, angle:.05, palette:'pink',  leaf:[307,405], delay:.05 },
    { x:548, y:329, scale:.86, angle:.32,  palette:'cream', leaf:[615,420], delay:.22 },
    { x:270, y:414, scale:1.01, angle:-.25,palette:'rose',  leaf:[196,464], delay:.58 },
    { x:439, y:401, scale:1.05, angle:.20, palette:'peach', leaf:[522,474], delay:.72 }
  ];
  const flowers = specs.map((spec, index) => {
    const base = point(360 + (index-3)*5, 753 + Math.abs(index-3)*2);
    const c1 = point(356 + (index-3)*2, 659);
    const c2 = point(spec.x + (360-spec.x)*.22, spec.y+180);
    const tip = point(spec.x, spec.y);
    const stem = [];
    for (let i = 0; i <= 90; i++) stem.push(cubic(base, c1, c2, tip, i/90));
    let body = stroke(stem, index % 2 ? '#739679' : '#62886d', 12.1, .77);
    const leafBase = cubic(base, c1, c2, tip, .25);
    const leafTip = point(...spec.leaf);
    const direction = leafTip.x < leafBase.x ? -1 : 1;
    const leaf = curve(leafBase, [
      [point(leafBase.x+direction*53, leafBase.y-57), point(leafTip.x-direction*35,leafTip.y+57), leafTip],
      [point(leafTip.x+direction*10,leafTip.y+78), point(leafBase.x+direction*7,leafBase.y-46), leafBase]
    ]);
    body = raster(leaf, green, 'leaf', index).concat(body);
    // A pale midrib makes the long blades legible even on a small screen.
    const midrib = [];
    for (let i = 0; i <= 32; i++) midrib.push(cubic(leafBase,
      point(leafBase.x+direction*26,leafBase.y-52),
      point(leafTip.x-direction*12,leafTip.y+78), leafTip, i/32));
    body = body.concat(stroke(midrib, '#739979', 10.4, .50));
    const colors = palettes[spec.palette];
    const head = [
      ...raster(backPetal, colors, 'petal', 2.7),
      ...raster(leftPetal, colors, 'petal', .5),
      ...raster(rightPetal, colors, 'petal', -1.3)
    ];
    return { ...spec, base, body, head, bodyImage:sprite(body), headImage:sprite(head), phase:index*1.23 };
  });
  const dust = Array.from({length:29}, (_, i) => ({
    x: 80+random()*560, y:110+random()*630, phase:random()*Math.PI*2,
    speed:.14+random()*.17, size: i%6===0 ? 13 : 10,
    char:i%8===0 ? '+' : '.', color:i%3===0 ? '#bfa2b4' : '#a8baad'
  }));

  let elapsed = motion.matches ? 9 : .4;
  let paused = false;
  let raf = 0;
  let lastTime = null;
  let dimensions = { width: 720, height: 850, dpr: 1, scale: 1, ox: 0, oy: 0 };
  function render(time) {
    canvas.setAttribute('aria-busy', time < 4.1 ? 'true' : 'false');
    const {width, height, dpr, scale, ox, oy} = dimensions;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,width*dpr,height*dpr);
    ctx.setTransform(dpr*scale,0,0,dpr*scale,ox*dpr,oy*dpr);
    const still = motion.matches;
    for (const d of dust) {
      const drift = still ? 0 : Math.sin(time*d.speed+d.phase);
      ctx.globalAlpha = .10 + .14*(.5+.5*(still ? .5 : Math.sin(time*.65+d.phase)));
      ctx.fillStyle = d.color;
      ctx.font = `${d.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(d.char, d.x+drift*4, d.y+(still ? 0 : Math.sin(time*.2+d.phase)*6));
    }
    ctx.globalAlpha = 1;
    for (const flower of flowers) {
      const progress = clamp((time-flower.delay)/3.3);
      const opening = ease((progress-.55)/.45);
      const sway = still ? 0 : Math.sin(time*.65+flower.phase)*.006;
      ctx.save();
      ctx.translate(flower.base.x, flower.base.y);
      ctx.rotate(sway);
      ctx.translate(-flower.base.x,-flower.base.y);
      if (progress >= 1) paintSprite(ctx, flower.bodyImage);
      else drawGlyphs(ctx, flower.body, progress);
      if (opening > 0) {
        ctx.translate(flower.x, flower.y);
        ctx.rotate(flower.angle);
        ctx.scale(flower.scale*(.42+.58*opening), flower.scale*(.77+.23*opening));
        ctx.globalAlpha = opening;
        paintSprite(ctx, flower.headImage);
      }
      ctx.restore();
    }
    ctx.globalAlpha = ease((time-2.3)/1.1)*.69;
    ctx.textAlign='center';
    ctx.font=`13px ${FONT}`;
    ctx.fillStyle='#b991a3';
    // Just a little thread around the stems, rather than an elaborate bow.
    ctx.fillText('~ - - - ~', 357, 686);
    ctx.globalAlpha=1;
  }
  function schedule() {
    if (!raf && !paused && !document.hidden && !motion.matches) raf=requestAnimationFrame(frame);
  }
  function frame(timestamp) {
    raf=0;
    if (paused || document.hidden || motion.matches) { lastTime=null; return; }
    // Grow in real seconds even when a device throttles frames. Visibility and
    // pause handlers reset lastTime, so returning to the tab never adds idle time.
    if (lastTime !== null) elapsed+=Math.max(0,(timestamp-lastTime)/1000);
    lastTime=timestamp;
    render(elapsed);
    schedule();
  }
  function stopFrame() {
    if (raf) cancelAnimationFrame(raf);
    raf=0; lastTime=null;
  }
  function stateEvent() {
    window.dispatchEvent(new CustomEvent('bouquet-statechange', {
      detail:{paused, reducedMotion:motion.matches, complete:elapsed>=4.1}
    }));
  }
  function setPaused(value) {
    paused=Boolean(value);
    stopFrame();
    if (!paused) schedule();
    stateEvent();
  }
  function replay() {
    elapsed=motion.matches ? 9 : .4;
    paused=false;
    stopFrame(); render(elapsed); schedule(); stateEvent();
  }
  function resize() {
    const box=canvas.getBoundingClientRect();
    if (box.width<=0 || box.height<=0) return;
    const dpr=Math.min(window.devicePixelRatio || 1,2);
    const scale=Math.min(box.width/WIDTH,box.height/HEIGHT);
    dimensions={width:box.width,height:box.height,dpr,scale,
      ox:(box.width-WIDTH*scale)/2,oy:(box.height-HEIGHT*scale)/2};
    canvas.width=Math.round(box.width*dpr);
    canvas.height=Math.round(box.height*dpr);
    render(elapsed);
  }
  window.izaBouquet=Object.freeze({
    replay, pause:()=>setPaused(true), resume:()=>setPaused(false),
    setPaused, isPaused:()=>paused
  });
  document.addEventListener('visibilitychange',()=>{
    stopFrame();
    if (!document.hidden) schedule();
  });
  const motionChange=()=>{
    stopFrame();
    if (motion.matches) elapsed=9;
    render(elapsed); schedule(); stateEvent();
  };
  if (motion.addEventListener) motion.addEventListener('change',motionChange);
  else motion.addListener(motionChange);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize,{passive:true});
  resize();
  render(elapsed);
  schedule();
  window.dispatchEvent(new CustomEvent('bouquet-ready'));
})();
