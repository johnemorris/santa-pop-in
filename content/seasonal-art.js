// Traditional poses reuse the approved painted sprites. Seasonal wardrobe
// plates and interchangeable sleeves use the same shoulder and leg rig.
let seasonalArtId = 0;

function seasonalGradient(id, light, dark) {
  return `<linearGradient id="${id}" x2=".85" y2="1">
    <stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
  </linearGradient>`;
}

function seasonalPartyHat(id, [x, y, angle, scaleX, scaleY]) {
  return `<g class="seasonal-party-hat" transform="translate(${x} ${y}) rotate(${angle}) scale(${scaleX} ${scaleY})">
  <defs>
    <linearGradient id="${id}cone" x2="1" y2=".4">
      <stop stop-color="#281b48"/><stop offset=".43" stop-color="#8762af"/>
      <stop offset=".59" stop-color="#69468f"/><stop offset="1" stop-color="#341e55"/>
    </linearGradient>
    ${seasonalGradient(id + "foil", "#fff2ac", "#be792b")}
    <radialGradient id="${id}pom" cx=".33" cy=".3" r=".75">
      <stop stop-color="#fff4c1"/><stop offset=".62" stop-color="#eab454"/><stop offset="1" stop-color="#a76128"/>
    </radialGradient>
  </defs>
  <path d="M-27 0 Q5 12 27 0" fill="none" stroke="#39252d" stroke-width="2.8" opacity=".37"/>
  <path d="M-27 0 Q-17 -26 -4 -66 Q-2 -71 1 -66 L27 0 Q7 12 -27 0Z"
    fill="url(#${id}cone)" stroke="#47315e" stroke-width="1.2"/>
  <path d="M-22 -8Q-12 -29 -3 -60M-21 -13Q-17 -25 -12 -34" fill="none"
    stroke="#d2add4" stroke-width="1.1" stroke-linecap="round" opacity=".42"/>
  <path d="M-27 0 Q5 12 27 0 L24 -7 Q3 2 -24 -7Z" fill="url(#${id}foil)"/>
  <path d="M-24 -5Q2 4 24 -5" fill="none" stroke="#fff4c2" opacity=".57"/>
  <path d="M-18 -23 Q1 -18 17 -26L14 -33Q0 -27 -15 -31Z" fill="url(#${id}foil)" opacity=".8"/>
  <path d="M-3 -49l2 4 5 1-4 3 1 5-4-3-4 2 1-4-3-4 5 1Z
    M6 -19l1.5 3 3.5 .5-2.5 2 .5 3.5-3-2-3 2 .5-3.5-2.5-2 3.5-.5Z" fill="#fff2c5"/>
  <path d="M-8 -66q-2-4 2-6 0-4 5-3 3-3 6 1 4 0 4 4 3 3 0 6-1 4-5 4-3 3-6 0-5 0-5-4Z"
    fill="url(#${id}pom)"/>
  </g>`;
}

// Carry poses share the shoulder articulation and the wrist attachment.
const SEASONAL_HANDS = {
  handle: { x: 0, angle: 17 },
  book: { x: 3, angle: -12 },
};

// Draw the wrapped fingers in front of the prop, with the thumb crossing
// the handle or spine. Each prop places the same grip relative to the cuff.
function seasonalGrip(id, { x, angle }) {
  return `<g transform="translate(${x} 0) rotate(${angle})">
    <path d="M-10-8Q-4-9 1-6Q5-6 8-3L13-6Q18-8 20-4Q21-1 17 2
      Q23 1 23 5Q23 8 20 9Q24 10 22 13Q21 15 18 15Q20 17 17 20
      Q13 22 9 21L3 20Q-2 19-4 14L-8 5Z"
      fill="url(#${id}skin)" stroke="#995c48" stroke-width=".85"/>
    <path d="M17 2L12 5Q8 7 7 4Q6 2 9 0L14-4Q17-5 18-3Q19-1 17 2Z"
      fill="url(#${id}thumb)"/>
    <path d="M14-3Q16-4 17-3Q18-1 16 0" fill="none" stroke="#f8c8ad"
      stroke-width="1.1" stroke-linecap="round"/>
    <path d="M20 9Q16 10 12 9M18 15Q14 16 11 14M16 19Q13 20 10 18M9 7Q5 12 7 16"
      fill="none" stroke="#a3634e" stroke-width=".95" stroke-linecap="round"/>
    <path d="M21 6L17 7M20 12L16 13M16 17L14 17" fill="none"
      stroke="#f6c6a4" stroke-width="1.45" stroke-linecap="round"/>
  </g>`;
}

const SEASONAL_ARM_POSES = {
  cooler: { hand: "handle", angle: 72, motion: "towing" },
  cocoa: { hand: "mug", angle: -2, motion: "holding" },
  book: { hand: "book", angle: -6, motion: "holding" },
  groceries: { hand: "handle", angle: 39, motion: "holding" },
  trash: { hand: "handle", angle: 39, motion: "holding" },
  farewell: { wave: true },
};

// The shirt clip excludes upper garments from the moving legs. At full
// stride, painted fabric behind the thighs connects them to the waistband.
const SEASONAL_WARDROBES = {
  casual: { sleeve: "short-sleeve", shoulder: [84, 102], farShoulder: [172, 107],
    relaxedHandScale: 1.15, armAngles: { near: 2, far: -10 },
    shirt: "M0 0H260V158H190Q188 175 162 175Q111 177 66 158H0Z",
    pelvis: "M0 0H260V169H193Q186 190 168 194Q117 204 83 184L67 172H0Z",
    overlapDepth: 43,
    inseam: "M164 159Q162 209 121 234L116 305",
    hips: { near: [97, 177], far: [151, 179] } },
  golf: { sleeve: "short-sleeve", shoulder: [83, 104], farShoulder: [171, 111],
    shirt: "M0 0H260V154H188Q183 178 152 179Q106 177 69 160H0Z",
    pelvis: "M0 0H260V170H189Q182 195 148 198Q95 201 76 181L68 170H0Z",
    overlapDepth: 44,
    inseam: "M157 161Q161 207 126 224L118 305",
    hips: { near: [97, 177], far: [147, 181] } },
  vacation: { sleeve: "hawaiian-sleeve", shoulder: [88, 108], farShoulder: [175, 119],
    shirt: "M0 0H260V193H194Q174 211 135 208Q100 207 54 191H0Z",
    pelvis: "M0 0H260V196H193Q176 214 144 219Q94 221 69 201L58 193H0Z",
    overlapDepth: 26,
    inseam: "M156 184Q144 225 128 224L115 305",
    hips: { near: [98, 198], far: [151, 204] } },
  party: { sleeve: "tuxedo-sleeve", shoulder: [84, 110], farShoulder: [171, 116],
    shirt: "M0 0H260V198H193Q171 209 156 204Q145 221 89 212L63 201H0Z",
    pelvis: "M0 0H260V203H192Q173 220 148 225Q100 229 76 213L64 201H0Z",
    overlapDepth: 24,
    inseam: "M158 192Q153 221 123 224L117 305",
    hips: { near: [98, 204], far: [147, 210] } },
};

// The overlap is a seat of fabric behind both legs. Taper it inside the
// hips below the waistband so a passing thigh cannot expose an extra hem.
function seasonalHipOverlap({ hips: { near: [backX, backY], far: [frontX, frontY] }, overlapDepth }) {
  const top = Math.min(backY, frontY) - 15;
  const center = (backX + frontX) / 2;
  const bottom = (backY + frontY) / 2 + overlapDepth;
  return `M${backX - 26} ${top}H${frontX + 23}
    C${frontX + 21} ${bottom - 17} ${frontX + 6} ${bottom - 9} ${frontX - 7} ${bottom - 7}
    Q${center + 10} ${bottom + 1} ${center} ${bottom}
    C${backX - 13} ${bottom - 1} ${backX - 21} ${bottom - 10} ${backX - 26} ${top}Z`;
}

// The far (left) hand grips an upright pole: the wrist enters from the left,
// the palm/back of the hand sits behind the pole, the thumb crosses above
// from the left, and the four fingers wrap around the outer edge and curl
// inward across the front of the pole.
function seasonalSignGrip(id, sign) {
  return `<g class="seasonal-sign-grip">
    <path d="M-6-4.5Q1-6 8-4.5L16-3.5Q19 3 16 11L7 11.5Q1 10-1 6L-6 5.5Z"
      fill="url(#${id}skin)" stroke="#995c48" stroke-width=".9"/>
    ${sign}
    <path d="M17.5-3.8Q19.5-1.5 17.5.6L9.5.6Q7.2.4 7.5-1.7Q7.8-3.8 10-3.8Z
      M18 .5Q20 2.8 18 4.8L9 4.8Q6.8 4.6 7 2.6Q7.3.5 9.5.5Z
      M17.5 4.7Q19.5 6.8 17.5 8.7L9.3 8.7Q7.2 8.5 7.5 6.6Q7.8 4.7 9.8 4.7Z
      M16.5 8.6Q18.2 10.4 16.3 12L10 12Q8 11.8 8.3 10.2Q8.6 8.6 10.3 8.6Z"
      fill="url(#${id}skin)" stroke="#995c48" stroke-width=".85" stroke-linejoin="round"/>
    <path d="M14.8-2.2Q12.5-2.3 10.5-1.8M15.2 2.2Q12.5 2.1 10.2 2.6M14.8 6.4Q12.5 6.3 10.4 6.7"
      fill="none" stroke="#f7c8a6" stroke-width=".8" stroke-linecap="round" opacity=".65"/>
    <path d="M-1-4.5Q3-9.5 9-9.8Q14.5-9.8 15.2-6.4Q15.4-3.4 11.5-2.5Q7-1.8 3.5-3Z"
      fill="url(#${id}thumb)" stroke="#995c48" stroke-width=".85" stroke-linejoin="round"/>
    <path d="M5.5-6.6Q9-8.2 12.8-7" fill="none" stroke="#fde0c4" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
  </g>`;
}

// Keep the painted shoulder, elbow and cuff together. Each pose places
// its intact sleeve at the far shoulder and mounts the upright sign at
// the painted cuff opening.
const SEASONAL_SIGN_ARMS = {
  traditional: { shoulder: [160, 123], pivot: [138, 93], cuff: [160, 51], angle: 77 },
  party: { shoulder: [166, 119], pivot: [18, 18], cuff: [28, 83], angle: -64 },
};

function seasonalSignArm(id, outfit, sign) {
  const party = outfit === "party";
  const { shoulder, pivot: [pivotX, pivotY], cuff, angle } = SEASONAL_SIGN_ARMS[party ? "party" : "traditional"];
  const clip = `clip-path="url(#${id}signSleeve)"`;
  // Undo the Finger Wave plate's horizontal stretch to retain the painted proportions.
  const sleeve = party
    ? `<image href="${url("images/santa-tuxedo-sleeve.webp")}" width="38.13" height="88" ${clip}/>`
    : `<use href="#${id}wave" ${clip} transform="scale(.737 1)"/>`;
  return `<g class="seasonal-sign-arm" transform="translate(${shoulder.join(" ")}) rotate(${angle}) translate(${-pivotX} ${-pivotY})">
    <g class="seasonal-wrist far" transform="translate(${cuff.join(" ")}) rotate(${-angle})">
      ${seasonalSignGrip(id, sign)}
    </g>
    ${sleeve}
  </g>`;
}

function seasonalPartyFavor() {
  return `<g transform="translate(146 80) rotate(-13)">
    <path d="M0 0H15" stroke="#966b33" stroke-width="7" stroke-linecap="round"/>
    <path d="M1-1H14" stroke="#ffe294" stroke-width="3" stroke-linecap="round"/>
    <g transform="translate(13)">
      <g class="seasonal-party-roll" style="transform:scaleX(0);transform-origin:0 0">
        <path d="M0-4L62-5Q68-4 68 1Q68 6 62 6L0 4Z" fill="#d4b7ff" stroke="#523676" stroke-width="1.5"/>
        <path d="M7-4L15 4M23-4L31 4M39-4L47 5M55-4L63 5" stroke="#7d55b8" stroke-width="4"/>
      </g>
      <g class="seasonal-party-coil">
        <circle cx="6" cy="1" r="7" fill="#caaaff" stroke="#593581" stroke-width="1.5"/>
        <path d="M6 1Q3 0 4-2Q7-5 10-2Q13 2 10 5" fill="none" stroke="#714a9d" stroke-width="1.5"/>
      </g>
      <g class="seasonal-streamer-source" transform="translate(68 0)"/>
    </g>
  </g>`;
}

function seasonalPartyPopper(id) {
  return `<g class="seasonal-party-popper">
    <path d="M6 6H14L21 35Q10 39-1 35Z" fill="#f5c454" stroke="#874b3e" stroke-width="1.5"/>
    <path d="M4 17L16 12L18 20L2 27Z" fill="#d84376"/>
    <path d="M0 30L19 24L21 31L-1 36Z" fill="#7860b9"/>
    <ellipse cx="10" cy="35" rx="11" ry="3.5" fill="#753b89" stroke="#f9d378" stroke-width="1.6"/>
    <g class="seasonal-popper-source" transform="translate(10 36)"/>
    ${seasonalGrip(id, { x: -2, angle: 25 })}
  </g>`;
}

function seasonalSantaArt(outfit, prop, lines, ltr) {
  const id = `seasonalSanta${++seasonalArtId}`;
  const clip = (name, d) => `<clipPath id="${id}${name}"><path d="${d}" clip-rule="evenodd"/></clipPath>`;
  const part = (plate, name) => `<use href="#${id}${plate}" clip-path="url(#${id}${name})"/>`;
  const pose = SEASONAL_ARM_POSES[prop] || {};
  const wardrobe = SEASONAL_WARDROBES[outfit];
  const hand = (name, adjustment = 0, far = false) => {
    if (name === "relaxed") {
      const scale = wardrobe?.relaxedHandScale ?? 1;
      return `<g transform="rotate(${adjustment}) scale(${far ? -scale : scale} ${scale})">
        <image href="${url("images/santa-relaxed-hand.webp")}" x="-12.5" y="-11" width="25" height="38"/>
      </g>`;
    }
    if (name === "wave") return part("wave", "openHand");
    if (name === "mug") {
      return `<g transform="rotate(4) scale(.86) translate(-125 -116)">${part("walk", "carryHand")}</g>`;
    }
    return seasonalGrip(id, SEASONAL_HANDS[name]);
  };
  const accessory = lines
    ? `<g class="seasonal-held-accessory">${seasonalSignSVG(lines, outfit === "party", ltr)}</g>`
    : seasonalHeldProp(id, prop);
  const nearHand = prop === "celebration"
    ? `<g class="seasonal-party-free-hand">${hand("relaxed", -8)}</g>${seasonalPartyPopper(id)}`
    : hand(lines ? "relaxed" : pose.hand ?? "relaxed", wardrobe && !pose.hand ? -8 : 0);
  const arm = (side, shoulder, angle, motion, parts) =>
    `<g transform="rotate(${angle} ${shoulder.join(" ")})">
      <g class="seasonal-arm ${side} ${motion}" style="transform-origin:${shoulder[0]}px ${shoulder[1]}px">${parts}</g>
    </g>`;
  const nearShoulder = wardrobe?.shoulder ?? [78, 116];
  const farShoulder = wardrobe?.farShoulder ?? [173, 121];
  const sleeve = (side, [x, y]) => wardrobe
    ? `<image href="${url(`images/santa-${wardrobe.sleeve}.webp`)}" x="${x - 23}" y="${y - 17}"
        width="43" height="88" preserveAspectRatio="none" ${side === "far" ? 'opacity=".93"' : ""}/>`
    : part("carry", side === "near" ? "nearSleeve" : "farSleeve");
  const wrist = (shoulder, standard) => wardrobe ? [shoulder[0] + 12, shoulder[1] + 68] : standard;
  const nearWrist = wrist(nearShoulder, [129, 164]);
  const farWrist = wrist(farShoulder, [188, 155]);
  const sleeveAndWrist = (side, shoulder, wristPosition, parts) => {
    const cuff = sleeve(side, shoulder);
    const palm = `<g class="seasonal-wrist ${side}" transform="translate(${wristPosition.join(" ")})">${parts}</g>`;
    // The skin at a bare wrist overlaps the painted forearm edge. A coat
    // or tuxedo cuff instead sits in front of the wrist.
    return wardrobe && outfit !== "party" ? cuff + palm : palm + cuff;
  };
  const nearAngle = lines ? (wardrobe ? 10 : 46)
    : wardrobe ? (prop === "cooler" ? 33 : pose.angle ?? wardrobe.armAngles?.near ?? 9)
    : pose.angle ?? 46;
  const near = pose.wave
    ? arm("near", nearShoulder, 4, "waving", `<g transform="translate(78 116) scale(.9) translate(-100 -109)">
        ${part("wave", "waveSleeve")}${hand("wave")}
      </g>`)
    : arm("near", nearShoulder, nearAngle,
      lines ? "" : pose.motion ?? "", sleeveAndWrist("near", nearShoulder, nearWrist,
        (lines ? "" : accessory) + nearHand));
  const farAngle = wardrobe ? (wardrobe.armAngles?.far ?? -19) : 23;
  const far = lines
    ? seasonalSignArm(id, outfit, accessory)
    : arm("far", farShoulder, farAngle, "", sleeveAndWrist("far", farShoulder, farWrist,
      hand("relaxed", wardrobe ? 4 : 12, true)));
  const bodyPlate = wardrobe ? "wardrobe" : "coat";
  const coatHem = "M0 0H260V210H188Q183 221 166 222Q155 222 150 216Q142 225 109 224Q72 223 43 211H0Z";
  const leg = (side) => {
    const hip = wardrobe?.hips[side];
    const origin = hip ? `style="transform-origin:${hip[0]}px ${hip[1]}px"` : "";
    const shape = part(bodyPlate, `${side}Leg`);
    return `<g class="seasonal-leg ${side}" ${origin}><g clip-path="url(#${id}trousers)">${shape}</g></g>`;
  };

  return `<svg viewBox="0 0 260 305" width="100%" aria-hidden="true">
    <defs>
      <image id="${id}carry" href="${SANTA_CARRY_SPRITE}" width="260" height="305"/>
      <image id="${id}coat" href="${SANTA_FAREWELL_COAT}" width="260" height="305"/>
      <image id="${id}walk" href="${url("images/santa-walk.webp")}" width="260" height="305"/>
      <image id="${id}wave" href="${url("images/santa-fingers-5-wave.webp")}" width="260" height="305" preserveAspectRatio="none"/>
      ${wardrobe ? `
        <image id="${id}wardrobe" href="${url(`images/santa-${outfit}.webp`)}" width="260" height="305"/>
        ${clip("torso", wardrobe.pelvis + (outfit === "party"
          ? "M89 0H143V34Q116 34 94 53L89 50Z" : ""))}
        ${clip("hipOverlap", seasonalHipOverlap(wardrobe))}
        ${clip("trousers", "M0 0H260V305H0Z" + wardrobe.shirt)}
        ${clip("nearLeg", wardrobe.inseam + "H0V158Z")}
        ${clip("farLeg", wardrobe.inseam + "H260V157Z")}
      ` : `
        ${clip("torso", coatHem)}
        ${clip("trousers", "M0 0H260V305H0Z" + coatHem)}
        ${clip("nearLeg", "M0 206H121L119 228L110 237L114 305H0Z")}
        ${clip("farLeg", "M119 207H260V305H118L114 244L113 233Z")}
      `}
      ${clip("nearSleeve", "M80 90Q91 93 101 110L108 129L123 140Q135 143 138 152Q123 156 127 172L130 176L120 181L108 181L98 174L89 164L77 157L66 145L60 133L61 117L68 102Z")}
      ${clip("farSleeve", "M173 106Q199 123 203 145L202 151Q190 145 181 163L175 159L173 144L166 137Z")}
      ${clip("carryHand", "M121 103Q126 97 133 94L148 93L160 100L158 125L148 124L135 130L129 136L124 130Z")}
      ${clip("waveSleeve", "M34 86L53 73L69 68L77 72L86 78L92 85L109 92L111 110L100 121L87 124L60 109L48 102L36 94Z")}
      ${clip("openHand", "M5 37H66V67L63 78L52 88L37 86L34 78L10 72L4 62Z")}
      ${lines ? clip("signSleeve", outfit === "party"
        ? "M0 0H39V79Q32 79 26 84L20 87H0Z"
        : "M181 74Q188 68 193 57Q187 53 198 44Q211 51 230 54Q237 58 231 66Q228 69 223 70Q213 94 191 113L184 111Q196 93 181 74Z") : ""}
      ${seasonalGradient(id + "trim", "#ed635e", "#690d1c")}
      ${seasonalGradient(id + "bag", "#6d8e87", "#1a373b")}
      ${seasonalGradient(id + "leather", "#c58c58", "#714127")}
      ${seasonalGradient(id + "book", "#316b71", "#122b40")}
      <radialGradient id="${id}skin" cx=".48" cy=".42" r=".72">
        <stop stop-color="#efb393"/><stop offset=".64" stop-color="#df9d7a"/><stop offset="1" stop-color="#a8654f"/>
      </radialGradient>
      ${seasonalGradient(id + "thumb", "#f8c39c", "#cb8b68")}
    </defs>
    <g class="seasonal-painted">
      ${prop === "golf" ? seasonalGolfBag(id) : ""}
      ${wardrobe ? part(bodyPlate, "hipOverlap") : ""}
      ${leg("far")}${leg("near")}
      ${far}
      ${part(bodyPlate, "torso")}
      ${outfit === "party" ? seasonalPartyHat(id, [116, 41, -18, 1.07, .79]) : ""}
      ${prop === "golf" ? `<path d="M61 106Q72 81 87 87Q100 94 104 116Q109 143 74 174"
        stroke="#2a3936" stroke-width="7.5" fill="none" stroke-linecap="round"/>
        <path d="M61 106Q72 81 87 87Q100 94 104 116Q109 143 74 174"
          stroke="#b8af86" stroke-width="1.25" fill="none"/>` : ""}
      ${prop === "celebration" ? `
        ${seasonalPartyFavor()}
        <g class="seasonal-confetti-toss" style="transform-origin:${nearShoulder[0]}px ${nearShoulder[1]}px">${near}</g>
      ` : near}
    </g>
  </svg>`;
}

function seasonalGolfBag(id) {
  return `<g class="seasonal-held-accessory">
    <path d="M34 102L15 52M42 100L31 41M48 98L46 58M53 98L58 29M60 97L71 51M65 101L86 45"
      stroke="#9eadae" stroke-width="3.4" fill="none"/>
    <path d="M16 54Q6 53 3 46Q5 40 12 43Q19 47 16 54Z
      M31 43Q20 39 22 31Q26 26 32 31Q37 35 31 43Z
      M45 60L39 56Q38 51 43 50L51 54L48 59Z
      M58 32Q53 25 59 19Q69 12 74 17Q77 23 67 29Z
      M70 53Q68 48 72 45L82 45L81 50Z
      M85 47L81 42Q85 36 93 37L95 43Z"
      fill="#adc2c2" stroke="#354c50" stroke-width="2"/>
    <path d="M25 98Q46 87 67 92L84 193Q67 208 48 202Z" fill="url(#${id}bag)" stroke="#1f3937" stroke-width="2.4"/>
    <ellipse cx="46" cy="96" rx="22" ry="5.5" transform="rotate(-8 46 96)"
      fill="#263c3c" stroke="#adb8a2" stroke-width="2"/>
    <path d="M48 135Q59 128 70 130L78 181Q68 189 58 185Z" fill="#52736e" stroke="#97a98f" stroke-width="1.5"/>
    <path d="M28 109Q45 111 66 102M47 192Q62 198 80 188" fill="none" stroke="#c7af78" stroke-width="3"/>
    <circle cx="61" cy="106" r="3" fill="#c7af78"/><circle cx="74" cy="174" r="3" fill="#c7af78"/>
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
    <g class="cocoa-steam-source" transform="translate(0 -40)"/>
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
  const leg = (kind, near) => `<g class="seasonal-deer-leg" data-leg="${kind}" data-near="${near}">
    <path class="upper" stroke="url(#${id}${near ? "nearLeg" : "farLeg"})" stroke-width="${kind === "front" ? 16 : 21}" stroke-linecap="round" fill="none"/>
    <path class="lower" stroke="url(#${id}${near ? "nearLeg" : "farLeg"})" stroke-width="${near ? 9 : 8}" stroke-linecap="round" fill="none"/>
    <path class="hoof" d="M-6 -7 Q0 -10 6 -5 L8 0 Q1 3 -7 1Z" fill="${near ? "#493027" : "#614537"}"/>
  </g>`;
  return `<svg viewBox="0 0 260 275" width="100%" aria-hidden="true">
    <defs>
      <linearGradient id="${id}nearLeg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="174" y2="264">
        <stop stop-color="#b98154"/><stop offset=".57" stop-color="#bc895c"/><stop offset="1" stop-color="#98704c"/>
      </linearGradient>
      <linearGradient id="${id}farLeg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="174" y2="264">
        <stop stop-color="#935c38"/><stop offset=".62" stop-color="#936139"/><stop offset="1" stop-color="#785133"/>
      </linearGradient>
      <linearGradient class="seasonal-deer-neck-light" id="${id}neck" gradientUnits="userSpaceOnUse">
        <stop stop-color="#89512e"/><stop offset=".22" stop-color="#ad703e"/>
        <stop offset=".52" stop-color="#c79058"/><stop offset=".79" stop-color="#d7a571"/>
        <stop offset="1" stop-color="#a66e41"/>
      </linearGradient>
      <linearGradient class="seasonal-deer-neck-depth" id="${id}nape" gradientUnits="userSpaceOnUse">
        <stop offset=".48" stop-color="#64351e" stop-opacity="0"/>
        <stop offset="1" stop-color="#64351e" stop-opacity=".46"/>
      </linearGradient>
      <linearGradient id="${id}shoulderBlend" gradientUnits="userSpaceOnUse" x1="164" x2="175" y1="155" y2="155">
        <stop stop-color="white"/><stop offset="1" stop-color="black"/>
      </linearGradient>
      <mask id="${id}shoulder" maskUnits="userSpaceOnUse" x="49" y="131" width="125" height="63">
        <rect x="49" y="131" width="125" height="63" fill="url(#${id}shoulderBlend)"/>
      </mask>
      <path id="${id}neckShape" class="seasonal-deer-neck"/>
      <clipPath id="${id}neckClip"><use href="#${id}neckShape"/></clipPath>
      <image id="${id}fur" href="${url("images/reindeer-grazing-body.webp")}" width="125" height="63" preserveAspectRatio="none"/>
      <radialGradient id="${id}nose" cx=".36" cy=".28" r=".75">
        <stop stop-color="#ffb89b"/><stop offset=".38" stop-color="#ff4b36"/><stop offset="1" stop-color="#a6171c"/>
      </radialGradient>
      <image id="${id}deer" href="${url("images/sleigh.webp")}" x="-380" width="600" height="275"/>
      <clipPath id="${id}head"><path d="M78 0H224V102L212 110L203 112L194 104L190 105L198 115L176 121L174 128H141L142 116L138 108L133 87L145 82L147 72L139 58L126 51H78Z"/></clipPath>
      <clipPath id="${id}ear"><path d="M100 53L137 54L150 62L154 80L142 87L126 85L102 77Z"/></clipPath>
      <linearGradient id="${id}blend" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="111" y2="128">
        <stop stop-color="white"/><stop offset="1" stop-color="black"/>
      </linearGradient>
      <mask id="${id}headBlend" maskUnits="userSpaceOnUse" x="0" y="0" width="260" height="137">
        <rect width="260" height="137" fill="white"/>
        <rect x="137" y="111" width="42" height="20" fill="url(#${id}blend)"/>
      </mask>
      <clipPath id="${id}tail"><path d="M33 112H62L59 133L68 138L65 153L45 155L35 144Z"/></clipPath>
      <clipPath id="${id}jaw"><path d="M186 104L192 104L203 111L214 108L216 114L207 120L191 116Z"/></clipPath>
    </defs>
    <g class="seasonal-deer-hit">
    ${leg("hind", false)}${leg("front", false)}
    <use href="#${id}neckShape" fill="url(#${id}neck)"/>
    <g clip-path="url(#${id}neckClip)" opacity=".39">
      <use class="seasonal-deer-neck-fur" href="#${id}fur" x="-61" y="-28"/>
    </g>
    <use href="#${id}neckShape" fill="url(#${id}nape)"/>
    ${leg("hind", true)}${leg("front", true)}
    <g class="seasonal-deer-body">
      <g class="seasonal-deer-tail" style="transform-origin:63px 145px">
        <use href="#${id}deer" clip-path="url(#${id}tail)"/>
      </g>
      <g mask="url(#${id}shoulder)">
        <use class="seasonal-deer-barrel" href="#${id}fur" x="49" y="131"/>
      </g>
    </g>
    <g class="seasonal-deer-head">
      <g class="seasonal-deer-ear" style="transform-origin:147px 76px">
        <use href="#${id}deer" clip-path="url(#${id}ear)"/>
      </g>
      <g class="seasonal-deer-jaw" style="transform-origin:191px 107px">
        <use href="#${id}deer" clip-path="url(#${id}jaw)"/>
      </g>
      <use href="#${id}deer" clip-path="url(#${id}head)" mask="url(#${id}headBlend)"/>
      ${rudolph ? `<ellipse cx="213" cy="93" rx="7.2" ry="6.6" fill="url(#${id}nose)"/>` : ""}
      ${partyHat ? seasonalPartyHat(id, [183, 63, 23, .53, .57]) : ""}
    </g>
    </g>
  </svg>`;
}

function seasonalSnowmobileArt() {
  return `<svg viewBox="0 0 540 360" width="100%" aria-hidden="true">
    <g class="snowmobile-suspension">
      <image class="seasonal-painted" href="${url("images/santa-snowmobile.webp")}" width="540" height="360"/>
      <g class="snow-track-source" transform="translate(27 329)"/>
    </g>
  </svg>`;
}
