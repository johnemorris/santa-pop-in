// Seasonal Santa uses the painted face, coat, sleeves, hands and boots
// from the approved Christmas sprites.
let seasonalArtId = 0;

function seasonalGradient(id, light, dark) {
  return `<linearGradient id="${id}" x2=".85" y2="1">
    <stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
  </linearGradient>`;
}

function seasonalPartyHat() {
  return `<path d="M-30 1 -11 -46 Q-9 -51 -6 -47 L24 1 Q4 15 -30 1Z"
    fill="#23212c" stroke="#b98730" stroke-width="2"/>
  <path d="M-26 -5 Q0 6 20 -5 M-21 -17 Q-3 -12 10 -20" fill="none" stroke="#edc661" stroke-width="4"/>
  <path d="M-6 -28l2 4 5 1-4 3 1 5-4-3-4 2 1-4-3-4 5 1Z" fill="#faf3d1"/>
  <circle cx="-9" cy="-47" r="5.5" fill="#f4d477"/>`;
}

// All seasonal activities use the same shoulder articulation. A pose picks
// a painted hand, while the wrist also supplies the prop's attachment point.
const SEASONAL_HANDS = {
  relaxed: { plate: "walk", clip: "relaxedHand", origin: "-238 -174", angle: -34, scale: .85 },
  handle: { plate: "wave", clip: "closedHand", origin: "-217 -49", angle: 110, scale: .72 },
  pole: { plate: "wave", clip: "closedHand", origin: "-217 -49", angle: 82, scale: .83 },
  carry: { plate: "walk", clip: "carryHand", origin: "-125 -116", angle: 2, scale: .82 },
  mug: { plate: "walk", clip: "carryHand", origin: "-125 -116", angle: 4, scale: .77 },
  wave: { plate: "wave", clip: "openHand" },
};

const SEASONAL_ARM_POSES = {
  cooler: { hand: "handle", angle: 72, motion: "towing" },
  cocoa: { hand: "mug", angle: -2, motion: "holding" },
  book: { hand: "carry", angle: -6, motion: "holding" },
  groceries: { hand: "handle", angle: 39, motion: "holding" },
  trash: { hand: "handle", angle: 39, motion: "holding" },
  sign: { hand: "pole", angle: -4, motion: "holding" },
  farewell: { hand: "pole", angle: -4, motion: "holding", wave: true },
};

function seasonalSantaArt(outfit, prop, lines) {
  const id = `seasonalSanta${++seasonalArtId}`;
  const clip = (name, d) => `<clipPath id="${id}${name}"><path d="${d}"/></clipPath>`;
  const part = (plate, name) => `<use href="#${id}${plate}" clip-path="url(#${id}${name})"/>`;
  const pose = SEASONAL_ARM_POSES[prop] || {};
  const hand = (name, adjustment = 0) => {
    const { plate, clip: mask, origin, angle, scale } = SEASONAL_HANDS[name];
    const art = part(plate, mask);
    return origin
      ? `<g transform="rotate(${angle + adjustment}) scale(${scale}) translate(${origin})">${art}</g>`
      : art;
  };
  const accessory = lines
    ? `<g class="seasonal-held-accessory">${seasonalSignSVG(lines, outfit === "party")}</g>`
    : seasonalHeldProp(id, prop);
  const arm = (side, shoulder, angle, motion, parts) =>
    `<g transform="rotate(${angle} ${shoulder.join(" ")})">
      <g class="seasonal-arm ${side} ${motion}" style="transform-origin:${shoulder[0]}px ${shoulder[1]}px">${parts}</g>
    </g>`;
  const near = arm("near", [78, 116], pose.angle ?? 46, pose.motion ?? "", `
    <g class="seasonal-wrist" transform="translate(129 164)">${accessory}${hand(pose.hand ?? "relaxed")}</g>
    ${part("carry", "nearSleeve")}`);
  const far = pose.wave
    ? arm("far", [173, 121], -39, "waving", `<g transform="translate(173 123) scale(-.9 .9) translate(-100 -109)">
        ${part("wave", "waveSleeve")}${hand("wave")}
      </g>`)
    : arm("far", [173, 121], 23, "", `
      <g transform="translate(188 155)">${hand("relaxed", 12)}</g>
      ${part("carry", "farSleeve")}`);

  return `<svg viewBox="0 0 260 305" width="100%" aria-hidden="true">
    <defs>
      <image id="${id}carry" href="${SANTA_CARRY_SPRITE}" width="260" height="305"/>
      <image id="${id}coat" href="${SANTA_FAREWELL_COAT}" width="260" height="305"/>
      <image id="${id}walk" href="${url("images/santa-walk.webp")}" width="260" height="305"/>
      <image id="${id}wave" href="${url("images/santa-fingers-5-wave.webp")}" width="260" height="305" preserveAspectRatio="none"/>
      ${clip("torso", "M0 0H260V209H184Q174 218 160 217L151 213Q138 225 105 223Q72 223 46 211H0Z")}
      ${clip("backLeg", "M0 206H121L119 228L110 237L114 305H0Z")}
      ${clip("frontLeg", "M119 207H260V305H118L114 244L113 233Z")}
      ${clip("nearSleeve", "M80 90Q91 93 101 110L108 129L123 140Q135 143 138 152Q123 156 127 172L130 176L120 181L108 181L98 174L89 164L77 157L66 145L60 133L61 117L68 102Z")}
      ${clip("farSleeve", "M173 106Q199 123 203 145L202 151Q190 145 181 163L175 159L173 144L166 137Z")}
      ${clip("relaxedHand", "M230 177Q234 163 245 171Q254 174 259 184L260 194L255 204L240 208L238 201L241 196L231 190Z")}
      ${clip("carryHand", "M121 103Q126 97 133 94L148 93L160 100L158 125L148 124L135 130L129 136L124 130Z")}
      ${clip("closedHand", "M199 18H240V45L232 51L215 49L202 43L197 40Z")}
      ${clip("waveSleeve", "M34 86L53 73L69 68L77 72L86 78L92 85L109 92L111 110L100 121L87 124L60 109L48 102L36 94Z")}
      ${clip("openHand", "M5 37H66V67L63 78L52 88L37 86L34 78L10 72L4 62Z")}
      ${seasonalGradient(id + "trim", "#ed635e", "#690d1c")}
      ${seasonalGradient(id + "bag", "#6d8e87", "#1a373b")}
      ${seasonalGradient(id + "leather", "#c58c58", "#714127")}
      ${seasonalGradient(id + "book", "#316b71", "#122b40")}
    </defs>
    <g class="seasonal-painted">
      ${prop === "golf" ? seasonalGolfBag(id) : ""}
      <g class="leg-back">${part("coat", "backLeg")}</g>
      <g class="leg-front">${part("coat", "frontLeg")}</g>
      ${far}
      ${part("coat", "torso")}
      ${near}
      ${prop === "golf" ? `<path d="M85 102Q77 116 77 138Q77 159 62 175" stroke="#344c47" stroke-width="6" fill="none"/>
        <path d="M84 103Q76 119 76 143Q76 159 62 175" stroke="#a7a487" stroke-width="1.2" fill="none"/>` : ""}
      ${outfit === "party" ? `<path d="M145 143l13 5 11-6 1 13-12-3-13 5z" fill="#6d2341" stroke="#e8bc59" stroke-width="1.7"/>
        <path d="M60 62Q104 14 149 26" fill="none" stroke="#ebc466" stroke-width="3" opacity=".85"/>
        <circle cx="58" cy="63" r="3" fill="#ffe19b"/><circle cx="110" cy="28" r="3" fill="#ffe19b"/>` : ""}
    </g>
  </svg>`;
}

function seasonalGolfBag(id) {
  return `<g class="seasonal-held-accessory" transform="translate(4 14) rotate(-20 69 154)">
    <path d="M43 114V48m14 70V38m14 77V58" stroke="#bac3c0" stroke-width="4" fill="none"/>
    <path d="M43 48q-13-3-15-11q1-6 12-2q6 4 4 11ZM57 38q4-11 15-10q7 4-2 10Z
      M71 58q2-9 12-9q6 1 3 6q-4 5-15 3Z" fill="#d5dcd7" stroke="#495e60" stroke-width="2"/>
    <path d="M33 94q24-12 51 0l-5 103q-18 12-40 4Z" fill="url(#${id}bag)" stroke="#1f3937" stroke-width="2.4"/>
    <ellipse cx="58" cy="94" rx="25" ry="6" fill="#263c3c" stroke="#adb8a2" stroke-width="2"/>
    <path d="M45 134q13-6 27-2l-1 46q-12 6-24 1Z" fill="#52736e" stroke="#97a98f" stroke-width="1.5"/>
    <path d="M37 104q18 7 43 0m-39 89q19 5 36-2" fill="none" stroke="#c7af78" stroke-width="3"/>
  </g>`;
}

function seasonalCooler() {
  const id = `seasonalCooler${++seasonalArtId}`;
  const wheel = (x) => `<g data-wheel-radius="12" style="transform-origin:${x}px 278px">
    <circle cx="${x}" cy="278" r="11.3" fill="#262c32" stroke="#13191e" stroke-width="1.4"/>
    <circle cx="${x}" cy="278" r="8.8" fill="none" stroke="#424c54" stroke-width="1.4" stroke-dasharray="2.2 1.9"/>
    <circle cx="${x}" cy="278" r="6.4" fill="#6c8189" stroke="#282e35" stroke-width="1"/>
    <path d="M${x} 273v10m-5-5h10" stroke="#bec8c8" stroke-width="1.4"/>
    <circle cx="${x}" cy="278" r="1.9" fill="#35434b"/>
  </g>`;
  return `<svg viewBox="0 0 260 305" width="100%" aria-hidden="true">
    <defs>
      ${seasonalGradient(id + "body", "#629ba8", "#234d65")}
      ${seasonalGradient(id + "side", "#477d92", "#213d53")}
      ${seasonalGradient(id + "lid", "#fffdf1", "#acbac0")}
    </defs>
    <g class="rolling-art seasonal-painted">
      <defs><path id="${id}rail" class="rolling-handle" d="M12 241L48 186"/></defs>
      <g fill="none" stroke-linecap="round">
        <use href="#${id}rail" stroke="#283c44" stroke-width="6.5"/>
        <use href="#${id}rail" stroke="#a7b9bd" stroke-width="2"/>
      </g>
      <path d="M-65 234L12 232 10 272 1 279-57 279Q-64 276-65 269Z"
        fill="url(#${id}body)" stroke="#264757" stroke-width="2"/>
      <path d="M-2 238L14 230 13 266Q10 275 1 279L-6 279Z" fill="url(#${id}side)"/>
      <path d="M-59 241L-58 267Q-58 271-53 272H-11" fill="none" stroke="#9bced0" stroke-opacity=".45" stroke-width="2"/>
      <path d="M-70 228Q-69 222-61 220L-46 215H8Q18 215 20 221L17 233Q15 237-1 239H-62Q-70 238-70 232Z"
        fill="url(#${id}lid)" stroke="#677f88" stroke-width="2"/>
      <path d="M-67 227Q-38 229-4 227Q6 226 17 220" fill="none" stroke="#fffdf2" stroke-width="2.3"/>
      <path d="M-47 236h15l-2 9h-11Z" fill="#526d79" stroke="#384d57" stroke-width="1.3"/>
      <path d="M-47 237h15" stroke="#9eb4b9" stroke-width="1.6" stroke-linecap="round"/>
      ${wheel(-52)}${wheel(4)}
    </g>
  </svg>`;
}

function seasonalHeldProp(id, prop) {
  if (prop === "cocoa") return `<g class="seasonal-held-accessory" transform="translate(40 14)">
    <path d="M-17-30q-20-5-21 6q-2 10 20 16" fill="none" stroke="#9e3e3f" stroke-width="6"/>
    <path d="M-19-34h38l-4 27q-14 9-30 0Z" fill="url(#${id}trim)" stroke="#7b3231" stroke-width="1.7"/>
    <ellipse cy="-34" rx="19" ry="5" fill="#543023" stroke="#f5c1a6" stroke-width="1.8"/>
    <path d="M-9-33q5-2 9 0m5-1 4-1" fill="none" stroke="#fbe4b9" stroke-width="1.7"/>
    <g fill="none" stroke="#fff8f0" stroke-width="2.8" stroke-linecap="round" style="filter:drop-shadow(0 0 1.4px #706663)">
      <path class="seasonal-steam" d="M-8-39q7-6 2-12q-4-5 2-11"/>
      <path class="seasonal-steam" d="M7-41q5-5 0-10q-5-7 0-13"/>
    </g>
  </g>`;
  if (prop === "book") return `<g class="seasonal-held-accessory" transform="translate(18 -55) rotate(-9 0 58)">
    <title>Santa's Diet Plan</title>
    <rect x="3" y="4" width="80" height="71" rx="3" fill="#f1dfbf" stroke="#193746" stroke-width="2"/>
    <rect width="80" height="70" rx="4" fill="url(#${id}book)" stroke="#15363e" stroke-width="2"/>
    <path d="M8 2v65M18 13h48M18 56h48" stroke="#ba985e" stroke-width="1.3"/>
    <text x="44" y="32" text-anchor="middle" fill="#fff0c6" font-size="14" font-family="Georgia,serif" font-weight="bold">
      <tspan x="44">Santa's</tspan><tspan x="44" dy="17">Diet Plan</tspan>
    </text>
  </g>`;
  if (prop === "groceries") return `<g class="seasonal-held-accessory" transform="translate(8 13) rotate(-35)">
    <path d="M12 16q-5-24 9-24q14 1 10 24" fill="none" stroke="#966640" stroke-width="3"/>
    <path d="M16 15Q9 3 20-4Q36-1 27 14" fill="#56884d" stroke="#355938"/>
    <path d="M29 16L36-10Q39-15 43-10L41 19" fill="#deb176" stroke="#9b6337"/>
    <path d="M0 12L43 14 49 55Q27 66 5 58Z" fill="url(#${id}leather)" stroke="#8e643f" stroke-width="1.7"/>
    <path d="M34 16L38 61 49 55M5 21l27-1" fill="none" stroke="#815333" stroke-width="1.4"/>
  </g>`;
  if (prop === "trash") return `<g class="seasonal-held-accessory" transform="translate(0 13) rotate(-35)">
    <path d="M8 12Q-2 3 2-2Q12-2 13 6Q22-2 25 3L17 13Q27 28 37 33Q44 53 28 62
      Q0 65-10 54Q-15 37 4 25Z" fill="url(#${id}bag)" stroke="#23332c" stroke-width="1.7"/>
    <path d="M5 12l14 2M8 22Q-1 42-3 48m21-18q13 12 12 20" fill="none" stroke="#9ea29b" stroke-opacity=".53" stroke-width="1.8"/>
  </g>`;
  return "";
}

function seasonalDeerArt(rudolph, partyHat) {
  const id = `seasonalDeer${++seasonalArtId}`;
  const coat = `url(#${id}coat)`;
  const leg = (kind, near) => `<g class="seasonal-deer-leg" data-leg="${kind}" data-near="${near}" ${near ? "" : 'filter="brightness(.72)"'}>
    <path class="upper" stroke="${coat}" stroke-width="${kind === "front" ? 16 : 21}" stroke-linecap="round" fill="none"/>
    <path class="lower" stroke="#aa7046" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path class="hoof" d="M-6 -7 Q0 -10 6 -5 L8 0 Q1 3 -7 1Z" fill="#493027"/>
  </g>`;
  return `<svg viewBox="0 0 260 275" width="100%" aria-hidden="true">
    <defs>
      <radialGradient id="${id}coat" cx=".48" cy=".31" r=".77">
        <stop stop-color="#d7a16c"/><stop offset=".66" stop-color="#b67b4d"/><stop offset="1" stop-color="#894f32"/>
      </radialGradient>
      <linearGradient id="${id}neck" x1="0" y1=".42" x2="1" y2=".63">
        <stop stop-color="#a4653d"/><stop offset=".65" stop-color="#b57d4d"/><stop offset="1" stop-color="#dcb583"/>
      </linearGradient>
      <radialGradient id="${id}nose" cx=".36" cy=".28" r=".75">
        <stop stop-color="#ffb89b"/><stop offset=".38" stop-color="#ff4b36"/><stop offset="1" stop-color="#a6171c"/>
      </radialGradient>
      <image id="${id}deer" href="${url("images/sleigh.webp")}" x="-380" width="600" height="275"/>
      <clipPath id="${id}head"><path d="M78 0H224V102L212 110L203 112L194 104L190 105L198 115L175 119L147 121L138 108L133 87L145 82L147 72L139 58L126 51H78Z"/></clipPath>
      <clipPath id="${id}ear"><path d="M100 53L137 54L150 62L154 80L142 87L126 85L102 77Z"/></clipPath>
      <linearGradient id="${id}blend" x2="0" y2="1">
        <stop stop-color="white"/><stop offset="1" stop-color="black"/>
      </linearGradient>
      <mask id="${id}headBlend" maskUnits="userSpaceOnUse" x="0" y="0" width="260" height="137">
        <rect width="260" height="137" fill="white"/>
        <path d="M137 110H180L176 124H141Z" fill="url(#${id}blend)"/>
      </mask>
      <clipPath id="${id}tail"><path d="M33 112H62L59 133L68 138L65 153L45 155L35 144Z"/></clipPath>
      <clipPath id="${id}jaw"><path d="M186 104L192 104L203 111L214 108L216 114L207 120L191 116Z"/></clipPath>
    </defs>
    <g class="seasonal-deer-hit">
    ${leg("hind", false)}${leg("front", false)}
    <g class="seasonal-deer-tail" style="transform-origin:63px 145px">
      <use href="#${id}deer" clip-path="url(#${id}tail)"/>
    </g>
    <path class="seasonal-deer-neck" fill="url(#${id}neck)"/>
    <path class="seasonal-deer-throat" fill="none" stroke="#f0cda1" stroke-width="4" stroke-linecap="round" opacity=".30"/>
    <path d="M60 142Q78 130 113 134Q138 130 160 144Q174 154 170 173Q163 188 141 193
      Q118 194 103 185Q91 190 72 191Q50 184 50 167Q49 152 60 142Z" fill="${coat}" stroke="#a86b41" stroke-width="1.2"/>
    <path d="M62 153Q86 142 119 146" fill="none" stroke="#f3be87" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
    ${leg("hind", true)}${leg("front", true)}
    <g class="seasonal-deer-head">
      <g class="seasonal-deer-ear" style="transform-origin:147px 76px">
        <use href="#${id}deer" clip-path="url(#${id}ear)"/>
      </g>
      <g class="seasonal-deer-jaw" style="transform-origin:191px 107px">
        <use href="#${id}deer" clip-path="url(#${id}jaw)"/>
      </g>
      <use href="#${id}deer" clip-path="url(#${id}head)" mask="url(#${id}headBlend)"/>
      ${rudolph ? `<ellipse cx="213" cy="93" rx="7.2" ry="6.6" fill="url(#${id}nose)"/>` : ""}
      ${partyHat ? `<g transform="translate(166 65) rotate(14) scale(.68)">${seasonalPartyHat()}</g>` : ""}
    </g>
    </g>
  </svg>`;
}
