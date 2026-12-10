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
  const TRICK_CHANCE = 0.35; // share of elves that show off before vanishing
  // Minimum cloud-to-surface distance for accumulation: a surface closer
  // than this to the cloud's snow line cannot hold snow at all — flakes act
  // as if the surface is not there and fall on to the next surface (a lower
  // card or the ground pile). A surface farther down piles up to this far
  // below the cloud, then spills over the card's edges.
  const CLOUD_GAP = 90;
  const CORNER_MIN = 14; // px kept bare at each end of the top, even when no rounding is detected
  const SIDE_GAP = 24; // px; cards this close, tops level, count as side by side (one surface)
  const CORNER_MAX = 40; // px; a bigger "radius" is a pill or circle child, not the card's corner
  // Three different elves at most on the page; one that finishes can go on to another snowy card.
  const ELVES = [
    { kid: "elf-boy", speed: 1, beat: 0.56, size: 1, sleeve: "#24750f", cuff: "#c0392b" },
    { kid: "elf-girl", speed: 0.82, beat: 0.64, size: 0.94, sleeve: "#1f700b", cuff: "#c0392b" },
    { kid: "elf-red", speed: 1.2, beat: 0.5, size: 1.05, sleeve: "#7d0a24", cuff: "#f3efe6" },
  ];
  let list = []; // { el, h, rect, hit, sweeping }
  let lastScan = 0;
  let sweeps = 0;
  let queue = []; // cards waiting for an elf
  const free = new Set([0, 1, 2]); // elves not out right now
  let nextStart = 0; // elves pop out 1-2 s apart
  let pumpT = null;
  // Stage occupancy (John, Dec 9): sweeping elves are a smaller-Santa
  // event, so a sweep session claims the stage and waits out a side
  // Santa. Stage lives in main.js; guarded for partial-load harnesses.
  let sweepToken = null, sweepWaiting = false;
  function releaseSweepStage() {
    if (sweepToken && typeof Stage !== "undefined") Stage.release(sweepToken);
    sweepToken = null;
  }
  let gen = 0;
  let lifetime = new AbortController();
  let scrollQueued = false;
  let motionRaf = 0, motionUntil = 0;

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
    const raw = l.el.getBoundingClientRect();
    const r = steadyRect(l, raw);
    const n = Math.ceil(r.width / COL) + 1;
    if (!l.h) l.h = new Float32Array(n);
    else if (l.h.length !== n) {
      const old = l.h, next = new Float32Array(n);
      for (let i = 0; i < n; i++) next[i] = old[Math.floor((i / n) * old.length)];
      l.h = next;
    }
    if (l.roughSeed == null) l.roughSeed = Math.random() * 1000;
    // Snow only sits on the flat part of the top, not on rounded corners.
    // The rounding can sit on the card or on a child flush with its top corner, so take the
    // largest radius found there, plus one column of margin.
    // Cache the child/style walk between checks. Track the card itself
    // every frame so moving cards and nested scrolling stay aligned.
    const now = performance.now();
    if (l.padL == null || raw.width !== l.padWidth || raw.height !== l.padHeight || now - l.padAt > 1500) {
      l.padAt = now;
      l.padWidth = raw.width;
      l.padHeight = raw.height;
      let rl = 0, rr = 0;
      const px = (v, w, h) => {
        const n = String(v).endsWith("%") ? (parseFloat(v) / 100) * w : parseFloat(v);
        return Math.min(n || 0, CORNER_MAX, w / 2, h / 2);
      };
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

  // Side by side: tops level and the facing edges within SIDE_GAP (or overlapping).
  const beside = (a, b) => {
    const p = a.rect, q = b.rect;
    if (!p || !q || a === b || Math.abs(p.top - q.top) > 4) return false;
    return q.left <= p.right + SIDE_GAP && p.left <= q.right + SIDE_GAP;
  };
  // Does this card have a neighbour on its left / right side?
  function sides(l) {
    let L = false, R = false;
    for (const o of list) {
      if (!beside(l, o)) continue;
      const oc = (o.rect.left + o.rect.right) / 2, lc = (l.rect.left + l.rect.right) / 2;
      if (oc < lc) L = true; else R = true;
    }
    return { L, R };
  }
  // Every card joined to this one side by side, left to right.
  function runOf(l) {
    const out = [l];
    for (let k = 0; k < out.length; k++) {
      for (const o of list) if (!out.includes(o) && !o.sweeping && o.el.isConnected && beside(out[k], o)) out.push(o);
    }
    return out.sort((a, b) => a.rect.left - b.rect.left);
  }
  // Several touching cards as one surface for one elf: one rect across them all and one
  // height array whose columns read and write the card under each spot (gaps read as bare).
  function joined(members) {
    const box = () => {
      const rs = members.map((m) => m.rect).filter(Boolean);
      if (!rs.length) return null;
      const left = Math.min(...rs.map((r) => r.left)), right = Math.max(...rs.map((r) => r.right));
      const top = Math.min(...rs.map((r) => r.top));
      return { left, right, top, width: right - left, bottom: Math.max(...rs.map((r) => r.bottom)) };
    };
    const r0 = box();
    const n = Math.ceil(r0.width / COL) + 1;
    const at = (i) => {
      const r = box(), x = r.left + i * COL, hits = [];
      for (const m of members) {
        if (!m.rect || !m.h || x < m.rect.left || x > m.rect.right) continue;
        const j = Math.floor((x - m.rect.left) / COL);
        if (j >= 0 && j < m.h.length) hits.push([m.h, j]);
      }
      return hits;
    };
    const h = new Proxy({}, {
      get(_, k) {
        if (k === "length") return n;
        const i = typeof k === "string" ? Number(k) : NaN;
        if (Number.isInteger(i)) return Math.max(0, ...at(i).map(([a, j]) => a[j]));
        return undefined;
      },
      set(_, k, v) {
        const i = Number(k);
        if (Number.isInteger(i)) for (const [a, j] of at(i)) a[j] = v;
        return true;
      },
    });
    return { members, h, get rect() { return box(); } };
  }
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
    const seed = l.roughSeed || 0;
    const ridges = (3 + 2 * Math.sin(i * .19 + seed) + Math.sin(i * .83 + seed * .3)) * Math.min(1, fromEnd / 10);
    return Math.max(0, Math.min(CAP, LIP + fromEnd * SLOPE) - ridges);
  }
  function settle(l, i) {
    const h = l.h, n = h.length;
    const a = Math.max(0, i - 40), b = Math.min(n - 1, i + 40);
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let j = a; j < b; j++) {
        const d = h[j] - h[j + 1];
        const slope = SLOPE * (.8 + .12 * Math.sin(j * .47 + (l.roughSeed || 0)) + .08 * Math.cos(j * 1.31));
        if (Math.abs(d) > slope) {
          const m = (Math.abs(d) - slope) / 2;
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
        // Too close to the cloud: this surface cannot accumulate snow, so
        // the flake falls straight through it to the next surface — no
        // pile here, and no detour around the edges. The fall-through band
        // extends a little past the growth gap so a surface just barely
        // far enough for a thin pile doesn't catch flakes only to slide
        // them off its corners; accumulation starts once a real pile
        // (40px+) fits under the cloud.
        const room = f.sy != null ? r.top - f.sy - CLOUD_GAP : Infinity;
        if (room < 40) continue;
        // A rounded corner holds no snow, and a heap that has grown up to the
        // cloud gap stops growing: either way the flake slides off the card's
        // nearer side. Only the hill right under the flake counts, not some
        // other heap on the card.
        let peak = 0;
        for (let j = Math.max(0, i - 6); j <= Math.min(l.h.length - 1, i + 6); j++) peak = Math.max(peak, l.h[j]);
        if (f.x < x0 + 1 || f.x > x1 - 1 || peak + f.r >= room) {
          const left = f.x - r.left < r.right - f.x;
          // Between two cards side by side nothing spills: the flake settles on this
          // card's top instead.
          const nb = sides(l);
          if (left ? nb.L : nb.R) {
            const a = l.padL || 0, b = l.h.length - 1 - (l.padR || 0);
            let lo = -1;
            // The spot with the most room left under its slope limit.
            for (let j = a; j <= b; j++) if (lo < 0 || capAt(l, j) - l.h[j] > capAt(l, lo) - l.h[lo]) lo = j;
            if (lo >= 0 && l.h[lo] + f.r < room) {
              l.h[lo] += f.r * 0.55 * (f.depositScale || 1);
              settle(l, lo);
            }
            return true;
          }
          f.x = left ? r.left - 4 - Math.random() * 8 : r.right + 4 + Math.random() * 8;
          f.y = Math.max(f.y, r.top - 2);
          f.sway = Math.min(f.sway || 0, 6);
          return false;
        }
        const spread = [0.3, 0.7, 1, 0.7, 0.3];
        for (let k = -2; k <= 2; k++) {
          const j = i + k;
          if (j < 0 || j >= l.h.length) continue;
          l.h[j] = l.h[j] + f.r * 0.55 * (f.depositScale || 1) * spread[k + 2];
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

  // Settled snow has no perpetual frame loop. Briefly follow CSS hover/focus
  // transitions, including their final state, without keeping an idle page busy.
  function onMotion() {
    if (!on() || !any()) return;
    motionUntil = performance.now() + 600;
    if (motionRaf) return;
    const g = gen;
    const step = (now) => {
      motionRaf = 0;
      if (g !== gen || !on() || !any() || document.visibilityState === "hidden") return;
      list.forEach(measure);
      Snow.redraw();
      if (now < motionUntil) motionRaf = requestAnimationFrame(step);
    };
    motionRaf = requestAnimationFrame(step);
  }
  for (const type of ["pointerover", "pointerout", "focusin", "focusout", "transitionrun", "transitionend", "animationend"]) {
    window.addEventListener(type, onMotion, { passive: true, capture: true });
  }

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
    if (!queue.length && !sweeps) { releaseSweepStage(); return; }
    if (!sweepToken && typeof Stage !== "undefined") {
      if (sweepWaiting) return;
      sweepWaiting = true;
      Stage.request("small", 5, (tok) => { sweepWaiting = false; sweepToken = tok; pump(); }, () => { sweepWaiting = false; });
      return;
    }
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
    if (!measure(l)) return;
    // Cards side by side are one surface: one elf sweeps straight across all of them.
    const members = runOf(l);
    members.forEach(measure);
    const surf = members.length > 1 ? joined(members) : l;
    const r = surf.rect;
    if (!r) return;
    free.delete(id);
    members.forEach((m) => (m.sweeping = true));
    queue = queue.filter((q) => !members.includes(q));
    sweeps++;
    Snow.wake();
    const g = gen;
    // One elf per surface, sweeping the whole top in the direction it faces.
    const dir = Math.random() < 0.5 ? 1 : -1;
    try {
      await elfSweep(surf, dir > 0 ? 0 : r.width, dir > 0 ? r.width : 0, dir, ELVES[id], g);
    } finally {
      for (const m of members) {
        if (m.h) m.h.fill(0);
        m.sweeping = false;
      }
      if (g === gen) sweeps = Math.max(0, sweeps - 1);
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

  // Tricks, built frame by frame so the elf's lowest point never sinks into the card.
  // The elf box is h tall and w wide and turns about its centre; turned by t its lowest
  // point is |h/2 cos t| + |w/2 sin t| below the centre.
  const reach = (w, h, deg) => {
    const t = (deg * Math.PI) / 180;
    return Math.abs((h / 2) * Math.cos(t)) + Math.abs((w / 2) * Math.sin(t));
  };
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  function trickFrames(kind, w, h, dir, room) {
    const f = [];
    const N = 36;
    if (kind === "cartwheel") {
      // Squat, then one full turn sideways, hand to hand to feet, travelling `room` px.
      f.push({ offset: 0, transform: "translate(0px,0px) rotate(0deg) scale(1,1)" });
      f.push({ offset: 0.1, transform: `translate(0px,${h * 0.06}px) rotate(0deg) scale(1.05,.9)` });
      for (let k = 1; k <= N; k++) {
        const u = k / N, e = ease(u);
        const deg = dir * 360 * e;
        const lift = reach(w, h, deg) - h / 2;
        f.push({ offset: 0.1 + 0.8 * u, transform: `translate(${(dir * room * e).toFixed(1)}px,${(-lift - Math.sin(Math.PI * u) * h * 0.08).toFixed(1)}px) rotate(${deg.toFixed(1)}deg) scale(1,1)` });
      }
      f.push({ offset: 0.95, transform: `translate(${dir * room}px,${h * 0.05}px) rotate(${dir * 360}deg) scale(1.06,.9)` });
      f.push({ offset: 1, transform: `translate(${dir * room}px,0px) rotate(${dir * 360}deg) scale(1,1)` });
      return f;
    }
    if (kind === "flip") {
      // Crouch, spring up, tuck a full backward turn at the top of a real arc, land and absorb.
      const top = reach(w, h, 45) - h / 2 + h * 0.75; // high enough to turn clear of the card
      f.push({ offset: 0, transform: "translateY(0px) rotate(0deg) scale(1,1)" });
      f.push({ offset: 0.16, transform: `translateY(${h * 0.08}px) rotate(0deg) scale(1.08,.84)` });
      for (let k = 1; k <= N; k++) {
        const u = k / N; // airborne time
        const y = -top * 4 * u * (1 - u); // parabola
        const spin = u < 0.24 ? 0 : u > 0.8 ? 1 : ease((u - 0.24) / 0.56); // turns only while tucked
        const deg = -dir * 360 * spin; // backwards for the way it faces
        const sq = u < 0.12 ? 0.95 + u * 0.4 : 1; // stretch off the ground
        const tuck = u > 0.27 && u < 0.79; // balled up while it turns
        f.push({ offset: 0.16 + 0.68 * u, transform: `translateY(${Math.min(y, -(reach(w, h, deg) - h / 2) * (u > 0.08 && u < 0.92 ? 1 : 0)).toFixed(1)}px) rotate(${deg.toFixed(1)}deg) scale(${tuck ? 0.95 : (2 - sq).toFixed(3)},${tuck ? 0.86 : sq.toFixed(3)})` });
      }
      f.push({ offset: 0.9, transform: `translateY(${h * 0.07}px) rotate(${-dir * 360}deg) scale(1.1,.85)` });
      f.push({ offset: 1, transform: `translateY(0px) rotate(${-dir * 360}deg) scale(1,1)` });
      return f;
    }
    // Two happy hops with a squash on each landing.
    const hop = (o, len, ht) => {
      f.push({ offset: o, transform: "translateY(0px) scale(1.06,.9)" });
      f.push({ offset: o + len * 0.15, transform: "translateY(0px) scale(.96,1.06)" });
      f.push({ offset: o + len * 0.55, transform: `translateY(${-ht}px) scale(1,1)` });
      f.push({ offset: o + len * 0.95, transform: "translateY(0px) scale(1.06,.9)" });
    };
    f.push({ offset: 0, transform: "translateY(0px) scale(1,1)" });
    hop(0.04, 0.46, h * 0.32);
    hop(0.5, 0.44, h * 0.22);
    f.push({ offset: 1, transform: "translateY(0px) scale(1,1)" });
    return f;
  }
  // A plain broom for the elf to set down before a trick (the sprite's own broom is
  // part of its arms, and a broom spinning round like a propeller looks wrong).
  function broomSVG() {
    return `<svg viewBox="0 0 100 24" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="9.5" width="62" height="5" rx="2.5" fill="#9a6532" stroke="#5c3a1d" stroke-width=".8"/>
      <rect x="58" y="8" width="7" height="8" rx="1.5" fill="#b8312f" stroke="#7f1d1d" stroke-width=".6"/>
      <path d="M64 8.5 L98.5 1.5 Q101 12 98.5 22.5 L64 15.5 Z" fill="#e2bd6c" stroke="#a8823e" stroke-width=".8"/>
      <path d="M69 10 L97 5 M69 12 L99 12 M69 14 L97 19" stroke="#b9903f" stroke-width=".8" fill="none"/>
    </svg>`;
  }

  // Free arms for tricks (the sprite's arms hold the broom). Angles are degrees from
  // pointing straight ahead; 90 hangs down, -90 points up.
  function trickArm(face, who, near) {
    const arm = document.createElement("div");
    arm.className = `elf-arm ${near ? "near" : "far"}`;
    const dark = near ? "" : "filter:brightness(.78);";
    arm.style.cssText = `left:${near ? 30.4 : 15.4}%;${dark}`;
    arm.innerHTML = `<svg viewBox="0 0 50 16" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2.5" width="35" height="11" rx="5.5" fill="${who.sleeve || "#24750f"}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>
      <rect x="32" y="1.8" width="6" height="12.4" rx="2" fill="${who.cuff || "#c0392b"}"/>
      <circle cx="43" cy="8" r="5.6" fill="#f2c29e" stroke="rgba(120,60,30,.45)" stroke-width=".8"/>
    </svg>`;
    const body = face.querySelector("img.body");
    if (near) face.appendChild(arm); else face.insertBefore(arm, body);
    return arm;
  }
  const armAt = (deg) => ({ transform: `rotate(${deg}deg)` });
  const legAt = (deg, len = 1, lift = 0) => ({ transform: `translateY(${-lift}%) rotate(${deg}deg) scaleY(${len})` });
  // Pose tracks for each trick: [offset, near arm, far arm, near leg, far leg (deg, length)].
  const POSES = {
    // Hands up and apart, legs apart: a star, held all the way round.
    cartwheel: [
      [0, 80, 95, [0], [0]],
      [0.1, 60, 120, [0], [0]],
      [0.18, -40, -140, [-34], [34]],
      [0.9, -40, -140, [-34], [34]],
      [0.97, -65, -115, [0], [0]],
      [1, -65, -115, [0], [0]],
    ],
    // Crouch with arms back, spring up straight with arms high, pull the knees to the
    // chest and hold the shins for the turn, open out straight, land.
    flip: [
      [0, 80, 95, [0], [0]],
      [0.16, 135, 140, [-20, 0.85], [-14, 0.85]],
      [0.26, -65, -115, [0], [0]],
      [0.34, 30, 45, [-75, 0.8, 16], [-65, 0.8, 16]],
      [0.7, 30, 45, [-75, 0.8, 16], [-65, 0.8, 16]],
      [0.8, -65, -115, [0], [0]],
      [0.9, -50, -130, [-8], [6]],
      [1, -65, -115, [0], [0]],
    ],
    // Two cheering hops, arms up.
    hop: [
      [0, 80, 95, [0], [0]],
      [0.12, -50, -130, [0], [0]],
      [0.3, -65, -115, [-12], [10]],
      [0.5, -50, -130, [0], [0]],
      [0.72, -65, -115, [-12], [10]],
      [0.92, -50, -130, [0], [0]],
      [1, -60, -120, [0], [0]],
    ],
  };
  function poseTracks(kind) {
    const t = POSES[kind] || POSES.hop;
    const pick = (i) => t.map((p) => ({ offset: p[0], ...(i < 3 ? armAt(p[i]) : legAt(...p[i])) }));
    return { nearArm: pick(1), farArm: pick(2), nearLeg: pick(3), farLeg: pick(4) };
  }

  async function elfTrick(kind, { box, elf, face, wid, hgt, dir, room, rect, who, signal }) {
    const h = elf.offsetHeight || hgt;
    const arms = face.querySelector("img.arms");
    // Set the broom down on the card first.
    // It lies behind the elf, on the part of the card it just swept, bristles pointing back.
    const bw = Math.min(wid * 0.9, rect.width * 0.6), bh = bw * 0.24;
    const bodyX = parseFloat(box.style.left) + wid * (dir > 0 ? 0.24 : 0.76);
    const bx = Math.max(rect.left + 4, Math.min(rect.right - bw - 4, dir > 0 ? bodyX - bw - 2 : bodyX + 2));
    const broom = el("div", {
      className: "elf-broom",
      style: `left:${bx}px;top:${rect.top - bh}px;width:${bw}px;height:${bh}px;${dir > 0 ? "--flip:-1;" : ""}`,
    });
    broom.innerHTML = broomSVG();
    if (arms) arms.style.visibility = "hidden";
    elf.classList.add("trick");
    const nearArm = trickArm(face, who, true);
    const farArm = trickArm(face, who, false);
    nearArm.animate([armAt(25), armAt(80)], { duration: 300, fill: "forwards" });
    farArm.animate([armAt(35), armAt(95)], { duration: 300, fill: "forwards" });
    const flip = dir > 0 ? "scaleX(-1) " : "";
    await played(broom.animate([
      { transform: `${flip}translateY(-${hgt * 0.35}px) rotate(-24deg)`, easing: "cubic-bezier(.5,0,.8,.4)" },
      { transform: `${flip}translateY(0) rotate(0deg)`, offset: 0.7, easing: "ease-out" },
      { transform: `${flip}translateY(-3px) rotate(-2deg)`, offset: 0.85, easing: "ease-in" },
      { transform: `${flip}translateY(0) rotate(0deg)` },
    ], { duration: 420, fill: "forwards" }), signal);
    if (signal.aborted) { broom.remove(); return { moved: 0, broom }; }

    // A cartwheel goes back across the clean card, so the elf turns round first.
    const go = kind === "cartwheel" ? -dir : dir;
    face.style.transform = go < 0 ? "scaleX(-1)" : "";
    box.style.overflow = "visible";
    box.style.height = hgt + "px";
    // Still cut off at the card's top edge, so nothing ever crosses onto the card.
    box.style.clipPath = `inset(-${hgt * 3}px -${wid * 4}px 0 -${wid * 4}px)`;
    elf.classList.add("trick", `trick-${kind}`);
    // Turn about the middle of the elf's body, not the middle of the sprite (which is mostly broom).
    elf.style.transformOrigin = `${go > 0 ? 24 : 76}% 52%`;
    const ms = kind === "cartwheel" ? 1500 : kind === "flip" ? 1250 : 1000;
    try {
      await sleep(160, signal);
      if (signal.aborted) return { moved: 0, broom };
      // The body (without the broom) is about half the sprite's width.
      const tr = poseTracks(kind);
      const opt = { duration: ms, easing: "linear", fill: "forwards" };
      const legs = face.querySelectorAll("img.leg");
      const farLeg = face.querySelector("img.leg.far");
      const nearLeg = [...legs].find((n) => n !== farLeg);
      nearArm.animate(tr.nearArm, opt);
      farArm.animate(tr.farArm, opt);
      nearLeg?.animate(tr.nearLeg, opt);
      farLeg?.animate(tr.farLeg, opt);
      await played(elf.animate(trickFrames(kind, wid * 0.48, h, go, room), { duration: ms, easing: "linear" }), signal);
    } finally {
      elf.classList.remove(`trick-${kind}`); // keeps "trick" (free arms) until it vanishes
      elf.style.transformOrigin = "";
    }
    return { moved: kind === "cartwheel" ? go * room : 0, broom };
  }

  // One elf: sparkle, pop up from behind the card's top edge, sweep a stretch, sparkle away.
  async function elfSweep(l, x0, x1, dir, who, g) {
    if (g !== gen || !l.rect) return;
    const signal = lifetime.signal;
    const hgt = Math.round(92 * sizeScale() * who.size);
    const wid = Math.round(hgt * ELF_RATIO);
    // The broom tip sits near the sprite's right edge when facing right.
    const tip = wid * 0.46;
    const box = el("div", { className: "elfbox", style: `width:${wid}px;height:${hgt}px;` });
    let broom = null; // set down for a trick
    const elf = el("div", { className: "elf", style: `width:${wid}px;` }, box);
    // Facing is on its own wrapper so the pop-up and stride animations can't undo the flip.
    const beat = (who.beat * 1.15 * (0.92 + Math.random() * 0.16)).toFixed(2);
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
      await played(elf.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
        { duration: 650, easing: "cubic-bezier(.25,1.3,.45,1)", fill: "forwards" }), signal);
      if (signal.aborted) return;
      // Shake off the snow it came up through.
      {
        const [a, b] = feet();
        let lifted = 0;
        for (let i = a; i <= b; i++) { lifted += l.h[i]; l.h[i] = 0; }
        if (lifted > 0.5 && l.rect) {
          Snow.kick(l.rect.left + x - dir * wid * 0.25, l.rect.top - 4, -dir, Math.min(5, 2 + Math.floor(lifted / 20)));
          Snow.kick(l.rect.left + x, l.rect.top - 4, dir, 2);
          Snow.drop(l.rect.left + x, l.rect.top - 4, Math.min(8, 2 + Math.floor(lifted / 12)), dir * 8);
        }
        Snow.redraw();
        place();
      }
      // Sweep pace sits between Santa's stroll (85px/s) and his delivery
      // walk (110): a little faster than Santa, each elf at its own pace.
      const speed = 102 * (0.7 + 0.3 * who.speed) * (0.95 + Math.random() * 0.1);
      face.style.setProperty("--beat", `${beatFor(speed, hgt, who)}s`);
      let last = performance.now();
      let dropAcc = 0; // swept volume waiting to become falling flakes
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
          // Swept snow flies off the surface as a flurry at the broom and
          // falls beneath the elf's feet — it never piles up ahead of it.
          if (moved > 0) {
            dropAcc += moved;
            const n = Math.floor(dropAcc / 5);
            if (n > 0) {
              dropAcc -= n * 5;
              Snow.drop(r.left + (x + front) / 2, r.top - 3, Math.min(18, n), dir * 16, Math.abs(front - x) / 2 + 6);
            }
          }
          if (moved > 0.5 || Math.random() < 0.25) {
            Snow.kick(r.left + front, r.top - 3, -dir, Math.min(3, 1 + Math.floor(moved / 8)));
          }
          Snow.redraw();
          if (done) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      if (g !== gen) return;
      // Now and then an elf sets its broom down and shows off before vanishing.
      if (Math.random() < TRICK_CHANCE) {
        const room = Math.min(wid * 2.2, Math.max(0, (l.rect?.width || 0) - wid * 1.2));
        const kinds = room > wid * 1.4 ? ["cartwheel", "flip", "hop"] : ["flip", "hop"];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        const t = await elfTrick(kind, { box, elf, face, wid, hgt, dir, room, rect: l.rect, who, signal });
        broom = t.broom;
        if (g !== gen) return;
        if (t.moved) {
          x += t.moved;
          place();
          box.style.height = hgt + "px";
        }
      }
      await sleep(180, signal);
      if (signal.aborted) return;
      if (l.rect) burst(l.rect.left + x, l.rect.top - hgt * 0.5, 9);
      if (broom) {
        const r = broom.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top, 6);
        broom.animate([{ opacity: 1 }, { opacity: 0, transform: `${broom.style.getPropertyValue("--flip") ? "scaleX(-1) " : ""}scale(.3)` }],
          { duration: 320, easing: "ease-in", fill: "forwards" });
      }
      await played(elf.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.2) translateY(30%)", opacity: 0 }],
        { duration: 320, easing: "ease-in", fill: "forwards" }), signal);
    } catch (_) {
      // Aborted when the stage was torn down.
    } finally {
      box.remove();
      broom?.remove();
    }
  }

  // Lend an elf from the pool to another act (the Advent box carrier), so no more than three
  // elves are ever out; when all three are busy sweeping, a look-alike of one of them runs anyway.
  // The stride beat that plants the feet: one full leg cycle covers two steps of about a
  // quarter of the elf's height each, so the beat follows from the ground speed. Every
  // walking elf (sweep, box carrier, sign drag) takes its beat from here.
  function beatFor(speed, hgt, who) {
    const base = (0.5 * hgt) / Math.max(20, Math.abs(speed));
    const mine = who?.beat ? base * (who.beat / 0.56) : base;
    return +Math.max(0.28, Math.min(0.95, mine)).toFixed(2);
  }
  function borrowElf() {
    const ids = [...free];
    if (!ids.length) return { id: -1, who: ELVES[Math.floor(Math.random() * ELVES.length)], g: gen };
    const id = ids[Math.floor(Math.random() * ids.length)];
    free.delete(id);
    return { id, who: ELVES[id], g: gen };
  }
  function returnElf(b) {
    if (!b || b.id < 0 || b.g !== gen) return;
    free.add(b.id);
    pump();
  }
  // The elf sprite (legs, body) with its broom arm clipped off and two free arms, inside an
  // .elfbox of the given height. Faces right; arms point straight up to carry something overhead.
  function carrierSprite(who, hgt) {
    const wid = Math.round(hgt * ELF_RATIO);
    const box = el("div", { className: "elfbox advent-carrier", style: `width:${wid}px;height:${hgt}px;` });
    const elf = el("div", { className: "elf trick", style: `width:${wid}px;` }, box);
    const face = el("div", { className: "elf-face", style: `--beat:${beatFor(110, hgt, who)}s;` }, elf);
    for (const [part, cls] of [["leg", "leg far"], ["leg", "leg"], ["body", "body"]]) {
      el("img", { src: url(`images/${who.kid}-${part}.webp`), alt: "", className: cls }, face);
    }
    const nearArm = trickArm(face, who, true);
    const farArm = trickArm(face, who, false);
    // Arms start low and reaching; the carrier raises them onto the box as it lifts it.
    nearArm.style.transform = "rotate(-15deg)";
    farArm.style.transform = "rotate(-35deg)";
    return { box, elf, face, wid, hgt, nearArm, farArm };
  }

  function clear() {
    gen++;
    lifetime.abort();
    lifetime = new AbortController();
    sweeps = 0;
    queue = [];
    sweepWaiting = false;
    releaseSweepStage();
    clearTimeout(pumpT);
    pumpT = null;
    if (motionRaf) cancelAnimationFrame(motionRaf);
    motionRaf = 0;
    nextStart = 0;
    [0, 1, 2].forEach((i) => free.add(i));
    list.forEach((l) => l.hit?.remove());
    list = [];
  }

  return { frame, catchFlake, draw, any, busy, sweepAll, clear, borrowElf, returnElf, carrierSprite, beatFor };
})();
