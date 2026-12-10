// Santa Pop-In content script: Santa's acts: peek, walk, sleigh, countdown sign, rope drop, snow cloud, blower.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// --------------------------------------------------------------------- acts
let lastPeekSide = null;

async function actPeek(signal) {
  const sc = sizeScale();
  const fromLeft =
    lastPeekSide === "left" ? false : lastPeekSide === "right" ? true : Math.random() < 0.5;
  lastPeekSide = fromLeft ? "left" : "right";

  const w = Math.round(200 * sc);
  const actor = el("div", {
    className: "actor",
    style: `bottom:15%;${fromLeft ? "left:0" : "left:auto;right:0"};`,
  });
  const body = el(
    "img",
    { src: url("images/peek-santa.webp"), alt: "", style: `width:${w}px;height:auto;transform-origin:50% 90%;` },
    actor
  );
  const flip = fromLeft ? " scaleX(-1)" : "";
  const hidden = Math.round((fromLeft ? -220 : 220) * sc);
  const shown = Math.round((fromLeft ? -50 : 50) * sc);
  const peekOut = Math.round((fromLeft ? -150 : 150) * sc); // first, a cautious half-peek
  const trip = actor.animate(
    [
      { transform: `translateX(${hidden}px)${flip}`, easing: "ease-out" },
      { transform: `translateX(${peekOut}px)${flip}`, offset: 0.1, easing: "ease-in" },
      { transform: `translateX(${peekOut}px)${flip}`, offset: 0.18, easing: "cubic-bezier(.34,1.56,.64,1)" },
      { transform: `translateX(${shown}px)${flip}`, offset: 0.3 },
      { transform: `translateX(${shown}px)${flip}`, offset: 0.78, easing: "cubic-bezier(.55,0,.75,.2)" },
      { transform: `translateX(${hidden}px)${flip}` },
    ],
    { duration: 7000, fill: "forwards" }
  );
  // A little curious head-tilt while he's out.
  sleep(3000, signal).then(() => {
    if (signal.aborted || !body.isConnected || body.getAnimations().length) return;
    body.animate(
      [
        { transform: "rotate(0)" },
        { transform: "rotate(-7deg)", offset: 0.3 },
        { transform: "rotate(4deg)", offset: 0.65 },
        { transform: "rotate(0)" },
      ],
      { duration: 1400, easing: "ease-in-out" }
    );
  });
  makeDanceable(actor, body, () => trip, signal, HOP_FRAMES, 1300);
  await played(trip, signal);
  actor.remove();
}

async function actWalk(signal) {
  const W = window.innerWidth;
  const width = Math.round(140 * sizeScale() * rand(0.95, 1.1));
  const ltr = Math.random() < 0.5;

  const actor = el("div", { className: "actor", style: `bottom:${4 + Snow.heightAt(W / 2) * 0.5}px;` });
  addShadow(actor);
  const body = createRiggedSprite(url("images/santa-walk.webp"), width, "rig-walk", "waddle", actor);
  const { trip, duration } = crossScreen(actor, ltr, width, { speed: 85 }); // ~85 px/s stroll
  makeDanceable(actor, body, () => trip, signal);
  // The sack is on Santa's back: left side when walking right.
  scheduleCanes(actor, () => (ltr ? 0.18 : 0.82), duration, signal, Math.floor(rand(1, 4)));
  const stopBells = Sound.walk(signal);
  try {
    await played(trip, signal);
  } finally {
    stopBells();
    actor.remove();
  }
}

// Twinkling trail behind the sleigh.
function sparkle(x, y, golden = false) {
  const s = el("div", { className: "spark" + (golden ? " gold" : ""), style: `left:${x}px;top:${y}px;` });
  s.animate(
    [
      { transform: "scale(.4)", opacity: 0.95 },
      { transform: `translate(${rand(-8, 8)}px,${rand(8, 24)}px) scale(${rand(0.8, 1.5)})`, opacity: 0 },
    ],
    { duration: rand(700, 1250), easing: "ease-out" }
  ).onfinish = () => s.remove();
}

// Santa doesn't always ride the same way: the classic, a lounge with a wave,
// a handstand, a role swap, or an elf riding along. Never the same twice running.
// Every flying pose is rigged: the single reindeer gallops with the same
// leg action as the full team (front/hind clip pairs swinging in
// opposition). All four flying sprites share the deer's position, so one
// rig class (rig-sleigh) serves them all.
const SLEIGH_POSES = [
  { img: "images/sleigh.webp", rig: true },
  { img: "images/sleigh-lounge.webp", rig: true, wave: true }, // raised hand waves as he flies by
  { img: "images/sleigh-handstand.webp", rig: true, canes: 7, pocket: [0.2, 0.34, 0.36] }, // upside down: candy canes fall out of his pockets
  // Role swap: Santa runs on foot pulling the sled (rigged legs swing from the hips), so it never takes off.
  { img: "images/sleigh-swap.webp", legs: { img: "images/santa-leg.webp", hips: [0.783, 0.828], top: 0.69, w: 0.068 }, ground: true },
  { img: "images/sleigh-elf.webp", rig: true },
];
let lastPose = -1;
function pickSleighPose() {
  let i;
  do i = Math.floor(Math.random() * SLEIGH_POSES.length);
  while (i === lastPose && SLEIGH_POSES.length > 1);
  lastPose = i;
  return SLEIGH_POSES[i];
}

// The full reindeer team, Dec 18-24: four pairs in harness, Rudolph leading
// as the ninth on Dec 24. Santa rides the traditional large red sleigh —
// gold trim, jingle bells, gold runners, a huge toy sack overflowing behind
// him — holding the reins in one hand and waving with the other (the raised
// arm is a rig layer swinging from the shoulder). Full-team flights are
// plain flybys with the wave — the single-reindeer trick poses (handstand,
// role swap) stay with the classic sleigh.
function buildTeamSleigh(actor, variant, width) {
  const body = el("div", { className: "team-sleigh", style: `width:${width}px;aspect-ratio:100/40;` }, actor);
  // Sleigh rig: torso layer with the waving arm cut out, arm layer on top.
  // The big red sleigh takes 40% of the team width; its reins run the full
  // sprite width so they meet the rear pair's harness lines.
  const sleigh = el("div", { className: "rig rig-teamsleigh", style: "left:0%;bottom:0%;width:40%;" }, body);
  el("img", { className: "rig-sizer", src: SANTA_TEAM_SLEIGH, alt: "" }, sleigh);
  el("img", { className: "rig-part torso", src: SANTA_TEAM_SLEIGH, alt: "" }, sleigh);
  el("img", { className: "rig-part wave-band", src: SANTA_TEAM_SLEIGH, alt: "" }, sleigh);
  el("img", { className: "rig-part wave-arm", src: SANTA_TEAM_SLEIGH, alt: "" }, sleigh);
  const rudolph = variant === "rudolph";
  const spacing = rudolph ? 14.5 : 16;
  const rearLeft = rudolph ? 24 : 26;
  // Reins: SVG paths from the sleigh-front bells to each rear pair's
  // harness ring, routed through the deer sprite's baked trace geometry.
  // The sprite's two traces converge at sprite (0.5%, 64.5%) — body
  // (rearLeft + 0.5, 34.4) near row, (rearLeft + 3.9, 28.35) far row —
  // then diverge to the ring at sprite (73%, 55%). Routing the SVG
  // through that convergence point keeps the lines collinear with the
  // baked traces; the old straight bells->ring line passed ~19px above
  // the stub ends and left them dangling mid-gap. Endpoints extend just
  // past the ring so they tuck under the deer (near row z3) or land on
  // the ring (far row z1). Coordinates are body units (viewBox 100x40);
  // bells at (24.6, 30.7), where the sleigh sprite's own rein segment
  // from Santa's hand ends.
  const reins = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  reins.setAttribute("class", "team-reins");
  reins.setAttribute("viewBox", "0 0 100 40");
  reins.setAttribute("preserveAspectRatio", "none");
  const reinPath = (cx, cy, mx, my, rx, ry) => {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", `M24.6 30.7 Q${cx - 1.6} ${cy - 0.8} ${cx} ${cy} L${mx} ${my} ${rx} ${ry}`);
    reins.appendChild(p);
  };
  // Near rear pair: convergence (rearLeft+0.5, 34.4), ring (rearLeft+18.25, 33.2/34.1)
  reinPath(rearLeft + 0.5, 34.4, rearLeft + 9, 33.8, rearLeft + 19.25, 33.1);
  reinPath(rearLeft + 0.5, 34.5, rearLeft + 9, 34.2, rearLeft + 19.25, 34.1);
  // Far rear pair: convergence (rearLeft+3.9, 28.35), ring (rearLeft+20.3, 27.3/28.0)
  reinPath(rearLeft + 3.9, 28.35, rearLeft + 12, 27.8, rearLeft + 21.3, 27.2);
  reinPath(rearLeft + 3.9, 28.45, rearLeft + 12, 28.2, rearLeft + 21.3, 28.0);
  body.appendChild(reins);
  const deer = (src, left, bottom, w, z, far) => {
    const rig = createRiggedSprite(src, 100, "rig-deer", "gallop", body);
    rig.style.cssText = `left:${left}%;bottom:${bottom}%;width:${w}%;z-index:${z};${far ? "filter:brightness(.85) saturate(.92);" : ""}`;
    return rig;
  };
  // Far row first (behind), then the near row. No per-deer phase offset:
  // the whole team gallops in sync, legs and bob in unison, front/hind
  // pairs opposing within each deer.
  for (let pair = 3; pair >= 0; pair--) {
    const left = rearLeft + (3 - pair) * spacing;
    deer(SANTA_TEAM_DEER, left + 3.5, 19, 23, 1, true);
  }
  if (rudolph) {
    const rud = deer(SANTA_TEAM_RUDOLPH, 75, 8, 25, 2, false);
    // Rudolph's nose actually glows: a pulsing red halo over the nose
    // (sprite nose measured at ~92% x, ~40% y), riding the rig so it
    // tracks the gallop bob. CSS: .rudolph-glow in stage.js.
    el("div", { className: "rudolph-glow" }, rud);
  }
  for (let pair = 3; pair >= 0; pair--) {
    const left = rearLeft + (3 - pair) * spacing;
    deer(SANTA_TEAM_DEER, left, 3, 25, 3, false);
  }
  return body;
}

// TODO: temporary preview drawer — remove after Dec 24 season.
// One-shot team override set by the Advanced preview buttons; consumed by
// the next sleigh flight and never persisted.
let sleighTeamPreview = null;
async function actSleigh(signal) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const holiday = isChristmasHoliday();
  const team = sleighTeamPreview || santaSleighTeam();
  sleighTeamPreview = null;
  const teamFlight = team !== "normal";
  const width = teamFlight
    ? Math.round(Math.min(620, W * 0.54) * sizeScale())
    : Math.round(Math.min(340, W * 0.28) * sizeScale());
  const ltr = Math.random() < 0.5;
  const dir = ltr ? 1 : -1;
  const flip = ltr ? "" : " scaleX(-1)";
  const from = ltr ? -width - 10 : W + 10;
  const to = ltr ? W + 10 : -width - 10;
  const pose = teamFlight ? { team: true } : pickSleighPose();
  const duration = ((W + width + 20) / (pose.ground ? 150 : teamFlight ? 230 : 210)) * 1000; // reindeer are quick, Santa on foot less so
  const lift = pose.ground ? 0 : Math.min(170, H * 0.24) * rand(0.7, 1);

  // Run along the ground, take off in a gentle arc, glide back down.
  const N = 24;
  const frames = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = from + (to - from) * t;
    const arc = t < 0.12 ? 0 : Math.sin(Math.PI * Math.min(1, (t - 0.12) / 0.8));
    const y = -lift * Math.pow(Math.max(0, arc), 1.4);
    const slope = Math.cos(Math.PI * Math.min(1, Math.max(0, (t - 0.12) / 0.8)));
    const tilt = pose.ground || t < 0.12 || t > 0.92 ? 0 : -dir * 7 * slope;
    frames.push({ transform: `translate(${x}px,${y}px) rotate(${tilt}deg)${flip}`, offset: t });
  }

  const bottomOff = 6 + Snow.heightAt(W / 2) * 0.5;
  const actor = el("div", { className: "actor", style: `bottom:${bottomOff}px;` });
  const body = teamFlight
    ? buildTeamSleigh(actor, team, width)
    : pose.rig
      ? createRiggedSprite(url(pose.img), width, "rig-sleigh", "gallop", actor)
      : el("div", { className: "rig gallop", style: `width:${width}px;` }, actor);
  if (!teamFlight && !pose.rig) el("img", { src: url(pose.img), alt: "", style: "width:100%;height:auto;" }, body);
  if (pose.wave) {
    // Raised-hand wave: the arm is its own rig layer swinging from the
    // shoulder (clip geometry in stage.js, .rig-sleigh-wave).
    body.classList.add("rig-sleigh-wave");
    el("img", { className: "rig-part wave-band", src: url(pose.img), alt: "" }, body);
    el("img", { className: "rig-part wave-arm", src: url(pose.img), alt: "" }, body);
  }
  if (pose.legs) {
    // Two legs behind the coat, swinging front-to-back in opposite phase: a real running stride.
    const L = pose.legs;
    body.style.position = "relative";
    body.querySelector("img").style.position = "relative"; // keep the coat painted over the hips
    L.hips.forEach((hx, i) => {
      const leg = el("img", {
        src: url(L.img), alt: "", className: `santa-leg${i === 0 ? " far" : ""}`,
        style: `left:${((hx - L.w / 2) * 100).toFixed(2)}%;top:${(L.top * 100).toFixed(2)}%;width:${(L.w * 100).toFixed(2)}%;`,
      }, body);
      body.insertBefore(leg, body.firstChild);
    });
  }
  const trip = actor.animate(frames, { duration, easing: "linear", fill: "forwards" });
  const stopBells = Sound.sleigh(signal);
  makeDanceable(actor, body, () => trip, signal, HOP_FRAMES, 1100);
  const caneX = pose.pocket
    ? () => { const f = rand(pose.pocket[0], pose.pocket[1]); return ltr ? f : 1 - f; } // out of his upside-down pockets
    : () => (ltr ? 0.08 : 0.92);
  scheduleCanes(actor, caneX, duration, signal, pose.canes || (holiday ? 2 : Math.random() < 0.5 ? 1 : 0), pose.pocket ? pose.pocket[2] : 0.45);

  // Runner anchor: the rear of the runners, where both trails spawn.
  // Computed analytically from the flight keyframes — position, arc,
  // and tilt rotation of the runner point — never from the live rect.
  // The rect's bounding-box bottom sinks below the real runners as the
  // descent tilt grows (and drops off-canvas near touchdown), which
  // spawned the powder increasingly far below the sleigh the closer it
  // got to the ground. Team runners sit at the body's rear ~3%; the
  // classic sprite's runners end around 8%.
  const flightAt = () => {
    const t = Math.min(1, Math.max(0, (trip.currentTime || 0) / duration));
    const s = Math.min(1, Math.max(0, (t - 0.12) / 0.8));
    const arc = t < 0.12 ? 0 : Math.sin(Math.PI * s);
    const yOff = -lift * Math.pow(Math.max(0, arc), 1.4);
    const slope = Math.cos(Math.PI * s);
    const tilt = (pose.ground || t < 0.12 || t > 0.92 ? 0 : -dir * 7 * slope) * Math.PI / 180;
    const x = from + (to - from) * t;
    const h = actor.offsetHeight || width * 0.4;
    const f = teamFlight ? 0.03 : 0.08;
    const px = (ltr ? f : 1 - f) * width;
    const py = h;
    const cx = width / 2;
    const cy = h / 2;
    const rx = cx + (px - cx) * Math.cos(tilt) - (py - cy) * Math.sin(tilt);
    const ry = cy + (px - cx) * Math.sin(tilt) + (py - cy) * Math.cos(tilt);
    const vy = t < 0.12 || t > 0.92 || arc <= 0
      ? 0
      : -lift * 1.4 * Math.pow(arc, 0.4) * slope * Math.PI / (0.8 * duration / 1000);
    return { x: x + rx, y: H - bottomOff - h + yOff + ry, vx: (to - from) / (duration / 1000), vy, t, h };
  };
  const trail = setInterval(() => {
    if (!actor.isConnected || trip.playState !== "running" || pose.ground) return;
    const a = flightAt();
    if (a.t < 0.14) return; // still on the ground
    if (Math.random() < (holiday ? 0.72 : 0.35)) {
      sparkle(a.x, a.y - a.h * rand(0.02, 0.2), holiday);
    }
  }, 65);
  // Snow flying off the runners the whole way, a big spray on take-off
  // and landing. Spawn is distance-scaled (two puffs per ~12px of
  // travel) so the trail stays continuous at descent speed, and each
  // puff inherits the sleigh's full velocity vector.
  let lastA = null;
  let distAcc = 0;
  const powder = setInterval(() => {
    if (!actor.isConnected || trip.playState !== "running") return;
    const a = flightAt();
    if (lastA) distAcc += Math.hypot(a.x - lastA.x, a.y - lastA.y);
    lastA = a;
    const grounded = pose.ground || a.t < 0.14 || a.t > 0.9;
    let n = Math.floor(distAcc / 12) * 2;
    distAcc -= Math.floor(distAcc / 12) * 12;
    if (grounded) n += 3;
    if (n > 0) Snow.trail(a.x, a.y - 2, a.vx, a.vy, Math.min(n, 10), dir);
  }, 30);
  try {
    await played(trip, signal);
  } finally {
    stopBells();
    clearInterval(trail);
    clearInterval(powder);
    actor.remove();
  }
}

// Handcrafted festive countdown sign held by Santa (accurate to browser local date).
let signSeq = 0;
function countdownSignSVG(days) {
  const id = `sg${++signSeq}`;
  const isDay = days === 0;
  const isEve = days === 1;
  const headline = isDay ? "MERRY" : String(days);
  const sub1 = isDay ? "CHRISTMAS!" : isEve ? "day until" : "days to";
  const sub2 = isDay ? "Ho Ho Ho!" : "Christmas!";
  const headlineSize = isDay ? 22 : days >= 100 ? 34 : 40;

  return `<svg class="sign-board" width="154" height="148" viewBox="0 0 154 148" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="10" height="10" fill="#ffffff"/>
        <rect width="5" height="10" fill="#c1121f"/>
      </pattern>
      <linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffdf8"/>
        <stop offset="1" stop-color="#fef3c7"/>
      </linearGradient>
    </defs>
    <!-- Wooden handle post -->
    <rect x="70" y="96" width="14" height="52" rx="4" fill="#8b5a2b" stroke="#5c3a1d" stroke-width="2"/>
    <!-- Candy-cane border frame -->
    <rect x="6" y="10" width="142" height="94" rx="14" fill="url(#${id})" stroke="#991b1b" stroke-width="2"/>
    <!-- Warm snow-cream sign board -->
    <rect x="13" y="17" width="128" height="80" rx="9" fill="url(#${id}p)" stroke="#e5c799" stroke-width="1.5"/>
    <!-- Holly corner accent -->
    <g transform="translate(126,18)">
      <ellipse cx="-8" cy="2" rx="9" ry="4.5" transform="rotate(-24)" fill="#15803d"/>
      <ellipse cx="6" cy="5" rx="9" ry="4.5" transform="rotate(28)" fill="#16a34a"/>
      <circle cx="-1" cy="3" r="3.6" fill="#dc2626"/>
      <circle cx="4" cy="0" r="3" fill="#ef4444"/>
      <circle cx="-2" cy="-2" r="2.6" fill="#b91c1c"/>
    </g>
    <!-- Countdown text -->
    <text x="77" y="${isDay ? 50 : 57}" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif"
          font-weight="900" font-size="${headlineSize}" fill="#c1121f">${headline}</text>
    <text x="77" y="${isDay ? 72 : 74}" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif"
          font-weight="700" font-size="13.5" fill="#1e293b">${sub1}</text>
    <text x="77" y="89" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif"
          font-weight="800" font-size="13.5" fill="#15803d">${sub2}</text>
  </svg>`;
}

// Santa pops up from the bottom holding the live Christmas countdown sign.
async function actSign(signal) {
  const sc = sizeScale();
  const W = window.innerWidth;
  const days = santaDaysUntilChristmas();
  const onRight = Math.random() < 0.6;
  const xPos = onRight
    ? Math.max(20, W - Math.round(285 * sc) - rand(16, 48))
    : rand(16, Math.min(64, Math.max(20, W - 300)));

  const actor = el("div", {
    className: "actor",
    // Santa presenting the countdown sign stands in front of the Advent tree
    // (z 30), like the review/Jingle sign acts. Sleigh and casual walks stay
    // behind it at the default actor z.
    style: `left:${xPos}px;bottom:0;z-index:44;`,
  });
  const wrap = el("div", { className: "sign-wrap" }, actor);

  const signHolder = el("div", {
    className: "sign-rock",
    style: `transform-origin:50% 100%;margin-right:${Math.round(-22 * sc)}px;margin-bottom:${Math.round(14 * sc)}px;transform:scale(${sc});`,
  }, wrap);
  signHolder.innerHTML = countdownSignSVG(days);

  const santaW = Math.round(118 * sc);
  const body = el(
    "img",
    {
      src: url("images/santa-walk.webp"),
      alt: "",
      style: `width:${santaW}px;height:auto;transform:scaleX(-1);`,
    },
    wrap
  );

  const hiddenY = Math.round(220 * sc);
  const trip = actor.animate(
    [
      { transform: `translateY(${hiddenY}px)`, easing: "cubic-bezier(.22,1.28,.36,1)" },
      { transform: "translateY(4px)", offset: 0.16 },
      { transform: "translateY(4px)", offset: 0.84, easing: "cubic-bezier(.55,0,.75,.2)" },
      { transform: `translateY(${hiddenY}px)` },
    ],
    { duration: 7400, fill: "forwards" }
  );

  Sound.sign();
  if (days <= 1) {
    sleep(900, signal).then(() => {
      if (signal.aborted || !signHolder.isConnected) return;
      const r = signHolder.getBoundingClientRect();
      for (let i = 0; i < 10; i++) {
        setTimeout(() => {
          if (signal.aborted || !signHolder.isConnected) return;
          sparkle(r.left + rand(0, r.width), r.top + rand(0, r.height * 0.6), true);
        }, i * 110);
      }
    });
  }

  makeDanceable(actor, wrap, () => trip, signal, HOP_FRAMES, 1200);
  await played(trip, signal);
  actor.remove();
}

// One time only: Santa holds up a sign asking for a review, with two buttons.
// Either button, or just waiting, sends him away for good (the worker marks it done).
function reviewSignSVG() {
  const id = `sg${++signSeq}`;
  return `<svg class="sign-board" width="170" height="148" viewBox="0 0 170 148" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="10" height="10" fill="#ffffff"/><rect width="5" height="10" fill="#c1121f"/>
      </pattern>
      <linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#fef3c7"/>
      </linearGradient>
    </defs>
    <rect x="78" y="96" width="14" height="52" rx="4" fill="#8b5a2b" stroke="#5c3a1d" stroke-width="2"/>
    <rect x="6" y="10" width="158" height="94" rx="14" fill="url(#${id})" stroke="#991b1b" stroke-width="2"/>
    <rect x="13" y="17" width="144" height="80" rx="9" fill="url(#${id}p)" stroke="#e5c799" stroke-width="1.5"/>
    <text x="85" y="42" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="12.5" fill="#c1121f">Enjoying my visits?</text>
    <text x="85" y="62" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="600" font-size="11.5" fill="#1e293b">A quick review helps</text>
    <text x="85" y="78" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="600" font-size="11.5" fill="#1e293b">others find me!</text>
    <text x="85" y="93" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" fill="#15803d">\u2605 \u2605 \u2605 \u2605 \u2605</text>
  </svg>`;
}

async function actReview(signal) {
  // A one-off, so Santa and his sign come in bigger than usual.
  const sc = sizeScale() * 1.35;
  const W = window.innerWidth;
  const xPos = Math.max(12, W - Math.round(300 * sc) - rand(16, 40));
  const actor = el("div", { className: "actor", style: `left:${xPos}px;bottom:0;z-index:44;` });
  const wrap = el("div", { className: "sign-wrap" }, actor);
  const col = el("div", { className: "review-col", style: `transform:scale(${sc});transform-origin:50% 100%;margin-right:${Math.round(-22 * sc)}px;margin-bottom:${Math.round(14 * sc)}px;` }, wrap);
  const signHolder = el("div", { className: "sign-rock" }, col);
  signHolder.innerHTML = reviewSignSVG();
  const btns = el("div", { className: "review-btns" }, col);
  const yes = el("button", { className: "review-btn yes", type: "button", textContent: "Leave a review" }, btns);
  const no = el("button", { className: "review-btn", type: "button", textContent: "No thanks" }, btns);
  el("img", { src: url("images/santa-walk.webp"), alt: "", style: `width:${Math.round(118 * sc)}px;height:auto;transform:scaleX(-1);` }, wrap);

  const hiddenY = Math.round(260 * sc);
  const rise = actor.animate(
    [{ transform: `translateY(${hiddenY}px)` }, { transform: "translateY(4px)" }],
    { duration: 1200, easing: "cubic-bezier(.22,1.28,.36,1)", fill: "forwards" }
  );
  Sound.sign();
  await played(rise, signal).catch(() => {});
  if (signal.aborted) { actor.remove(); return; }
  let answered = false;
  await new Promise((res) => {
    const escape = (e) => { if (e.key === "Escape") done(); };
    const done = () => {
      answered = true;
      yes.disabled = no.disabled = true;
      btns.style.pointerEvents = "none";
      clearTimeout(t);
      signal.removeEventListener("abort", done);
      actor.removeEventListener("keydown", escape);
      res();
    };
    actor.addEventListener("keydown", escape);
    const t = setTimeout(done, 25000);
    signal.addEventListener("abort", done, { once: true });
    yes.addEventListener("click", (e) => {
      e.stopPropagation();
      if (answered) return;
      answered = true;
      yes.disabled = no.disabled = true;
      btns.style.pointerEvents = "none";
      window.open(SANTA_REVIEW_URL, "_blank", "noopener");
      spawnSpeechBubble(actor, "Thank you! Ho ho ho!");
      done();
    });
    no.addEventListener("click", (e) => {
      e.stopPropagation();
      if (answered) return;
      answered = true;
      yes.disabled = no.disabled = true;
      btns.style.pointerEvents = "none";
      done();
    });
  });
  if (!signal.aborted) {
    if (answered) await sleep(900, signal).catch(() => {});
    const leave = actor.animate(
      [{ transform: "translateY(4px)" }, { transform: `translateY(${hiddenY}px)` }],
      { duration: 900, easing: "cubic-bezier(.55,0,.75,.2)", fill: "forwards" }
    );
    await played(leave, signal).catch(() => {});
  }
  actor.remove();
}

// One time only: Santa holds up a sign announcing his elf friend Jingle Jinx, the sister
// extension. Either button, or just waiting, sends him away for good (the worker marks it done).
function jingleSignSVG() {
  const id = `sg${++signSeq}`;
  return `<svg class="sign-board" width="170" height="148" viewBox="0 0 170 148" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="10" height="10" fill="#ffffff"/><rect width="5" height="10" fill="#15803d"/>
      </pattern>
      <linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#dcfce7"/>
      </linearGradient>
    </defs>
    <rect x="78" y="96" width="14" height="52" rx="4" fill="#8b5a2b" stroke="#5c3a1d" stroke-width="2"/>
    <rect x="6" y="10" width="158" height="94" rx="14" fill="url(#${id})" stroke="#14532d" stroke-width="2"/>
    <rect x="13" y="17" width="144" height="80" rx="9" fill="url(#${id}p)" stroke="#a7d7b5" stroke-width="1.5"/>
    <text x="85" y="40" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="12.5" fill="#15803d">Psst\u2026 a new neighbor!</text>
    <text x="85" y="60" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="600" font-size="11.5" fill="#1e293b">My elf friend Jingle Jinx</text>
    <text x="85" y="76" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="600" font-size="11.5" fill="#1e293b">just moved in next door!</text>
    <text x="85" y="93" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" fill="#c1121f">Santa Pop-In \u00b7 by jem6</text>
  </svg>`;
}

async function actJingle(signal) {
  // A one-off, so Santa and his sign come in bigger than usual (same staging as the review ask).
  const sc = sizeScale() * 1.35;
  const W = window.innerWidth;
  const xPos = Math.max(12, W - Math.round(300 * sc) - rand(16, 40));
  const actor = el("div", { className: "actor", style: `left:${xPos}px;bottom:0;z-index:44;` });
  const wrap = el("div", { className: "sign-wrap" }, actor);
  const col = el("div", { className: "review-col", style: `transform:scale(${sc});transform-origin:50% 100%;margin-right:${Math.round(-22 * sc)}px;margin-bottom:${Math.round(14 * sc)}px;` }, wrap);
  const signHolder = el("div", { className: "sign-rock" }, col);
  signHolder.innerHTML = jingleSignSVG();
  const btns = el("div", { className: "review-btns" }, col);
  const yes = el("button", { className: "review-btn yes", type: "button", textContent: "Meet Jingle Jinx" }, btns);
  const no = el("button", { className: "review-btn", type: "button", textContent: "No thanks" }, btns);
  el("img", { src: url("images/santa-walk.webp"), alt: "", style: `width:${Math.round(118 * sc)}px;height:auto;transform:scaleX(-1);` }, wrap);

  const hiddenY = Math.round(260 * sc);
  const rise = actor.animate(
    [{ transform: `translateY(${hiddenY}px)` }, { transform: "translateY(4px)" }],
    { duration: 1200, easing: "cubic-bezier(.22,1.28,.36,1)", fill: "forwards" }
  );
  Sound.sign();
  await played(rise, signal).catch(() => {});
  if (signal.aborted) { actor.remove(); return; }
  let answered = false;
  await new Promise((res) => {
    const escape = (e) => { if (e.key === "Escape") done(); };
    const done = () => {
      answered = true;
      yes.disabled = no.disabled = true;
      btns.style.pointerEvents = "none";
      clearTimeout(t);
      signal.removeEventListener("abort", done);
      actor.removeEventListener("keydown", escape);
      res();
    };
    actor.addEventListener("keydown", escape);
    const t = setTimeout(done, 25000);
    signal.addEventListener("abort", done, { once: true });
    yes.addEventListener("click", (e) => {
      e.stopPropagation();
      if (answered) return;
      answered = true;
      yes.disabled = no.disabled = true;
      btns.style.pointerEvents = "none";
      window.open(SANTA_JINGLE_URL, "_blank", "noopener");
      spawnSpeechBubble(actor, "He's a handful! Ho ho ho!");
      done();
    });
    no.addEventListener("click", (e) => {
      e.stopPropagation();
      if (answered) return;
      answered = true;
      yes.disabled = no.disabled = true;
      btns.style.pointerEvents = "none";
      done();
    });
  });
  if (!signal.aborted) {
    if (answered) await sleep(900, signal).catch(() => {});
    const leave = actor.animate(
      [{ transform: "translateY(4px)" }, { transform: `translateY(${hiddenY}px)` }],
      { duration: 900, easing: "cubic-bezier(.55,0,.75,.2)", fill: "forwards" }
    );
    await played(leave, signal).catch(() => {});
  }
  actor.remove();
}

// Finger countdown (Dec 15–24): Santa leans in from the LEFT edge at
// mid-screen height — eye level, like he's popping in to see you (John,
// Dec 9: a large Santa at the bottom corner read oddly minutes after
// the small one). Boots planted against the left edge, body tilted
// ~14 degrees about the planted foot so he leans into the page, the
// stepped-out leg trailing at the edge, hands up holding the days
// left on his fingers. No words; the count is the message. The worker
// claims the day (once per local day, after the review ask and the
// delivery, before the Jingle sign); a Try-it preview passes
// fingersPreview instead and stamps nothing.
let fingersPreview = 0;
const FINGER_SPRITE_W = 400, FINGER_SPRITE_H = 672;
const FINGER_TILT_DEG = 14;
// The planted (left) foot's center in sprite fractions, measured from
// the artwork: the tilt pivots here. The raised hands touch the
// sprite's left edge, so the pivot sits ~72px in from the screen edge:
// after the 14-degree lean every finger stays on-screen while the
// trailing boot rests at the edge line.
const FINGER_FOOT_X = 0.624, FINGER_FOOT_Y = 0.97;
// Vertical anchor (John, Dec 9): the countdown Santa pops in at the
// SAME eye line as the lean-in peek Santa. actPeek settles with its
// actor at bottom:15% and a 200px-wide sprite (peek-santa.webp is
// 400x747); the face centers below were measured from both sprites'
// artwork. The 14-degree lean about the planted foot moves the eyes
// by ~2px, inside the match tolerance.
const PEEK_EYE_FRAC = 0.266, FINGER_EYE_FRAC = 0.23;
function peekEyeY(sc = sizeScale()) {
  const peekH = Math.round(200 * sc * 747 / 400);
  return Math.round(window.innerHeight * 0.85) - peekH + Math.round(peekH * PEEK_EYE_FRAC);
}
function fingerGeometry() {
  const sc = sizeScale();
  const h = Math.round(390 * sc);
  const w = Math.round(h * FINGER_SPRITE_W / FINGER_SPRITE_H);
  const footX = Math.round(72 * sc);
  const eyeY = peekEyeY(sc);
  const top = eyeY - Math.round(h * FINGER_EYE_FRAC);
  const footY = top + Math.round(h * FINGER_FOOT_Y);
  return {
    w, h,
    left: footX - Math.round(w * FINGER_FOOT_X),
    top,
    footX, footY, eyeY, centerY: top + Math.round(h / 2),
  };
}
// The screen area Santa's tilted lean-in occupies, for the textbox
// guard: nothing Santa does may cover a text field someone is typing in.
function fingerZoneRect() {
  const { h, top, footX, footY } = fingerGeometry();
  return {
    left: 0,
    right: footX + Math.round(h * 0.45),
    top: top + Math.round(h * 0.05),
    bottom: footY + 12,
  };
}
function fingerZoneBlocked() {
  const ed = santaFocusedEditable();
  if (!ed) return false;
  return santaRectsIntersect(ed.getBoundingClientRect?.(), fingerZoneRect());
}
async function actFingers(signal) {
  const count = fingersPreview || fingersNext;
  fingersPreview = 0;
  const src = typeof SANTA_FINGER_SPRITES !== "undefined" ? SANTA_FINGER_SPRITES[count] : null;
  if (!src) return;
  const calm = Boolean(reducedMotion?.matches);
  const { w, h, left, top } = fingerGeometry();
  const actor = el("div", {
    className: "actor fingers click",
    style: `left:${left}px;top:${top}px;z-index:44;transition:opacity .25s ease;transform-origin:${FINGER_FOOT_X * 100}% ${FINGER_FOOT_Y * 100}%;`,
  });
  actor.title = "Click Santa!";
  // Hand-wave rig (John, Dec 10): at counts 5 and under Santa waves
  // ONLY the hand holding the digits — his body, head and torso stay
  // perfectly still in the lean. The raised arm (hand + cuff +
  // forearm) is clipped into its own rig layer that oscillates about
  // the elbow; the arm/base seam is an arc centered on the pivot, so
  // rotation maps it onto itself and no background gap opens at the
  // wave extremes (John, Dec 10; same construction as the sleigh
  // wave-arms).
  // Count 5 counts on the sprite-left hand; counts 4-1 on the
  // sprite-right. Counts 6-10 hold both hands steady on a plain
  // sprite. Clip geometry lives in stage.js (.rig-fingers-l/r),
  // measured from the v4 sprites.
  const waveSide = count === 5 ? "l" : count <= 5 ? "r" : null;
  let body;
  if (waveSide) {
    const rig = el("div", {
      className: `finger-rig rig-fingers-${waveSide}`,
      style: `position:relative;width:${w}px;height:${h}px;`,
    }, actor);
    const baseSrc = typeof SANTA_FINGER_BASE_SPRITES !== "undefined" ? SANTA_FINGER_BASE_SPRITES[count] : src;
    const bandSrc = typeof SANTA_FINGER_BAND_SPRITES !== "undefined" ? SANTA_FINGER_BAND_SPRITES[count] : src;
    el("img", { className: "rig-part finger-base", src: baseSrc || src, alt: "" }, rig);
    el("img", { className: "rig-part finger-band", src: bandSrc || src, alt: "" }, rig);
    el("img", { className: `rig-part finger-arm${calm ? "" : " waving"}`, src, alt: "" }, rig);
    body = rig;
  } else {
    body = el("img", {
      src, alt: "",
      style: `width:${w}px;height:${h}px;`,
    }, actor);
  }
  // He leans in from the left edge at mid height into the tilted pose:
  // boots planted against the edge line, the 14-degree tilt about the
  // planted foot leaning him into the page with every finger on-screen
  // and countable. He leaves back out the same edge. The entrance eases
  // out slowly with a soft settle (John, Dec 10: the old 900ms pop-in
  // came out too aggressively).
  const lean = `rotate(${FINGER_TILT_DEG}deg)`;
  const away = "translate(-190px, 12px) rotate(2deg)";
  Sound.sign();
  const enter = actor.animate(
    [
      { transform: away },
      { transform: "translate(6px, 0) rotate(15.2deg)", offset: 0.82 },
      { transform: lean },
    ],
    { duration: calm ? 1 : 1800, easing: "cubic-bezier(.25,.6,.3,1)", fill: "forwards" }
  );
  await played(enter, signal).catch(() => {});
  if (signal.aborted) { actor.remove(); return; }
  // The hold is perfectly still (John, Dec 10): no body bob, no sway.
  // The only motion is the digit hand's wave, and it lives entirely
  // inside the arm rig layer's CSS animation.
  let bouncing = false;
  actor.addEventListener("click", async (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (bouncing || signal.aborted || calm) return;
    bouncing = true;
    // A small vertical hop only — no rotation, no sway (John, Dec 10).
    await played(body.animate(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(-14px)", offset: 0.35 },
        { transform: "translateY(0)", offset: 0.65 },
        { transform: "translateY(0)" },
      ],
      { duration: 620, easing: "ease-in-out" }
    ), signal).catch(() => {});
    bouncing = false;
  });
  // Hold the count up for ~4.5s of clear view. If a focused textbox slides
  // under him mid-hold, he ghosts back (like the tree) and the clock waits.
  let heldMs = 0, last = performance.now();
  while (heldMs < 4500 && !signal.aborted) {
    await sleep(200, signal).catch(() => {});
    if (signal.aborted) break;
    const now = performance.now();
    const blocked = fingerZoneBlocked();
    actor.style.opacity = blocked ? ".16" : "1";
    if (!blocked) heldMs += now - last;
    last = now;
  }
  if (!signal.aborted) {
    actor.style.opacity = "1";
    const leave = actor.animate(
      [{ transform: lean }, { transform: away }],
      { duration: calm ? 1 : 900, easing: "cubic-bezier(.45,0,.6,.4)", fill: "forwards" }
    );
    await played(leave, signal).catch(() => {});
  }
  actor.remove();
}

// Santa rappels down briefly from the top edge on a peppermint-striped rope!
let ropeSeq = 0;
function ropeSVG(height) {
  const id = `rp${++ropeSeq}`;
  return `<svg width="16" height="${height}" viewBox="0 0 16 ${height}" xmlns="http://www.w3.org/2000/svg" style="margin:0 auto;">
    <defs>
      <pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="10" height="10" fill="#ffffff"/>
        <rect width="5" height="10" fill="#d62828"/>
      </pattern>
    </defs>
    <rect x="5" y="0" width="6" height="${height}" rx="3" fill="url(#${id})" stroke="#991b1b" stroke-width="1"/>
  </svg>`;
}

// The original candy-cane rope turned into an upside-down candy cane:
// a long shaft from the top edge curling into a J at the bottom. Santa
// sits in the crook of the J, holding the shaft. Seat: viewBox (29, 174),
// shaft at x=46.
function hangCaneSVG(height) {
  const id = `hc${++ropeSeq}`;
  // Shaft down x=104, then a clockwise arc (center 78,162 r=26) through
  // the seat bottom (78,188) up to the tip at (56,149): the crook forms
  // a swing seat close under the shaft, so Santa's own raised hand lands
  // on the shaft — no overlay arms.
  const d = "M104,-4 L104,162 A26,26 0 1 1 56,149";
  return `<svg width="${Math.round(height * 122 / 200)}" height="${height}" viewBox="-6 0 122 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="10" height="10" fill="#ffffff"/>
        <rect width="5" height="10" fill="#d62828"/>
      </pattern>
    </defs>
    <path d="${d}" fill="none" stroke="#aeb9cc" stroke-width="19" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="url(#${id})" stroke-width="15" stroke-linecap="round"/>
  </svg>`;
}

const HANG_SAYINGS = [
  "Ho ho ho! Caught me hanging around!",
  "I checked the list twice. You're… mostly nice.",
  "These boots were made for jingling!",
  "That chimney was smaller than it looked.",
  "I parked the reindeer on the roof. Don't tell.",
  "Leg day? Every day is leg day at the North Pole.",
  "I'm not stuck, I'm resting. There's a difference.",
  "Mrs. Claus says I snore like a sleigh bell.",
  "I came, I saw, I ate the cookies.",
  "North Pole Wi-Fi is terrible. That's why I visit.",
  "Careful — my pockets are full of candy canes!",
  "Ho ho ho? More like ho ho—hold my cocoa!",
];
let lastSaying = -1;
function nextSaying() {
  let i = Math.floor(Math.random() * HANG_SAYINGS.length);
  if (i === lastSaying) i = (i + 1) % HANG_SAYINGS.length;
  lastSaying = i;
  return HANG_SAYINGS[i];
}

// Santa hangs on a candy cane, kicking his feet. Click him and he laughs,
// tells you something, and candy canes rain out of his pockets.
async function actDrop(signal) {
  const sc = sizeScale();
  const W = window.innerWidth;
  const santaW = Math.round(115 * sc);
  const caneH = Math.round(200 * sc);
  const rigH = Math.round(santaW * 305 / 260);
  const xPos = rand(Math.max(24, W * 0.14), Math.max(40, W * 0.86 - santaW));

  const actor = el("div", {
    className: "actor click",
    title: "Click Santa!",
    style: `left:${xPos}px;top:0;`,
  });
  const swinger = el("div", { className: "sway", style: `position:relative;width:${santaW}px;` }, actor);
  const cane = el("div", { style: "position:absolute;left:50%;top:0;transform:translateX(-50%);z-index:0;filter:drop-shadow(0 3px 4px rgba(60,30,30,.18));" }, swinger);
  cane.innerHTML = hangCaneSVG(caneH);
  // Seat Santa in the crook of the J: his seat line (72% of the rig)
  // rests in the curve, shifted so the shaft rises in front of his chest.
  const seatY = Math.round(caneH * 188 / 200);
  const body = createRiggedSprite(url("images/santa-walk.webp"), santaW, "rig-hang", "", swinger);
  body.style.position = "relative";
  body.style.zIndex = "1";
  // Padding, not margin: a rig margin collapses through the swinger and
  // drags the cane and arms down with it.
  swinger.style.paddingTop = `${seatY - Math.round(rigH * 0.72)}px`;
  // No overlay arms: the shaft is placed through Santa's own raised
  // hand (62% of the rig), so the sprite itself does the holding.
  body.style.marginLeft = `${Math.round(35 * sc)}px`;

  const hiddenY = -(caneH + rigH + 40);
  const shownY = Math.round(-10 * sc);
  const trip = actor.animate(
    [
      { transform: `translateY(${hiddenY}px)`, easing: "cubic-bezier(.22,1.25,.36,1)" },
      { transform: `translateY(${shownY}px)`, offset: 0.16 },
      { transform: `translateY(${shownY + 8}px)`, offset: 0.5 },
      { transform: `translateY(${shownY}px)`, offset: 0.84, easing: "cubic-bezier(.55,0,.75,.2)" },
      { transform: `translateY(${hiddenY}px)` },
    ],
    { duration: 8200, fill: "forwards" }
  );

  let laughing = false;
  const laugh = () => {
    if (laughing || signal.aborted || !body.isConnected) return;
    laughing = true;
    trip.pause();
    body.animate(
      [
        { transform: "rotate(0) translateY(0)" },
        { transform: "rotate(-4deg) translateY(2px)", offset: 0.25 },
        { transform: "rotate(4deg) translateY(0)", offset: 0.5 },
        { transform: "rotate(-3deg) translateY(2px)", offset: 0.75 },
        { transform: "rotate(0) translateY(0)" },
      ],
      { duration: 650, easing: "ease-in-out" }
    );
    spawnSpeechBubble(body, nextSaying());
    // Candy canes spill out of his pockets.
    const r = body.getBoundingClientRect();
    const n = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        if (signal.aborted || !body.isConnected) return;
        const px = r.left + r.width * (i % 2 ? rand(0.58, 0.72) : rand(0.24, 0.38));
        dropCane(px, r.top + r.height * 0.6);
      }, i * rand(70, 130));
    }
    setTimeout(() => {
      laughing = false;
      if (!signal.aborted && trip.playState === "paused") trip.play();
    }, 950);
  };
  actor.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    laugh();
  });

  sleep(1800, signal).then(() => {
    if (signal.aborted || !body.isConnected) return;
    if (Math.random() < 0.7) spawnSpeechBubble(body, nextSaying());
  });

  await played(trip, signal);
  actor.remove();
}

// A soft, layered cloud with a slightly grey underside.
let cloudSeq = 0;
function cloudSVG() {
  const id = `cg${++cloudSeq}`;
  return `<svg width="138" height="70" viewBox="0 0 120 70" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1f5fb"/><stop offset="1" stop-color="#c9d6e6"/>
      </linearGradient>
    </defs>
    <g fill="url(#${id})">
      <circle cx="34" cy="40" r="20"/><circle cx="58" cy="30" r="25"/><circle cx="84" cy="38" r="20"/>
      <circle cx="20" cy="50" r="13"/><circle cx="100" cy="50" r="13"/>
      <rect x="20" y="42" width="80" height="21" rx="10.5"/>
    </g>
    <g fill="#ffffff" opacity=".8"><circle cx="52" cy="20" r="9"/><circle cx="30" cy="31" r="6"/></g>
  </svg>`;
}

// Snow per second for each click count: 1 click hides the cloud, then the
// more you click before stopping, the harder it snows (light ... blizzard).
const CLOUD_RATES = [7, 0, 16, 28, 45, 70, 100, 120]; // top levels tuned so three clouds stay under the flake cap

// From this snow level up it's a blizzard: two smaller companion clouds slide
// out from behind the main one (one each side, a few seconds apart) and each
// drops its own share of snow. 4 rapid clicks, or 2 + 2, gets there.
const BLIZZARD_LEVEL = 4;
const COMPANION_SCALE = 0.76;
const COMPANION_SNOW = 0.6; // each companion's snow, as a share of the main cloud's
const COMPANION_STAGGER = 1500; // ms between the first and second companion emerging
const COMPANION_EMERGE = 2600; // ms for a companion to slide all the way out
// Each cloud carries its own tone: the main cloud darkens most, the companions
// stay a step or two lighter, and every level pushes the whole bank bluer.
const COMPANION_TONES = [0.07, 0.14]; // brightness added back, per companion
const COMPANION_DROPS = [12, -8]; // px of vertical offset at full emerge, per companion
function cloudTone(level, lighten = 0) {
  const b = Math.min(1, 1 - level * 0.055 + lighten);
  return `brightness(${b.toFixed(3)}) saturate(${(1 + level * 0.06).toFixed(2)}) hue-rotate(${-3 * level}deg)`;
}

// How many companions fit and how far out they sit (px from the main cloud),
// so narrow windows get fewer, closer clouds.
function companionLayout(W) {
  const count = W >= 640 ? 2 : W >= 420 ? 1 : 0;
  // Slight overlap: main half-width 69 + companion half-width ~54 = ~123 to
  // just touch, so a spread under that tucks the companions into the bank.
  const spread = Math.round(Math.min(72, Math.max(48, W * 0.055)));
  return { count, spread };
}

// Clamp a companion's sideways offset so it stays on screen. When the main
// cloud itself is near or past an edge, the companion on that side tucks back
// in behind it (never out in front of it) and leaves with it.
function companionOffset(side, want, mainLeft, W, cloudW = 138, compW = cloudW * COMPANION_SCALE, pad = 4) {
  const base = mainLeft + (cloudW - compW) / 2;
  if (side < 0) return Math.min(0, Math.max(-want, pad - base));
  return Math.max(0, Math.min(want, W - pad - compW - base));
}

async function actCloud(signal) {
  const W = window.innerWidth;
  const ltr = Math.random() < 0.5;
  const from = ltr ? -148 : W + 10;
  const to = ltr ? W + 10 : -148;
  const actor = el("div", {
    className: "actor click cloudy",
    title: "Drag the cloud where you want the snow. Click once to send it away, several times for more snow!",
    style: `top:${rand(6, 14)}vh;filter:drop-shadow(0 4px 6px rgba(40,60,90,.16));opacity:.97;`,
  });
  const body = el("div", { className: "bob" }, actor);
  body.innerHTML = cloudSVG();
  const trip = actor.animate(
    [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }],
    { duration: ((W + 158) / 30) * 1000, easing: "linear", fill: "forwards" } // a lazy drift
  );

  // Light snow falls only from under the cloud, for as long as it's on screen.
  const span = () => {
    if (!actor.isConnected) return null;
    const r = actor.getBoundingClientRect();
    return { x0: r.left + r.width * 0.15, x1: r.right - r.width * 0.15, y: r.bottom - 10 };
  };
  const emitter = Snow.emit(span, CLOUD_RATES[0]);

  // Blizzard companions: created on demand, steered every frame while they exist.
  const companions = [];
  let dragging = false;
  let compRaf = null, compLast = 0;
  const steer = (now) => {
    const dt = Math.min(0.05, (now - compLast) / 1000 || 0);
    compLast = now;
    if (signal.aborted || !actor.isConnected) { compRaf = null; return; }
    const W = window.innerWidth, left = actor.getBoundingClientRect().left;
    const { spread } = companionLayout(W);
    let moving = false;
    for (const c of companions) {
      const t = c.start == null ? 0 : Math.min(1, (now - c.start) / c.dur);
      const ease = t * t * (3 - 2 * t);
      c.out = c.back ? Math.max(0, c.from * (1 - ease)) : c.from + (1 - c.from) * ease;
      const want = companionOffset(c.side, spread * c.out, left, W);
      // Track the main cloud exactly: the eased `out` already makes the
      // pull-out gradual, and a lagging lerp here read as the companion
      // sliding out the wrong way before syncing up.
      c.x = want;
      const vis = Math.min(1, c.out * 1.6) * (c.back ? 1 - ease : 1);
      c.wrap.style.transform = `translate(${c.x.toFixed(1)}px, ${(c.drop * c.out).toFixed(1)}px) scale(${COMPANION_SCALE})`;
      c.wrap.style.opacity = vis.toFixed(3);
      if (c.back) c.wrap.style.filter = `blur(${(5 * ease).toFixed(2)}px)`; // dissolve like the main cloud
      // Snow starts as soon as the companion peeks out and ramps with it, so
      // the split never reads as a pause followed by a sudden pour.
      c.emitter.rate = dismissed ? 0 : emitter.rate * COMPANION_SNOW * Math.min(1, c.out * 1.5);
      if (t < 1 || Math.abs(want - c.x) > 0.3) moving = true;
    }
    // Keep steering while anything is in motion, the main cloud is drifting,
    // or the user is dragging it (companions ride along).
    compRaf = companions.length && (moving || dragging || trip.playState === "running") ? requestAnimationFrame(steer) : null;
  };
  const wakeSteer = () => { if (!compRaf) { compLast = performance.now(); compRaf = requestAnimationFrame(steer); } };
  const addCompanion = (side) => {
    if (signal.aborted || dismissed || reducedMotion?.matches || !actor.isConnected) return;
    const idx = companions.length;
    const wrap = el("div", {
      className: "companion",
      style: `position:absolute;left:0;top:0;z-index:-1;pointer-events:none;opacity:0;transform-origin:50% 50%;transform:scale(${COMPANION_SCALE});`,
    }, actor);
    const inner = el("div", { className: "bob", style: `animation-delay:-${rand(0.8, 2.6).toFixed(2)}s;filter:${cloudTone(level, COMPANION_TONES[idx] ?? 0.1)};` }, wrap);
    inner.innerHTML = cloudSVG();
    const c = { side, wrap, inner, out: 0, from: 0, x: 0, start: performance.now(), dur: COMPANION_EMERGE, back: false, lighten: COMPANION_TONES[idx] ?? 0.1, drop: COMPANION_DROPS[idx] ?? 0 };
    c.emitter = Snow.emit(() => {
      if (!wrap.isConnected || c.out < 0.05) return null;
      const r = wrap.getBoundingClientRect();
      return { x0: r.left + r.width * 0.18, x1: r.right - r.width * 0.18, y: r.bottom - 8 };
    }, 0);
    c.emitter.heavy = true;
    companions.push(c);
    wakeSteer();
  };
  let compTimer = null;
  const summonCompanions = () => {
    if (companions.length || reducedMotion?.matches) return;
    const { count } = companionLayout(window.innerWidth);
    if (!count) return;
    const first = Math.random() < 0.5 ? -1 : 1;
    addCompanion(first);
    if (count > 1) compTimer = setTimeout(() => addCompanion(-first), COMPANION_STAGGER);
  };
  const recallCompanions = (ms) => {
    clearTimeout(compTimer);
    const now = performance.now();
    for (const c of companions) { c.from = c.out; c.back = true; c.start = now; c.dur = ms; c.emitter.stop(); }
    if (companions.length) wakeSteer();
  };
  const onMotionChange = () => { if (reducedMotion?.matches) recallCompanions(300); };
  reducedMotion?.addEventListener?.("change", onMotionChange);

  let clicks = 0, burst = null, level = 0, dismissed = false;

  // Drag the cloud forward or back: press, move past a small threshold, and
  // the drift pauses while the cloud follows the pointer; release resumes
  // the drift from the new spot. A completed drag suppresses only the click
  // synthesized from that pointerup; a cancelled drag never suppresses clicks.
  let activePointer = null, dragStartX = 0, dragBaseTime = 0, didDrag = false, suppressClick = false;
  const tripDur = ((W + 140) / 30) * 1000;
  const tripVel = (to - from) / tripDur; // px per ms of trip time
  actor.addEventListener("pointerdown", (e) => {
    if (dismissed || signal.aborted || e.button > 0) return;
    activePointer = e.pointerId ?? null;
    dragStartX = e.clientX;
    dragBaseTime = trip.currentTime || 0;
    didDrag = false;
    suppressClick = false;
    try { actor.setPointerCapture(e.pointerId); } catch {}
  });
  actor.addEventListener("pointermove", (e) => {
    if (dismissed || signal.aborted || !(e.buttons & 1)) return;
    if (activePointer != null && e.pointerId != null && e.pointerId !== activePointer) return;
    const dx = e.clientX - dragStartX;
    if (!dragging && Math.abs(dx) < 6) return;
    if (!dragging) { dragging = true; didDrag = true; trip.pause(); actor.classList.add("dragging"); }
    trip.currentTime = Math.max(0, Math.min(tripDur, dragBaseTime + dx / tripVel));
    wakeSteer();
  });
  const endDrag = (e) => {
    if (activePointer != null && e.pointerId != null && e.pointerId !== activePointer) return;
    activePointer = null;
    const cancelled = e.type === "pointercancel";
    if (cancelled) {
      didDrag = false;
      suppressClick = false;
    } else if (didDrag) {
      suppressClick = true;
      didDrag = false;
    }
    if (!dragging) return;
    dragging = false;
    actor.classList.remove("dragging");
    if (!dismissed && !signal.aborted) trip.play();
  };
  actor.addEventListener("pointerup", endDrag);
  actor.addEventListener("pointercancel", endDrag);

  actor.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (suppressClick) { suppressClick = false; return; }
    if (dismissed || signal.aborted) return;
    clicks++;
    // From the second click on, snow responds right away instead of waiting
    // out the burst debounce; the burst end still settles the final level.
    if (clicks >= 2) emitter.rate = CLOUD_RATES[Math.min(CLOUD_RATES.length - 1, (level || 0) + clicks)];
    body.animate([{ transform: "scale(1)" }, { transform: "scale(.94)" }, { transform: "scale(1)" }], { duration: 180 });
    clearTimeout(burst);
    burst = setTimeout(() => {
      const n = clicks;
      clicks = 0;
      if (n === 1) {
        // One click (even after a storm): it's in the way, so it fades off.
        dismissed = true;
        emitter.stop();
        actor.style.pointerEvents = "none";
        Snow.evaporate();
        // Blizzard companions drift back in behind the main cloud and fade with it.
        const fade = companions.length ? 950 : 450;
        recallCompanions(fade);
        body.animate(
          [{ opacity: 1, transform: "scale(1)", filter: "blur(0)" },
           { opacity: 0, transform: "scale(1.35, 1.15)", filter: "blur(6px)" }],
          { duration: fade, easing: "ease-out", fill: "forwards" }
        ).onfinish = () => {
          if (trip.playState !== "idle" && !signal.aborted) trip.finish();
        };
        return;
      }
      // Several clicks: snow harder (each new burst adds on), and keep dumping all the way across.
      level = Math.min(CLOUD_RATES.length - 1, level ? level + n : n);
      emitter.rate = CLOUD_RATES[level];
      Sound.cloud(level);
      // Heavier snow also lingers longer: the cloud slows down as it dumps.
      trip.updatePlaybackRate(Math.max(0.28, 0.85 - level * 0.09));
      body.animate([{ filter: cloudTone(level) }], { duration: 600, fill: "forwards" });
      for (const c of companions) c.inner.animate([{ filter: cloudTone(level, c.lighten) }], { duration: 600, fill: "forwards" });
      if (level >= BLIZZARD_LEVEL) {
        emitter.heavy = true; // more broad plates and soft clumps in the mix
        summonCompanions();
      }
    }, 350);
  });
  try {
    await played(trip, signal);
  } finally {
    clearTimeout(burst);
    clearTimeout(compTimer);
    if (compRaf) cancelAnimationFrame(compRaf);
    reducedMotion?.removeEventListener?.("change", onMotionChange);
    emitter.stop();
    companions.forEach((c) => c.emitter.stop());
    actor.remove();
  }

  // The elves pop out and sweep the cards clean once the snow has settled.
  if (!signal.aborted && Ledges.any()) {
    sleep(1600, signal).then(() => { if (!signal.aborted) Ledges.sweepAll(); });
  }

  // Santa always comes next to clear whatever fell. The blower is a
  // smaller-Santa event: it waits for the stage (a side Santa may be out).
  if (!signal.aborted && settings.santaActs.blower) {
    await sleep(1500, signal);
    if (!signal.aborted && Snow.hasPile()) await stageBlower(signal, null);
  }
}

// Santa wanders out with a (silent or soft-whoosh!) leaf blower and clears the snow + canes.
let blowing = false;
let blowerCtl = null;
let blowerOwner = null;

async function actBlower(signal, fromX) {
  if (blowing && !blowerOwner?.aborted) return;
  blowing = true;
  blowerOwner = signal;
  try {
    const W = window.innerWidth;
    const width = Math.round(150 * sizeScale() * rand(0.95, 1.08));
    // Start from the side nearest the click so that pile goes first.
    const ltr = fromX == null ? Math.random() < 0.5 : fromX < W / 2;

    const actor = el("div", { className: "actor", style: "bottom:2px;" });
    addShadow(actor);
    const shaker = el("div", { className: "rumble" }, actor);
    const body = createRiggedSprite(url("images/santa-blower.webp"), width, "rig-blower", "waddle", shaker);
    const { trip, duration } = crossScreen(actor, ltr, width, { speed: 120, overrun: 30 });
    const stopHum = Sound.blower(signal);
    makeDanceable(actor, body, () => trip, signal, HOP_FRAMES, 1200);

    // The nozzle points ahead of him (image's right edge, 84% down when facing right),
    // so he pushes the snow and any resting candy canes away in front of him.
    Snow.setBlower(() => {
      if (!actor.isConnected || trip.playState !== "running") return null;
      const r = body.getBoundingClientRect();
      return { x: ltr ? r.right : r.left, y: r.top + r.height * 0.84, dir: ltr ? 1 : -1 };
    });
    try {
      await played(trip, signal);
    } finally {
      stopHum();
      if (blowerOwner === signal) {
        Snow.setBlower(null);
        if (!signal.aborted) Snow.fadePile(); // tidy any crumbs he missed
      }
      actor.remove();
    }
  } finally {
    if (blowerOwner === signal) { blowing = false; blowerOwner = null; }
    if (blowerCtl?.signal === signal) blowerCtl = null;
  }
}

const ACTS = {
  peek: actPeek,
  walk: actWalk,
  sleigh: actSleigh,
  cloud: actCloud,
  sign: actSign,
  drop: actDrop,
  blower: actBlower,
  review: actReview,
  jingle: actJingle,
  fingers: actFingers,
};

// The leaf blower is a smaller-Santa event: it claims the stage like any
// other act, waiting out a side Santa (or another event) instead of
// sharing the screen. Stage lives in main.js; the typeof guard keeps
// partial-load harnesses working.
async function stageBlower(signal, fromX) {
  const token = typeof Stage === "undefined" ? {} : await Stage.wait("small", 5, signal);
  if (!token || signal.aborted) return;
  try { await actBlower(signal, fromX); } catch {} finally {
    if (typeof Stage !== "undefined") Stage.release(token);
  }
}

// Clicking the snow pile: Santa comes to clear it (or it just melts away).
function onPileClick(x) {
  if (!canAnimateHere()) return;
  if (blowing && !blowerOwner?.aborted) return;
  if (settings.santaActs.blower) {
    blowerCtl?.abort();
    blowerCtl = new AbortController();
    stageBlower(blowerCtl.signal, x).catch(() => {});
  } else {
    Snow.fadePile();
  }
}
