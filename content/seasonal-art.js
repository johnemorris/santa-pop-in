// The seasonal costumes use the original delivery sprite's face, fabric,
// hands, and boots. Separate clipped layers keep the stride and props attached.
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

// The release has a painted torso plate and a matching open-palm delivery
// pose. Cut the complete boots and sleeves from those plates, then articulate
// them in the same reference space. Clothing baked into the plates stays on.
function seasonalSantaArt(outfit, prop, lines) {
  const id = `seasonalSanta${++seasonalArtId}`;
  const clip = (name, d) => `<clipPath id="${id}${name}"><path d="${d}"/></clipPath>`;
  const part = (plate, name) => `<use href="#${id}${plate}" clip-path="url(#${id}${name})"/>`;

  const trailing = prop === "cooler";
  const waving = prop === "farewell";
  const held = Boolean(lines) || ["cocoa", "book", "groceries", "trash"].includes(prop);
  const nearAccessory = lines
    ? `<g class="seasonal-held-accessory" transform="translate(148 88) scale(.74)">${seasonalSignSVG(lines, outfit === "party")}</g>`
    : seasonalHeldProp(id, prop);
  const near = `<g transform="rotate(${trailing ? 80 : held ? 10 : 43} 80 114)">
    <g class="seasonal-arm ${trailing ? "towing" : held ? "holding" : ""}" style="transform-origin:80px 114px">
      ${nearAccessory}
      ${part("carry", trailing ? "towSleeve" : "nearArm")}
      ${trailing ? `<g transform="translate(128 163) rotate(-20) scale(.88) translate(-233 -177)">
        ${part("walk", "towHand")}
      </g>` : ""}
    </g>
  </g>`;
  const far = `<g transform="rotate(${waving ? -96 : 20} 174 121)">
    <g class="seasonal-arm far ${waving ? "waving" : ""}" style="transform-origin:174px 121px">
      ${part("carry", "farArm")}
    </g>
  </g>`;

  return `<svg viewBox="0 0 260 305" width="100%" aria-hidden="true">
    <defs>
      <image id="${id}carry" href="${SANTA_CARRY_SPRITE}" width="260" height="305"/>
      <image id="${id}coat" href="${SANTA_FAREWELL_COAT}" width="260" height="305"/>
      ${trailing ? `<image id="${id}walk" href="${url("images/santa-walk.webp")}" width="260" height="305"/>
        ${clip("towSleeve", "M80 90Q91 93 101 110L108 129L123 140Q135 143 137 153Q128 157 126 174L120 181L108 181L98 174L89 164L77 157L66 145L60 133L61 117L68 102Z")}
        ${clip("towHand", "M229 177Q235 164 245 171Q253 175 258 183L260 194L254 205L241 208L239 201L242 196L231 190L228 185Z")}` : ""}
      ${clip("torso", "M0 0H260V209H184Q174 218 160 217L151 213Q138 225 105 223Q72 223 46 211H0Z")}
      ${clip("backLeg", "M0 206H121L119 228L110 237L114 305H0Z")}
      ${clip("frontLeg", "M119 207H260V305H118L114 244L113 233Z")}
      ${clip("nearArm", "M80 90Q91 93 101 110L108 129L123 140Q135 143 141 151L155 153L159 158L178 158L182 164L177 171L153 177L129 175L120 181L108 181L98 174L89 164L77 157L66 145L60 133L61 117L68 102Z")}
      ${clip("farArm", "M173 106Q199 123 203 145L215 148L220 157L220 165L205 172L189 172L180 169L179 161L175 159L173 144L166 137Z")}
      ${seasonalGradient(id + "trim", "#ed635e", "#690d1c")}
      ${seasonalGradient(id + "paper", "#fffff7", "#b0a8a7")}
      ${seasonalGradient(id + "bag", "#6d8e87", "#1a373b")}
      ${seasonalGradient(id + "leather", "#c58c58", "#714127")}
      ${seasonalGradient(id + "book", "#316b71", "#122b40")}
      ${seasonalGradient(id + "cooler", "#8fa6b9", "#38556e")}
    </defs>
    <g class="seasonal-painted">
      ${prop === "golf" ? seasonalGolfBag(id) : ""}
      ${trailing ? seasonalCooler(id) : ""}
      <g class="leg-back">${part("coat", "backLeg")}</g>
      <g class="leg-front">${part("coat", "frontLeg")}</g>
      ${trailing ? near : ""}
      ${far}
      ${part("coat", "torso")}
      ${prop === "golf" ? `<path d="M82 100Q70 111 66 134L65 166L55 177" stroke="#344c47" stroke-width="8" fill="none"/>
        <path d="M81 100Q69 114 66 135L66 165" stroke="#a7a487" stroke-width="1.4" fill="none"/>` : ""}
      ${outfit === "party" ? `<path d="M145 143l13 5 11-6 1 13-12-3-13 5z" fill="#6d2341" stroke="#e8bc59" stroke-width="1.7"/>
        <path d="M60 62Q104 14 149 26" fill="none" stroke="#ebc466" stroke-width="3" opacity=".85"/>
        <circle cx="58" cy="63" r="3" fill="#ffe19b"/><circle cx="110" cy="28" r="3" fill="#ffe19b"/>` : ""}
      ${trailing ? "" : near}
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

function seasonalCooler(id) {
  return `<g class="seasonal-cooler seasonal-held-accessory">
    <path d="M32 234L34 203Q33 190 36 183L39 181" fill="none" stroke="#344852" stroke-width="7" stroke-linecap="round"/>
    <path d="M34 233L36 201Q36 193 38 187" fill="none" stroke="#adbdc5" stroke-width="2" stroke-linecap="round"/>
    <path d="M-23 239L35 239 48 247 42 283Q36 289-17 284Z" fill="url(#${id}cooler)" stroke="#273f52" stroke-width="2"/>
    <path d="M27 246L45 247 39 281 25 285Z" fill="#405c73"/>
    <path d="M-27 234Q-28 228-20 227H31Q37 228 46 236L48 247Q36 252-24 247Z" fill="url(#${id}paper)" stroke="#647a89" stroke-width="2"/>
    <path d="M-24 238Q0 242 45 240" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>
    <path d="M4 247L16 248 14 256H4Z" fill="#687b86"/>
    <g class="seasonal-cooler-wheel" style="transform-origin:29px 283px">
      <circle cx="29" cy="283" r="11" fill="#293240" stroke="#141e27" stroke-width="2"/>
      <circle cx="29" cy="283" r="6" fill="#637381"/>
      <path d="M29 277v12m-6-6h12" stroke="#abc0c3" stroke-width="1.7"/>
    </g>
  </g>`;
}

function seasonalHeldProp(id, prop) {
  if (prop === "cocoa") return `<g class="seasonal-held-accessory" transform="translate(187 166) rotate(-10)">
    <path d="M-17-30q-20-5-21 6q-2 10 20 16" fill="none" stroke="#9e3e3f" stroke-width="6"/>
    <path d="M-19-34h38l-4 27q-14 9-30 0Z" fill="url(#${id}trim)" stroke="#7b3231" stroke-width="1.7"/>
    <ellipse cy="-34" rx="19" ry="5" fill="#543023" stroke="#f5c1a6" stroke-width="1.8"/>
    <path d="M-9-33q5-2 9 0m5-1 4-1" fill="none" stroke="#fbe4b9" stroke-width="1.7"/>
    <g fill="none" stroke="#fff8f0" stroke-width="2.8" stroke-linecap="round" style="filter:drop-shadow(0 0 1.4px #706663)">
      <path class="seasonal-steam" d="M-8-39q7-6 2-12q-4-5 2-11"/>
      <path class="seasonal-steam" d="M7-41q5-5 0-10q-5-7 0-13"/>
    </g>
  </g>`;
  if (prop === "book") return `<g class="seasonal-held-accessory" transform="translate(160 110) rotate(-13 0 58)">
    <title>Santa's Diet Plan</title>
    <rect x="3" y="4" width="80" height="71" rx="3" fill="#f1dfbf" stroke="#193746" stroke-width="2"/>
    <rect width="80" height="70" rx="4" fill="url(#${id}book)" stroke="#15363e" stroke-width="2"/>
    <path d="M8 2v65M18 13h48M18 56h48" stroke="#ba985e" stroke-width="1.3"/>
    <text x="44" y="32" text-anchor="middle" fill="#fff0c6" font-size="14" font-family="Georgia,serif" font-weight="bold">
      <tspan x="44">Santa's</tspan><tspan x="44" dy="17">Diet Plan</tspan>
    </text>
  </g>`;
  if (prop === "groceries") return `<g class="seasonal-held-accessory" transform="translate(137 169) rotate(-10)">
    <path d="M12 16q-5-24 9-24q14 1 10 24" fill="none" stroke="#966640" stroke-width="3"/>
    <path d="M16 15Q9 3 20-4Q36-1 27 14" fill="#56884d" stroke="#355938"/>
    <path d="M29 16L36-10Q39-15 43-10L41 19" fill="#deb176" stroke="#9b6337"/>
    <path d="M0 12L43 14 49 55Q27 66 5 58Z" fill="url(#${id}leather)" stroke="#8e643f" stroke-width="1.7"/>
    <path d="M34 16L38 61 49 55M5 21l27-1" fill="none" stroke="#815333" stroke-width="1.4"/>
  </g>`;
  if (prop === "trash") return `<g class="seasonal-held-accessory" transform="translate(153 163) rotate(-10)">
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
