// Santa Pop-In content script: Snow that settles on top of page cards, and the elves who sweep it off.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// Flakes from a cloud can land on the top edge of a card (a box with a shadow,
// rounded corners, or a border) and pile up there instead of reaching the
// ground. The caps ride along when the page scrolls. Clicking one, or the
// cloud leaving, sends a little elf or two to pop up and sweep it away.
const Ledges = (() => {
  const COL = 3; // px per height column
  const MAX = 14; // cards watched at once
  const CAP = 90; // safety ceiling only; the real limit is the slope snow can hold
  const SLOPE = 1.9; // px of rise per column (~32 degrees, snow's angle of repose)
  const LIP = 1.5; // snow right at a card edge slides off
  const ELF_RATIO = 227 / 200; // elf sprite width / height
  const CLOUD_GAP = 25; // a pile stops growing this far below the cloud, then spills over the card's edges
  const CORNER_MIN = 14; // px kept bare at each end of the top, even when no rounding is detected
  const CORNER_MAX = 40; // px; a bigger "radius" is a pill or circle child, not the card's corner
  // Three different elves at most on the page; one that finishes can go on to another snowy card.
  const ELVES = [
    { kid: "elf-boy", speed: 1, beat: 0.56, size: 1 },
    { kid: "elf-girl", speed: 0.82, beat: 0.64, size: 0.94 },
    { kid: "elf-red", speed: 1.2, beat: 0.5, size: 1.05 },
  ];
  let list = []; // { el, h, rect, hit, sweeping }
  let lastScan = 0;
  let sweeps = 0;
  let queue = []; // cards waiting for an elf
  const free = new Set([0, 1, 2]); // elves not out right now
  let nextStart = 0; // elves pop out 1-2 s apart
  let pumpT = null;
  let gen = 0;
  let scrollQueued = false;

  const on = () => settings.santaActs.cardSnow !== false;

  function cardRect(e) {
    if (e === document.body || e === document.documentElement || e === host) return null;
    const r = e.getBoundingClientRect();
    const W = window.innerWidth, H = window.innerHeight;
    if (r.width < 140 || r.width > W - 8 || r.height < 48 || r.height > H * 0.95) return null;
    if (r.top < 40 || r.top > H - 60 || r.right < 0 || r.left > W) return null;
    const cs = getComputedStyle(e);
    if (cs.visibility === "hidden" || Number(cs.opacity) < 0.5 || cs.position === "fixed") return null;
    if (e.tagName === "IMG") return r.width >= 160 ? r : null;
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    const shadow = cs.boxShadow && cs.boxShadow !== "none";
    const border = (parseFloat(cs.borderTopWidth) || 0) > 0 && cs.borderTopStyle !== "none";
    const bg = cs.backgroundColor && !/^transparent$|rgba\([^)]*,\s*0\)$/.test(cs.backgroundColor);
    return shadow || (radius >= 4 && (bg || border)) || (border && bg) ? r : null;
  }

  // Look for cards by sampling the visible page on a coarse grid.
  function scan() {
    const W = window.innerWidth, H = window.innerHeight;
    const seen = new Set(list.map((l) => l.el));
    for (let y = 70; y < H - 60 && list.length < MAX; y += 70) {
      for (let x = 30; x < W - 30 && list.length < MAX; x += 70) {
        let e = document.elementFromPoint(x, y);
        for (let k = 0; e && k < 8; k++, e = e.parentElement) {
          if (e === host || seen.has(e)) break;
          if (cardRect(e)) {
            seen.add(e);
            list.push({ el: e, h: null, rect: null, hit: null, sweeping: false });
            break;
          }
        }
      }
    }
  }

  // Translations on the card and a few ancestors, and the card's own scale. While there is
  // snow, a hover that grows the card is measured at the size the snow landed on, so the
  // heap keeps its shape instead of being stretched and shifted a little on every hover.
  function xform(e) {
    const out = { tx: 0, ty: 0, sx: 1, sy: 1, ox: 0, oy: 0 };
    if (typeof DOMMatrixReadOnly === "undefined") return out;
    for (let k = 0, n = e; n && k < 4 && n !== document.body; k++, n = n.parentElement) {
      const cs = getComputedStyle(n);
      const t = cs.transform;
      if (!t || t === "none") continue;
      let m;
      try { m = new DOMMatrixReadOnly(t); } catch (_) { continue; }
      if (Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3 || m.a <= 0 || m.d <= 0) continue;
      out.tx += m.e;
      out.ty += m.f;
      if (k === 0) {
        out.sx = m.a;
        out.sy = m.d;
        const o = String(cs.transformOrigin || "").split(" ").map(parseFloat);
        out.ox = o[0] || 0;
        out.oy = o[1] || 0;
      }
    }
    return out;
  }
  function steadyRect(l, r) {
    const cur = xform(l.el);
    if (!l.base || !snowy(l)) {
      l.base = cur;
      return r;
    }
    const b = l.base;
    if (cur.tx === b.tx && cur.ty === b.ty && cur.sx === b.sx && cur.sy === b.sy) return r;
    // Undo the current transform, then put back the one the snow landed under.
    const L0 = r.left - cur.ox * (1 - cur.sx) - cur.tx, T0 = r.top - cur.oy * (1 - cur.sy) - cur.ty;
    const w = (r.width / cur.sx) * b.sx, h = (r.height / cur.sy) * b.sy;
    // Keep the size it had (so the heap never gets resampled and drifts), but ride along
    // when the card lifts, so the snow stays sitting on its top.
    const left = L0 + b.ox * (1 - b.sx) + cur.tx, top = T0 + b.oy * (1 - b.sy) + cur.ty;
    return { left, top, width: w, height: h, right: left + w, bottom: top + h };
  }

  function measure(l) {
    if (!l.el.isConnected) return (l.rect = null);
    const r = steadyRect(l, l.el.getBoundingClientRect());
    const n = Math.ceil(r.width / COL) + 1;
    if (!l.h) l.h = new Float32Array(n);
    else if (l.h.length !== n) {
      const old = l.h, next = new Float32Array(n);
      for (let i = 0; i < n; i++) next[i] = old[Math.floor((i / n) * old.length)];
      l.h = next;
    }
    // Snow only sits on the flat part of the top, not on rounded corners.
    // The rounding can sit on the card or on a child flush with its top corner, so take the
    // largest radius found there, plus one column of margin.
    // Corners are only re-checked now and then (and whenever there's no snow yet).
    const now = performance.now();
    if (l.padL == null || !snowy(l) || now - (l.padAt || 0) > 1500) {
      l.padAt = now;
      let rl = 0, rr = 0;
      const px = (v, w, h) => {
        const n = String(v).endsWith("%") ? (parseFloat(v) / 100) * w : parseFloat(v);
        return Math.min(n || 0, CORNER_MAX, w / 2, h / 2);
      };
      const raw = l.el.getBoundingClientRect();
      // The card itself, its children and grandchildren: whichever is flush with a top corner.
      const look = [l.el];
      for (const c of [...l.el.children].slice(0, 8)) {
        look.push(c);
        for (const g of [...c.children].slice(0, 4)) look.push(g);
      }
      for (const e of look) {
        const b = e === l.el ? raw : e.getBoundingClientRect();
        if (b.width < 24 || Math.abs(b.top - raw.top) > 4) continue;
        const cs = getComputedStyle(e);
        if (Math.abs(b.left - raw.left) <= 4) rl = Math.max(rl, px(cs.borderTopLeftRadius, b.width, b.height));
        if (Math.abs(b.right - raw.right) <= 4) rr = Math.max(rr, px(cs.borderTopRightRadius, b.width, b.height));
      }
      l.padL = Math.ceil(Math.max(rl + COL, CORNER_MIN) / COL);
      l.padR = Math.ceil(Math.max(rr + COL, CORNER_MIN) / COL);
    }
    l.rect = r;
    return r;
  }

  const snowy = (l) => l.h && l.h.some((v) => v > 0.4);
  const any = () => list.some(snowy);
  const busy = () => sweeps > 0;

  // Called every snow frame: keep card positions fresh, look for new cards while it snows.
  function frame(snowing) {
    if (!on()) return;
    const now = performance.now();
    if (snowing && now - lastScan > 900) {
      lastScan = now;
      scan();
    }
    list = list.filter((l) => l.el.isConnected || snowy(l));
    list.forEach(measure);
  }

  // Natural pile: no flat lid. Snow heaps up until a side gets steeper than it can
  // hold, then slides to the neighbours (and off the card's edges).
  function capAt(l, i) {
    const n = l.h.length;
    const fromEnd = Math.min(i - (l.padL || 0), n - 1 - (l.padR || 0) - i);
    if (fromEnd < 0) return 0;
    return Math.min(CAP, LIP + fromEnd * SLOPE);
  }
  function settle(l, i) {
    const h = l.h, n = h.length;
    const a = Math.max(0, i - 40), b = Math.min(n - 1, i + 40);
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let j = a; j < b; j++) {
        const d = h[j] - h[j + 1];
        if (Math.abs(d) > SLOPE) {
          const m = (Math.abs(d) - SLOPE) / 2;
          if (d > 0) { h[j] -= m; h[j + 1] += m; } else { h[j] += m; h[j + 1] -= m; }
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (let j = a; j <= b; j++) h[j] = Math.min(h[j], capAt(l, j));
  }

  function catchFlake(f, prevY) {
    if (!on()) return false;
    for (const l of list) {
      const r = l.rect;
      if (!r || l.sweeping) continue;
      if (f.x < r.left || f.x > r.right) continue;
      const x0 = r.left + (l.padL || 0) * COL, x1 = r.right - (l.padR || 0) * COL;
      const i = Math.floor((f.x - r.left) / COL);
      const top = r.top - l.h[i];
      if (prevY < top && f.y >= top) {
        // A rounded corner holds no snow, and a heap that has grown to within 50 px of the
        // cloud stops growing: either way the flake slides off the card's nearer side.
        // Only the hill right under the flake counts, not some other heap on the card.
        const room = f.sy != null ? r.top - f.sy - CLOUD_GAP : Infinity;
        let peak = 0;
        for (let j = Math.max(0, i - 6); j <= Math.min(l.h.length - 1, i + 6); j++) peak = Math.max(peak, l.h[j]);
        if (f.x < x0 + 1 || f.x > x1 - 1 || peak + f.r >= room) {
          const left = f.x - r.left < r.right - f.x;
          f.x = left ? r.left - 4 - Math.random() * 8 : r.right + 4 + Math.random() * 8;
          f.y = Math.max(f.y, r.top - 2);
          f.sway = Math.min(f.sway || 0, 6);
          return false;
        }
        const spread = [0.3, 0.7, 1, 0.7, 0.3];
        for (let k = -2; k <= 2; k++) {
          const j = i + k;
          if (j < 0 || j >= l.h.length) continue;
          l.h[j] = l.h[j] + f.r * 0.55 * spread[k + 2];
        }
        settle(l, i);
        return true;
      }
    }
    return false;
  }

  function draw(ctx) {
    const H = window.innerHeight;
    for (const l of list) {
      const r = l.rect;
      if (!r || !snowy(l) || r.bottom < 0 || r.top > H + CAP) {
        if (l.hit) l.hit.style.display = "none";
        continue;
      }
      // Draw only where snow has actually built up, so nothing outlines the bare card.
      // Under 2 px it reads as a line on the card's edge, so thin dustings stay invisible.
      const MIN = 2;
      const lo = l.padL || 0, hi = l.h.length - 1 - (l.padR || 0);
      const xAt = (i) => Math.min(r.right, r.left + Math.max(lo, Math.min(hi, i)) * COL);
      const fillPath = new Path2D(), rim = new Path2D();
      let peak = 0;
      for (let i = 0; i < l.h.length; i++) {
        if (l.h[i] <= MIN) continue;
        let j = i;
        while (j + 1 < l.h.length && l.h[j + 1] > MIN) j++;
        const a = Math.max(lo, i - 1), b = Math.min(hi, j + 1);
        fillPath.moveTo(xAt(a), r.top + 0.5);
        rim.moveTo(xAt(i), r.top - l.h[i]);
        for (let k = i; k <= j; k++) {
          fillPath.lineTo(xAt(k), r.top - l.h[k]);
          rim.lineTo(xAt(k), r.top - l.h[k]);
          peak = Math.max(peak, l.h[k]);
        }
        fillPath.lineTo(xAt(b), r.top + 0.5);
        fillPath.closePath();
        i = j;
      }
      if (peak <= MIN) {
        if (l.hit) l.hit.style.display = "none";
        continue;
      }
      const grad = ctx.createLinearGradient(0, r.top - peak, 0, r.top + 1);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#e3ebf6");
      ctx.fillStyle = grad;
      ctx.save();
      // Nothing (not even the soft shadow) may spill onto the card's face or its corners.
      const clip = new Path2D();
      clip.rect(xAt(lo) - 1, r.top - CAP - 20, xAt(hi) - xAt(lo) + 2, CAP + 20 + 0.5);
      ctx.clip(clip);
      ctx.shadowColor = "rgba(70,100,150,.45)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = -1;
      ctx.fill(fillPath);
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = `rgba(110,140,185,${Math.min(0.6, (peak - MIN) / 10).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.stroke(rim);
      ctx.restore();
      placeHit(l, r, peak);
    }
  }

  // A thin clickable strip over the cap, just the snow, so the card itself stays usable.
  function placeHit(l, r, peak) {
    if (!layer || !layer.isConnected) return;
    if (!l.hit) {
      l.hit = el("div", {
        className: "ledgehit",
        title: settings.santaActs.elves ? "Click and the elves will sweep it off" : "Click to clear the snow",
      });
      l.hit.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        sweep(l);
      });
    }
    const hgt = Math.max(6, peak + 3);
    Object.assign(l.hit.style, {
      display: l.sweeping ? "none" : "block",
      left: r.left + "px",
      width: r.width + "px",
      top: r.top - hgt + 1 + "px",
      height: hgt + "px",
    });
  }

  function onScroll() {
    if (scrollQueued || !any()) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      list.forEach(measure);
      Snow.redraw();
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });

  function burst(x, y, n = 7) {
    for (let k = 0; k < n; k++) sparkle(x + rand(-14, 14), y + rand(-18, 6), true);
  }

  // Without elves the cap just melts away.
  function melt(l) {
    l.sweeping = true;
    const g = gen;
    const step = () => {
      if (g !== gen || !l.h) return;
      let left = 0;
      for (let i = 0; i < l.h.length; i++) {
        l.h[i] = Math.max(0, l.h[i] - 0.3 - l.h[i] * 0.05);
        left += l.h[i];
      }
      Snow.redraw();
      if (left > 0) setTimeout(step, 40);
      else l.sweeping = false;
    };
    step();
  }

  // Ask for an elf to sweep this card. At most three elves are out at once, each one
  // different; they pop out 1-2 s apart, and one that's done takes the next snowy card.
  function sweep(l) {
    if (l.sweeping || !snowy(l)) return;
    if (!settings.santaActs.elves) return melt(l);
    if (!queue.includes(l)) queue.push(l);
    pump();
  }
  function pump() {
    if (pumpT) return;
    queue = queue.filter((l) => !l.sweeping && snowy(l) && l.el.isConnected);
    if (!queue.length || !free.size) return;
    const wait = Math.max(0, nextStart - performance.now());
    if (wait > 0) {
      pumpT = setTimeout(() => { pumpT = null; pump(); }, wait);
      return;
    }
    const l = queue.shift();
    const ids = [...free];
    const id = ids[Math.floor(Math.random() * ids.length)];
    nextStart = performance.now() + 1000 + Math.random() * 1000;
    runElf(l, id);
    if (queue.length) pump();
  }
  async function runElf(l, id) {
    const r = measure(l);
    if (!r) return;
    free.delete(id);
    l.sweeping = true;
    sweeps++;
    Snow.wake();
    const g = gen;
    // One elf per card surface, sweeping the whole top in the direction it faces.
    const dir = Math.random() < 0.5 ? 1 : -1;
    try {
      await elfSweep(l, dir > 0 ? 0 : r.width, dir > 0 ? r.width : 0, dir, ELVES[id], g);
    } finally {
      if (l.h) l.h.fill(0);
      l.sweeping = false;
      sweeps = Math.max(0, sweeps - 1);
      Snow.redraw();
      if (g === gen) {
        free.add(id);
        pump();
      }
    }
  }

  // After a storm: every snowy card goes in the queue, in random order.
  function sweepAll() {
    list.filter(snowy).sort(() => Math.random() - 0.5).forEach(sweep);
  }

  // One elf: sparkle, pop up from behind the card's top edge, sweep a stretch, sparkle away.
  async function elfSweep(l, x0, x1, dir, who, g) {
    if (g !== gen || !l.rect) return;
    const hgt = Math.round(92 * sizeScale() * who.size);
    const wid = Math.round(hgt * ELF_RATIO);
    // The broom tip sits near the sprite's right edge when facing right.
    const tip = wid * 0.46;
    const box = el("div", { className: "elfbox", style: `width:${wid}px;height:${hgt}px;` });
    const elf = el("div", { className: "elf", style: `width:${wid}px;` }, box);
    // Facing is on its own wrapper so the pop-up and stride animations can't undo the flip.
    const beat = (who.beat * (0.92 + Math.random() * 0.16)).toFixed(2);
    const face = el("div", {
      className: "elf-face",
      style: `${dir < 0 ? "transform:scaleX(-1);" : ""}--beat:${beat}s;`,
    }, elf);
    const kid = who.kid;
    for (const [part, cls] of [["leg", "leg far"], ["leg", "leg"], ["body", "body"], ["arms", "arms"]]) {
      el("img", { src: url(`images/${kid}-${part}.webp`), alt: "", className: cls }, face);
    }
    // Start a little in from the edge, where there's snow to come up out of.
    let x = x0 + dir * wid * 0.4;
    // Columns under the elf's feet (the back half of the sprite, behind the broom).
    const feet = () => {
      const a = Math.floor((dir > 0 ? x - wid * 0.5 : x) / COL), b = Math.ceil((dir > 0 ? x : x + wid * 0.5) / COL);
      return [Math.max(0, a), Math.min(l.h.length - 1, b)];
    };
    const surface = () => {
      const [a, b] = feet();
      let m = 0;
      for (let i = a; i <= b; i++) m = Math.max(m, l.h[i]);
      return m;
    };
    // The box's bottom edge is the snow surface, so the elf is hidden below it: it comes up out of the snow.
    const place = () => {
      const r = l.rect;
      if (!r) return false;
      box.style.left = r.left + x - wid / 2 - dir * wid * 0.08 + "px";
      box.style.top = r.top - hgt + "px";
      box.style.height = Math.max(0, hgt - surface()) + "px";
      return true;
    };
    place();
    const r0 = l.rect;
    burst(r0.left + x, r0.top - surface() - 6);
    try {
      await elf.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
        { duration: 650, easing: "cubic-bezier(.25,1.3,.45,1)", fill: "forwards" }).finished;
      // Shake off the snow it came up through.
      {
        const [a, b] = feet();
        let lifted = 0;
        for (let i = a; i <= b; i++) { lifted += l.h[i]; l.h[i] = 0; }
        if (lifted > 0.5 && l.rect) {
          Snow.kick(l.rect.left + x - dir * wid * 0.25, l.rect.top - 4, -dir, Math.min(5, 2 + Math.floor(lifted / 20)));
          Snow.kick(l.rect.left + x, l.rect.top - 4, dir, 2);
        }
        Snow.redraw();
        place();
      }
      // One elf does the whole card in a few seconds; each has its own pace.
      const speed = Math.max(120, Math.abs(x1 - x0) / 3.5) * who.speed * (0.9 + Math.random() * 0.2);
      let last = performance.now();
      await new Promise((resolve) => {
        const step = (now) => {
          if (g !== gen || !place()) return resolve();
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const nx = x + dir * speed * dt;
          const done = dir > 0 ? nx >= x1 : nx <= x1;
          x = done ? x1 : nx;
          const r = l.rect;
          const front = x + dir * tip;
          const a = Math.floor(Math.min(x, front) / COL), b = Math.ceil(Math.max(x, front) / COL);
          let moved = 0;
          for (let i = Math.max(0, a); i <= Math.min(l.h.length - 1, b); i++) {
            moved += l.h[i];
            l.h[i] = 0;
          }
          if (moved > 0.5 || Math.random() < 0.25) {
            Snow.kick(r.left + front, r.top - 3, -dir, Math.min(4, 1 + Math.floor(moved / 6)));
          }
          Snow.redraw();
          if (done) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      if (g !== gen) return;
      // Now and then an elf shows off before vanishing.
      if (Math.random() < 0.35) {
        const back = -dir; // tricks head back over the swept card
        const room = Math.min(wid * 1.4, Math.max(0, (l.rect?.width || 0) - wid));
        const kind = room > wid * 0.8 ? ["cartwheel", "flip", "hop"][Math.floor(Math.random() * 3)]
          : ["flip", "hop"][Math.floor(Math.random() * 2)];
        box.style.overflow = "visible";
        box.style.clipPath = `inset(-${hgt * 2}px -${wid * 2}px 0 -${wid * 2}px)`; // still hidden below the card's top
        box.style.height = hgt + "px";
        let frames, ms;
        if (kind === "cartwheel") {
          const d = back * room;
          frames = [
            { transform: "translate(0,0) rotate(0deg)" },
            { transform: `translate(${d * 0.25}px,-${hgt * 0.22}px) rotate(${back * 90}deg)` },
            { transform: `translate(${d * 0.5}px,-${hgt * 0.3}px) rotate(${back * 180}deg)` },
            { transform: `translate(${d * 0.75}px,-${hgt * 0.22}px) rotate(${back * 270}deg)` },
            { transform: `translate(${d}px,0) rotate(${back * 360}deg)` },
          ];
          ms = 900;
        } else if (kind === "flip") {
          frames = [
            { transform: "translateY(0) rotate(0deg)", easing: "cubic-bezier(.3,.7,.5,1)" },
            { transform: `translateY(-${hgt * 0.7}px) rotate(${-dir * 180}deg)`, offset: 0.5, easing: "cubic-bezier(.5,0,.7,.3)" },
            { transform: `translateY(0) rotate(${-dir * 360}deg)` },
          ];
          ms = 750;
        } else {
          frames = [
            { transform: "translateY(0)" }, { transform: `translateY(-${hgt * 0.35}px)` }, { transform: "translateY(0)" },
            { transform: `translateY(-${hgt * 0.35}px)` }, { transform: "translateY(0)" },
          ];
          ms = 700;
        }
        elf.style.transformOrigin = "50% 60%";
        const t = elf.animate(frames, { duration: ms, easing: "ease-in-out" });
        await t.finished;
        if (g !== gen) return;
        if (kind === "cartwheel") {
          x += back * room;
          place();
          box.style.height = hgt + "px";
        }
        elf.style.transformOrigin = "";
      }
      await sleep(180);
      if (l.rect) burst(l.rect.left + x, l.rect.top - hgt * 0.5, 9);
      await elf.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.2) translateY(30%)", opacity: 0 }],
        { duration: 320, easing: "ease-in", fill: "forwards" }).finished;
    } catch (_) {
      // Aborted when the stage was torn down.
    } finally {
      box.remove();
    }
  }

  function clear() {
    gen++;
    sweeps = 0;
    queue = [];
    clearTimeout(pumpT);
    pumpT = null;
    nextStart = 0;
    [0, 1, 2].forEach((i) => free.add(i));
    list.forEach((l) => l.hit?.remove());
    list = [];
  }

  return { frame, catchFlake, draw, any, busy, sweepAll, clear };
})();
