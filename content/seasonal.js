// Off-season acts use the regular stage and cancellation flow. They have no
// entry in ACT_WEIGHTS, so they never enter the 1.7 automatic rotation.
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
function seasonalSignSVG(lines, party = false) {
  const fill = party ? "#24212f" : "#fff4d9";
  const trim = party ? "#eac873" : "#783f27";
  const ink = party ? "#fff5cb" : "#2f1b18";
  const height = lines.length * 24 + 15;
  const top = -height + 3;
  const measure = document.createElement("canvas").getContext("2d");
  return `<g class="sign-board" role="img">
    <title>${lines.join(" ")}</title>
    <path d="M14 24V${top + 17}H72" fill="none" stroke="#503321" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M12 23V${top + 15}H72" fill="none" stroke="#b98958" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="62" y="${top}" width="172" height="${height}" rx="8" fill="${trim}"/>
    <rect x="66" y="${top + 4}" width="164" height="${height - 8}" rx="5" fill="${fill}"/>
    ${lines.map((text, i) => {
      const fontSize = party && i === 2 ? 26 : 22;
      measure.font = `800 ${fontSize}px system-ui, sans-serif`;
      const fit = measure.measureText(text).width > 152 ? 'textLength="152" lengthAdjust="spacingAndGlyphs"' : "";
      return `<text x="148" y="${top + 25 + i * 24}" text-anchor="middle" ${fit}
        fill="${ink}" font-family="system-ui,sans-serif" font-size="${fontSize}" font-weight="800">${text}</text>`;
    }).join("")}
  </g>`;
}

function seasonalConfetti(actor) {
  const colors = ["#efbd55", "#fae8ac", "#e8edf5", "#9d83ca"];
  for (let i = 0; i < 20; i++) {
    const piece = el("div", {
      className: "glitter shard",
      style: `position:absolute;left:${rand(45, 105)}%;top:8%;width:5px;height:8px;background:${colors[i % colors.length]};`,
    }, actor);
    piece.animate([
      { transform: "translateY(8px) rotate(0deg)", opacity: 0 },
      { transform: `translate(${rand(-50, 50)}px,-52px) rotate(220deg)`, opacity: 1, offset: .3 },
      { transform: `translate(${rand(-85, 85)}px,82px) rotate(650deg)`, opacity: 0 },
    ], { duration: rand(950, 1600), delay: rand(0, 340), fill: "both" }).onfinish = () => piece.remove();
  }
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

async function playSeasonalSanta(actSignal, outfit, { prop = "", lines = null } = {}) {
  const W = window.innerWidth;
  const width = Math.round(Math.min(145 * sizeScale(), W * (lines ? .62 : .85)));
  const calm = reducedMotion?.matches;
  const actor = el("div", { className: "actor", style: `width:${width}px;bottom:${4 + Snow.heightAt(W / 2) * .5}px;` });
  addShadow(actor, "seasonal-contact");
  const body = el("div", { className: "rig seasonal-santa", style: "aspect-ratio:260 / 305;" }, actor);
  body.innerHTML = seasonalSantaArt(outfit, prop, lines);

  const accessory = body.querySelector(".seasonal-held-accessory");
  if (accessory) addShadow(actor, "seasonal-projection", prop);
  const rolling = prop === "cooler"
    ? mountRollingAccessory(actor, body.querySelector(".seasonal-wrist"), {
      artwork: seasonalCooler(), contact: "cooler-contact", hitch: [12, 241], grip: [10, 5],
    })
    : null;
  const visibleParts = [actor, accessory, rolling?.art].filter(Boolean);
  const stopProtecting = protectSeasonalTextbox(actor, visibleParts);
  const dismissal = dismissibleSanta(actor, body, actSignal);
  const { signal } = dismissal;
  const center = Math.max(4, W * .5 - width * (lines ? .75 : rolling ? .25 : .5));
  const speed = 85 * sizeScale();
  try {
    if (calm) {
      actor.style.left = `${center}px`;
      await sleep(lines ? 4100 : 5800, signal);
      return;
    }
    body.classList.add("waddle");
    if (!lines) {
      const ltr = prop === "book" || prop === "cooler" || Math.random() < .5;
      const tail = rolling ? width * .32 : 0;
      const { trip } = crossScreen(actor, ltr, width, { speed, pad: 12, overrun: tail });
      await played(trip, signal);
      return;
    }
    await played(travelActor(actor, -width * 1.46 - 12, center, true, speed).trip, signal);
    if (signal.aborted) return;
    body.classList.remove("waddle");
    if (outfit === "party" && settings.santaActs.newYearConfetti) seasonalConfetti(actor);
    await sleep(3800, signal);
    if (signal.aborted) return;
    body.classList.add("waddle");
    await played(travelActor(actor, center, W + 16, true, speed).trip, signal);
  } finally {
    rolling?.stop();
    await dismissal.finish();
    stopProtecting();
    actor.remove();
  }
}

function actNewYear(signal) {
  const year = new Date().getFullYear() + 1;
  return playSeasonalSanta(signal, "party", {
    prop: "sign",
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
    head: actor.querySelector(".seasonal-deer-head"),
    jaw: actor.querySelector(".seasonal-deer-jaw"),
    neck: actor.querySelector(".seasonal-deer-neck"),
    throat: actor.querySelector(".seasonal-deer-throat"),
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

function poseGrazingDeer(deer, time, phase, stride, grazing, looking, running, startle) {
  const wave = Math.PI * 2;
  const bob = Math.sin(phase * wave * 2) * (2 + 5 * running) * stride - startle * 4;
  const nibble = Math.sin(time * 7) * grazing;
  const headX = 160 + grazing * 44 + nibble * .8 - looking * 3;
  const headY = 115 + grazing * 106 + bob * (1 - .72 * grazing) + nibble - startle * 13;
  const tilt = grazing * 63 + looking * 12 + bob * .9 - startle * 10;
  deer.head.setAttribute("transform", `translate(${headX} ${headY}) rotate(${tilt}) translate(-160 -115)`);
  deer.jaw.style.transform = `rotate(${grazing * (2 + 1.8 * Math.sin(time * 9))}deg)`;

  // Attach both edges of the neck inside the painted skull. The same
  // transform drives the ears, nose, jaw and these two neck anchors.
  const radians = tilt * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const joint = (x, y) => `${headX + x * cos - y * sin} ${headY + x * sin + y * cos}`;
  deer.neck.setAttribute("d", `M127 147
    C${131 + 38 * grazing} ${135 + 10 * grazing} ${140 + 52 * grazing} ${124 + 45 * grazing} ${joint(-15, -8)}
    Q${joint(0, -12)} ${joint(15, -7)}
    C${182 + 9 * grazing} ${133 + 88 * grazing} ${170 + 17 * grazing} ${156 + 40 * grazing} 166 178
    Q153 189 138 171Z`);
  deer.throat.setAttribute("d", `M${joint(12, -1)}
    Q${182 + 6 * grazing} ${141 + 60 * grazing} 166 173`);
  const flick = (Math.max(0, Math.sin(time * 2.3)) ** 12) * Math.sin(time * 27);
  deer.ear.style.transform = `rotate(${flick * 15 + looking * 5}deg)`;
  const tailFlick = (Math.max(0, Math.sin(time * 1.53 + 1.6)) ** 16) * Math.sin(time * 23);
  deer.tail.style.transform = `rotate(${tailFlick * 12 + Math.sin(phase * wave) * stride * (3 + 5 * running)}deg)`;
  for (const leg of deer.legs) {
    // The diagonal pairs land in sequence. Each stance sweeps backward at
    // ground speed, then the hoof lifts through the swing before planting.
    const offset = (leg.near ? 0 : seasonalMix(.5, .12, running)) + (leg.front ? .28 : 0);
    const p = (phase + offset) % 1;
    const swing = Math.max(0, (p - .62) / .38);
    const advance = p < .62 ? 1 - 2 * p / .62 : -Math.cos(swing * Math.PI);
    const hip = leg.front ? 151 : 72;
    const foot = (leg.front ? 157 : 64) + (leg.near ? 0 : 13) + advance * (29 + 11 * running) * stride;
    const ground = (leg.near ? 267 : 263) - Math.sin(swing * Math.PI) * (22 + 16 * running) * stride;
    const knee = hip * .62 + foot * .38 + (leg.front ? 1 : -15);
    const kneeY = (leg.front ? 218 : 212) + bob - Math.sin(swing * Math.PI) * 10 * stride;
    leg.lower.setAttribute("d", `M${knee} ${kneeY} Q${knee + 2} ${ground - 18} ${foot} ${ground - 4}`);
    leg.upper.setAttribute("d", `M${hip} ${168 + bob}
      Q${hip + (leg.front ? 5 : 23)} ${187 + bob} ${knee} ${kneeY}`);
    leg.hoof.setAttribute("transform", `translate(${foot} ${ground}) rotate(${-10 * Math.sin(swing * Math.PI)} )`);
  }
}

function grazingGround(width, height, baselines) {
  const ground = el("div", { className: "grazing-ground", style: `height:${height}px;` });
  const grass = ["#587553", "#738a60", "#46664c"];
  const tufts = baselines.map((bottom) => {
    let blades = "";
    for (let x = rand(1, 26); x < width; x += rand(15, 51)) {
      const y = height - bottom + rand(-2.5, 2.5);
      const blade = rand(3, 8);
      blades += `<path d="M${x} ${y}q-1-4 ${rand(-7,-3)}-${blade * .72}
        M${x} ${y}q0-${blade * .64} ${rand(-1,3)}-${blade}
        M${x} ${y}q2-3 ${rand(4,7)}-${blade * .43}"
        stroke="${grass[Math.floor(rand(0, grass.length))]}" stroke-width="${rand(.75, 1.4)}"
        stroke-linecap="round" fill="none"/>`;
    }
    return blades;
  });
  ground.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" aria-hidden="true">${tufts.join("")}</svg>`;
  return ground;
}

async function actGrazing(signal, { count = 1, partyHat = false, rudolph = false } = {}) {
  const W = window.innerWidth;
  const scale = sizeScale();
  const calm = reducedMotion?.matches;
  const ltr = Math.random() < .5;
  const flip = ltr ? "" : " scaleX(-1)";
  const rudolphIndex = rudolph ? 0 : count > 1 && Math.random() < .08 ? Math.floor(rand(0, count)) : -1;
  const lanes = Math.min(3, count);
  const baseWidth = Math.min(135 * scale, W / (count === 1 ? 1.6 : Math.max(3.2, count * .76 + 1.35)));
  const bottom = 4 + Snow.heightAt(W / 2) * .5;
  const laneDepth = baseWidth * .22;
  const baselines = Array.from({ length: lanes }, (_, lane) => bottom + 4 + lane * laneDepth);
  const ground = grazingGround(W, Math.ceil(baselines.at(-1) + 16), baselines);
  const stopProtectingGround = protectSeasonalTextbox(ground);
  const spacing = Math.min(baseWidth * .96, (W * .9 - baseWidth) / Math.max(1, count - 1));
  const herd = Array.from({ length: count }, (_, i) => {
    const lane = (i + Math.floor(i / lanes)) % lanes;
    const width = Math.round(baseWidth * rand(.90, 1.06));
    const hoofLine = baselines[lane] - 4 + rand(-.02, .02) * baseWidth;
    const deer = buildGrazingDeer(width, hoofLine, lane, { partyHat, rudolph: i === rudolphIndex });
    return {
      ...deer, width, lane,
      distance: W / 2 + ((count - 1) / 2 - i) * spacing - width * .5 + rand(-.14, .14) * spacing,
      speed: rand(42, 51) * scale,
      period: rand(8, 11),
      offset: i * 2.4 + rand(0, 1.8),
      stridePhase: rand(0, 1),
      runAt: Infinity,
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
      const ordered = [...herd].sort((a, b) =>
        Math.hypot(a.distance - deer.distance, (a.lane - deer.lane) * laneDepth)
        - Math.hypot(b.distance - deer.distance, (b.lane - deer.lane) * laneDepth));
      ordered.forEach((other, i) => {
        other.runAt = now + i * .15 + (i ? rand(.02, .14) : 0);
      });
    });
  }

  try {
    await new Promise((resolve) => {
      const done = () => {
        signal.removeEventListener("abort", done);
        cancelAnimationFrame(frame);
        resolve();
      };
      const draw = (now) => {
        // The first frame timestamp can precede performance.now() sampled at
        // dispatch. Negative dt turns an unbounded leader gap into -Infinity.
        const clock = Math.max(last, now);
        const time = (clock - started) / 1000;
        const dt = Math.min(.05, (clock - last) / 1000);
        last = clock;
        let remaining = false;
        const leaders = new Map();
        for (const deer of herd) {
          const { width, speed, period, offset, runAt, lane } = deer;
          if (deer.distance >= W + width * .45) continue;
          const elapsed = time + offset;
          const cycle = (elapsed % period) / period;
          // Lowered through most of each cycle. The brief survey is staggered
          // per animal, along with a separate slower feeding pause.
          const survey = seasonalEase(seasonalClamp((cycle - .76) / .065))
            * seasonalEase(seasonalClamp((1 - cycle) / .065));
          const rest = Math.max(0, Math.sin(elapsed * 1.12 + offset)) ** 14;
          const startledFor = time - runAt;
          const alert = seasonalEase(seasonalClamp(startledFor / .17));
          const running = seasonalEase(seasonalClamp((startledFor - .12) / .55));
          const startle = alert * (1 - running);
          const leaving = calm ? 0 : seasonalEase(seasonalClamp((time - 10 - deer.lane * .4) / .9));
          const crawl = calm ? 0 : (.12 + .88 * leaving) * (1 - .82 * rest * (1 - leaving));
          const runSpeed = Math.max(2.25 * width, W * .36);
          const desiredPace = seasonalMix(speed * (crawl * (1 - startle) + leaving * .75), runSpeed, running);
          const leader = leaders.get(lane);
          const gap = leader ? Math.max(0, leader.distance - deer.distance - baseWidth * 1.05) : Infinity;
          const pace = dt > 0 && leader ? Math.min(desiredPace, gap / dt) : desiredPace;
          deer.distance += pace * dt;
          leaders.set(lane, deer);
          deer.stridePhase = (deer.stridePhase + pace * dt / (width * (.36 + .24 * running))) % 1;
          const x = deer.distance;
          deer.actor.style.transform = `translateX(${ltr ? x : W - width - x}px)${flip}`;
          const grazing = (1 - survey) * (1 - alert) * (1 - leaving);
          const look = Math.sin(elapsed * 3.8) * survey * (1 - alert);
          const stride = desiredPace ? seasonalMix(crawl, 1, running) * (pace / desiredPace) * (1 - startle) : 0;
          poseGrazingDeer(deer, calm && !spooked ? 0 : elapsed, deer.stridePhase, stride, grazing, look, running, startle);
          remaining ||= !calm || spooked || time < 5.8;
        }
        if (remaining) frame = requestAnimationFrame(draw);
        else done();
      };
      if (signal.aborted) return done();
      signal.addEventListener("abort", done, { once: true });
      draw(started);
    });
  } finally {
    for (const deer of herd) {
      deer.stopProtecting();
      deer.actor.remove();
    }
    try {
      if (!signal.aborted) {
        const opacity = getComputedStyle(ground).opacity;
        await played(ground.animate([{ opacity }, { opacity: 0 }], {
          duration: calm ? 1 : 620, fill: "forwards",
        }), signal);
      }
    } finally {
      stopProtectingGround();
      ground.remove();
    }
  }
}

Object.assign(ACTS, {
  cocoa: (signal) => playSeasonalSanta(signal, "traditional", { prop: "cocoa" }),
  // The painted release pose has no separate wardrobe layers.
  golf: (signal) => playSeasonalSanta(signal, "traditional", { prop: "golf" }),
  vacation: (signal) => playSeasonalSanta(signal, "traditional", { prop: "cooler" }),
  casual: (signal) => {
    const props = ["groceries", "trash", ""];
    return playSeasonalSanta(signal, "traditional", { prop: props[Math.floor(Math.random() * props.length)] });
  },
  humor: (signal) => playSeasonalSanta(signal, "traditional", { prop: "sign", lines: seasonalJoke() }),
  farewell: (signal) => playSeasonalSanta(signal, "traditional", {
    prop: "farewell", lines: ["See you next", "Christmas! I'm", "going golfing."],
  }),
  grazing: (signal) => actGrazing(signal),
  "grazing-group": (signal) => actGrazing(signal, { count: Math.floor(rand(3, 10)) }),
  "grazing-rudolph": (signal) => actGrazing(signal, { rudolph: true }),
  "new-year-before": actNewYear,
  "new-year-after": (signal) => playSeasonalSanta(signal, "traditional", { prop: "book" }),
  "party-deer": (signal) => actGrazing(signal, { partyHat: true }),
});
