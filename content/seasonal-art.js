// The off-season rigs reuse Santa's face and the sleigh deer's head. Clothing,
// props, and the deer's articulated body are drawn here in sprite coordinates.
let seasonalArtId = 0;

const SEASONAL_OUTFITS = {
  cocoa: { top: ["#7196ab", "#203648"], pants: ["#53657a", "#23303f"], hat: "#34586d" },
  golf: { top: ["#fffefa", "#c2cbd1"], pants: ["#da4c56", "#8d1e32"], hat: "#e6edec", shorts: true },
  vacation: { top: ["#4cd1be", "#126f79"], pants: ["#edcc92", "#987246"], hat: "#f1bd72", shorts: true },
  casual: { top: ["#718e74", "#314b46"], pants: ["#647d9c", "#32455e"], hat: "#607269" },
  party: { top: ["#4a4657", "#191721"], pants: ["#4a4657", "#171420"], hat: "#292735" },
};

function seasonalGradient(id, light, dark) {
  return `<linearGradient id="${id}" x2="0.85" y2="1">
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
  const { top, pants, hat, shorts } = SEASONAL_OUTFITS[outfit];
  const sweater = `url(#${id}top)`;
  const trousers = `url(#${id}pants)`;
  const skin = `url(#${id}skin)`;
  const boot = shorts ? "#f1eee8" : "#342d2f";
  const arm = (held) => {
    const bare = outfit === "golf" || outfit === "vacation";
    const handX = prop === "sign" || prop === "farewell" ? 246 : held ? 229 : 234;
    const handY = prop === "sign" || prop === "farewell" ? 185 : held ? 154 : 203;
    return `<path d="M196 132 Q216 137 220 159 L${handX - 5} ${handY - 6}" fill="none"
      stroke="${bare ? skin : sweater}" stroke-linecap="round" stroke-width="28"/>
      ${bare ? `<path d="M194 134 Q208 139 215 149" fill="none" stroke="${sweater}" stroke-width="30" stroke-linecap="round"/>` : ""}
      ${held ? `<g transform="translate(${handX} ${handY})">${seasonalHandProp(prop)}</g>` : ""}
      <path d="M${handX - 9} ${handY - 5}q9 -6 17 0l5 7q2 9 -6 11l-12 -3q-7 -3 -4 -15Z" fill="${skin}"/>`;
  };
  const leg = (front) => {
    const legX = front ? 161 : 116;
    const footX = front ? 185 : 94;
    return `<g class="rig-part leg-${front ? "front" : "back"}" style="clip-path:none;${front ? "" : "filter:brightness(.82)"}">
      <path d="M${legX} 210 Q${legX + 6} 230 ${footX + 2} 266" fill="none" stroke="${shorts ? skin : trousers}"
        stroke-width="42" stroke-linecap="round"/>
      ${shorts ? `<path d="M${legX - 27} 209 Q${legX} 202 ${legX + 27} 211 L${footX + 27} 251
        Q${footX + 4} 258 ${footX - 24} 250Z" fill="${trousers}"/>` : ""}
      <path d="M${footX - 19} 263 q15 4 33 -1 q6 3 9 12 q12 -1 19 8 q6 8 -3 13
        q-18 7 -55 2 q-12 -4 -10 -15Z" fill="${boot}" stroke="#393a3e" stroke-width="2"/>
      <path d="M${footX - 22} 291q27 7 62 -4" fill="none" stroke="${shorts ? "#8a8b91" : "#5d4b44"}" stroke-width="3" stroke-linecap="round"/>
      ${shorts ? `<path d="M${footX + 1} 271l13 1m-14 4l15 1" fill="none" stroke="#777984" stroke-width="2"/>` : ""}
    </g>`;
  };
  const polo = `<path d="M107 120l46 17-10 24-25-15-10 16-21-27Z" fill="#fff" stroke="#a2afb6" stroke-width="2"/>
    <path d="M129 150l-1 35" stroke="#a2afb6" stroke-width="3"/><circle cx="134" cy="173" r="2.5" fill="#899a99"/>`;
  const flower = `<path d="M0 0q-13 0-10-8q4-5 9 3q-4-10 3-11q7 1 2 11q9-9 12-2q3 7-8 8q8 7 2 11q-7 2-8-7q-6 9-11 4q-3-4 9-9Z"
    fill="#ffdd94"/><circle r="2.8" fill="#c96a38"/>`;
  const vacationPrint = [[105, 140], [95, 173], [145, 192], [116, 214], [183, 212], [170, 160], [200, 151]]
    .map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 43}) scale(${i % 2 ? 0.82 : 1})">${flower}</g>`).join("");
  const knitCap = `<path d="M123 61q-3 -24 17 -43q27 -26 57 -7q21 13 16 42Z" fill="${hat}" stroke="#283642" stroke-width="2"/>
    <path d="M133 46q7 -24 22 -32m-7 30q6 -24 20 -34m-3 31q5 -20 13 -31m1 32q4 -11 5 -27m10 29 1-22"
      stroke="white" stroke-opacity=".17" stroke-width="2" fill="none"/>
    <path d="M123 54q39 -19 88 -15l2 15q-51 -4 -87 14Z" fill="${hat}" stroke="#283642" stroke-width="2"/>`;
  const brimmed = `<path d="M122 55q-4-28 20-41q26-13 47-3q22 9 22 31q18 3 23 13q-21 8-47 4q-31-2-62 8Z"
    fill="${hat}" stroke="#6a675f" stroke-width="2"/>
    <path d="M125 52q32-16 85-10m-47-33q-13 15-14 35" fill="none" stroke="#6a675f" stroke-opacity=".6" stroke-width="2"/>`;
  const glasses = `<path d="M143 59l15 3q13-5 24 0l4 2q10-8 22-4l5 3-3 5q-1 14-12 14q-10 0-13-12l-3 1q-4 13-15 13q-10 0-12-14l-12-6Z"
    fill="#1b2936" stroke="#283948" stroke-width="2"/><path d="M159 66l12-3m19 2 11-3" stroke="#7699a5" stroke-width="2"/>`;
  const bag = prop === "golf" ? seasonalGolfBag(id) : "";
  const held = prop === "cocoa";
  return `<svg viewBox="0 0 260 305" width="100%" aria-hidden="true">
    <defs>
      ${seasonalGradient(id + "top", ...top)}
      ${seasonalGradient(id + "pants", ...pants)}
      ${seasonalGradient(id + "skin", "#ffd2b4", "#be745a")}
      ${seasonalGradient(id + "bag", "#516b71", "#14262f")}
      <clipPath id="${id}face"><path d="M122 52 Q155 28 203 41 L212 54 L211 86 L222 103 L218 123
        Q214 144 192 151 L172 145 L159 130 L149 116 L147 99 L133 96 L122 82Z"/></clipPath>
    </defs>
    ${bag}
    ${leg(false)}${leg(true)}
    <path d="M120 105 Q144 103 170 112 Q196 113 207 142 Q219 173 212 224
      Q190 243 147 234 Q106 240 78 225 Q68 221 74 207 Q69 177 83 147 Q85 117 120 105Z"
      fill="${sweater}" stroke="${top[1]}" stroke-width="2"/>
    <path d="M79 213 Q126 229 211 217 L212 227 Q169 247 78 228Z" fill="${top[1]}" opacity=".55"/>
    ${outfit === "golf" ? polo : ""}
    ${outfit === "vacation" ? `${vacationPrint}<path d="M139 142q-11 37-7 82" stroke="#155965" stroke-width="3" fill="none"/>` : ""}
    ${outfit === "party" ? `<path d="M111 116l27 23-8 53-24-48 9-9-11-7m62-12-16 24-20 52 42-44-7-9 12-7"
      fill="#716365"/><path d="M129 189l-2 40" stroke="#c49a58" stroke-width="2"/><circle cx="137" cy="204" r="3" fill="#e9c570"/>` : ""}
    ${outfit === "cocoa" ? `<path d="M112 104 Q147 122 190 112 L195 132 Q163 149 129 131 L114 173 L96 165 L105 122Z"
      fill="#a84447" stroke="#652b36" stroke-width="2"/><path d="M102 164l16 5m-12-15 15 5" stroke="#e9b57b" stroke-width="3"/>` : ""}
    ${prop === "golf" ? `<path d="M133 112 Q147 117 151 132 L103 180 91 167Z" fill="#263e45" stroke="#889e9b" stroke-width="2"/>` : ""}
    <image href="${url("images/santa-walk.webp")}" width="260" height="305" clip-path="url(#${id}face)"/>
    ${outfit === "party" ? `<g transform="translate(165 51) rotate(-12)">${seasonalPartyHat()}</g>` : shorts ? brimmed : knitCap}
    ${outfit === "vacation" ? glasses : ""}
    ${prop === "farewell" ? `<g class="seasonal-suitcase">
      <path d="M90 196v-8q0-6 6-6h17q6 0 6 6v8" fill="none" stroke="#48302a" stroke-width="6"/>
      <rect x="69" y="192" width="73" height="62" rx="9" fill="#a75d41" stroke="#503126" stroke-width="3"/>
      <path d="M72 214h68M83 194v58m45-58v58" stroke="#d49a64" stroke-width="4"/>
      <rect x="96" y="206" width="15" height="10" rx="2" fill="#f0ce8a"/>
      <path d="M94 179q10-5 20 1l3 7q-9 9-20 3Z" fill="${skin}"/>
    </g>` : ""}
    <g class="${held ? "seasonal-cocoa-arm" : prop === "sign" || prop === "farewell" ? "" : "seasonal-free-arm"}">${arm(held)}</g>
  </svg>`;
}

function seasonalGolfBag(id) {
  return `<g transform="rotate(23 94 158)">
    <path d="M71 109V41m17 73V28m17 80V51" stroke="#9ba7a9" stroke-width="4" fill="none"/>
    <path d="M70 41q-14-2-16-12q1-6 14-1q6 3 5 11Z M87 28q4-12 17-11q7 5-3 11Z
      M104 51q2-10 13-10q6 1 3 6q-4 6-16 4Z" fill="#b6c5c9" stroke="#3a4c53" stroke-width="2"/>
    <path d="M57 99q28-14 60 0l-6 102q-19 19-44 6Z" fill="url(#${id}bag)" stroke="#213135" stroke-width="3"/>
    <ellipse cx="87" cy="99" rx="30" ry="7" fill="#27393f" stroke="#a4b3ab" stroke-width="2"/>
    <path d="M69 138q18-6 31-1l2 51q-10 7-27 3Z" fill="#53686a" stroke="#9cae9c" stroke-width="2"/>
    <path d="M65 108q22 7 45 0m-43 90q20 5 42-2" fill="none" stroke="#bdac70" stroke-width="4"/>
  </g>`;
}

function seasonalHandProp(prop) {
  if (prop !== "cocoa") return "";
  return `<path d="M7 -27q17-11 21 0q2 11-15 16" fill="none" stroke="#b55e41" stroke-width="6"/>
    <path d="M-19 -34h37l-3 23q-14 10-30 0Z" fill="#c76748" stroke="#6f362c" stroke-width="2"/>
    <ellipse cx="-0.5" cy="-34" rx="19" ry="5" fill="#5e3428" stroke="#ed9e77" stroke-width="2"/>
    <path d="M-9 -34q4-2 8 0m4 0 5-1" fill="none" stroke="#fff2de" stroke-width="2"/>
    <g fill="none" stroke="#fff8f0" stroke-width="3" stroke-linecap="round" style="filter:drop-shadow(0 0 1.4px #706663)">
      <path class="seasonal-steam" d="M-8-39q7-6 2-12q-4-5 2-11"/>
      <path class="seasonal-steam" d="M7-41q5-5 0-10q-5-7 0-13"/>
    </g>`;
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
  </svg>`;
}
