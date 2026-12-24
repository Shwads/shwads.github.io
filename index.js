'use strict';
 
/* =====================================================================
   1. THE POEM
   Stored exactly as written. An asterisk becomes a small superscript,
   and straight quotes are shown as curly ones when the page renders.
   ===================================================================== */
 
const POEM = {
  stanzas: [
    [
      "If Santa's red clothes were blushing pink skin",
      "And his bushy white beard a cheeky, sly grin.",
      "The reindeer his sleigh pull an array of cat gangs.",
      "And his curly white hair a set of short edgy bangs.",
      "If his 'ho ho ho' were a giggle and a short little 'hm!'",
      "His cheeks round and delicious, four sweet sugar buns.",
      "Elves in a factory? HA! They're communists now!",
      "They own their own labour. Work with a smile on the brow.",
      "If santa instead of a big old white man.",
      "Were a beautiful lady, her skin a cool tan.",
      "No wife Mrs Claus in which to delight.",
      "Just a crosseyed old frog, with poems to write",
    ],
    [
      "Why you'd fit the bill* just a treat.",
      "You see it's all in the gifts.",
    ],
    [
      "Your presence's the presents you bring to the world.",
      "come down my chimney Santa baby and let's be in from the cold.",
    ],
  ],
  footnote: "* In the interests of using more British slang I've used 'fit the bill' it's used to express when someone or something 'matches a description or need'",
};
 
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
 
 
/* =====================================================================
   2. RENDERING THE POEM
   ===================================================================== */
 
function curly(text) {
  return text
    .replace(/(^|[\s(“])'/g, '$1\u2018') // opening quote
    .replace(/'/g, '\u2019');             // apostrophes and closing quotes
}
 
// textContent only, so nothing in the poem can ever be treated as HTML
function fillText(el, text) {
  curly(text).split('*').forEach((part, i) => {
    if (i > 0) {
      const sup = document.createElement('sup');
      sup.textContent = '*';
      el.appendChild(sup);
    }
    if (part) el.appendChild(document.createTextNode(part));
  });
}
 
function renderPoem() {
  const body = document.getElementById('poem-body');
  let i = 0;
 
  for (const stanza of POEM.stanzas) {
    const block = document.createElement('div');
    block.className = 'stanza';
    for (const text of stanza) {
      const line = document.createElement('span');
      line.className = 'line';
      line.style.setProperty('--i', i++);
      fillText(line, text);
      block.appendChild(line);
    }
    body.appendChild(block);
  }
 
  const note = document.createElement('p');
  note.className = 'footnote';
  note.style.setProperty('--i', i++);
  fillText(note, POEM.footnote);
  body.appendChild(note);
 
  document.getElementById('rewrap').style.setProperty('--i', i + 1);
}
 
 
/* =====================================================================
   3. FAIRY LIGHTS — a garland of swags across the top, rebuilt to fit
   the screen width
   ===================================================================== */
 
const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent.appendChild(node);
  return node;
}
 
function buildLights() {
  const svg = document.getElementById('lights');
  const w = document.documentElement.clientWidth;
  const top = 4;
  const sag = 20;
  const swags = Math.max(2, Math.round(w / 230));
  const sw = w / swags;
  const colors = ['#E9B949', '#E2475E', '#5FBF7F', '#F7F3E8', '#8EC5E8'];
 
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${w} 64`);
 
  let d = `M0,${top}`;
  for (let k = 0; k < swags; k++) d += ` Q${k * sw + sw / 2},${top + sag * 2} ${(k + 1) * sw},${top}`;
  svgEl('path', { d, fill: 'none', stroke: '#0A2119', 'stroke-width': 2 }, svg);
 
  let n = 0;
  for (let k = 0; k < swags; k++) {
    for (let j = 0; j < 4; j++) {
      const t = (j + 0.5) / 4;
      const x = k * sw + sw * t;                       // x is linear along a symmetric quadratic
      const y = top + 2 * (1 - t) * t * (sag * 2);
      const color = colors[n++ % colors.length];
      const g = svgEl('g', { class: 'bulb', transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }, svg);
      g.style.setProperty('--c', color);
      g.style.setProperty('--d', `${rand(0, 2).toFixed(2)}s`);
      g.style.setProperty('--t', `${rand(1.1, 2.2).toFixed(2)}s`);
      svgEl('rect', { x: -2.5, y: -1, width: 5, height: 5, rx: 1, fill: '#0A2119' }, g);
      svgEl('ellipse', { class: 'glass', cx: 0, cy: 9, rx: 4.2, ry: 6.5, fill: color }, g);
    }
  }
}
 
 
/* =====================================================================
   4. SNOW — falling flakes that pile up on things
   Each surface (banner, present lid, poem card, bottom of the screen)
   keeps a row of column heights. A flake that crosses a surface's top
   edge adds a little bump of snow there; neighbouring columns then
   slump into each other so the pile stays soft and rounded.
   ===================================================================== */
 
const Snow = (() => {
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  const COL = 3;                                  // px between height columns
  const KERNEL = [-3, -2, -1, 0, 1, 2, 3].map((k) => Math.exp(-(k * k) / 4.5));
  const KSUM = KERNEL.reduce((a, b) => a + b, 0);
  const SPARK_COLORS = ['#E9B949', '#F2C95E', '#E2475E', '#FBFAF6', '#5FBF7F'];
 
  const surfaces = [];
  const ground = { el: null, base: 6, max: 24, taper: 0, inset: 0, cols: null, live: true };
  let W = 0;
  let H = 0;
  let flakes = [];   // the steady snowfall, recycled forever
  let loose = [];    // snow knocked off something, removed when it lands
  let sparks = [];
  let snowing = true;
  let last = performance.now();
  let clock = 0;
 
  function newFlake(anywhere) {
    const r = 0.8 + Math.pow(Math.random(), 2.2) * 2.7; // mostly small, a few big ones
    return {
      x: rand(0, W),
      y: anywhere ? rand(-H * 0.2, H) : rand(-30, -4),
      r,
      vy: 0.35 + r * 0.33,
      phase: rand(0, Math.PI * 2),
      sway: rand(0.25, 0.9),
      alpha: rand(0.5, 0.95),
      sticks: Math.random() < 0.7, // the rest are "further away" and only reach the ground
    };
  }
 
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ground.max = W < 600 ? 16 : 24;
 
    if (!snowing) return;
    const target = Math.round(Math.min(220, Math.max(70, (W * H) / 8000)));
    while (flakes.length < target) flakes.push(newFlake(true));
    flakes.length = target;
  }
 
  function resample(cols, n) {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = (i * (cols.length - 1)) / Math.max(1, n - 1);
      const a = Math.floor(p);
      const b = Math.min(cols.length - 1, a + 1);
      out[i] = cols[a] + (cols[b] - cols[a]) * (p - a);
    }
    return out;
  }
 
  function addSurface(el, { inset = 0, max = 12, base = 3, taper = 14 } = {}) {
    const s = { el, inset, max, base, taper, cols: null, live: false, paused: false };
    surfaces.push(s);
    return s;
  }
 
  // Work out where a surface is on screen this frame
  function place(s) {
    let left, top, width;
    if (s.el) {
      if (s.paused) { s.live = false; return; }
      const r = s.el.getBoundingClientRect();
      if (r.width < 8 || r.bottom < -40 || r.top > H + 40) { s.live = false; return; }
      left = r.left + s.inset;
      top = r.top;
      width = r.width - s.inset * 2;
    } else {
      left = 0; top = H; width = W;
    }
    const n = Math.max(3, Math.ceil(width / COL) + 1);
    if (!s.cols) {
      s.cols = new Float32Array(n);
      for (let i = 0; i < n; i++) s.cols[i] = s.base * rand(0.6, 1);
    } else if (s.cols.length !== n) {
      s.cols = resample(s.cols, n); // element resized: stretch the pile to fit
    }
    s.left = left;
    s.top = top;
    s.width = width;
    s.step = width / (n - 1);
    s.live = true;
  }
 
  function indexAt(s, x) {
    return Math.max(0, Math.min(s.cols.length - 1, Math.round((x - s.left) / s.step)));
  }
 
  // Ends of a pile curve down to nothing, like snow rounding off an edge
  function heightAt(s, i) {
    let h = s.cols[i];
    if (s.taper) {
      const d = Math.min(i, s.cols.length - 1 - i) * s.step;
      if (d < s.taper) h *= Math.sin((d / s.taper) * Math.PI / 2);
    }
    return h;
  }
 
  function deposit(s, x, amount) {
    const c = indexAt(s, x);
    for (let k = -3; k <= 3; k++) {
      const i = c + k;
      if (i < 0 || i >= s.cols.length) continue;
      s.cols[i] = Math.min(s.max, s.cols[i] + (amount * KERNEL[k + 3]) / KSUM * 3);
    }
  }
 
  // Steep steps slump into their neighbours
  function settle(s) {
    const c = s.cols;
    for (let i = 0; i < c.length - 1; i++) {
      const d = c[i] - c[i + 1];
      if (Math.abs(d) > 1.4) {
        const m = (d - Math.sign(d) * 1.4) * 0.25;
        c[i] -= m;
        c[i + 1] += m;
      }
    }
  }
 
  function land(f, prevY) {
    if (f.sticks) {
      for (const s of surfaces) {
        if (!s.live || f.x < s.left || f.x > s.left + s.width) continue;
        const sy = s.top - heightAt(s, indexAt(s, f.x));
        if (prevY <= sy && f.y >= sy) {
          deposit(s, f.x, f.r * f.r * 0.7);
          return true;
        }
      }
    }
    if (f.y >= H - heightAt(ground, indexAt(ground, f.x))) {
      deposit(ground, f.x, f.r * f.r * 0.35);
      return true;
    }
    return false;
  }
 
  function update(dt) {
    clock += dt * 16.67;
    const wind = Math.sin(clock * 0.00023) * 0.35 + Math.sin(clock * 0.0009 + 1.3) * 0.18;
 
    for (const f of flakes) {
      const prevY = f.y;
      f.phase += 0.018 * dt;
      f.x += (wind * (0.6 + f.r * 0.25) + Math.sin(f.phase) * f.sway * 0.45) * dt;
      f.y += f.vy * dt;
      if (f.x < -10) f.x += W + 20;
      else if (f.x > W + 10) f.x -= W + 20;
      if (land(f, prevY)) Object.assign(f, newFlake(false));
    }
 
    loose = loose.filter((f) => {
      const prevY = f.y;
      f.vy = Math.min(f.vy + 0.13 * dt, 2.2);
      f.vx *= 0.97;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      return !(f.vy > 0 && land(f, prevY)) && f.y < H + 20;
    });
 
    sparks = sparks.filter((p) => {
      p.vy += 0.12 * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.life -= p.decay * dt;
      return p.life > 0 && p.y < H + 20;
    });
 
    for (const s of surfaces) if (s.live) settle(s);
    settle(ground);
  }
 
  function drawPile(s) {
    const n = s.cols.length;
    const base = s.el ? s.top + 1.5 : H + 10;
    const grad = ctx.createLinearGradient(0, s.top - s.max, 0, s.top + 2);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#DCE8EC');
    ctx.fillStyle = grad;
 
    ctx.beginPath();
    ctx.moveTo(s.left, base);
    let px = s.left;
    let py = s.top - heightAt(s, 0);
    ctx.lineTo(px, py);
    for (let i = 1; i < n; i++) {
      const x = s.left + i * s.step;
      const y = s.top - heightAt(s, i);
      ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x;
      py = y;
    }
    ctx.lineTo(px, py);
    ctx.lineTo(s.left + s.width, base);
    ctx.closePath();
    ctx.fill();
  }
 
  function drawStar(p) {
    const s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s : s * 0.38;
      const a = (i * Math.PI) / 4;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
 
  function draw() {
    ctx.clearRect(0, 0, W, H);
 
    ctx.fillStyle = '#FFFFFF';
    for (const f of flakes) {
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of loose) {
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
 
    ctx.save();
    ctx.shadowColor = 'rgba(6, 24, 18, 0.35)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    for (const s of surfaces) if (s.live) drawPile(s);
    drawPile(ground);
    ctx.restore();
 
    for (const p of sparks) drawStar(p);
  }
 
  function frame(now) {
    const dt = Math.min(3, (now - last) / 16.667) || 1;
    last = now;
    for (const s of surfaces) place(s);
    place(ground);
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
 
  // Knock a pile loose so it tumbles off as real flakes
  function shakeOff(s) {
    if (s.live && s.cols) {
      for (let i = 0; i < s.cols.length; i += 2) {
        const h = heightAt(s, i);
        const count = Math.min(3, Math.floor(h / 2.5));
        for (let c = 0; c < count; c++) {
          loose.push({
            x: s.left + i * s.step + rand(-1, 1),
            y: s.top - rand(0, h),
            r: rand(0.9, 2.4),
            vx: rand(-2.4, 2.4),
            vy: rand(-3.4, -0.6),
            alpha: rand(0.7, 1),
            sticks: false,
          });
        }
      }
    }
    if (s.cols) s.cols.fill(0);
    s.paused = true;
  }
 
  // Start a surface again with a light dusting
  function reset(s, base = 2) {
    s.cols = null;
    s.base = base;
    s.paused = false;
  }
 
  function burst(x, y, count = 70) {
    if (reduceMotion) return;
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      const speed = rand(2.5, 7.5);
      sparks.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 1,
        size: rand(3, 6.5),
        color: pick(SPARK_COLORS),
        rot: rand(0, Math.PI * 2),
        spin: rand(-0.2, 0.2),
        life: 1,
        decay: rand(0.011, 0.02),
      });
    }
  }
 
  function start({ falling }) {
    snowing = falling;
    if (!falling) ground.base = 10;
    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);
  }
 
  return { addSurface, shakeOff, reset, burst, start };
})();
 
 
/* =====================================================================
   5. OPENING THE PRESENT
   ===================================================================== */
 
const stage    = document.getElementById('stage');
const present  = document.getElementById('present');
const hint     = document.getElementById('hint');
const poem     = document.getElementById('poem');
const rewrapBtn = document.getElementById('rewrap');
const lidTop   = document.getElementById('lid-top');
 
let lidSnow = null;
let busy = false;
 
function later(ms, fn) {
  setTimeout(fn, reduceMotion ? 0 : ms);
}
 
function openPresent() {
  if (busy) return;
  busy = true;
  present.setAttribute('aria-expanded', 'true');
  stage.classList.add('is-opening');                     // a little jiggle
 
  later(350, () => {
    Snow.shakeOff(lidSnow);                              // snow tumbles off the lid
    const r = lidTop.getBoundingClientRect();
    Snow.burst(r.left + r.width / 2, r.top + 10, 80);    // sparkles from inside
    stage.classList.add('lid-off');                      // lid flies away
  });
 
  later(950, () => stage.classList.add('box-gone'));
 
  later(1350, () => {
    present.parentElement.hidden = true;
    hint.hidden = true;
    poem.hidden = false;
    poem.classList.remove('is-shown');
    void poem.offsetWidth;                               // restart the reveal
    poem.classList.add('is-shown');
    poem.focus({ preventScroll: true });
    poem.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    busy = false;
  });
}
 
function rewrap() {
  if (busy) return;
  poem.hidden = true;
  poem.classList.remove('is-shown');
  present.parentElement.hidden = false;
  hint.hidden = false;
  present.setAttribute('aria-expanded', 'false');
  Snow.reset(lidSnow, 2);
 
  // Removing these plays the lid and box transitions in reverse
  requestAnimationFrame(() => {
    stage.classList.remove('is-opening', 'lid-off', 'box-gone');
  });
 
  present.focus({ preventScroll: true });
  present.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
}
 
present.addEventListener('click', openPresent);
rewrapBtn.addEventListener('click', rewrap);
 
 
/* =====================================================================
   6. BOOT
   ===================================================================== */
 
renderPoem();
buildLights();
 
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildLights, 150);
});
 
const deep = reduceMotion ? 2.2 : 1; // without falling snow, start with fuller piles
Snow.addSurface(document.getElementById('banner'), { inset: 2, max: 13, base: 4 * deep });
lidSnow = Snow.addSurface(lidTop, { inset: 3, max: 9, base: 4 * deep, taper: 10 });
Snow.addSurface(poem, { inset: 8, max: 12, base: 3 * deep });
Snow.start({ falling: !reduceMotion });
 
// Lets index.html confirm this file actually loaded
window.GAME_READY = true;
 
