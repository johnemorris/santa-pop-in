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
  const hits = new Map();
  let hitsDirty = false, hitsTimer = null;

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
    if (!layer || !layer.isConnected || !W) return;
    const used = new Set();
    for (let x = 0; x < W; x += HIT) {
      let top = 0;
      for (let i = Math.floor(x / COL); i < Math.min(heights.length, Math.floor((x + HIT) / COL)); i++)
        top = Math.max(top, heights[i]);
      if (top < 4) continue;
      used.add(x);
      let h = hits.get(x);
      if (!h) {
        h = el("div", { className: "pilehit", style: `left:${x}px;width:${HIT}px;` });
        h.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          onPileClick(x + HIT / 2);
        });
        hits.set(x, h);
      }
      h.title = settings.santaActs.blower ? "Click to call Santa and his leaf blower" : "Click to clear the snow";
      h.style.height = `${Math.min(top, 18)}px`;
      h.style.bottom = `${Math.max(0, top - 18)}px`;
    }
    for (const [x, h] of hits) {
      if (used.has(x)) continue;
      h.remove();
      hits.delete(x);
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
      a: em.constant ? (Math.random() < 1 / 3 ? rand(0.8, 1) : 0.15 + 0.25 * Math.pow(Math.random(), 1.7)) : rand(0.8, 1), // constant snow: 1/3 fully visible like cloud snow, 2/3 at 60-85% transparent skewed transparent
      // Blizzard flakes fall faster: the storm drives them down, and a
      // shorter fall keeps the three-cloud steady state under the cap.
      vy: (kind === 4 ? rand(48, 78) : rand(30, 55)) * (em.heavy ? 1.6 : 1) * (em.vyScale || 1) * (small ? rand(0.55, 0.75) : 1),
      phase: Math.random() * 6.28, sway: small ? rand(22, 38) : rand(14, 30),
      drift: small ? rand(-22, 22) : rand(-14, 14), flutter: small ? rand(1.5, 2.4) : rand(1.1, 1.9), fan: rand(-1, 1), vx: 0,
      rot: Math.random() * Math.PI, spin: kind === 4 ? rand(-0.4, 0.4) : rand(-1.2, 1.2), kind, depositScale: em.depositScale || 1,
      small, constant: Boolean(em.constant),
    };
  }

  function tick(now) {
    // A retired content script can still receive frames after an extension
    // reload even when no focus or visibility event reaches the page.
    if (typeof runtimeAlive === "function" && !runtimeAlive()) {
      invalidateExtension();
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Take turns going first, so at the flake cap every cloud still gets its share.
    spawnTurn = (spawnTurn + 1) % 1024;
    const capNow = Math.min(MAX_FLAKES, Math.max(1600, Math.round(H * 3.8)));
    for (let k = 0; k < emitters.length; k++) {
      const em = emitters[(k + spawnTurn) % emitters.length];
      const s = em.rate > 0 && em.span();
      if (!s || s.x1 < 0 || s.x0 > W) continue;
      let n = em.rate * dt;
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
    hits.clear();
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

  function evaporate(constant) {
    let changed = false;
    for (const flake of flakes) {
      if (flake.constant !== constant) continue;
      flake.evap = changed = true;
    }
    if (changed) wake();
  }

  function setHover(mx, my) {
    if (!canvas) return;
    const over = mx >= 0 && my >= 0 && hasPile() && heightAt(mx) > 2 && my >= H - heightAt(mx) - 10;
    canvas.classList.toggle("back", over);
  }

  return { suspend, emit, setConstant, setBlower, fadePile, seed, clear, heightAt, hasPile, kick, trail, drop, gust, evaporate, setHover, redraw, wake };
})();

// ------------------------------------------------------- constant-snow icon
// A small icy-blue snowflake shown only while constant snow is on (the
// old right-edge slider bar fought the page scrollbar, John, Dec 10).
// It lives along the right side and can be dragged up or down to where
// it suits the page; the spot is remembered. Hovering gives the flake a
// soft icy glow; clicking it drops a slider panel down (or up, near the
// bottom) — drag the thumb or click the track to set how hard it snows
// — and moving away collapses the panel back to the flake. Double-click
// turns constant snow off. Easter egg: drag the flake onto the Advent
// tree and it hangs there as a twinkling ornament (still the snow
// control — click it for the slider); drag it off to take it back, and
// if the tree goes away it snaps back to the right side on its own.
// Only the flake and the open panel take pointer events, so the page
// underneath stays clickable, and the control ghosts like the other
// decorations when a focused textbox sits under it.
const SnowControl = (() => {
  const TRACK_H = 120; // slider track height; matches .snowctl-track in stage.js
  const CLOSE_MS = 400; // grace before the panel collapses after the pointer leaves
  const CLICK_MS = 230; // lets a double-click (turn off) beat the click (open/close)
  const SIZE = 34; // flake button size; matches .snowctl-icon in stage.js
  const WRAP_W = 46; // wrap width (the open panel is the widest child)
  const RIGHT = 22; // px from the right edge in free placement, clear of the scrollbar
  const DRAG_PX = 5; // movement past this turns a press into a drag, not a click
  const SNAP_R = 56; // px from the tree's foliage where a drop hangs the flake as an ornament
  const PANEL_SPACE = 158; // icon + panel + gap: below this much room, the panel opens upward
  const SNAP_BACK_MS = 450; // grace for a tree remount (preview restore) before snapping right
  const FLAKE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="#38bdf8" stroke-width="1.7" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M12 2 9.8 4.6M12 2l2.2 2.6M12 22l-2.2-2.6M12 22l2.2-2.6M3.3 7l3.4.4M3.3 7l.7 3.3M20.7 17l-3.4-.4M20.7 17l-.7-3.3M20.7 7l-3.4.4M20.7 7l-.7 3.3M3.3 17l3.4-.4M3.3 17l.7-3.3"/></g><circle cx="12" cy="12" r="1.6" fill="#e0f2fe" stroke="#0284c7" stroke-width=".8"/></svg>`;
  let wrap = null, icon = null, track = null, thumb = null, fill = null;
  let open = false, drag = null, move = null, closeTimer = null, clickTimer = null, ctl = null, ghostRaf = 0;
  let pendingLevel = null, levelSaveTimer = null;
  let posY = 12; // remembered top offset in free placement (adopt() reads the saved value at build)
  let orn = null; // [nx, ny] on the tree's cone while the flake hangs as an ornament, else null
  let ornCy = 0; // last on-tree center Y (px), so a snap-back lands at the tree's height
  let snapTimer = null, suppressClick = false, lastDragEnd = -Infinity;

  const save = (values) => { try { globalThis.chrome?.storage?.sync?.set(values)?.catch?.(() => {}); } catch {} };
  function saveLevel() {
    clearTimeout(levelSaveTimer);
    levelSaveTimer = null;
    if (pendingLevel === null) return;
    save({ santaSnowLevel: pendingLevel });
    pendingLevel = null;
  }
  const viewW = () => document.documentElement?.clientWidth || window.innerWidth;
  const treeRect = () => (typeof Advent !== "undefined" ? Advent.treeRect?.() || null : null);

  // Adopt the remembered placement from settings (load, cross-tab sync).
  function adopt() {
    if (move) return; // never yank the flake out of the user's hand
    posY = santaSnowFlakeClampY(settings.santaSnowFlakeY, window.innerHeight, SIZE);
    orn = santaSnowFlakeOrnValid(settings.santaSnowFlakeOrn);
  }

  // Put the flake where it belongs: centered on its tree spot while it
  // hangs as an ornament, else at its remembered height on the right.
  // The panel opens upward when there isn't room below.
  function place() {
    if (!wrap) return;
    const vw = viewW(), vh = window.innerHeight;
    const rect = orn ? treeRect() : null;
    let cx, cy;
    if (rect) {
      cx = rect.left + orn[0] * rect.width;
      cy = rect.top + orn[1] * rect.height;
      ornCy = cy;
    } else {
      posY = santaSnowFlakeClampY(posY, vh, SIZE);
      cx = vw - RIGHT - SIZE / 2;
      cy = posY + SIZE / 2;
    }
    wrap.classList.toggle("orn", Boolean(rect));
    const up = cy - SIZE / 2 + PANEL_SPACE > vh;
    wrap.classList.toggle("up", up);
    const iconLeft = Math.min(Math.max(cx - SIZE / 2, 2), Math.max(2, vw - SIZE - 2));
    wrap.style.left = `${(iconLeft - (WRAP_W - SIZE)).toFixed(1)}px`;
    wrap.style.top = `${(up ? cy - SIZE / 2 - (PANEL_SPACE - SIZE) : cy - SIZE / 2).toFixed(1)}px`;
    checkGhost();
  }

  // The tree mounted or went away (Advent calls this): re-place on the
  // tree when it stands; when it is gone, snap back to the right side
  // after a short grace (a preview dismantle remounts the tree in the
  // same breath and keeps its ornament). Snapping back clears the
  // ornament spot, so a returning tree never re-hangs the flake alone.
  function snapRightNow() {
    clearTimeout(snapTimer); snapTimer = null;
    if (!wrap || !orn) { place(); return; }
    orn = null;
    settings.santaSnowFlakeOrn = null;
    posY = santaSnowFlakeClampY(ornCy - SIZE / 2, window.innerHeight, SIZE);
    settings.santaSnowFlakeY = posY;
    if (open) setOpen(false);
    save({ santaSnowFlakeOrn: null, santaSnowFlakeY: posY });
    place();
  }

  function treeChanged() {
    if (!wrap) return;
    if (treeRect() || !santaAdventSeason()) {
      clearTimeout(snapTimer); snapTimer = null;
      place();
      return;
    }
    if (!orn || snapTimer) return;
    snapTimer = setTimeout(() => {
      snapTimer = null;
      if (!wrap || !orn || treeRect() || !santaAdventSeason()) { place(); return; }
      snapRightNow();
    }, SNAP_BACK_MS);
  }

  // A real dismantle just began (John, Dec 10): the tree is committed
  // to coming down, so the ornamented flake snaps right immediately —
  // no grace wait. Preview dismantles never call this.
  function dismantleStarted() {
    if (!wrap || !orn) return;
    snapRightNow();
  }

  function paint() {
    if (!wrap) return;
    const level = santaSnowClamp01(settings.santaSnowLevel, SANTA_DEFAULTS.santaSnowLevel);
    thumb.style.bottom = `${(level * 100).toFixed(1)}%`;
    fill.style.height = `${(level * 100).toFixed(1)}%`;
    track.setAttribute("aria-valuenow", String(Math.round(level * 100)));
    icon.setAttribute("aria-expanded", String(open));
  }

  function levelAt(clientY) {
    const r = track.getBoundingClientRect();
    return santaSnowLevelFromPoint(clientY, r.top, r.height || TRACK_H);
  }

  function applyLevel(level) {
    settings.santaSnowLevel = level;
    const { rate, vyScale, depositScale } = santaSnowRate(level);
    // Constant snow is decoupled from the appearance/ownership system:
    // the control only exists while it is on, so the new rate applies at once.
    Snow.setConstant(rate, vyScale, depositScale);
    paint();
  }

  function setOpen(next, focusTrack = false) {
    open = Boolean(next);
    wrap.classList.toggle("open", open);
    paint();
    place(); // the panel flips up near the bottom; keep it on screen
    if (open && focusTrack) track.focus();
    checkGhost();
  }

  function cancelClose() { clearTimeout(closeTimer); closeTimer = null; }
  function scheduleClose() {
    cancelClose();
    closeTimer = setTimeout(() => {
      closeTimer = null;
      if (open && !drag && !track.matches(":focus")) setOpen(false);
    }, CLOSE_MS);
  }

  // Textbox protection: a focused text field under the control ghosts it
  // (and an open panel closes) so typing is never covered or blocked.
  function checkGhost() {
    ghostRaf = 0;
    if (!wrap) return;
    const edRect = santaFocusedEditable()?.getBoundingClientRect?.() || null;
    if (edRect && open && !drag && !move && santaRectsIntersect(edRect, wrap.getBoundingClientRect())) setOpen(false);
    const over = Boolean(edRect) && santaRectsIntersect(edRect, icon.getBoundingClientRect());
    wrap.classList.toggle("ghost", over && !drag && !move);
  }
  function queueGhost() { if (wrap && !ghostRaf) ghostRaf = requestAnimationFrame(checkGhost); }

  function build() {
    ctl = new AbortController();
    const { signal } = ctl;
    wrap = el("div", { className: "snowctl" });
    icon = el("button", {
      className: "snowctl-icon", type: "button",
      title: "Constant snow — click to adjust, drag to move (try the tree!), double-click to turn off",
    }, wrap);
    icon.setAttribute("aria-label", "Constant snow intensity controls");
    icon.setAttribute("aria-haspopup", "true");
    icon.setAttribute("aria-expanded", "false");
    icon.innerHTML = FLAKE_SVG;
    const panel = el("div", { className: "snowctl-panel" }, wrap);
    track = el("div", { className: "snowctl-track", tabIndex: 0 }, panel);
    track.setAttribute("role", "slider");
    track.setAttribute("aria-label", "Constant snow intensity");
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-orientation", "vertical");
    fill = el("div", { className: "snowctl-fill" }, track);
    thumb = el("div", { className: "snowctl-thumb" }, track);

    wrap.addEventListener("mouseenter", cancelClose, { signal });
    wrap.addEventListener("mouseleave", () => { if (open) scheduleClose(); }, { signal });
    icon.addEventListener("click", (e) => {
      if (suppressClick && e.detail !== 0) { suppressClick = false; return; }
      suppressClick = false;
      // Keyboard clicks (detail 0) toggle at once; pointer clicks wait a
      // beat so a double-click can turn snow off instead of toggling twice.
      if (e.detail === 0) { setOpen(!open, !open); return; }
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => { clickTimer = null; setOpen(!open); }, CLICK_MS);
    }, { signal });
    icon.addEventListener("dblclick", (e) => {
      e.preventDefault();
      if (performance.now() - lastDragEnd < 400) return; // two quick drags are not a double-click
      clearTimeout(clickTimer); clickTimer = null;
      settings.santaConstantSnow = false;
      Snow.setConstant(0);
      Snow.evaporate(true);
      sync(false);
      save({ santaConstantSnow: false }); // popup toggle follows via storage
    }, { signal });
    // Drag the flake: past a few px the press becomes a move (the click
    // is suppressed), the flake follows the pointer, and dropping it
    // near the Advent tree hangs it there as an ornament. Dropping it
    // anywhere else parks it on the right at that height, remembered.
    icon.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      suppressClick = false;
      const r = icon.getBoundingClientRect();
      move = { id: e.pointerId, startX: e.clientX, startY: e.clientY, offX: e.clientX - (r.left + SIZE / 2), offY: e.clientY - (r.top + SIZE / 2), moved: false, cx: r.left + SIZE / 2, cy: r.top + SIZE / 2, near: null };
      icon.setPointerCapture?.(e.pointerId);
    }, { signal });
    icon.addEventListener("pointermove", (e) => {
      if (!move || e.pointerId !== move.id) return;
      if (!move.moved && Math.hypot(e.clientX - move.startX, e.clientY - move.startY) <= DRAG_PX) return;
      if (!move.moved) {
        move.moved = true;
        clearTimeout(clickTimer); clickTimer = null;
        if (open) setOpen(false);
        wrap.classList.add("dragging");
        // Hold the tree's hover/textbox fade off for the whole drag:
        // dragging the flake TO the tree must not ghost the tree.
        (typeof Advent !== "undefined" ? Advent : null)?.dragHold?.(true);
      }
      move.cx = e.clientX - move.offX;
      move.cy = e.clientY - move.offY;
      const vw = viewW(), vh = window.innerHeight;
      const iconLeft = Math.min(Math.max(move.cx - SIZE / 2, 2), Math.max(2, vw - SIZE - 2));
      wrap.style.left = `${(iconLeft - (WRAP_W - SIZE)).toFixed(1)}px`;
      wrap.style.top = `${santaSnowFlakeClampY(move.cy - SIZE / 2, vh, SIZE).toFixed(1)}px`;
      move.near = santaSnowFlakeTreeSnap(move.cx, move.cy, treeRect(), SNAP_R);
      wrap.classList.toggle("near", Boolean(move.near));
      checkGhost();
    }, { signal });
    const endMove = (e) => {
      if (!move || e.pointerId !== move.id) return;
      const m = move;
      move = null;
      wrap.classList.remove("dragging", "near");
      if (!m.moved) return;
      (typeof Advent !== "undefined" ? Advent : null)?.dragHold?.(false);
      if (e.type !== "pointerup") { place(); return; }
      suppressClick = true;
      lastDragEnd = performance.now();
      if (m.near) {
        orn = m.near;
        settings.santaSnowFlakeOrn = orn;
        save({ santaSnowFlakeOrn: orn });
      } else {
        orn = null;
        settings.santaSnowFlakeOrn = null;
        posY = santaSnowFlakeClampY(m.cy - SIZE / 2, window.innerHeight, SIZE);
        settings.santaSnowFlakeY = posY;
        save({ santaSnowFlakeOrn: null, santaSnowFlakeY: posY });
      }
      place();
    };
    icon.addEventListener("pointerup", endMove, { signal });
    icon.addEventListener("pointercancel", endMove, { signal });
    icon.addEventListener("lostpointercapture", endMove, { signal });
    track.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      track.setPointerCapture?.(e.pointerId);
      drag = { id: e.pointerId };
      cancelClose();
      applyLevel(levelAt(e.clientY)); // click on the track jumps to the pointer
    }, { signal });
    track.addEventListener("pointermove", (e) => {
      if (drag && e.pointerId === drag.id) applyLevel(levelAt(e.clientY));
    }, { signal });
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      pendingLevel = settings.santaSnowLevel;
      saveLevel();
      if (open && !wrap.matches(":hover")) scheduleClose();
      checkGhost();
    };
    track.addEventListener("pointerup", endDrag, { signal });
    track.addEventListener("pointercancel", endDrag, { signal });
    track.addEventListener("lostpointercapture", endDrag, { signal });
    track.addEventListener("blur", () => { if (open && !wrap.matches(":hover")) scheduleClose(); }, { signal });
    wrap.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); icon.focus(); return; }
      if (!open) {
        // Closed: arrows move the flake (up/down the right side, or
        // sliding along the tree while it hangs there); Escape takes a
        // tree ornament back to the right side.
        if (e.key === "Escape" && orn) {
          e.preventDefault();
          orn = null;
          settings.santaSnowFlakeOrn = null;
          posY = santaSnowFlakeClampY(ornCy - SIZE / 2, window.innerHeight, SIZE);
          settings.santaSnowFlakeY = posY;
          save({ santaSnowFlakeOrn: null, santaSnowFlakeY: posY });
          place();
          return;
        }
        const dx = e.key === "ArrowRight" ? 10 : e.key === "ArrowLeft" ? -10 : 0;
        const dy = e.key === "ArrowDown" ? 10 : e.key === "ArrowUp" ? -10 : 0;
        if (!dx && !dy) return;
        e.preventDefault();
        const rect = orn ? treeRect() : null;
        if (rect) {
          const snapped = santaSnowFlakeTreeSnap(rect.left + orn[0] * rect.width + dx, rect.top + orn[1] * rect.height + dy, rect, Infinity);
          if (snapped) { orn = snapped; settings.santaSnowFlakeOrn = orn; save({ santaSnowFlakeOrn: orn }); }
        } else if (dy) {
          posY = santaSnowFlakeClampY(posY + dy, window.innerHeight, SIZE);
          settings.santaSnowFlakeY = posY;
          save({ santaSnowFlakeY: posY });
        }
        place();
        return;
      }
      const step = e.key === "ArrowUp" || e.key === "ArrowRight" ? 0.05
        : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -0.05
        : e.key === "PageUp" ? 0.2 : e.key === "PageDown" ? -0.2 : 0;
      const target = e.key === "Home" ? 0 : e.key === "End" ? 1 : null;
      if (!step && target === null) return;
      e.preventDefault();
      applyLevel(target !== null ? target : santaSnowClamp01(settings.santaSnowLevel + step, SANTA_DEFAULTS.santaSnowLevel));
      pendingLevel = settings.santaSnowLevel;
      clearTimeout(levelSaveTimer);
      levelSaveTimer = setTimeout(saveLevel, 400);
    }, { signal });
    document.addEventListener("focusin", queueGhost, { signal, capture: true });
    document.addEventListener("focusout", queueGhost, { signal, capture: true });
    document.addEventListener("scroll", queueGhost, { signal, capture: true, passive: true });
    window.addEventListener("resize", () => { place(); queueGhost(); }, { signal }); // re-clamp to the new viewport; the ornament follows the tree
    // A brief bright pulse when the flake first appears, so the eye
    // catches where the new control lives; it settles to the rest state.
    wrap.classList.add("intro");
    wrap.addEventListener("animationend", () => wrap?.classList.remove("intro"), { signal, once: true });
    adopt();
    paint();
    place();
  }

  function sync(on) {
    if (on) {
      if (!wrap || !wrap.isConnected) build();
      adopt();
      if (pendingLevel !== null) settings.santaSnowLevel = pendingLevel;
      paint();
      place();
      // A saved ornament spot with no tree standing snaps right (the
      // tree may have been taken down on another tab).
      if (orn && !treeRect()) treeChanged();
    } else if (wrap) {
      saveLevel();
      if (move?.moved) (typeof Advent !== "undefined" ? Advent : null)?.dragHold?.(false);
      clearTimeout(closeTimer); clearTimeout(clickTimer); clearTimeout(snapTimer);
      if (ghostRaf) cancelAnimationFrame(ghostRaf);
      ctl?.abort();
      wrap.remove();
      wrap = icon = track = thumb = fill = null;
      open = false; drag = null; move = null; closeTimer = clickTimer = ctl = null; ghostRaf = 0; snapTimer = null;
      suppressClick = false;
    }
  }

  return { sync, treeChanged, dismantleStarted };
})();
