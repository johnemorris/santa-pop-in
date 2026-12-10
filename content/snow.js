// Santa Pop-In content script: Snowflakes and the snow pile that builds along the bottom of the page.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// --------------------------------------------------------------------- snow
// Faint flakes fall only from under a passing cloud, land, and pile up along
// the bottom, deeper toward the corners. The pile stays until it's clicked.
// Pre-drawn snowflakes: pale blue-white shapes with a steel-blue edge so they
// read on light and dark pages. Drawn once, then stamped per flake.
// Kinds 0-2 are thin six-armed crystals, 3 is a broad-armed plate star and
// 4 is a soft round clump (wet, blizzard snow).
const FLAKE_KINDS = 5;
const CRYSTAL_KINDS = 3;
const FLAKE_EDGE = "rgba(74,106,156,.92)";
const FLAKE_FILL = "#f2f8ff";
// Share of plate stars and clumps among new flakes: a few in light snow, more in a blizzard.
const FLAKE_MIX = { light: { plate: 0.14, clump: 0.08 }, heavy: { plate: 0.2, clump: 0.3 } };
function pickFlakeKind(heavy, r = Math.random()) {
  const m = heavy ? FLAKE_MIX.heavy : FLAKE_MIX.light;
  if (r < m.clump) return 4;
  if (r < m.clump + m.plate) return 3;
  return Math.min(CRYSTAL_KINDS - 1, Math.floor(((r - m.clump - m.plate) / (1 - m.clump - m.plate)) * CRYSTAL_KINDS));
}
let flakeSpriteCache = null;
function flakeSprites() {
  if (flakeSpriteCache) return flakeSpriteCache;
  flakeSpriteCache = [];
  const S = 64, c = S / 2, L = 27;
  for (let kind = 0; kind < FLAKE_KINDS; kind++) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = S;
    const g = cv.getContext("2d");
    g.lineCap = "round";
    g.lineJoin = "round";
    if (kind === 3) {
      // Plate star: six broad, paddle-tipped arms around a hexagonal hub.
      // Outline everything in steel blue first, then fill pale over the inner seams.
      const shape = () => {
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + Math.PI / 6, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
          const P = (u, v) => [c + ux * u + vx * v, c + uy * u + vy * v];
          const pts = [[3, -2.8], [L * 0.38, -2.8], [L * 0.55, -6.4], [L * 0.84, -6.4], [L, 0], [L * 0.84, 6.4], [L * 0.55, 6.4], [L * 0.38, 2.8], [3, 2.8]];
          pts.forEach(([u, v], k) => { const [x, y] = P(u, v); k ? g.lineTo(x, y) : g.moveTo(x, y); });
          g.closePath();
        }
        for (let i = 0; i < 6; i++) g.lineTo(c + Math.cos((i * Math.PI) / 3) * 9, c + Math.sin((i * Math.PI) / 3) * 9);
        g.closePath();
      };
      g.lineJoin = "miter";
      g.strokeStyle = FLAKE_EDGE; g.lineWidth = 4.5;
      shape(); g.stroke();
      g.fillStyle = FLAKE_FILL;
      shape(); g.fill("nonzero");
      // A faint inner rib down each arm and a tiny hub ring, like a real plate crystal.
      g.strokeStyle = "rgba(120,150,192,.55)"; g.lineWidth = 1.6;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        g.moveTo(c + Math.cos(a) * 11, c + Math.sin(a) * 11);
        g.lineTo(c + Math.cos(a) * L * 0.8, c + Math.sin(a) * L * 0.8);
      }
      g.stroke();
      g.beginPath(); g.arc(c, c, 4.5, 0, Math.PI * 2); g.stroke();
    } else if (kind === 4) {
      // Soft clump: a few overlapping snow balls with a gently shaded underside.
      const balls = [[0, -1, 14], [-12, 5, 11], [12, 5, 11], [1, 13, 10], [-8, -12, 9], [9, -11, 9]];
      const shape = () => { g.beginPath(); for (const [x, y, r] of balls) { g.moveTo(c + x + r, c + y); g.arc(c + x, c + y, r, 0, Math.PI * 2); } };
      g.strokeStyle = FLAKE_EDGE; g.lineWidth = 5;
      shape(); g.stroke();
      const grad = g.createRadialGradient(c - 5, c - 7, 2, c, c, 24);
      grad.addColorStop(0, "#ffffff"); grad.addColorStop(0.6, FLAKE_FILL); grad.addColorStop(1, "#d3e1f2");
      g.fillStyle = grad;
      shape(); g.fill("nonzero");
    } else {
      const arms = () => {
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3, ux = Math.cos(a), uy = Math.sin(a);
          g.moveTo(c, c);
          g.lineTo(c + ux * L, c + uy * L);
          const branches = kind === 0 ? [[0.52, 0.34]] : kind === 1 ? [[0.68, 0.3]] : [];
          for (const [at, len] of branches) {
            const bx = c + ux * L * at, by = c + uy * L * at;
            for (const s of [-1, 1]) {
              const ba = a + s * (Math.PI / 3.2);
              g.moveTo(bx, by);
              g.lineTo(bx + Math.cos(ba) * L * len, by + Math.sin(ba) * L * len);
            }
          }
        }
      };
      g.strokeStyle = FLAKE_EDGE;
      g.lineWidth = 10;
      arms(); g.stroke();
      g.strokeStyle = FLAKE_FILL;
      g.lineWidth = 5.5;
      arms(); g.stroke();
      if (kind === 2) { // small hexagon hub
        g.beginPath();
        for (let i = 0; i < 6; i++) g.lineTo(c + Math.cos((i * Math.PI) / 3) * 9, c + Math.sin((i * Math.PI) / 3) * 9);
        g.closePath(); g.fillStyle = FLAKE_FILL; g.fill();
        g.strokeStyle = FLAKE_EDGE; g.lineWidth = 2.5; g.stroke();
      }
    }
    flakeSpriteCache.push(cv);
  }
  return flakeSpriteCache;
}

// Most flakes falling at once, across every cloud. The cap scales with the
// window height (a taller window holds a longer fall, so it needs more
// flakes for the column to reach the ground) and is sized above the
// blizzard's steady state, so recycling is only a safety valve: at the cap
// the lowest flake settles into the pile early instead of emission pausing
// (a pause reads as a gap band; recycling at steady state would truncate
// the column mid-air).
const MAX_FLAKES = 4400;

// A flake keeps its own outward bias; smooth local eddies strengthen as it
// leaves the cloud, widening the fall without random per-frame jolts.
function cloudSnowDrift(f, t, breeze) {
  const fall = Math.max(0, f.y - (f.sy ?? f.y));
  const spread = Math.min(1.8, Math.sqrt(fall / 240));
  const eddy = Math.sin(t * .9 + f.y * .012 + f.phase * .3) * 11 * spread;
  return Math.max(-100, Math.min(100,
    (f.drift || 0) + (f.fan || 0) * 28 * spread + breeze * (.35 + .65 * spread) + eddy));
}

const Snow = (() => {
  const COL = 4; // px per height column
  const HIT = 40; // px per clickable pile segment
  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let heights = new Float32Array(0);
  let flakes = [];
  let puffs = [];
  let emitters = [];
  let blower = null;
  let raf = null, last = 0, spawnTurn = 0;
  let fading = false, fadeTimer = null;
  let hits = [], hitsDirty = false, hitsTimer = null;

  function edge(x) {
    const e = Math.min(1, Math.abs(x / W - 0.5) * 2);
    return e * e * e;
  }
  const cap = (x) => 8 + 44 * edge(x);
  const weight = (x) => 0.45 + 3.6 * edge(x);

  function ensure() {
    if (canvas && canvas.isConnected) return;
    canvas = el("canvas", { className: "snow" });
    ctx = canvas.getContext("2d");
    resize();
  }

  function resize() {
    if (!canvas) return;
    const nW = window.innerWidth, nH = window.innerHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = nW * dpr;
    canvas.height = nH * dpr;
    canvas.style.width = nW + "px";
    canvas.style.height = nH + "px";
    const n = Math.ceil(nW / COL) + 1;
    if (heights.length && heights.length !== n) {
      const old = heights, next = new Float32Array(n);
      for (let i = 0; i < n; i++) next[i] = old[Math.floor((i / n) * old.length)];
      heights = next;
    } else if (!heights.length) heights = new Float32Array(n);
    W = nW; H = nH;
    draw();
    markHits();
  }

  function heightAt(x) {
    if (!heights.length || !W) return 0;
    const i = Math.max(0, Math.min(heights.length - 1, Math.floor(x / COL)));
    return heights[i];
  }

  const hasPile = () => heights.some((h) => h > 0.3);

  function deposit(x, amount) {
    const c = Math.floor(x / COL);
    const spread = [0.25, 0.6, 1, 0.6, 0.25];
    for (let k = -2; k <= 2; k++) {
      const i = c + k;
      if (i < 0 || i >= heights.length) continue;
      heights[i] = Math.min(cap(i * COL), heights[i] + amount * spread[k + 2]);
    }
    markHits();
  }

  function settle() {
    for (let i = 0; i < heights.length - 1; i++) {
      const d = heights[i] - heights[i + 1];
      const ridge = 1.6 + .5 * Math.sin(i * .43) + .3 * Math.sin(i * 1.17);
      if (Math.abs(d) > ridge) {
        const m = d * 0.18;
        heights[i] -= m;
        heights[i + 1] += m;
      }
    }
  }

  // Clickable strips over the top of the pile. Only where there's real snow,
  // and only a thin band, so the page underneath stays usable.
  function markHits() {
    hitsDirty = true;
    if (!hitsTimer) hitsTimer = setTimeout(rebuildHits, 300);
  }
  function rebuildHits() {
    hitsTimer = null;
    if (!hitsDirty) return;
    hitsDirty = false;
    hits.forEach((h) => h.remove());
    hits = [];
    if (!layer || !layer.isConnected || !W) return;
    for (let x = 0; x < W; x += HIT) {
      let top = 0;
      for (let i = Math.floor(x / COL); i < Math.min(heights.length, Math.floor((x + HIT) / COL)); i++)
        top = Math.max(top, heights[i]);
      if (top < 4) continue;
      const h = el("div", {
        className: "pilehit",
        title: settings.santaActs.blower ? "Click to call Santa and his leaf blower" : "Click to clear the snow",
        style: `left:${x}px;width:${HIT}px;height:${Math.min(top, 18)}px;bottom:${Math.max(0, top - 18)}px;`,
      });
      h.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        onPileClick(x + HIT / 2);
      });
      hits.push(h);
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (hasPile()) {
      const top = Math.max(...heights);
      // Settled snow is fully opaque — flake translucency never applies
      // to the pile, whatever emitter the snow fell from.
      const g = ctx.createLinearGradient(0, H - top, 0, H);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "#e2eaf5");
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < heights.length; i++) ctx.lineTo(i * COL, H - heights[i]);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < heights.length; i++) {
        const y = H - heights[i];
        i ? ctx.lineTo(i * COL, y) : ctx.moveTo(0, y);
      }
      ctx.save();
      ctx.shadowColor = "rgba(90,120,160,.35)";
      ctx.shadowBlur = 4;
      ctx.strokeStyle = "rgba(130,155,190,.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    Ledges.draw(ctx);
    // Falling flakes
    const sprites = flakeSprites();
    for (const f of flakes) {
      const size = f.r * (f.kind === 4 ? 4 : 4.6); // crystal arms need more room than a dot; a clump less
      ctx.globalAlpha = Math.max(0, f.a);
      ctx.setTransform(dpr, 0, 0, dpr, f.x * dpr, f.y * dpr);
      ctx.rotate(f.rot);
      ctx.drawImage(sprites[f.kind], -size / 2, -size / 2, size, size);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Snow kicked up by the blower, and the wind streaks.
    for (const p of puffs) {
      if (p.gust) {
        // Gust powder eases in, then thins out as it drifts away.
        if (p.age < 0) continue;
        const u = p.age / p.life;
        ctx.globalAlpha = p.a * Math.min(1, p.age / 0.15) * Math.max(0, 1 - u) ** 1.2;
        if (p.kind != null) {
          const size = p.r * (p.kind === 4 ? 4 : 4.6);
          ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
          ctx.rotate(p.rot);
          ctx.drawImage(sprites[p.kind], -size / 2, -size / 2, size, size);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else {
          ctx.fillStyle = "#f6faff";
          ctx.strokeStyle = "rgba(110,140,182,.7)";
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 + 0.5 * u), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        continue;
      }
      // Swept powder stays solid for most of its flight, then fades over its last stretch.
      const left = Math.max(0, 1 - p.age / p.life);
      const k = p.powder ? Math.min(1, left / 0.35) : left;
      ctx.globalAlpha = k * p.a;
      if (p.streak) {
        ctx.strokeStyle = "#9fb4cf";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = p.powder ? "#8fa6c4" : "#a9bbd3";
        ctx.lineWidth = p.powder ? 0.8 : 0.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + (p.powder ? 0.6 : 1) * p.age), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // One falling flake from an emitter. Constant snow mixes in small
  // flakes (drawn ~2-4px, slower with more drift) alongside the regular
  // sizes so the fall has depth, and renders softly translucent
  // (alpha ~0.15-0.40 (60-85% transparent, skewed transparent)) so it stays gentle over page text. Cloud snow
  // keeps its fuller opacity and sizes. The small flakes are part of
  // the emitter's spawn mix — the rate (and the accumulation mapping)
  // is unchanged. Settled snow is separate: piles always draw opaque.
  function makeFlake(em, x, y) {
    const kind = pickFlakeKind(em.heavy);
    const small = Boolean(em.constant) && Math.random() < 0.4;
    return {
      x, y, sy: y,
      r: small ? rand(0.45, 0.85) : kind === 4 ? rand(1.6, 3.2) : rand(1.3, 3),
      a: em.constant ? 0.15 + 0.25 * Math.pow(Math.random(), 1.7) : rand(0.8, 1), // 60-85% transparent, skewed toward more transparent
      // Blizzard flakes fall faster: the storm drives them down, and a
      // shorter fall keeps the three-cloud steady state under the cap.
      vy: (kind === 4 ? rand(48, 78) : rand(30, 55)) * (em.heavy ? 1.6 : 1) * (em.vyScale || 1) * (small ? rand(0.55, 0.75) : 1),
      phase: Math.random() * 6.28, sway: small ? rand(22, 38) : rand(14, 30),
      drift: small ? rand(-22, 22) : rand(-14, 14), flutter: small ? rand(1.5, 2.4) : rand(1.1, 1.9), fan: rand(-1, 1), vx: 0,
      rot: Math.random() * Math.PI, spin: kind === 4 ? rand(-0.4, 0.4) : rand(-1.2, 1.2), kind, depositScale: em.depositScale || 1,
      small,
    };
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Take turns going first, so at the flake cap every cloud still gets its share.
    spawnTurn = (spawnTurn + 1) % 1024;
    for (let k = 0; k < emitters.length; k++) {
      const em = emitters[(k + spawnTurn) % emitters.length];
      const s = em.rate > 0 && em.span();
      if (!s || s.x1 < 0 || s.x0 > W) continue;
      let n = em.rate * dt;
      const capNow = Math.min(MAX_FLAKES, Math.max(1600, Math.round(H * 3.8)));
      while (n > 0) {
        if (Math.random() < n) {
          if (flakes.length >= capNow) {
            // At the cap: settle the lowest flake into the pile now (it was
            // about to land anyway) so the stream from the clouds never gaps.
            let low = 0;
            for (let i = 1; i < flakes.length; i++) if (flakes[i].y > flakes[low].y) low = i;
            const gone = flakes[low];
            if (!gone.evap && !gone.swept && gone.x >= 0 && gone.x <= W) deposit(gone.x, gone.r * 1.1 * weight(gone.x) * (gone.depositScale || 1));
            flakes.splice(low, 1);
          }
          flakes.push(makeFlake(em, rand(s.x0, s.x1), s.y));
        }
        n -= 1;
      }
    }

    // A slight shifting wind: layered wander with a slow gust envelope, so
    // the fall fans out, calms, and now and then leans haphazardly sideways.
    const t = now / 1000;
    const gustEnv = Math.max(0.15, 0.55 + 0.45 * Math.sin(t * 0.043 + 0.8) + 0.25 * Math.sin(t * 0.011));
    const breeze = gustEnv * (13 * Math.sin(t * 0.37) + 9 * Math.sin(t * 0.83 + 1.3) + 6 * Math.sin(t * 1.7 + 4.0));
    Ledges.frame(emitters.length > 0);

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      if (f.evap) {
        f.a -= dt * 2.2;
        f.r *= 1 - dt * 0.8;
        if (f.a <= 0) { flakes.splice(i, 1); continue; }
      }
      f.phase += dt * (f.flutter || 1.5);
      f.rot += f.spin * dt;
      if (f.swept) {
        // Flurry settles into a gentle fall; the broom's push fades out.
        f.vy += ((f.fall || 34) - f.vy) * Math.min(1, dt * 2.4);
        f.drift *= Math.max(0, 1 - dt * 1.6);
      }
      const py = f.y;
      f.y += f.vy * dt;
      const target = cloudSnowDrift(f, t, breeze);
      f.vx = (f.vx || 0) + (target - (f.vx || 0)) * Math.min(1, dt * 1.3);
      f.x += (Math.sin(f.phase) * f.sway + Math.sin(f.phase * 2.3 + t * 0.9) * 5 +
        (f.swept ? (f.drift || 0) + breeze : f.vx)) * dt;
      if (!f.evap && !f.swept && Ledges.catchFlake(f, py)) { flakes.splice(i, 1); continue; }
      if (f.y >= H - heightAt(f.x) - f.r) {
        if (f.swept) {
          // Swept snow melts where it lands: it reaches the ground but
          // never adds to the pile.
          f.y = H - heightAt(f.x) - f.r;
          f.a -= dt * 4;
          if (f.a <= 0) flakes.splice(i, 1);
          continue;
        }
        if (!f.evap && f.x >= 0 && f.x <= W) deposit(f.x, f.r * 1.1 * weight(f.x) * (f.depositScale || 1));
        flakes.splice(i, 1);
      }
    }

    const b = blower && blower();
    if (b) {
      // Blast snow + any resting candy canes in front of the nozzle.
      blowCanes(b);
      const reach = 110;
      const a = b.dir < 0 ? b.x - reach : b.x - 8;
      const z = b.dir < 0 ? b.x + 8 : b.x + reach;
      let moved = 0;
      for (let i = Math.max(0, Math.floor(a / COL)); i <= Math.min(heights.length - 1, Math.floor(z / COL)); i++) {
        const take = Math.min(heights[i], 160 * dt + heights[i] * 4 * dt);
        heights[i] -= take;
        moved += take;
      }
      if (moved > 0) markHits();
      const kick = Math.min(14, moved * 0.5);
      for (let k = 0; k < kick; k++) {
        puffs.push({
          x: rand(a, z), y: H - rand(0, 10), r: rand(1, 2.6), a: rand(0.5, 0.85),
          vx: b.dir * rand(140, 380), vy: -rand(40, 170), age: 0, life: rand(0.8, 1.6),
        });
      }
      if (Math.random() < dt * 22) {
        puffs.push({
          streak: true, x: b.x, y: b.y + rand(-4, 6), a: 0.45,
          vx: b.dir * rand(380, 520), vy: rand(-20, 30), age: 0, life: rand(0.25, 0.45),
        });
      }
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.gust) {
        if (p.age < 0) continue; // still waiting for the wind to reach it
        p.vx += (p.wind - p.vx) * Math.min(1, dt * 1.2);
        p.vy = Math.min(p.vy + 16 * dt, 20);
        p.x += p.vx * dt;
        p.y += p.vy * dt + Math.sin(p.age * 3 + p.rot) * 6 * dt;
        p.rot += p.spin * dt;
        if (p.age >= p.life) puffs.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.trail) {
        // Young puffs hold the sleigh's spawn velocity so they never
        // fall slower than the descent while the trail head is forming;
        // then they relax to a gentle terminal fall and drift to rest.
        if (p.age < 0.35) p.vy += (p.holdVy - p.vy) * Math.min(1, dt * 10);
        else p.vy += (34 - p.vy) * Math.min(1, dt * 1.8);
        p.vx *= Math.max(0, 1 - 1.5 * dt);
      }
      else if (p.powder) { p.vy = Math.min(p.vy + 70 * dt, 38); p.vx *= 1 - 1.6 * dt; }
      else if (!p.streak) { p.vy += 120 * dt; p.vx *= 1 - 1.2 * dt; }
      if (p.age >= p.life) puffs.splice(i, 1);
    }

    settle();
    draw();
    if (emitters.length || flakes.length || puffs.length || blower || Ledges.busy()) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = null;
    }
  }

  function wake() {
    ensure();
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function emit(span, rate) {
    const em = { span, rate, stop: () => (emitters = emitters.filter((e) => e !== em)) };
    emitters.push(em);
    fading = false;
    clearTimeout(fadeTimer);
    fadeTimer = null;
    wake();
    return em;
  }

  // Constant snow: one persistent emitter across the whole viewport top, no
  // clouds. Rate 0 (or null) stops it; flakes already falling land as usual.
  // suspend()/clear() drop every emitter, so callers re-sync after a resume.
  let constantEm = null;
  function setConstant(rate, vyScale = 1, depositScale = 1) {
    if (!rate) {
      if (constantEm) { constantEm.stop(); constantEm = null; }
      return;
    }
    const fresh = !constantEm || !emitters.includes(constantEm);
    if (fresh) {
      constantEm = emit(() => ({ x0: 0, x1: W, y: -12 }), rate);
      constantEm.constant = true; // small-flake mix + translucent rendering
    }
    constantEm.rate = rate;
    constantEm.vyScale = vyScale;
    constantEm.depositScale = depositScale;
    if (fresh) seedConstantTop(rate);
  }

  // Constant snow starts falling from above: flakes spawn at the top
  // edge and the column fills naturally as they descend — no instant
  // full-screen snow. A tiny top-band seed puts the first flakes on
  // screen within a second of the toggle flipping, so enabling still
  // reads as "snow started" without pre-filling the whole viewport.
  function seedConstantTop(rate) {
    if (!W || !H) return;
    const n = Math.min(20, Math.max(4, Math.round(rate * 2)));
    for (let i = 0; i < n; i++) {
      flakes.push(makeFlake(constantEm, rand(0, W), rand(-12, 40)));
    }
    if (n) wake();
  }

  function setBlower(fn) {
    blower = fn;
    if (fn) wake();
  }

  function fadePile() {
    if (fading || !hasPile()) return;
    fading = true;
    const step = () => {
      if (!fading) return;
      let left = 0;
      for (let i = 0; i < heights.length; i++) {
        heights[i] = Math.max(0, heights[i] - 0.25 - heights[i] * 0.03);
        left += heights[i];
      }
      draw();
      markHits();
      if (left > 0) fadeTimer = setTimeout(step, 40);
      else { fading = false; fadeTimer = null; }
    };
    step();
  }

  function seed() {
    ensure();
    for (let i = 0; i < heights.length; i++) heights[i] = Math.max(heights[i], cap(i * COL) * 0.55);
    draw();
    markHits();
  }

  // Keep the page's settled ground bank while dropping every moving particle/elf.
  function suspend() {
    flakes = []; puffs = []; emitters = []; blower = null;
    fading = false; clearTimeout(fadeTimer); fadeTimer = null;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    clearTimeout(hitsTimer); hitsTimer = null; hitsDirty = false;
    Ledges.clear();
    if (ctx) draw();
  }

  function clear() {
    flakes = [];
    puffs = [];
    emitters = [];
    blower = null;
    fading = false;
    clearTimeout(fadeTimer);
    fadeTimer = null;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    heights.fill(0);
    clearTimeout(hitsTimer);
    hitsTimer = null;
    hitsDirty = false;
    hits.forEach((h) => h.remove());
    hits = [];
    canvas?.remove();
    canvas = ctx = null;
    Ledges.clear();
  }

  function redraw() {
    if (ctx) draw();
  }

  // Loose snow knocked off a surface (a sweeping elf's broom): a flurry of
  // flakes flying off the surface, then a gentle fall beneath the elf's
  // feet to the ground, where they melt away without piling up.
  function drop(x, y, n, driftX = 0, spread = 7) {
    if (!n) return;
    wake();
    for (let i = 0; i < n; i++) {
      const kind = pickFlakeKind(false);
      flakes.push({
        x: x + rand(-spread, spread), y: y + rand(-3, 1), sy: y, r: kind === 4 ? rand(1.6, 3.2) : rand(1.3, 3), a: rand(0.85, 1),
        vy: rand(-24, 4), fall: rand(24, 44), swept: true, phase: Math.random() * 6.28, sway: rand(10, 20),
        drift: driftX + rand(-16, 16), flutter: rand(1.1, 1.9),
        rot: Math.random() * Math.PI, spin: kind === 4 ? rand(-0.4, 0.4) : rand(-1.2, 1.2), kind,
      });
    }
  }

  window.addEventListener("resize", resize);

  // Sleigh runner trail: short-lived powder spawned at the runners'
  // current position, inheriting the sleigh's FULL velocity vector
  // (vx and vy) plus a small backward spray, so the trail head stays
  // glued to the runners through ascent, descent, and level-off. The
  // caller scales n with travel distance so the stream never gaps at
  // descent speed. Young puffs hold their spawn vy (see tick) so they
  // never fall slower than the sleigh is descending.
  function trail(x, y, vx = 0, vy = 0, n = 4, dir = 1) {
    for (let k = 0; k < n && puffs.length < 420; k++) {
      puffs.push({
        x: x + rand(-4, 4), y: y + rand(-3, 3), r: rand(1.3, 3.1), a: rand(0.55, 0.92), powder: true, trail: true,
        vx: vx - dir * rand(15, 55) + rand(-6, 6), vy: vy + rand(-6, 10), holdVy: vy, age: 0, life: rand(0.55, 0.9),
      });
    }
    wake();
  }

  function kick(x, y, dir, n = 3) {
    for (let k = 0; k < n && puffs.length < 420; k++) {
      puffs.push({
        x: x + rand(-8, 8), y: y + rand(-8, 6), r: rand(1.4, 3.4), a: rand(0.6, 0.95), powder: true,
        vx: -dir * rand(60, 200), vy: rand(-70, 5), age: 0, life: rand(2.6, 3.6),
      });
    }
    wake();
  }

  // A gust lifts loose powder off the pine branches: mostly fine powder, with
  // a few whole flakes (plates and clumps among them) tumbling downwind.
  function gust(spots, dir) {
    if (!spots.length) return;
    ensure();
    for (const s of spots) {
      if (puffs.length >= 420) break;
      const flake = Math.random() < 0.45;
      puffs.push({
        gust: true, x: s.x + rand(-4, 4), y: s.y + rand(-4, 4),
        r: flake ? rand(1.6, 2.6) : rand(1, 1.9), a: rand(0.75, 0.95),
        kind: flake ? (Math.random() < 0.6 ? pickFlakeKind(true) : Math.floor(Math.random() * FLAKE_KINDS)) : null,
        rot: Math.random() * Math.PI, spin: rand(-1.5, 1.5),
        vx: dir * rand(15, 45), vy: -rand(8, 24), wind: dir * rand(28, 62),
        age: -rand(0, 0.6), life: rand(2.4, 3.6),
      });
    }
    wake();
  }

  function evaporate() {
    flakes.forEach((f) => (f.evap = true));
    if (flakes.length) wake();
  }

  function setHover(mx, my) {
    if (!canvas) return;
    const over = mx >= 0 && my >= 0 && hasPile() && heightAt(mx) > 2 && my >= H - heightAt(mx) - 10;
    canvas.classList.toggle("back", over);
  }

  return { suspend, emit, setConstant, setBlower, fadePile, seed, clear, heightAt, hasPile, kick, trail, drop, gust, evaporate, setHover, redraw, wake };
})();

// ---------------------------------------------------------- constant-snow bar
// A narrow icy strip on the right edge of the viewport, shown only while
// constant snow is on. The bar stays faintly visible at rest so it can be
// found without hunting (it pulses once when it first appears); hover
// widens it to a scrollbar-like ~14px with a pill thumb so it's easy to
// grab. Pressing the bar adjusts at once — the level jumps to the
// pointer and sliding follows it, at rest size too; the grip caps at
// either end drag the bar itself up or down the edge. Double-click
// turns constant snow (and the bar) off. Only the strip itself takes
// pointer events, so the page underneath stays clickable.
const SnowBar = (() => {
  const TRACK_H = 120; // compact segment; matches .snowbar height in stage.js
  let bar = null, thumb = null, fill = null;
  let drag = null;

  const save = (values) => { try { globalThis.chrome?.storage?.sync?.set(values); } catch {} };

  function paint() {
    if (!bar) return;
    const level = santaSnowClamp01(settings.santaSnowLevel, SANTA_DEFAULTS.santaSnowLevel);
    thumb.style.bottom = `${(level * 100).toFixed(1)}%`;
    fill.style.height = `${(level * 100).toFixed(1)}%`;
    bar.style.top = `${(santaSnowClamp01(settings.santaSnowBarY, SANTA_DEFAULTS.santaSnowBarY) * 100).toFixed(2)}%`;
    bar.setAttribute("aria-valuenow", String(Math.round(level * 100)));
  }

  function levelAt(clientY) {
    const r = bar.getBoundingClientRect();
    return santaSnowLevelFromPoint(clientY, r.top, r.height || TRACK_H);
  }

  function applyLevel(level) {
    settings.santaSnowLevel = level;
    const { rate, vyScale, depositScale } = santaSnowRate(level);
    // Constant snow is decoupled from the appearance/ownership system:
    // the bar only exists while it is on, so the new rate applies at once.
    Snow.setConstant(rate, vyScale, depositScale);
    paint();
  }

  function build() {
    bar = el("div", {
      className: "snowbar",
      title: "Constant snow — drag to adjust, drag the end grips to move the bar, double-click to turn off",
      role: "slider", "aria-label": "Constant snow intensity",
      "aria-valuemin": "0", "aria-valuemax": "100", tabindex: "0",
    });
    el("div", { className: "snowbar-grip top", title: "Drag to move the slider" }, bar);
    const track = el("div", { className: "snowbar-track" }, bar);
    fill = el("div", { className: "snowbar-fill" }, track);
    thumb = el("div", { className: "snowbar-thumb" }, track);
    el("div", { className: "snowbar-grip bottom", title: "Drag to move the slider" }, bar);
    bar.addEventListener("pointerdown", onDown);
    bar.addEventListener("pointermove", onMove);
    bar.addEventListener("pointerup", onUp);
    bar.addEventListener("pointercancel", onUp);
    bar.addEventListener("dblclick", onDoubleClick);
    bar.addEventListener("keydown", onKey);
    // A brief bright pulse when the bar first appears, so the eye catches
    // where the new control lives; it settles to the faint rest state.
    bar.classList.add("intro");
    bar.addEventListener("animationend", () => bar.classList.remove("intro"), { once: true });
    paint();
  }

  function onDown(e) {
    e.preventDefault();
    bar.setPointerCapture?.(e.pointerId);
    // The end grips move the bar; anywhere else adjusts at once — press
    // and slide works at the slim resting size, no hold needed.
    const grip = e.target?.classList?.contains("snowbar-grip");
    drag = {
      id: e.pointerId, startY: e.clientY,
      mode: grip ? "move" : "adjust", moved: false,
    };
    bar.classList.add("active");
    if (drag.mode === "adjust") {
      bar.classList.add("adjusting");
      applyLevel(levelAt(e.clientY)); // jump to the pointer, scrollbar-style
    }
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (Math.abs(e.clientY - drag.startY) > 2) drag.moved = true;
    if (drag.mode === "adjust") {
      applyLevel(levelAt(e.clientY));
    } else {
      settings.santaSnowBarY = santaSnowBarYFromDrag(e.clientY, window.innerHeight);
      paint();
    }
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    bar.classList.remove("active", "adjusting");
    if (drag.mode === "adjust") save({ santaSnowLevel: settings.santaSnowLevel });
    if (drag.mode === "move" && drag.moved) save({ santaSnowBarY: settings.santaSnowBarY });
    drag = null;
  }

  function onDoubleClick(e) {
    e.preventDefault();
    settings.santaConstantSnow = false;
    Snow.setConstant(0);
    sync(false);
    save({ santaConstantSnow: false }); // popup toggle follows via storage
  }

  function onKey(e) {
    const step = e.key === "ArrowUp" ? 0.05 : e.key === "ArrowDown" ? -0.05 : 0;
    if (!step) return;
    e.preventDefault();
    applyLevel(santaSnowClamp01(settings.santaSnowLevel + step, SANTA_DEFAULTS.santaSnowLevel));
    save({ santaSnowLevel: settings.santaSnowLevel });
  }

  function sync(on) {
    if (on) {
      if (!bar || !bar.isConnected) build();
      paint();
    } else if (bar) {
      bar.remove();
      bar = thumb = fill = null;
      drag = null;
    }
  }

  return { sync };
})();
