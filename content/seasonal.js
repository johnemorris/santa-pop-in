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
    if (last.length + word.length + 1 > 18) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

// The same board-and-handle format and rocking animation as the countdown
// sign. The handle sits toward the left so the board clears Santa's face.
function seasonalSignSVG(lines, party = false) {
  const fill = party ? "#24212f" : "#fff4d9";
  const trim = party ? "#eac873" : "#783f27";
  const ink = party ? "#fff5cb" : "#462d29";
  const top = 58 - (lines.length - 1) * 10;
  return `<svg class="sign-board" viewBox="0 0 154 148" role="img">
    <title>${lines.join(" ")}</title>
    <rect x="32" y="88" width="12" height="60" rx="4" fill="#865934" stroke="#533523" stroke-width="2"/>
    <rect x="4" y="10" width="146" height="94" rx="13" fill="${trim}"/>
    <rect x="9" y="15" width="136" height="84" rx="10" fill="${fill}"/>
    <path d="M19 23h13m90 0h13M19 91h13m90 0h13" fill="none" stroke="${trim}" stroke-width="2" stroke-linecap="round"/>
    ${lines.map((text, i) => `<text x="77" y="${top + i * 20}" dominant-baseline="middle" text-anchor="middle"
      fill="${ink}" font-family="system-ui,sans-serif" font-size="${party && i === 2 ? 23 : 13}"
      font-weight="800">${text}</text>`).join("")}
  </svg>`;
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

async function playSeasonalSanta(signal, outfit, { prop = "", lines = null } = {}) {
  const W = window.innerWidth;
  const width = Math.round(Math.min(145 * sizeScale(), W * (lines ? .62 : .85)));
  const calm = reducedMotion?.matches;
  const actor = el("div", { className: "actor", style: `width:${width}px;bottom:${4 + Snow.heightAt(W / 2) * .5}px;` });
  addShadow(actor);
  const body = el("div", { className: "rig rig-walk seasonal-santa", style: "aspect-ratio:260 / 305;" }, actor);
  body.innerHTML = seasonalSantaArt(outfit, prop);
  const sign = lines ? el("div", { className: "seasonal-held-sign sign-rock" }, body) : null;
  if (sign) sign.innerHTML = seasonalSignSVG(lines, outfit === "party");

  const safetyParts = [actor];
  if (sign) safetyParts.push(sign);
  const stopProtecting = protectSeasonalTextbox(actor, safetyParts);
  const center = Math.max(4, W * .5 - width * (sign ? .68 : .5));
  const speed = 85 * sizeScale();
  const walkTo = (from, to) => played(actor.animate(
    [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }],
    { duration: Math.abs(to - from) / speed * 1000, fill: "forwards" },
  ), signal);
  try {
    if (calm) {
      actor.style.left = `${center}px`;
      await sleep(sign ? 4100 : 5800, signal);
      return;
    }
    body.classList.add("waddle");
    if (!sign) {
      const { trip } = crossScreen(actor, Math.random() < .5, width, { speed, pad: 20 });
      await played(trip, signal);
      return;
    }
    await walkTo(-width * 1.5 - 10, center);
    if (signal.aborted) return;
    body.classList.remove("waddle");
    if (outfit === "party" && settings.santaActs.newYearConfetti) seasonalConfetti(actor);
    await sleep(3800, signal);
    if (signal.aborted) return;
    body.classList.add("waddle");
    await walkTo(center, W + 16);
  } finally {
    stopProtecting();
    actor.remove();
  }
}

function actNewYear(signal, before) {
  const year = new Date().getFullYear() + (before ? 1 : 0);
  return playSeasonalSanta(signal, "party", {
    prop: "sign",
    lines: before ? ["Happy New Year!", "Here's to", String(year)] : ["Happy New Year!", "Welcome to", String(year)],
  });
}

const seasonalEase = (t) => t * t * (3 - 2 * t);
const seasonalClamp = (value) => Math.max(0, Math.min(1, value));
const seasonalMix = (a, b, t) => a + (b - a) * t;

function buildGrazingDeer(width, bottom, { rudolph, partyHat }) {
  const actor = el("div", {
    className: "actor",
    style: `width:${width}px;bottom:${bottom}px;aspect-ratio:260 / 275;`,
  });
  const shadow = addShadow(actor);
  shadow.style.cssText = "left:16%;right:24%;bottom:1%;";
  actor.insertAdjacentHTML("beforeend", seasonalDeerArt(rudolph, partyHat));
  return {
    actor,
    head: actor.querySelector(".seasonal-deer-head"),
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

function poseGrazingDeer(deer, time, phase, stride, grazing, looking) {
  const wave = Math.PI * 2;
  const bob = Math.sin(phase * wave * 2) * 2 * stride;
  const nibble = Math.sin(time * 7) * grazing;
  const headX = 164 + grazing * 30 + nibble * 1.5 - looking * 1.7;
  const headY = 112 + grazing * 107 + bob + nibble * 2;
  const tilt = grazing * 71 + looking * 12 + bob * .9;
  deer.head.setAttribute("transform", `translate(${headX} ${headY}) rotate(${tilt}) translate(-164 -112)`);
  deer.neck.setAttribute("d", `M128 146 Q${headX - 21} ${headY + 22} ${headX - 16} ${headY - 4}
    L${headX + 12} ${headY - 2} Q${headX + 3} ${headY + 22} 169 172 Q156 185 137 178Z`);
  deer.throat.setAttribute("d", `M${headX + 9} ${headY + 3}
    Q${headX + 1} ${headY + 29} 164 166`);
  const flick = (Math.max(0, Math.sin(time * 2.3)) ** 12) * Math.sin(time * 27);
  deer.ear.style.transform = `rotate(${flick * 15 + looking * 5}deg)`;
  deer.tail.style.transform = `rotate(${flick * 9 + Math.sin(phase * wave) * stride * 4}deg)`;
  for (const leg of deer.legs) {
    // The diagonal pairs land in sequence. Each stance sweeps backward at
    // ground speed, then the hoof lifts through the swing before planting.
    const offset = (leg.near ? 0 : .5) + (leg.front ? .28 : 0);
    const p = (phase + offset) % 1;
    const swing = Math.max(0, (p - .62) / .38);
    const advance = p < .62 ? 1 - 2 * p / .62 : -Math.cos(swing * Math.PI);
    const hip = leg.front ? 151 : 72;
    const foot = (leg.front ? 157 : 64) + (leg.near ? 0 : 13) + advance * 29 * stride;
    const ground = (leg.near ? 267 : 263) - Math.sin(swing * Math.PI) * 22 * stride;
    const knee = hip * .62 + foot * .38 + (leg.front ? 1 : -15);
    const kneeY = (leg.front ? 218 : 212) + bob - Math.sin(swing * Math.PI) * 10 * stride;
    leg.lower.setAttribute("d", `M${knee} ${kneeY} Q${knee + 2} ${ground - 18} ${foot} ${ground - 4}`);
    leg.upper.setAttribute("d", `M${hip} ${168 + bob}
      Q${hip + (leg.front ? 5 : 23)} ${187 + bob} ${knee} ${kneeY}`);
    leg.hoof.setAttribute("transform", `translate(${foot} ${ground}) rotate(${-10 * Math.sin(swing * Math.PI)} )`);
  }
}

async function actGrazing(signal, { count = 1, partyHat = false, rudolph = false } = {}) {
  const W = window.innerWidth;
  const scale = sizeScale();
  const calm = reducedMotion?.matches;
  const ltr = Math.random() < .5;
  const flip = ltr ? "" : " scaleX(-1)";
  const redNose = rudolph || Math.random() < (count === 1 ? .2 : .4);
  const baseWidth = Math.min(135 * scale, W / (count === 1 ? 1.6 : 3.2));
  const herd = Array.from({ length: count }, (_, i) => {
    const width = Math.round(baseWidth * rand(.87, 1.08));
    const deer = buildGrazingDeer(width, 3 + Snow.heightAt(W / 2) * .5 + i * 9, {
      partyHat, rudolph: redNose && i === 0,
    });
    const speed = rand(54, 76) * scale;
    const from = -baseWidth - i * baseWidth * .7 - 14;
    const stop = Math.max(7, W * (.64 - i * .19) - width * .5 + rand(-10, 10));
    return {
      ...deer, width, speed, from, stop,
      arrive: (stop - from) / speed,
      grazeFor: rand(1.8, 3.5),
      lookFor: rand(.65, 1.25),
      exitSpeed: speed * rand(.86, 1.13),
      stopProtecting: protectSeasonalTextbox(deer.actor),
    };
  });

  const started = performance.now();
  let frame;
  try {
    await new Promise((resolve) => {
      const done = () => {
        signal.removeEventListener("abort", done);
        cancelAnimationFrame(frame);
        resolve();
      };
      const draw = (now) => {
        const time = (now - started) / 1000;
        let remaining = false;
        for (const deer of herd) {
          const { width, speed, from, stop, arrive, grazeFor, lookFor, exitSpeed } = deer;
          const pauseTime = time - arrive;
          const depart = arrive + .75 + grazeFor + .85 + lookFor;
          const walkingIn = time < arrive;
          const afterStop = Math.max(0, time - depart);
          const distance = walkingIn ? from + speed * time : stop + exitSpeed * afterStop;
          const x = calm ? stop : distance;
          deer.actor.style.transform = `translateX(${ltr ? x : W - width - x}px)${flip}`;
          const lowering = seasonalEase(seasonalClamp(pauseTime / .75));
          const raising = seasonalEase(seasonalClamp((pauseTime - .75 - grazeFor) / .85));
          const grazing = calm ? 0 : lowering * (1 - raising);
          const looking = time > depart - lookFor && time < depart ? Math.sin((depart - time) / lookFor * Math.PI * 2) : 0;
          const stride = calm ? 0 : walkingIn ? seasonalClamp(-pauseTime / .32) : seasonalClamp(afterStop / .32);
          const walked = Math.min(time, arrive) * speed + afterStop * exitSpeed;
          const phase = walked / (94 * width / 260);
          poseGrazingDeer(deer, calm ? 0 : time, phase, stride, grazing, calm ? 0 : looking);
          remaining ||= calm ? time < 5.8 : distance < W + width * .2 + 16;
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
  }
}

Object.assign(ACTS, {
  cocoa: (signal) => playSeasonalSanta(signal, "cocoa", { prop: "cocoa" }),
  golf: (signal) => playSeasonalSanta(signal, "golf", { prop: "golf" }),
  vacation: (signal) => playSeasonalSanta(signal, "vacation"),
  casual: (signal) => playSeasonalSanta(signal, "casual"),
  humor: (signal) => playSeasonalSanta(signal, "casual", { prop: "sign", lines: seasonalJoke() }),
  farewell: (signal) => playSeasonalSanta(signal, "casual", {
    prop: "farewell", lines: ["See you next", "Christmas! I'm", "going golfing."],
  }),
  grazing: (signal) => actGrazing(signal),
  "grazing-group": (signal) => actGrazing(signal, { count: Math.random() < .5 ? 2 : 3 }),
  "grazing-rudolph": (signal) => actGrazing(signal, { rudolph: true }),
  "new-year-before": (signal) => actNewYear(signal, true),
  "new-year-after": (signal) => actNewYear(signal, false),
  "party-deer": (signal) => actGrazing(signal, { partyHat: true }),
});
