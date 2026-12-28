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

function seasonalSantaArt(outfit, prop) {
  const id = `seasonalSanta${++seasonalArtId}`;
  const traditional = outfit === "traditional";
  const summer = outfit === "golf" || outfit === "vacation";
  const carry = id + "carry";
  const coat = id + "coat";
  const filter = (name) => `filter="url(#${id}${name})"`;
  const use = (source, clip, attrs = "") => `<use href="#${source}" clip-path="url(#${id}${clip})" ${attrs}/>`;
  const clip = (name, d) => `<clipPath id="${id}${name}"><path d="${d}"/></clipPath>`;

  const leg = (near) => {
    const side = near ? "near" : "far";
    const px = near ? 169 : 65;
    const py = near ? 268 : 269;
    return `<g class="seasonal-leg rig-part leg-${near ? "front" : "back"}">
      ${summer ? "" : use(coat, side)}
      ${summer ? `<path d="${near ? "M122 222Q139 215 156 222Q160 238 174 250Q168 262 151 267Q141 250 134 242Z" : "M62 218Q74 219 89 228Q80 248 76 261L58 268 49 255Q54 237 62 218Z"}"
        fill="url(#${id}skin)" stroke="#aa624c" stroke-width="1"/>` : ""}
      ${outfit === "vacation" ? `<g transform="translate(${px} ${py}) scale(${near ? 1 : -.76} 1)">
        <path d="M-16-10Q-2-8 13-4L34-9Q47-10 47-2Q47 7 29 12L-16 17Q-29 16-22 5Z"
          fill="url(#${id}skin)" stroke="#91513d" stroke-width="1.4"/>
        <path d="M-22 13Q-16 21 28 14Q43 10 47 3" stroke="#572625" stroke-width="5" fill="none"/>
        <path d="M-13 13Q3 4 11-3Q18-2 24 6" stroke="url(#${id}trim)" stroke-width="6" fill="none"/>
      </g>` : use(coat, side + "shoe", outfit === "golf" ? filter("shoe") : "")}
      ${outfit === "golf" ? `<path d="${near ? "M151 255l14 4m-11-9 15 4m-11-9 13 4" : "M51 252l12 3m-11-7 13 3"}"
        stroke="#f6ece4" stroke-width="2" stroke-linecap="round"/>` : ""}
    </g>`;
  };

  const flower = `<path d="M0 0q-12 0-9-7q4-5 8 3q-3-9 3-10q6 1 2 10q8-8 11-2q2 6-7 7q7 6 1 9q-6 2-7-6q-5 8-9 4q-4-3 7-8Z"
    fill="#fff6ea" opacity=".93"/><circle r="2" fill="#e8b470"/>`;
  const flowers = [[72,119],[92,105],[69,151],[96,151],[113,181],[80,186],[153,177],[167,194],[176,120],[185,141],[119,129]]
    .map(([x,y],i) => `<g transform="translate(${x} ${y}) rotate(${i * 47}) scale(${i % 2 ? .82 : 1})">${flower}</g>`).join("");
  const shirt = summer
    ? "M74 106Q120 86 168 103Q185 123 187 142Q183 160 182 187Q143 198 105 190Q77 195 56 182L64 151Q58 124 74 106Z"
    : "M74 106Q120 86 168 103Q186 123 192 143Q179 166 185 198Q161 212 140 202Q116 210 97 199Q69 207 53 192L64 157Q58 124 74 106Z";
  const red = outfit === "party" || outfit === "vacation";
  const face = traditional ? use(carry, "head") : `
    <path d="M78 63C78 39 89 24 111 19C136 13 155 26 162 44L162 59Q123 38 84 74Z"
      fill="url(#${id}scalp)" stroke="#a97860" stroke-width="1.2"/>
    <path d="M84 49Q92 32 112 28Q99 34 91 48m62-5q5 7 7 11" fill="none" stroke="#ffebcb" stroke-opacity=".4" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M80 70Q76 56 84 47Q82 67 97 72L88 85Q81 84 80 70Z" fill="#d8d5ca"/>
    ${use(carry, "bareHead")}`;

  return `<svg viewBox="0 0 260 305" width="100%" aria-hidden="true">
    <defs>
      <image id="${carry}" href="${SANTA_CARRY_SPRITE}" width="260" height="305"/>
      <image id="${coat}" href="${SANTA_FAREWELL_COAT}" width="260" height="305"/>
      ${clip("traditional", "M40 102H197V220H41Z")}
      ${clip("shirt", shirt)}
      ${clip("rearSleeve", "M55 108Q68 87 94 97Q121 104 120 125L94 144Q68 138 59 126Z")}
      ${clip("frontSleeve", "M163 105Q174 101 188 116L198 135Q184 132 174 143L167 131Z")}
      ${clip("workHand", "M120 151Q129 147 137 152L157 156Q164 163 154 168L126 166Q118 163 120 151Z")}
      ${clip("head", "M33 0H174V108L176 130L153 149L127 144L96 122L74 103L61 84L33 75Z")}
      ${clip("bareHead", "M83 62Q108 43 159 43L171 52L175 108L176 131L150 147L127 144L96 122L74 102L78 79Z")}
      ${clip("hands", "M120 151Q129 147 137 152L157 156L177 154L185 147L185 144Q203 137 220 145L221 175L113 181Z")}
      ${clip("near", traditional ? "M91 201H144L165 241L139 264L122 258L97 233Z" : "M103 217H154L165 241L139 264L122 258Z")}
      ${clip("far", traditional ? "M44 198H115L107 223L85 252L49 246Z" : "M47 220H112L105 231L85 252L49 246Z")}
      ${clip("nearshoe", "M127 246L159 237L187 246L215 246V293H123Z")}
      ${clip("farshoe", "M41 237L65 240L78 251L97 261V293H39Z")}
      ${seasonalGradient(id + "trim", "#ed635e", "#690d1c")}
      ${seasonalGradient(id + "skin", "#ffe0b2", "#bc7354")}
      <radialGradient id="${id}scalp" cx=".55" cy=".31" r=".76">
        <stop stop-color="#ffdda9"/><stop offset=".66" stop-color="#e7ab83"/><stop offset="1" stop-color="#95634e"/>
      </radialGradient>
      ${seasonalGradient(id + "paper", "#fffff7", "#b0a8a7")}
      ${seasonalGradient(id + "bag", "#6d8e87", "#1a373b")}
      ${seasonalGradient(id + "leather", "#c58c58", "#714127")}
      ${seasonalGradient(id + "book", "#316b71", "#122b40")}
      ${seasonalGradient(id + "cooler", "#8fa6b9", "#38556e")}
      <filter id="${id}white" color-interpolation-filters="sRGB">
        <feColorMatrix type="matrix" values=".68 .13 .07 0 .22 .65 .12 .08 0 .21 .64 .13 .09 0 .19 0 0 0 1 0"/>
      </filter>
      <filter id="${id}shoe" color-interpolation-filters="sRGB">
        <feColorMatrix type="matrix" values=".88 0 0 0 .46 .84 0 0 0 .44 .82 0 0 0 .42 0 0 0 1 0"/>
      </filter>
    </defs>
    <g class="seasonal-painted">
      ${prop === "golf" ? seasonalGolfBag(id) : ""}
      ${prop === "cooler" ? seasonalCooler(id) : ""}
      ${leg(false)}${leg(true)}
      ${traditional ? use(carry, "traditional") : `
        <path d="${summer
          ? "M61 170Q118 162 165 170Q167 193 177 213Q161 230 135 234L111 215Q106 227 90 237Q71 237 53 224Q57 190 61 170Z"
          : "M65 179Q124 160 171 179L174 214Q154 228 127 228L113 221L97 232Q72 233 51 221Z"}"
          fill="url(#${id}${outfit === "vacation" ? "leather" : "trim"})" stroke="#8b4a3d" stroke-width="1.4"/>
        ${summer ? `<path d="M112 194L111 215m-54 4q15 10 32 11m48-4q18-2 34-13" stroke="#fff7e8" stroke-opacity=".22" stroke-width="2" fill="none"/>` : ""}
        <g clip-path="url(#${id}shirt)">
          <path d="${shirt}" fill="url(#${id}${red ? "trim" : "paper"})"/>
          <use href="#${coat}" transform="matrix(1.21 0 0 1.58 -25 -60)" ${red ? "" : filter("white")}/>
          <path d="M52 ${summer ? 180 : 193}q45 18 86 9q25 6 50-5" fill="none"
            stroke="${red ? "#841a28" : "#a49c95"}" stroke-opacity=".52" stroke-width="2"/>
        </g>`}
      ${outfit === "vacation" ? `<g clip-path="url(#${id}shirt)">${flowers}</g>
        <path d="M158 141q-11 36-7 62" fill="none" stroke="#721d24" stroke-width="2"/>` : ""}
      ${outfit === "golf" || outfit === "vacation" ? `<path d="M126 127l13 11-12 11-18-20m58-13-12 22 13 4 13-14"
        fill="url(#${outfit === "golf" ? id + "paper" : id + "trim"})" stroke="#8e5a59" stroke-width="1.3"/>` : ""}
      ${outfit === "party" ? `<path d="M118 114L165 115Q169 160 153 181L142 192 123 172Z"
        fill="url(#${id}paper)" stroke="#a54143" stroke-width="1.3"/>
        <path d="M90 111L113 117 144 187 102 154 106 146 94 139ZM176 111L158 117 144 187 174 152 168 146 180 135Z"
          fill="url(#${id}trim)" stroke="#892225" stroke-width="1.4"/>
        <path d="M133 142q5-4 13 3q9-7 14-3v11q-5 3-14-2q-9 5-13 2Z" fill="#641c30"/>
        <path d="M94 165l17-5 4 4-21 6Z" fill="#ffefe3"/>
        <path d="M98 197q17 11 36 9l13-11q6 11 21 7l14-5" fill="none" stroke="#781321" stroke-width="3"/>` : ""}
      ${outfit === "casual" ? `<path d="M77 111Q82 154 88 196M169 114Q151 161 152 202" fill="none"
        stroke="#671e23" stroke-width="12"/><path d="M77 111Q82 154 88 196M169 114Q151 161 152 202"
        fill="none" stroke="url(#${id}trim)" stroke-width="9"/>
        <path d="M83 177l8-2m58 6h8" stroke="#d8bc82" stroke-width="4"/>` : ""}
      ${prop === "golf" ? `<path d="M79 110Q109 136 102 192" stroke="#263d3c" stroke-width="11" fill="none"/>
        <path d="M80 108Q108 137 100 192" stroke="#a6b5a2" stroke-width="1.5" fill="none"/>` : ""}
      ${face}
      ${outfit === "party" ? `<g transform="translate(117 28) rotate(-12) scale(.58)">
        <path d="M-30 0L-5-55 26 0Q1 15-30 0Z" fill="url(#${id}trim)" stroke="#95332c" stroke-width="2"/>
        <path d="M-27-3Q1 7 23-4" stroke="#fff6dc" stroke-width="6" fill="none"/>
        <circle cx="-5" cy="-54" r="5.4" fill="#e9c56f"/>
        <circle cx="-6" cy="-30" r="3" fill="#ffedd0"/><circle cx="7" cy="-18" r="2" fill="#ffedd0"/>
      </g>` : ""}
      ${outfit === "golf" ? `<path d="M79 57Q76 34 93 26Q118 14 140 25Q149 29 154 43Q167 41 179 49
        Q165 57 149 54Q117 44 79 61Z" fill="url(#${id}paper)" stroke="#a69c8e" stroke-width="1.1"/>
        <path d="M84 54Q118 39 153 43M110 24Q101 33 99 47" stroke="#a4988d" stroke-width="1.15" fill="none"/>` : ""}
      ${!traditional ? seasonalCostumeArms(id, outfit, prop, carry) : ""}
      <g>
        ${seasonalHeldProp(id, prop)}
        ${traditional ? use(carry, "hands") : ""}
      </g>
    </g>
  </svg>`;
}

function seasonalCostumeArms(id, outfit, prop, carry) {
  const shirtsleeve = `url(#${id}${outfit === "party" || outfit === "vacation" ? "trim" : "paper"})`;
  const forearm = outfit === "party" || outfit === "casual" ? shirtsleeve : `url(#${id}skin)`;
  const hand = `url(#${id}skin)`;
  const rearGrip = prop === "cooler" ? [61, 174] : [100, 189];
  const fabric = outfit === "casual" || outfit === "golf" ? `filter="url(#${id}white)"` : "";
  return `<path d="M69 115Q54 130 62 145L${rearGrip[0]} ${rearGrip[1]}" fill="none" stroke="#673d36"
      stroke-width="21" stroke-linecap="round"/>
    <path d="M69 115Q55 130 63 145L${rearGrip[0]} ${rearGrip[1]}" fill="none" stroke="${forearm}"
      stroke-width="19" stroke-linecap="round"/>
    <path d="M71 108Q59 118 65 139" stroke="${shirtsleeve}" fill="none" stroke-width="24" stroke-linecap="round"/>
    <use href="#${carry}" clip-path="url(#${id}rearSleeve)" transform="translate(5 0) rotate(17 68 108)" ${fabric}/>
    <path d="M${rearGrip[0]-7} ${rearGrip[1]-6}q6-7 13-2q8 5 3 12q-8 8-16 1Z" fill="${hand}" stroke="#b77965" stroke-width="1.2"/>
    <path d="M179 123Q187 136 187 146L198 158" fill="none" stroke="${forearm}" stroke-width="21" stroke-linecap="round"/>
    <use href="#${carry}" clip-path="url(#${id}frontSleeve)" transform="translate(3 1)" ${fabric}/>
    ${outfit === "party" ? '<path d="M188 153l11-7" stroke="#f7ebe1" stroke-width="5" stroke-linecap="round"/>' : ""}
    <use href="#${carry}" clip-path="url(#${id}workHand)" transform="translate(106 13) scale(.63 .92)"/>`;
}

function seasonalGolfBag(id) {
  return `<g transform="translate(4 14) rotate(-20 69 154)">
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
  return `<g class="seasonal-cooler">
    <path d="M37 233L59 178Q62 170 69 175" fill="none" stroke="#344852" stroke-width="7" stroke-linecap="round"/>
    <path d="M39 233L60 180" fill="none" stroke="#adbdc5" stroke-width="2" stroke-linecap="round"/>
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
  if (prop === "cocoa") return `<g transform="translate(171 156)">
    <path d="M16-28q18-7 20 4q2 10-17 15" fill="none" stroke="#9e3e3f" stroke-width="6"/>
    <path d="M-19-34h38l-4 27q-14 9-30 0Z" fill="url(#${id}trim)" stroke="#7b3231" stroke-width="1.7"/>
    <ellipse cy="-34" rx="19" ry="5" fill="#543023" stroke="#f5c1a6" stroke-width="1.8"/>
    <path d="M-9-33q5-2 9 0m5-1 4-1" fill="none" stroke="#fbe4b9" stroke-width="1.7"/>
    <g fill="none" stroke="#fff8f0" stroke-width="2.8" stroke-linecap="round" style="filter:drop-shadow(0 0 1.4px #706663)">
      <path class="seasonal-steam" d="M-8-39q7-6 2-12q-4-5 2-11"/>
      <path class="seasonal-steam" d="M7-41q5-5 0-10q-5-7 0-13"/>
    </g>
  </g>`;
  if (prop === "farewell") return `<g transform="translate(110 160) rotate(-8 22 0)">
    <path d="M12 15V3q0-5 6-5h12q6 0 6 5v12" fill="none" stroke="#4f2d20" stroke-width="5"/>
    <rect x="-8" y="10" width="62" height="56" rx="8" fill="url(#${id}leather)" stroke="#513122" stroke-width="2.5"/>
    <path d="M0 25H51M1 61V18m45 0v43" stroke="#e4b177" stroke-width="2.3" opacity=".78"/>
    <rect x="18" y="21" width="12" height="8" rx="2" fill="#e7c180" stroke="#7f4c2c"/>
  </g>`;
  if (prop === "book") return `<g transform="translate(157 95) rotate(-8 40 38)">
    <title>Santa's Diet Plan</title>
    <rect x="3" y="4" width="80" height="71" rx="3" fill="#f1dfbf" stroke="#193746" stroke-width="2"/>
    <rect width="80" height="70" rx="4" fill="url(#${id}book)" stroke="#15363e" stroke-width="2"/>
    <path d="M8 2v65M18 13h48M18 56h48" stroke="#ba985e" stroke-width="1.3"/>
    <text x="44" y="32" text-anchor="middle" fill="#fff0c6" font-size="14" font-family="Georgia,serif" font-weight="bold">
      <tspan x="44">Santa's</tspan><tspan x="44" dy="17">Diet Plan</tspan>
    </text>
  </g>`;
  if (prop === "groceries") return `<g transform="translate(171 160)">
    <path d="M12 16q-5-24 9-24q14 1 10 24" fill="none" stroke="#966640" stroke-width="3"/>
    <path d="M16 15Q9 3 20-4Q36-1 27 14" fill="#56884d" stroke="#355938"/>
    <path d="M29 16L36-10Q39-15 43-10L41 19" fill="#deb176" stroke="#9b6337"/>
    <path d="M0 12L43 14 49 55Q27 66 5 58Z" fill="url(#${id}leather)" stroke="#8e643f" stroke-width="1.7"/>
    <path d="M34 16L38 61 49 55M5 21l27-1" fill="none" stroke="#815333" stroke-width="1.4"/>
  </g>`;
  if (prop === "trash") return `<g transform="translate(192 161)">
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
      ${seasonalGradient(id + "coat", "#d59b65", "#905631")}
      ${seasonalGradient(id + "tail", "#e6b474", "#895533")}
      <radialGradient id="${id}nose" cx=".36" cy=".28" r=".75">
        <stop stop-color="#ffb89b"/><stop offset=".38" stop-color="#ff4b36"/><stop offset="1" stop-color="#a6171c"/>
      </radialGradient>
      <clipPath id="${id}head"><path d="M65 0 H222V109L214 120L197 120L187 125L157 129L133 126L125 109L92 91L76 61Z"/></clipPath>
    </defs>
    <g class="seasonal-deer-hit">
    ${leg("hind", false)}${leg("front", false)}
    <g class="seasonal-deer-tail" style="transform-origin:65px 147px">
      <path d="M73 147Q37 149 43 118Q50 132 71 130L81 139Z" fill="url(#${id}tail)" stroke="#ac7547" stroke-width="1.4"/>
      <path d="M45 122q8 14 25 17q-14-1-21-7Z" fill="#f2cca1"/>
    </g>
    <path class="seasonal-deer-neck" fill="${coat}" stroke="#a86b41" stroke-width="1"/>
    <path class="seasonal-deer-throat" fill="none" stroke="#edc59b" stroke-width="9" stroke-linecap="round" opacity=".86"/>
    <path d="M60 142Q78 130 113 134Q138 130 160 144Q174 154 170 173Q163 188 141 193
      Q118 194 103 185Q91 190 72 191Q50 184 50 167Q49 152 60 142Z" fill="${coat}" stroke="#a86b41" stroke-width="1.2"/>
    <path d="M62 153Q86 142 119 146" fill="none" stroke="#f3be87" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
    ${leg("hind", true)}${leg("front", true)}
    <g class="seasonal-deer-head">
      <path class="seasonal-deer-ear" style="transform-origin:171px 71px" d="M167 71q9-25 25-22q-1 14-17 23Z"
        fill="#b98354" stroke="#865631" stroke-width="2"/>
      <image href="${url("images/sleigh.webp")}" x="-380" width="600" height="275" clip-path="url(#${id}head)"/>
      ${rudolph ? `<ellipse cx="214" cy="95" rx="8.5" ry="7" fill="url(#${id}nose)"/>` : ""}
      ${partyHat ? `<g transform="translate(166 65) rotate(14) scale(.68)">${seasonalPartyHat()}</g>` : ""}
    </g>
    </g>
  </svg>`;
}
