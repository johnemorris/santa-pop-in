// Seasonal acts use the regular stage and cancellation flow. Farewell is
// also eligible for the automatic rotation during its annual window.
const SEASONAL_JOKES = [
  "I'm on vacation.",
  "Gone golfing.",
  "The elves are handling it.",
  "Cookies are a year-round thing.",
  "Mrs. Claus made me exercise.",
  "Even Santa gets weekends.",
  "Nothing to see here. Back to work.",
];
let lastSeasonalJoke = -1;

function seasonalJoke() {
  const step = 1 + Math.floor(Math.random() * (SEASONAL_JOKES.length - 1));
  lastSeasonalJoke = lastSeasonalJoke < 0
    ? Math.floor(Math.random() * SEASONAL_JOKES.length)
    : (lastSeasonalJoke + step) % SEASONAL_JOKES.length;
  return seasonalWrap(SEASONAL_JOKES[lastSeasonalJoke]);
}

function seasonalWrap(message) {
  const lines = [""];
  for (const word of message.split(" ")) {
    const last = lines.at(-1);
    if (last && last.length + word.length + 1 > 15) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

// The pole sits behind the painted fingers, with the board offset from the face.
function seasonalSignSVG(lines, party, ltr) {
  const fill = party ? "#24212f" : "#fff4d9";
  const trim = party ? "#eac873" : "#783f27";
  const ink = party ? "#fff5cb" : "#2f1b18";
  const height = lines.length * 24 + 15;
  const top = -height - 13;
  const measure = document.createElement("canvas").getContext("2d");
  return `<g class="sign-board" role="img">
    <title>${lines.join(" ")}</title>
    <path d="M12 41V${top + 13}" fill="none" stroke="#503321" stroke-width="10" stroke-linecap="round"/>
    <path d="M10 40V${top + 13}" fill="none" stroke="#b98958" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="2" y="${top}" width="172" height="${height}" rx="8" fill="${trim}"/>
    <rect x="6" y="${top + 4}" width="164" height="${height - 8}" rx="5" fill="${fill}"/>
    <circle cx="12" cy="${top + height - 7}" r="2" fill="#8f714f"/>
    <g${ltr ? "" : ' transform="translate(176 0) scale(-1 1)"'}>
    ${lines.map((text, i) => {
      const fontSize = party && i === 2 ? 26 : 22;
      measure.font = `800 ${fontSize}px system-ui, sans-serif`;
      const fit = measure.measureText(text).width > 152 ? 'textLength="152" lengthAdjust="spacingAndGlyphs"' : "";
      return `<text x="88" y="${top + 25 + i * 24}" text-anchor="middle" ${fit}
        fill="${ink}" font-family="system-ui,sans-serif" font-size="${fontSize}" font-weight="800">${text}</text>`;
    }).join("")}
    </g>
  </g>`;
}

const SEASONAL_PARTY_COLORS = ["#ffdc71", "#ff82a5", "#6ae4dc", "#bd9aff", "#ffeac1"];

function seasonalConfetti(actor, origin, popper = false) {
  const colors = origin ? SEASONAL_PARTY_COLORS : ["#efbd55", "#fae8ac", "#e8edf5", "#9d83ca"];
  const count = popper ? 44 : origin ? 32 : 20;
  for (let i = 0; i < count; i++) {
    const position = origin ? `left:${origin.x}px;top:${origin.y}px;` : `left:${rand(45, 105)}%;top:8%;`;
    const riseX = popper ? rand(-92, -22) : rand(-50, 50);
    const riseY = popper ? rand(-88, -34) : -52;
    const fallX = popper ? rand(-130, -30) : rand(-85, 85);
    const piece = el("div", {
      className: popper && i % 4 === 0 ? "glitter star" : "glitter shard",
      style: `position:absolute;${position}width:5px;height:8px;background:${colors[i % colors.length]};`,
    }, actor);
    piece.animate([
      { transform: "translateY(8px) rotate(0deg)", opacity: 0 },
      { transform: `translate(${riseX}px,${riseY}px) rotate(220deg)`, opacity: 1, offset: .3 },
      { transform: `translate(${fallX}px,82px) rotate(650deg)`, opacity: 0 },
    ], { duration: rand(950, 1600), delay: rand(0, popper ? 115 : 340), fill: "both" }).onfinish = () => piece.remove();
  }
}

function seasonalStreamers(body, source, direction) {
  const { x, y } = new DOMPoint().matrixTransform(source.getCTM());
  for (const color of SEASONAL_PARTY_COLORS) {
    const ribbon = el("div", {
      className: "seasonal-party-streamer",
      style: `position:absolute;left:${x}px;top:${y}px;width:28px;height:15px;`,
    }, body);
    ribbon.innerHTML = `<svg viewBox="0 0 28 15"><path d="M1 8C6-7 8 20 14 8S21 1 27 9"
      fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/></svg>`;
    const angle = rand(-55, 12) * direction;
    ribbon.animate([
      { transform: `rotate(${angle}deg) scale(.15)`, opacity: 0 },
      { transform: `translate(${rand(22, 65) * direction}px,${rand(-58, -12)}px) rotate(${angle}deg)`, opacity: 1, offset: .32 },
      { transform: `translate(${rand(38, 100) * direction}px,${rand(36, 100)}px) rotate(${angle + 115 * direction}deg)`, opacity: 0 },
    ], { duration: rand(900, 1450), delay: rand(0, 125), fill: "both" }).onfinish = () => ribbon.remove();
  }
}

async function seasonalConfettiThrow(body, signal) {
  if (!settings.santaActs.newYearConfetti) return;
  const popper = Math.random() < .44;
  const arm = body.querySelector(".seasonal-confetti-toss");
  const wrist = arm.querySelector(".seasonal-wrist");
  arm.classList.toggle("seasonal-popping", popper);
  const toss = arm.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(119deg)" }],
    { duration: 310, easing: "ease-out", fill: "forwards" });
  await played(toss, signal);
  if (signal.aborted) return;
  const source = popper ? wrist.querySelector(".seasonal-popper-source") : wrist;
  const origin = new DOMPoint(0, popper ? 0 : 14).matrixTransform(source.getCTM());
  seasonalConfetti(body, origin, popper);
  if (popper) seasonalStreamers(body, source, -1);
  arm.animate([{ transform: "rotate(119deg)" }, { transform: "rotate(0deg)" }],
    { duration: 630, easing: "ease-in-out" }).onfinish = () => {
    toss.cancel();
    arm.classList.remove("seasonal-popping");
  };
}

async function seasonalBlowPartyFavor(body, signal) {
  const roll = body.querySelector(".seasonal-party-roll");
  const coil = body.querySelector(".seasonal-party-coil");
  const timing = { duration: 900 };
  roll.animate([
    { transform: "scaleX(0)", easing: "ease-out" }, { transform: "scaleX(1)", offset: .22 },
    { transform: "scaleX(1)", offset: .68, easing: "ease-in" }, { transform: "scaleX(0)" },
  ], timing);
  coil.animate([{ opacity: 1 }, { opacity: 0, offset: .22 }, { opacity: 0, offset: .68 }, { opacity: 1 }], timing);
  await sleep(210, signal);
  if (!signal.aborted) seasonalStreamers(body, body.querySelector(".seasonal-streamer-source"), 1);
}

function mountSeasonalCelebration(body, { trip, duration }, entryTime, signal) {
  // Start once Santa's center enters. Leave time for the last gesture before exit.
  const lastCue = Math.max(duration * .6, duration - entryTime - 950);
  const firstCue = () => entryTime + rand(0, Math.min(1650, lastCue - entryTime));
  let nextThrow = firstCue();
  let nextBlow = firstCue();
  let frame;
  const cue = () => {
    const elapsed = trip.currentTime ?? 0;
    if (signal.aborted || elapsed > lastCue) return;
    if (trip.playState === "running") {
      if (elapsed >= nextThrow) {
        nextThrow = elapsed + rand(1550, 3750);
        seasonalConfettiThrow(body, signal);
      }
      if (elapsed >= nextBlow) {
        nextBlow = elapsed + rand(1400, 3900);
        seasonalBlowPartyFavor(body, signal);
      }
    }
    frame = requestAnimationFrame(cue);
  };
  frame = requestAnimationFrame(cue);
  return () => cancelAnimationFrame(frame);
}

// Ground-level previews yield the pixels occupied by a focused textbox,
// including when the caret or actor moves during the scene.
function protectSeasonalTextbox(actor, parts = [actor]) {
  let frame;
  const update = () => {
    const focused = santaFocusedEditable();
    const rect = focused?.getBoundingClientRect();
    actor.style.visibility = rect && parts.some((part) => santaRectsIntersect(rect, part.getBoundingClientRect()))
      ? "hidden" : "";
    frame = requestAnimationFrame(update);
  };
  update();
  return () => cancelAnimationFrame(frame);
}

// A wheeled prop shares the actor's travel transform. Its rolling art and
// contact shadow sit outside the animated body, with a link to the moving wrist.
function mountRollingAccessory(actor, wrist, { artwork, contact, hitch, grip }) {
  addShadow(actor, contact);
  const ground = el("div", { className: "ground-accessory" }, actor);
  ground.innerHTML = artwork;
  const svg = ground.firstElementChild;
  const wheels = [...svg.querySelectorAll("[data-wheel-radius]")];
  const handle = svg.querySelector(".rolling-handle");
  let origin;
  let frame;
  const update = () => {
    const plane = svg.getScreenCTM();
    const hand = wrist.getScreenCTM();
    if (plane?.a && hand) {
      const point = new DOMPoint(...grip).matrixTransform(hand).matrixTransform(plane.inverse());
      handle.setAttribute("d", `M${hitch.join(" ")} L${point.x} ${point.y}`);
      origin ??= plane.e;
      const distance = (plane.e - origin) / plane.a;
      for (const wheel of wheels) {
        const angle = distance * 180 / (Math.PI * Number(wheel.dataset.wheelRadius));
        wheel.style.transform = `rotate(${angle % 360}deg)`;
      }
    }
    frame = requestAnimationFrame(update);
  };
  update();
  return { art: svg.querySelector(".rolling-art"), stop: () => cancelAnimationFrame(frame) };
}

const SEASONAL_TRAILS = {
  steam: { interval: 85, limit: 18, burst: 1, life: [660, 1260], size: [7, 12],
    speed: [5, 19], rise: [19, 32], gravity: -4, expansion: 2.5, opacity: .80 },
  // Snow speeds, sizes and gravity are in the snowmobile plate's viewBox units.
  snow: { interval: 26, limit: 96, burst: 4, life: [930, 1190], size: [10, 27],
    speed: [190, 385], rise: [680, 910], gravity: 1500, expansion: 2.2, opacity: .96,
    clump: { life: [360, 570], size: [15, 28], speed: [130, 240], rise: [375, 570] } },
};

// The emitter inherits the moving sprite's position and facing; each
// particle keeps its own viewport coordinates after it leaves the source.
function mountSeasonalTrail(actor, source, kind) {
  const config = SEASONAL_TRAILS[kind];
  const snow = kind === "snow";
  const trail = el("div", { className: `seasonal-trail ${kind}` });
  const particles = [];
  let frame, emittedAt = -Infinity;
  const draw = (now) => {
    const focused = santaFocusedEditable()?.getBoundingClientRect();
    const matrix = source.getScreenCTM();
    if (matrix?.a && now - emittedAt >= config.interval && actor.style.visibility !== "hidden"
        && matrix.e > -16 && matrix.e < window.innerWidth + 16) {
      emittedAt = now;
      const scale = snow ? Math.abs(matrix.a) : sizeScale();
      const gravity = config.gravity * (snow ? scale : 1);
      for (let i = 0; i < config.burst && particles.length < config.limit; i++) {
        // One packed clump peels off the track below the finer powder arc.
        const launch = i === 0 ? config.clump ?? config : config;
        const rise = rand(...launch.rise);
        const lifetime = rand(...launch.life);
        // Fade out by ground contact on the falling side of the arc.
        const life = snow ? Math.min(lifetime, 2000 * rise / config.gravity) : lifetime;
        particles.push({
          node: el("i", { className: launch === config.clump ? "snow-clump" : "" }, trail), born: now, life,
          x: matrix.e + rand(-3, 3) * scale, y: matrix.f + rand(-2, 2) * scale,
          vx: -Math.sign(matrix.a) * rand(...launch.speed) * scale,
          vy: -rise * scale,
          size: rand(...launch.size) * scale,
          gravity,
        });
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const { node, born, life, x, y, vx, vy, size, gravity } = particles[i];
      const age = now - born;
      if (age >= life) {
        node.remove();
        particles.splice(i, 1);
        continue;
      }
      const sec = age / 1000;
      const progress = age / life;
      const left = x + vx * sec + Math.sin(sec * 9 + born * .01) * sec * 4;
      const top = y + vy * sec + gravity * sec * sec * .5;
      const width = size * seasonalMix(1, config.expansion, progress);
      const radius = width / 2;
      const bounds = { left: left - radius, top: top - radius, right: left + radius, bottom: top + radius };
      const birth = snow ? 1 : Math.min(1, progress * 8 + .22);
      const fade = snow ? (1 - progress ** 2) ** 2 : (1 - progress) ** 1.35;
      const opacity = config.opacity * birth * fade;
      node.style.cssText = `width:${width}px;height:${width}px;transform:translate(${bounds.left}px,${bounds.top}px);
        opacity:${focused && santaRectsIntersect(focused, bounds) ? 0 : opacity};`;
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    trail.remove();
  };
}

async function actSnowmobile(actSignal) {
  const W = window.innerWidth;
  const width = Math.round(Math.min(265 * sizeScale(), W * .76));
  const calm = reducedMotion?.matches;
  const actor = el("div", { className: "actor", style: `width:${width}px;bottom:5px;` });
  addShadow(actor, "snowmobile-contact");
  const body = el("div", { className: "rig seasonal-santa snowmobile" }, actor);
  body.innerHTML = seasonalSnowmobileArt();
  const dismissal = dismissibleSanta(actor, body, actSignal);
  const stopProtecting = protectSeasonalTextbox(actor);
  let stopTrail;
  try {
    if (calm) {
      actor.style.left = `${(W - width) * .5}px`;
      await sleep(4500, dismissal.signal);
      return;
    }
    const ltr = Math.random() < .5;
    const speed = Math.min(470, Math.max(225 * sizeScale(), W / 5.25));
    const { trip } = crossScreen(actor, ltr, width, { speed, overrun: width * .45 });
    stopTrail = mountSeasonalTrail(actor, body.querySelector(".snow-track-source"), "snow");
    await played(trip, dismissal.signal);
    await sleep(SEASONAL_TRAILS.snow.life[1], dismissal.signal);
  } finally {
    stopTrail?.();
    await dismissal.finish();
    stopProtecting();
    actor.remove();
  }
}

async function playSeasonalSanta(actSignal, outfit, { prop = "", lines = null, ltr = null } = {}) {
  const W = window.innerWidth;
  const celebration = prop === "celebration";
  const width = Math.round(Math.min(145 * sizeScale(), W * (lines ? .62 : .85)));
  const calm = reducedMotion?.matches;
  const soleInset = SEASONAL_WARDROBES[outfit] ? width * 11 / 260 : 0;
  const normallyFacesRight = lines || prop === "book" || prop === "cooler";
  const dir = ltr ?? (normallyFacesRight ? true : Math.random() < .5);
  const ground = 4 + Snow.heightAt(W / 2) * .5;
  const actor = el("div", { className: "actor", style: `width:${width}px;` });
  const shadow = addShadow(actor, "seasonal-contact");
  const body = el("div", { className: `rig seasonal-santa seasonal-${outfit}`, style: "aspect-ratio:260 / 305;" }, actor);
  body.innerHTML = seasonalSantaArt(outfit, prop, lines, dir);

  const accessory = body.querySelector(".seasonal-held-accessory");
  if (accessory) addShadow(actor, "seasonal-projection", prop);
  const rolling = prop === "cooler"
    ? mountRollingAccessory(actor, body.querySelector(".seasonal-wrist.near"), {
      artwork: seasonalCooler(), contact: "cooler-contact", hitch: [12, 241], grip: [10, 5],
    })
    : null;
  const visibleParts = [actor, accessory, rolling?.art].filter(Boolean);
  const stopProtecting = protectSeasonalTextbox(actor, visibleParts);
  const dismissal = dismissibleSanta(actor, body, actSignal);
  const { signal } = dismissal;
  const rightFacingCenter = Math.max(4, W * .5 - width * (lines ? .94 : rolling ? .25 : .5));
  const center = lines && !dir ? W - width - rightFacingCenter : rightFacingCenter;
  const outside = width * 1.58 + 12;
  const signEntry = dir ? -outside : W - width + outside;
  const signExit = dir ? W + 16 : -width - 16;
  let stopTrail, stopCelebration;
  const speed = (celebration ? 68 : 85) * sizeScale();
  const walk = createHumanWalker(actor, body, dismissal, {
    width, ground, soleInset, shadow, speed,
    strideScale: (width / 140) * .80,
  });
  try {
    if (calm) {
      actor.style.left = `${center}px`;
      if ((lines || celebration) && !dir) actor.style.transform = "scaleX(-1)";
      await sleep(lines ? 4100 : 5800, signal);
      return;
    }
    if (prop === "sign" && outfit === "traditional") {
      await walk.to(signEntry, signExit);
      return;
    }
    if (!lines) {
      const tail = rolling || prop === "cocoa" ? width * .35 : 0;
      const pad = 12;
      const passage = walk.across(dir, { pad, overrun: tail });
      if (prop === "cocoa") stopTrail = mountSeasonalTrail(actor, body.querySelector(".cocoa-steam-source"), "steam");
      if (celebration) {
        stopCelebration = mountSeasonalCelebration(body, passage, 1000 * (width / 2 + pad) / speed, signal);
      }
      await passage.finished;
      return;
    }
    await walk.to(signEntry, center);
    if (signal.aborted) return;
    if (outfit === "party" && settings.santaActs.newYearConfetti) seasonalConfetti(actor);
    await sleep(3800, signal);
    if (signal.aborted) return;
    await walk.to(center, signExit);
  } finally {
    stopTrail?.();
    stopCelebration?.();
    rolling?.stop();
    await dismissal.finish();
    stopProtecting();
    actor.remove();
  }
}

function actNewYear(signal, ltr) {
  const year = new Date().getFullYear() + 1;
  return playSeasonalSanta(signal, "party", {
    prop: "sign", ltr,
    lines: ["Happy New Year!", "Here's to", String(year)],
  });
}

const seasonalEase = (t) => t * t * (3 - 2 * t);
const seasonalClamp = (value) => Math.max(0, Math.min(1, value));
const seasonalMix = (a, b, t) => a + (b - a) * t;

function buildGrazingDeer(width, bottom, lane, { rudolph, partyHat }) {
  const actor = el("div", {
    className: "actor",
    style: `width:${width}px;bottom:${bottom}px;aspect-ratio:260 / 275;z-index:${4 - lane};`,
  });
  const shadow = addShadow(actor);
  shadow.style.cssText = "left:15%;right:25%;bottom:1%;height:8%;";
  actor.insertAdjacentHTML("beforeend", seasonalDeerArt(rudolph, partyHat));
  return {
    actor,
    body: actor.querySelector(".seasonal-deer-body"),
    head: actor.querySelector(".seasonal-deer-head"),
    jaw: actor.querySelector(".seasonal-deer-jaw"),
    neck: actor.querySelector(".seasonal-deer-neck"),
    neckLight: actor.querySelector(".seasonal-deer-neck-light"),
    neckDepth: actor.querySelector(".seasonal-deer-neck-depth"),
    neckFur: actor.querySelector(".seasonal-deer-neck-fur"),
    tail: actor.querySelector(".seasonal-deer-tail"),
    ear: actor.querySelector(".seasonal-deer-ear"),
    legs: [...actor.querySelectorAll(".seasonal-deer-leg")].map((node) => ({
      front: node.dataset.leg === "front",
      near: node.dataset.near === "true",
      upper: node.querySelector(".upper"),
      lower: node.querySelector(".lower"),
      hoof: node.querySelector(".hoof"),
    })),
  };
}

// Sweep a taper along a curved spine. Its ends sit inside the painted
// shoulder and skull, and its lighting follows the bend across the fur.
function poseDeerNeck(deer, shoulder, head, shoulderAngle, headAngle) {
  const reach = Math.hypot(head.x - shoulder.x, head.y - shoulder.y);
  const along = (point, angle, distance) => ({
    x: point.x + Math.cos(angle) * distance,
    y: point.y + Math.sin(angle) * distance,
  });
  const a = along(shoulder, shoulderAngle, reach * .46);
  const b = along(head, headAngle, -reach * .34);
  const left = [];
  const right = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const u = 1 - t;
    const point = {
      x: u ** 3 * shoulder.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t ** 3 * head.x,
      y: u ** 3 * shoulder.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t ** 3 * head.y,
    };
    const dx = u * u * (a.x - shoulder.x) + 2 * u * t * (b.x - a.x) + t * t * (head.x - b.x);
    const dy = u * u * (a.y - shoulder.y) + 2 * u * t * (b.y - a.y) + t * t * (head.y - b.y);
    const normal = Math.atan2(dy, dx) + Math.PI / 2;
    const radius = seasonalMix(20, 11, seasonalEase(t));
    left.push(along(point, normal, -radius));
    right.push(along(point, normal, radius));
  }
  const xy = ({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const edge = (points) => points.slice(1, -1).map((point, i) => {
    const next = points[i + 2];
    return `Q${xy(point)} ${xy({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 })}`;
  }).join("") + `L${xy(points.at(-1))}`;
  deer.neck.setAttribute("d", `M${xy(left[0])}${edge(left)}L${xy(right.at(-1))}${edge(right.toReversed())}Z`);
  const shade = (gradient, from, to) => {
    gradient.setAttribute("x1", from.x);
    gradient.setAttribute("y1", from.y);
    gradient.setAttribute("x2", to.x);
    gradient.setAttribute("y2", to.y);
  };
  shade(deer.neckLight, left[4], right[4]);
  shade(deer.neckDepth, shoulder, head);
  const heading = Math.atan2(head.y - shoulder.y, head.x - shoulder.x) * 180 / Math.PI;
  deer.neckFur.setAttribute("transform",
    `translate(${(left[4].x + right[4].x) / 2} ${(left[4].y + right[4].y) / 2}) rotate(${heading})`);
}

function poseGrazingDeer(deer, time, phase, stride, grazing, looking, running, startle) {
  const wave = Math.PI * 2;
  const pitch = Math.sin(phase * wave) * 6 * running;
  const bob = seasonalMix(Math.sin(phase * wave * 2) * 2, -Math.cos((phase - .53) * wave) * 7, running) * stride - startle * 4;
  deer.body.setAttribute("transform", `translate(0 ${bob}) rotate(${pitch} 111 166)`);
  const nibble = Math.sin(time * deer.chew) * grazing;
  const bodyAngle = pitch * Math.PI / 180;
  const shoulder = {
    x: 149 + 8 * bodyAngle,
    y: 158 + bob + 42 * bodyAngle,
  };
  const headX = shoulder.x + 16 + 28 * grazing + 10 * Math.sin(Math.PI * grazing) + nibble * .8 - looking * 3;
  const headY = 111 + 104 * grazing + bob + nibble - startle * 11 - looking * 3;
  const tilt = grazing * 74 + looking * 12 + bob * .9 - startle * 10;
  deer.head.setAttribute("transform", `translate(${headX} ${headY}) rotate(${tilt}) translate(-160 -115)`);
  deer.jaw.style.transform = `rotate(${grazing * (2 + 1.8 * Math.sin(time * deer.chew))}deg)`;

  // Use the same skull transform as the head art for the nape anchor.
  const radians = tilt * Math.PI / 180;
  const head = { x: headX + 4 * Math.sin(radians), y: headY - 4 * Math.cos(radians) };
  poseDeerNeck(deer, shoulder, head, seasonalMix(-1.1, .66, grazing) + bodyAngle,
    radians - Math.PI / 2);
  const flick = (Math.max(0, Math.sin(time * deer.earRate)) ** 12) * Math.sin(time * 27);
  deer.ear.style.transform = `rotate(${flick * 15 + looking * 5}deg)`;
  const tailFlick = (Math.max(0, Math.sin(time * deer.tailRate + 1.6)) ** 16) * Math.sin(time * 23);
  deer.tail.style.transform = `rotate(${tailFlick * 12 + Math.sin(phase * wave) * stride * (3 + 5 * running)}deg)`;
  for (const leg of deer.legs) {
    // A four-beat walk separates each hoof strike. In the gallop the hind
    // pair pushes off before the front pair lands, with a gathered flight.
    const walkOffset = (leg.near ? 0 : .5) + (leg.front ? .24 : 0);
    const gallopOffset = leg.front ? -.46 + (leg.near ? 0 : .13) : (leg.near ? 0 : .15);
    const p = (phase + seasonalMix(walkOffset, gallopOffset, running) + 1) % 1;
    const stance = seasonalMix(.64, .33, running);
    const swing = Math.max(0, (p - stance) / (1 - stance));
    const lift = Math.sin(swing * Math.PI);
    const sweep = p < stance ? 1 - 2 * p / stance : -Math.cos(swing * Math.PI);
    const hip = (leg.front ? 152 : 74) + (leg.near ? 0 : 8);
    const hipY = 168 + bob + (hip - 111) * pitch * Math.PI / 180;
    const foot = (leg.front ? 150 : 61) + (leg.near ? 0 : 20) + sweep * (24 + 20 * running) * stride;
    const ground = (leg.near ? 267 : 261) - lift * (20 + 37 * running) * stride;
    const jointX = seasonalMix(hip, foot, .42) + (leg.front ? -5 : -19) - lift * 12 * running;
    const jointY = seasonalMix(hipY, ground, .54);
    const hock = leg.front ? jointX + 1 : jointX - 7;
    leg.lower.setAttribute("d", `M${jointX} ${jointY} Q${hock} ${ground - 19} ${foot} ${ground - 4}`);
    leg.upper.setAttribute("d", `M${hip} ${hipY}
      Q${hip + (leg.front ? 3 : 17)} ${hipY + 17} ${jointX} ${jointY}`);
    leg.hoof.setAttribute("transform", `translate(${foot} ${ground}) rotate(${-lift * (12 + 25 * running)})`);
  }
}

async function actGrazing(signal, { count = 1, partyHat = false, rudolph = false } = {}) {
  const W = window.innerWidth;
  const scale = sizeScale();
  const calm = reducedMotion?.matches;
  const ltr = Math.random() < .5;
  const flip = ltr ? "" : " scaleX(-1)";
  const rudolphIndex = rudolph ? 0 : count > 1 && Math.random() < .08 ? Math.floor(rand(0, count)) : -1;
  const lanes = Math.min(3, count);
  const baseWidth = Math.min(138 * scale, W / (count === 1 ? 1.6 : 4));
  const laneDepth = baseWidth * .24;
  const laneOffsets = count === 1 ? [0] : [-.64, .45, .11];
  const bottom = 5 + Snow.heightAt(W / 2) * .5;
  const passingLane = count > 1 && !calm ? Math.floor(rand(0, lanes)) : -1;
  let entrance = 0;
  const herd = Array.from({ length: count }, (_, i) => {
    const lane = i % lanes;
    const rank = Math.floor(i / lanes);
    const inLane = Math.ceil((count - lane) / lanes);
    const width = Math.round(baseWidth * (1 - .13 * lane) * rand(.96, 1.04));
    const spacing = Math.min(baseWidth * .97, W / (inLane + 1.9));
    const span = (inLane - 1) * spacing;
    const middle = W * (count === 1 ? .34 : .42) - width * .5 + laneOffsets[lane] * spacing;
    const firstStop = Math.max(span + width * .1, Math.min(W - width, middle + span * .5));
    const target = firstStop + (rand(-.21, .21) - rank) * spacing;
    const deer = buildGrazingDeer(width, bottom + lane * laneDepth + rand(0, 4), lane, {
      partyHat, rudolph: i === rudolphIndex,
    });
    const enterAt = entrance;
    entrance += rand(.32, .83);
    const feedFor = rand(2.8, 7.8);
    return {
      ...deer, width, lane, target, enterAt,
      distance: calm ? target : -width - rand(14, 48),
      speed: rand(55, 76) * Math.max(scale, W / 1320),
      runSpeed: Math.min(440 * scale, Math.max(width * rand(2.8, 4.1), W * rand(.22, .31))),
      pace: 0, stridePhase: rand(0, 1), offset: rand(0, 15),
      mode: rank === 0 && lane === passingLane ? "leave" : "approach",
      feedingSince: Infinity, feedFor,
      surveyAt: rand(.9, feedFor - 1.4), surveyFor: rand(.85, 1.55),
      chew: rand(6, 12), earRate: rand(1.3, 2.6), tailRate: rand(.85, 1.9),
      runAt: Infinity, exited: false,
      stopProtecting: protectSeasonalTextbox(deer.actor, [deer.actor, deer.head]),
    };
  });

  const started = performance.now();
  let last = started;
  let frame;
  let spooked = false;
  for (const deer of herd) {
    const art = deer.actor.querySelector("svg");
    art.classList.add("grazing-hit");
    art.addEventListener("click", (event) => {
      event.stopPropagation();
      if (spooked) return;
      spooked = true;
      const now = (performance.now() - started) / 1000;
      const ordered = herd.filter((other) => !other.exited).sort((a, b) =>
        Math.hypot(a.distance - deer.distance, (a.lane - deer.lane) * laneDepth)
        - Math.hypot(b.distance - deer.distance, (b.lane - deer.lane) * laneDepth));
      ordered.forEach((other, i) => {
        other.runAt = now + i * .08 + (i ? rand(.02, .13) : 0);
      });
    });
  }

  const remove = (deer) => {
    deer.exited = true;
    deer.stopProtecting();
    deer.actor.remove();
  };
  try {
    await new Promise((resolve) => {
      const done = () => {
        signal.removeEventListener("abort", done);
        cancelAnimationFrame(frame);
        resolve();
      };
      const draw = (now) => {
        // RAF may give the first frame a timestamp earlier than dispatch.
        const clock = Math.max(last, now);
        const time = (clock - started) / 1000;
        const dt = Math.min(.05, (clock - last) / 1000);
        last = clock;
        const leaders = new Map();
        for (const deer of herd) {
          if (deer.exited) continue;
          const { width, speed, lane } = deer;
          const startledFor = time - deer.runAt;
          const alert = seasonalEase(seasonalClamp(startledFor / .19));
          const running = seasonalEase(seasonalClamp((startledFor - .14) / .66));
          const startle = alert * (1 - running);
          const gapToFeed = Math.max(0, deer.target - deer.distance);
          const entered = calm || time >= Math.min(deer.enterAt, deer.runAt);
          if (entered && deer.mode === "approach" && gapToFeed < width * .025 && deer.pace < speed * .23) {
            deer.mode = "feed";
            deer.feedingSince = time;
          }
          const feeding = time - deer.feedingSince;
          if (deer.mode === "feed" && feeding >= deer.feedFor) deer.mode = "leave";
          const survey = seasonalEase(seasonalClamp((feeding - deer.surveyAt) / .36))
            * seasonalEase(seasonalClamp((deer.surveyAt + deer.surveyFor - feeding) / .44));
          const graze = seasonalEase(seasonalClamp(feeding / .85))
            * seasonalEase(seasonalClamp((deer.feedFor - feeding) / .77)) * (1 - survey);
          const leave = deer.mode === "leave";
          const approach = Math.min(speed, Math.sqrt(2 * speed * 2.3 * gapToFeed));
          const walk = !entered || calm ? 0 : leave ? speed : deer.mode === "feed" ? 0 : approach;
          const desired = seasonalMix(walk * (1 - alert), deer.runSpeed, running);
          deer.pace += (desired - deer.pace) * (1 - Math.exp(-dt * (running ? 5 : 6.8)));
          const leader = leaders.get(lane);
          const gap = leader ? Math.max(0, leader.distance - deer.distance - width * .62) : Infinity;
          let step = Math.min(deer.pace * dt, gap);
          if (!leave && !alert) step = Math.min(step, gapToFeed);
          const pace = dt ? step / dt : 0;
          deer.distance += step;
          if (!calm && deer.distance > W + width * .5) {
            remove(deer);
            continue;
          }
          if (entered) leaders.set(lane, deer);
          deer.stridePhase = (deer.stridePhase + step / (width * (.40 + .35 * running))) % 1;
          deer.actor.style.transform = `translateX(${ltr ? deer.distance : W - width - deer.distance}px)${flip}`;
          const look = Math.sin((time + deer.offset) * 3.1) * survey * (1 - alert);
          const stride = seasonalClamp(pace / seasonalMix(speed, deer.runSpeed, running));
          poseGrazingDeer(deer, time + deer.offset, deer.stridePhase, stride, graze * (1 - alert), look, running, startle);
          if (calm && startledFor >= .6) remove(deer);
        }
        if (herd.every((deer) => deer.exited) || (calm && time > 6 && !spooked)) done();
        else frame = requestAnimationFrame(draw);
      };
      if (signal.aborted) return done();
      signal.addEventListener("abort", done, { once: true });
      draw(started);
    });
  } finally {
    herd.filter((deer) => !deer.exited).forEach(remove);
  }
}

const seasonalWalks = {
  golf: (signal, ltr) => playSeasonalSanta(signal, "golf", { prop: "golf", ltr }),
  vacation: (signal, ltr) => playSeasonalSanta(signal, "vacation", { prop: "cooler", ltr }),
  farewell: (signal, ltr) => playSeasonalSanta(signal, "traditional", {
    prop: "farewell", lines: ["See you next", "Christmas! I'm", "going golfing."], ltr,
  }),
  "new-year-before": actNewYear,
  "new-year-celebration": (signal, ltr) => playSeasonalSanta(signal, "party", { prop: "celebration", ltr }),
};

for (const [id, act] of Object.entries(seasonalWalks)) {
  ACTS[id] = (signal) => act(signal);
  ACTS[`${id}-right`] = (signal) => act(signal, true);
  ACTS[`${id}-left`] = (signal) => act(signal, false);
}

Object.assign(ACTS, {
  snowmobile: actSnowmobile,
  cocoa: (signal) => playSeasonalSanta(signal, "traditional", { prop: "cocoa" }),
  casual: (signal) => {
    const props = ["groceries", "trash", ""];
    return playSeasonalSanta(signal, "casual", { prop: props[Math.floor(Math.random() * props.length)] });
  },
  "casual-right": (signal) => playSeasonalSanta(signal, "casual", { prop: "", ltr: true }),
  "casual-left": (signal) => playSeasonalSanta(signal, "casual", { prop: "", ltr: false }),
  humor: (signal) => playSeasonalSanta(signal, "traditional", { prop: "sign", lines: seasonalJoke() }),
  grazing: (signal, automatic) => automatic && Math.random() < .5 ? actGrazingGroup(signal) : actGrazing(signal),
  "grazing-group": actGrazingGroup,
  "grazing-rudolph": (signal) => actGrazing(signal, { rudolph: true }),
  "new-year-after": (signal) => playSeasonalSanta(signal, "party", { prop: "book" }),
  "party-deer": (signal) => actGrazing(signal, { partyHat: true }),
});

function actGrazingGroup(signal) {
  return actGrazing(signal, { count: Math.floor(rand(3, 10)) });
}
