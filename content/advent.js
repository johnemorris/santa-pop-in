// Santa Pop-In content script: the Advent calendar. Once a day from Dec 1 to Dec 24 Santa walks
// out and sets a wrapped present down under the bottom-right tree. Unopened presents stay there,
// piling up for missed days, until they are clicked. Opening one shows a joke on a card and lifts
// out that day's ornament, which the user hangs on the tree. Dec 24 holds the star: it only ever
// goes on top, and the tree's own string of lights comes on when it lands. Dec 25: no present,
// Santa comes out once to wish a Merry Christmas.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// ------------------------------------------------------------ content table
// One entry per day (Dec 1-24): the ornament that rises out of the box, and a joke [setup, punchline].
// Days 1-23 are ordinary ornaments (none of them star-shaped); day 24 is the star, the only star.
// To change a day, edit its line. Ornament kinds are drawn by ADVENT_ORNAMENTS below.
const ADVENT_ITEMS = {
  1: { ornament: { kind: "ball", color: "#d62828", deco: "band" }, joke: ["Why did the ornament stay calm all December?", "It knew how to hang in there!"] },
  2: { ornament: { kind: "snowflake", color: "#2f80d8" }, joke: ["What does a snowman eat for lunch?", "An iceberg-er!"] },
  3: { ornament: { kind: "cane" }, joke: ["Why did the candy cane study so hard?", "It wanted to be mint-elligent!"] },
  4: { ornament: { kind: "bell", color: "#e8b923", bow: "#c1121f" }, joke: ["What did one sleigh bell say to the other?", "\u201CLet\u2019s ring in the fun!\u201D"] },
  5: { ornament: { kind: "gingerbread" }, joke: ["Why did the elf put his bed in the fireplace?", "He wanted to sleep like a log!"] },
  6: { ornament: { kind: "ball", color: "#1f8a4c", deco: "dots" }, joke: ["What do you call a gingerbread man who tells jokes?", "A smart cookie!"] },
  7: { ornament: { kind: "stocking" }, joke: ["Why was the Christmas tree so good at sewing?", "It always had plenty of needles!"] },
  8: { ornament: { kind: "present", color: "#2563eb", ribbon: "#f5c842" }, joke: ["What did the wrapping paper say to the present?", "\u201CDon\u2019t worry, I\u2019ve got you covered!\u201D"] },
  9: { ornament: { kind: "pinecone" }, joke: ["Why are snowflakes such good friends?", "They always stick together!"] },
  10: { ornament: { kind: "icicle" }, joke: ["What does a penguin wear to a holiday party?", "Something cool!"] },
  11: { ornament: { kind: "tree" }, joke: ["What do elves use to take pictures?", "An elf-ie stick!"] },
  12: { ornament: { kind: "drop", color: "#7c3aed" }, joke: ["What kind of bird loves Christmas songs?", "A carol-dinal!"] },
  13: { ornament: { kind: "heart", color: "#e11d48" }, joke: ["Why did the reindeer wear sunglasses?", "The Christmas lights were too bright!"] },
  14: { ornament: { kind: "mitten", color: "#15803d" }, joke: ["What is a polar bear\u2019s favorite holiday treat?", "Brrr-ownies!"] },
  15: { ornament: { kind: "ball", color: "#e8b923", deco: "zig" }, joke: ["How does a snowman get around town?", "He rides an icicle!"] },
  16: { ornament: { kind: "snowman" }, joke: ["Why did the hot cocoa get invited to every party?", "It was a mug-nificent guest!"] },
  17: { ornament: { kind: "drum" }, joke: ["What is a cat\u2019s favorite Christmas song?", "\u201CDeck the Halls with Balls of Yarn!\u201D"] },
  18: { ornament: { kind: "bell", color: "#cbd5e1", bow: "#15803d" }, joke: ["Why did the star get the job on top of the tree?", "It always looked on the bright side!"] },
  19: { ornament: { kind: "holly" }, joke: ["What did the snowman say to the sun?", "\u201CPlease don\u2019t make me sweat it!\u201D"] },
  20: { ornament: { kind: "ball", color: "#1d4ed8", deco: "flake" }, joke: ["Why did the bell join the band?", "It had a really nice ring to it!"] },
  21: { ornament: { kind: "drop", color: "#e8b923" }, joke: ["What do reindeer hang on their Christmas trees?", "Horn-aments!"] },
  22: { ornament: { kind: "present", color: "#c1121f", ribbon: "#16a34a" }, joke: ["Why did the mitten look so sad?", "It couldn\u2019t find its other half!"] },
  23: { ornament: { kind: "candy" }, joke: ["Why did the cookie stay up late on Christmas Eve?", "It wanted to meet Santa first!"] },
  24: { ornament: { kind: "star" }, joke: ["Why is Christmas Eve a busy night for reindeer?", "They have a sleigh-ful of places to go!"] },
};

// Where each slot hangs on the pine art (281 x 420 image pixels; the hook point). Slots 0-22 are
// spread evenly over the cone and ordered so each new ornament lands in the most open spot; slot 23
// is the treetop, the star's alone (the star is drawn centered on that point).
const ADVENT_SLOTS = [
  [142, 153], [36, 294], [238, 295], [147, 252], [161, 62], [213, 207], [76, 218], [119, 295],
  [186, 134], [101, 131], [115, 68], [148, 106], [232, 250], [115, 196], [47, 249], [189, 250],
  [105, 251], [155, 208], [184, 177], [78, 295], [80, 175], [159, 295], [199, 295],
  [139, 22], // slot 23: the treetop, for the Dec 24 star alone (its center)
];
const ADVENT_ORN_SCALE = 1.18; // image px per ornament unit (~25px tall on a 300px tree)
const ADVENT_STAR_SCALE = 1.75;
const ADVENT_SLOT_SCALE = (slot) => (slot === SANTA_ADVENT_STAR_SLOT ? ADVENT_STAR_SCALE : ADVENT_ORN_SCALE);

// ------------------------------------------------------------- ornament art
// Each ordinary ornament hangs from (0,0) and is about 24 wide by 28 tall in its own units, with
// a cap or hook at the top, bold body, dark rim and a white highlight so it reads at ~25px.
// Soft shading: every body is painted in its color, then a dark rim and a white shine on top.
function adventDefs(p) {
  return `<defs>
    <radialGradient id="${p}sh" cx=".32" cy=".28" r=".72"><stop offset="0" stop-color="#fff" stop-opacity=".9"/>
      <stop offset=".32" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="${p}dk" cx=".42" cy=".36" r=".78"><stop offset=".5" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient>
    <linearGradient id="${p}gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/>
      <stop offset=".45" stop-color="#e8b923"/><stop offset="1" stop-color="#93650f"/></linearGradient>
    <linearGradient id="${p}sv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/>
      <stop offset=".5" stop-color="#cfe3f2"/><stop offset="1" stop-color="#7b97b0"/></linearGradient>
    <radialGradient id="${p}gl"><stop offset="0" stop-color="#fff6c2" stop-opacity=".95"/>
      <stop offset=".5" stop-color="#ffd84a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>
  </defs>`;
}

const ADVENT_ORNAMENTS = (() => {
  // Paint a shape (a function of its fill) in color, then shade and shine it.
  const soft = (shape, color, p) => shape(color) + shape(`url(#${p}dk)`) + shape(`url(#${p}sh)`);
  const cap = (p) => `<path d="M0 .6 C-2.6 -3.8 2.6 -3.8 0 .6" fill="none" stroke="#a37d22" stroke-width="1"/>` +
    `<rect x="-3.2" y="0" width="6.4" height="3.8" rx="1.1" fill="url(#${p}gd)" stroke="#8a6414" stroke-width=".5"/>`;
  const loop = (y = 4) => `<path d="M0 ${y} L0 0 M0 0 C-2.4 -3.6 2.4 -3.6 0 0" fill="none" stroke="#b8932f" stroke-width="1"/>`;
  const star5 = (cx, cy, R, r) => {
    let d = "";
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r : R;
      d += `${i ? "L" : "M"}${(cx + Math.cos(a) * rad).toFixed(2)} ${(cy + Math.sin(a) * rad).toFixed(2)} `;
    }
    return d + "Z";
  };
  const ballDeco = {
    band: (p) => `<path d="M-10.2 11.6 Q0 15.2 10.2 11.6 L10.4 15.6 Q0 19.4 -10.4 15.6Z" fill="url(#${p}gd)" opacity=".95"/>`,
    dots: () => [[-5, 9], [3, 8], [6, 16], [-2, 15], [-6, 20], [2, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#fff" opacity=".92"/>`).join(""),
    zig: () => `<path d="M-10 14 L-6.5 11 L-3 14 L.5 11 L4 14 L7.5 11 L10.4 14" fill="none" stroke="#c1121f" stroke-width="1.8" stroke-linejoin="round"/>`,
    flake: () => {
      let d = "";
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3, c = Math.cos(a), sn = Math.sin(a);
        const x = (r) => (c * r).toFixed(2), y = (r) => (14.5 + sn * r).toFixed(2);
        d += `M0 14.5 L${x(6.6)} ${y(6.6)} `;
        const bx = c * 4, by = 14.5 + sn * 4, q = a + Math.PI / 2;
        d += `M${(bx + Math.cos(a + 0.9) * 2.2).toFixed(2)} ${(by + Math.sin(a + 0.9) * 2.2).toFixed(2)} L${bx.toFixed(2)} ${by.toFixed(2)} L${(bx + Math.cos(a - 0.9) * 2.2).toFixed(2)} ${(by + Math.sin(a - 0.9) * 2.2).toFixed(2)} `;
        void q;
      }
      return `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>`;
    },
  };
  return {
    ball: (o, p) => {
      const c = (f) => `<circle cx="0" cy="14.5" r="10.5" fill="${f}"/>`;
      return cap(p) + c(o.color) + (ballDeco[o.deco] ? ballDeco[o.deco](p) : "") + c(`url(#${p}dk)`) + c(`url(#${p}sh)`);
    },
    drop: (o, p) => cap(p) + soft((f) => `<path d="M0 3.6 C6.5 8.5 10.5 15 8.6 21 C7 26.5 -7 26.5 -8.6 21 C-10.5 15 -6.5 8.5 0 3.6Z" fill="${f}"/>`, o.color, p) +
      `<path d="M-6 16 Q0 19 6 16" fill="none" stroke="url(#${p}gd)" stroke-width="1.4"/><circle cx="0" cy="27" r="1.6" fill="url(#${p}gd)"/>`,
    tree: (o, p) => loop(3.2) +
      `<rect x="-2.2" y="23.5" width="4.4" height="4.4" rx=".8" fill="#7a4a24"/>` +
      soft((f) => `<path d="M0 3.2 L-6.4 11 L-3.6 11 L-9 18 L-5.4 18 L-11 25 L11 25 L5.4 18 L9 18 L3.6 11 L6.4 11Z" fill="${f}" stroke-linejoin="round"/>`, "#16a34a", p) +
      `<path d="M-5.6 12.6 Q0 15 5.8 12.4 M-8.4 19.8 Q0 22.6 8.6 19.6" fill="none" stroke="url(#${p}gd)" stroke-width="1.3"/>` +
      `<circle cx="0" cy="3.4" r="2.2" fill="url(#${p}gd)"/>` +
      [[-3.2, 15.6, "#d62828"], [3.6, 16.4, "#2563eb"], [-5.4, 22.6, "#e8b923"], [1, 23, "#d62828"], [6.4, 22.2, "#f5f5f5"], [0.6, 9.4, "#f5f5f5"]]
        .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="1.35" fill="${c}"/>`).join(""),
    bell: (o, p) => cap(p) + soft((f) => `<path d="M0 4 C-5.4 4 -6.8 9 -7.2 15 C-7.6 19 -10.4 20.4 -10.4 22.6 L10.4 22.6 C10.4 20.4 7.6 19 7.2 15 C6.8 9 5.4 4 0 4Z" fill="${f}"/>`, o.color, p) +
      `<circle cx="0" cy="24.4" r="2.3" fill="url(#${p}gd)"/>` +
      `<path d="M0 6 C-6 1 -8 8 -1 7 M0 6 C6 1 8 8 1 7" fill="${o.bow}" stroke="${o.bow}" stroke-width="1.6"/><circle cx="0" cy="6.4" r="1.5" fill="${o.bow}"/>`,
    snowflake: (o) => {
      let arms = "";
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
        const pt = (r, da = 0) => `${(Math.cos(a + da) * r).toFixed(2)} ${(14 + Math.sin(a + da) * r + 0).toFixed(2)}`;
        arms += `<path d="M0 14 L${(c * 11).toFixed(2)} ${(14 + s * 11).toFixed(2)} M${pt(6.2)} L${pt(9, 0.42)} M${pt(6.2)} L${pt(9, -0.42)}"/>`;
      }
      return loop(3.5) + `<g stroke="#123e73" stroke-width="3.9" stroke-linecap="round" fill="none" opacity=".55">${arms}</g>` +
        `<g stroke="${o.color}" stroke-width="2.8" stroke-linecap="round" fill="none">${arms}</g>` +
        `<g stroke="#ffffff" stroke-width="1" stroke-linecap="round" fill="none" opacity=".9">${arms}</g><circle cx="0" cy="14" r="2.6" fill="#fff" stroke="${o.color}" stroke-width="1"/>`;
    },
    cane: (o, p) => loop(4) + `<path d="M3 27 L3 10 A5.5 5.5 0 0 0 -8 10" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/>` +
      `<path d="M3 27 L3 10 A5.5 5.5 0 0 0 -8 10" fill="none" stroke="#d62828" stroke-width="4.6" stroke-dasharray="2.6 2.6" stroke-linecap="butt"/>` +
      `<path d="M2 26 L2 10 A4.4 4.4 0 0 0 -5 7" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/>` +
      `<path d="M4.6 27 L4.6 10" stroke="#000" stroke-width="1.2" opacity=".18"/>`,
    gingerbread: (o, p) => loop(3.4) + soft((f) => `<path d="M0 3.4 a4.6 4.6 0 1 1 -.01 0 Z M-3.6 11.5 L-9.5 13 a2 2 0 0 0 .6 3.8 L-4 16 L-6.5 25 a2.2 2.2 0 0 0 4 1.4 L0 21 L2.5 26.4 a2.2 2.2 0 0 0 4 -1.4 L4 16 L8.9 16.8 a2 2 0 0 0 .6 -3.8 L3.6 11.5Z" fill="${f}"/>`, "#b8723a", p) +
      `<circle cx="-1.7" cy="7.2" r=".8" fill="#3b1d0b"/><circle cx="1.7" cy="7.2" r=".8" fill="#3b1d0b"/><path d="M-1.8 9.4 Q0 10.8 1.8 9.4" fill="none" stroke="#fff" stroke-width=".8"/>` +
      `<circle cx="0" cy="14.5" r="1.1" fill="#d62828"/><circle cx="0" cy="18" r="1.1" fill="#1f8a4c"/>` +
      `<path d="M-8.4 14 L-6.6 15 M8.4 14 L6.6 15 M-5.2 23 L-3.6 23.6 M5.2 23 L3.6 23.6" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>`,
    stocking: (o, p) => loop(3) + soft((f) => `<path d="M-5.5 6 L5.5 6 L5.5 16 L9.5 19.6 C12 22 10.6 27 5.6 27 L-.5 27 C-5 27 -6.6 22.6 -5.5 19Z" fill="${f}"/>`, "#c1121f", p) +
      `<rect x="-6.8" y="2.8" width="13.6" height="5.6" rx="2.6" fill="#ffffff"/><rect x="-6.8" y="6" width="13.6" height="2.4" rx="1.2" fill="#dbe4ee"/>` +
      `<path d="M5 26.2 C8.5 26.2 10.4 24 9.6 21.4" fill="none" stroke="#fff" stroke-width="1.8" opacity=".85"/>`,
    present: (o, p) => loop(4.5) + soft((f) => `<rect x="-9.5" y="8" width="19" height="17" rx="1.6" fill="${f}"/>`, o.color, p) +
      `<rect x="-1.7" y="8" width="3.4" height="17" fill="${o.ribbon}"/><rect x="-9.5" y="14.8" width="19" height="3.4" fill="${o.ribbon}"/>` +
      `<path d="M0 8 C-7 1 -9 9 -1 8 M0 8 C7 1 9 9 1 8" fill="${o.ribbon}" stroke="${o.ribbon}" stroke-width="1.4"/><circle cx="0" cy="7.8" r="1.6" fill="${o.ribbon}"/>`,
    pinecone: (o, p) => {
      let scales = "";
      for (let row = 0; row < 6; row++) for (let i = -1; i <= 1; i++) {
        const w = 8.5 - Math.abs(row - 2.2) * 1.4;
        scales += `<path d="M${(i * w * 0.55).toFixed(2)} ${(9 + row * 3.1).toFixed(2)} q${(-w * 0.36).toFixed(2)} 3.6 0 4.6 q${(w * 0.36).toFixed(2)} -1 0 -4.6Z"/>`;
      }
      return loop(5) + soft((f) => `<ellipse cx="0" cy="17" rx="7.6" ry="11" fill="${f}"/>`, "#7a4a24", p) +
        `<g fill="#a86a35" stroke="#4a2a12" stroke-width=".5">${scales}</g>` +
        `<path d="M-1 5 C-7 2 -9 6 -6 7 M1 5 C7 2 9 6 6 7" fill="#1f8a4c" stroke="#14532d" stroke-width=".6"/><circle cx="0" cy="5.4" r="1.7" fill="#d62828"/>`;
    },
    icicle: (o, p) => cap(p) + `<path d="M-5 3.8 L5 3.8 L3.4 12 L1.8 21.5 L0 29.6 L-1.8 21.5 L-3.4 12Z" fill="url(#${p}sv)" stroke="#9fb8cc" stroke-width=".6"/>` +
      `<path d="M-2.6 5 L-1 20" stroke="#fff" stroke-width="1.1" opacity=".9"/><path d="M5 9 l1 1.6 1.6 1 -1.6 1 -1 1.6 -1 -1.6 -1.6 -1 1.6 -1Z" fill="#fff"/>`,
    heart: (o, p) => loop(6) + soft((f) => `<path d="M0 26 C-14 17 -12 5.4 -5.4 5.6 C-2.6 5.6 -.8 7.6 0 9.4 C.8 7.6 2.6 5.6 5.4 5.6 C12 5.4 14 17 0 26Z" fill="${f}"/>`, o.color, p) +
      `<path d="M-6 13 Q0 16 6 13" fill="none" stroke="url(#${p}gd)" stroke-width="1.3"/>`,
    mitten: (o, p) => loop(3) + soft((f) => `<path d="M-6 9 L-6 20 C-6 25.6 7 26.4 7.4 20 L7.6 16.4 C12.4 15.6 13 9 9.2 8.4 C7 8.2 6 10 5.8 12.4 L5.6 9Z" fill="${f}"/>`, o.color, p) +
      `<rect x="-7" y="3" width="13.6" height="6.4" rx="2.4" fill="#fff"/><path d="M-3 15 l1.2 2 1.2 -2 M1.4 18 l1.2 2 1.2 -2" fill="none" stroke="#fff" stroke-width="1" opacity=".85"/>`,
    snowman: (o, p) => loop(3) + soft((f) => `<circle cx="0" cy="20" r="7.4" fill="${f}"/>`, "#f8fbff", p) + soft((f) => `<circle cx="0" cy="10.4" r="5.2" fill="${f}"/>`, "#f8fbff", p) +
      `<rect x="-4.2" y="3" width="8.4" height="3.6" rx=".6" fill="#1f2937"/><rect x="-6" y="6" width="12" height="1.6" rx=".8" fill="#1f2937"/>` +
      `<circle cx="-1.8" cy="9.6" r=".8" fill="#1f2937"/><circle cx="1.8" cy="9.6" r=".8" fill="#1f2937"/><path d="M0 11 L3.6 12 L0 12.2Z" fill="#f97316"/>` +
      `<path d="M-5 14.4 Q0 16.6 5 14.4 L5.4 16 Q0 18.4 -5.4 16Z M3 15.4 l1.6 5 l1.6 -.6 -1.2 -4.6" fill="#c1121f"/>` +
      `<circle cx="0" cy="19" r=".9" fill="#1f2937"/><circle cx="0" cy="22.6" r=".9" fill="#1f2937"/>`,
    drum: (o, p) => loop(5) + soft((f) => `<path d="M-10 9 L-10 22 C-10 26 10 26 10 22 L10 9Z" fill="${f}"/>`, "#c1121f", p) +
      `<path d="M-10 10 L-6 22.6 L-2 10 L2 22.6 L6 10 L10 22.6" fill="none" stroke="url(#${p}gd)" stroke-width="1.2"/>` +
      `<ellipse cx="0" cy="9" rx="10" ry="3.6" fill="#fdf6e3" stroke="url(#${p}gd)" stroke-width="1.4"/>` +
      `<path d="M-2 8 L-9 2 M2 8 L9 2.6" stroke="#8b5a2b" stroke-width="1.4" stroke-linecap="round"/><circle cx="-9" cy="2" r="1.4" fill="#f5e6c8"/><circle cx="9" cy="2.6" r="1.4" fill="#f5e6c8"/>`,
    holly: (o, p) => loop(4.5) + `<g transform="translate(0 -2.2) scale(1.2)">` +
      `<g transform="rotate(-38 0 12)">` + soft((f) => `<path d="M0 12 C-3 8 -8 8 -11 10 C-10 12 -12 14 -10 16 C-11 18 -8 20 -6 19 C-4 21 -1 18 0 12Z" fill="${f}"/>`, "#1f8a4c", p) + `</g>` +
      `<g transform="rotate(38 0 12)">` + soft((f) => `<path d="M0 12 C3 8 8 8 11 10 C10 12 12 14 10 16 C11 18 8 20 6 19 C4 21 1 18 0 12Z" fill="${f}"/>`, "#15803d", p) + `</g>` +
      `<path d="M-5.6 17 L-1.4 13.4 M5.6 17 L1.4 13.4" stroke="#0b4f2a" stroke-width=".7" stroke-linecap="round"/>` +
      soft((f) => `<circle cx="-2.6" cy="11.6" r="2.9" fill="${f}"/><circle cx="2.6" cy="11.6" r="2.9" fill="${f}"/><circle cx="0" cy="8.4" r="2.9" fill="${f}"/>`, "#d62828", p) + `</g>`,
    // A round peppermint: red and white pinwheel, a cap on top.
    candy: (o, p) => {
      let wedges = "";
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4, a1 = a0 + Math.PI / 8, r = 11.6;
        const pt = (a, rr) => `${(Math.cos(a) * rr).toFixed(2)} ${(15.4 + Math.sin(a) * rr).toFixed(2)}`;
        wedges += `M0 15.4 Q${pt(a0 + 0.35, r * 0.62)} ${pt(a0, r)} A${r} ${r} 0 0 1 ${pt(a1, r)} Q${pt(a1 + 0.35, r * 0.62)} 0 15.4Z `;
      }
      return cap(p) + `<circle cx="0" cy="15.4" r="11.6" fill="#fff"/><path d="${wedges}" fill="#e11d2e"/>` +
        `<circle cx="0" cy="15.4" r="11.6" fill="url(#${p}dk)"/><circle cx="0" cy="15.4" r="11.6" fill="url(#${p}sh)"/>` +
        `<circle cx="0" cy="15.4" r="11.6" fill="none" stroke="#9f1239" stroke-width=".7" opacity=".6"/><circle cx="0" cy="15.4" r="2.2" fill="#fff"/>`;
    },
    // The Dec 24 star: the only star, and it only ever sits on top of the tree. Drawn centered on
    // (0,0), bright gold with a soft glow and twinkling glints (animated in CSS; still under reduced motion).
    star: (o, p) => `<g class="adv-glow"><circle cx="0" cy="0" r="24" fill="url(#${p}gl)"/></g>` +
      `<path d="${star5(0, 0, 14.5, 6.2)}" fill="url(#${p}gd)" stroke="#8a5a0c" stroke-width="1.1" stroke-linejoin="round"/>` +
      `<path d="${star5(0, 0, 14.5, 6.2)}" fill="url(#${p}sh)"/>` +
      `<path d="${star5(0, -.4, 7.4, 3.2)}" fill="#fff9d9" opacity=".85"/>` +
      `<g class="adv-glint g1"><path d="M10 -13 l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1Z" fill="#fff"/></g>` +
      `<g class="adv-glint g2"><path d="M-13 4 l.8 2.4 2.4 .8 -2.4 .8 -.8 2.4 -.8 -2.4 -2.4 -.8 2.4 -.8Z" fill="#fff"/></g>` +
      `<g class="adv-glint g3"><path d="M7 11 l.7 2 2 .7 -2 .7 -.7 2 -.7 -2 -2 -.7 2 -.7Z" fill="#fff8c8"/></g>`,
  };
})();

function adventOrnament(day, p) {
  const o = ADVENT_ITEMS[day]?.ornament || { kind: "ball", color: "#d62828", deco: "band" };
  return (ADVENT_ORNAMENTS[o.kind] || ADVENT_ORNAMENTS.ball)(o, p);
}

// Names for each day's ornament (the joke card and the review sheet use them).
const ADVENT_NAMES = {
  1: "Red banded ball", 2: "Blue snowflake", 3: "Candy cane", 4: "Gold bell", 5: "Gingerbread man",
  6: "Green polka-dot ball", 7: "Stocking", 8: "Blue gift box", 9: "Pinecone", 10: "Icicle",
  11: "Little tree", 12: "Purple teardrop", 13: "Red heart", 14: "Green mitten", 15: "Gold zigzag ball",
  16: "Snowman", 17: "Drum", 18: "Silver bell", 19: "Holly", 20: "Blue snowflake ball",
  21: "Gold teardrop", 22: "Red gift box", 23: "Peppermint candy", 24: "Christmas Eve star",
};

// ------------------------------------------------------------------ presents
// Each present under the tree is its own little SVG button: a wrapped box with a lid and (when
// nothing sits on it) a bow, and a tag on its face with its day ("Dec 3"). The newest present's
// tag also carries the countdown to Christmas. Wrap colour and size vary a little by day.
const ADVENT_WRAPS = [
  ["#c1121f", "#f5c842"], ["#17703f", "#f5c842"], ["#1d4ed8", "#f1f5f9"], ["#7c3aed", "#f5c842"],
  ["#9f1239", "#f5c842"], ["#0f766e", "#fde68a"], ["#be185d", "#f8fafc"], ["#15803d", "#c1121f"],
];
let adventSeq = 0;
function adventPresentSVG(day, { w = 54, bh = 32, bow = true, countdown = "" } = {}) {
  const p = `ap${++adventSeq}`;
  const [box, ribbon] = day === SANTA_ADVENT_STAR_DAY ? ["#e8b923", "#c1121f"] : ADVENT_WRAPS[(day * 5) % ADVENT_WRAPS.length];
  const lh = Math.round(bh * 0.34 + 3), bowH = bow ? Math.round(10 + w * 0.08) : 2;
  const pad = 5, W = w + pad * 2, H = bowH + lh + bh + 4;
  const bx = pad, lidY = bowH, bodyY = bowH + lh - 2, cx = bx + w / 2, rw = Math.max(5, Math.round(w * 0.13));
  const shade = (shape, c) => shape(c) + shape(`url(#${p}dk)`) + shape(`url(#${p}sh)`).replace(/^<(\w+) /, '<$1 opacity=".45" ');
  // The tag: a little label stuck on the face. Text is fitted to the tag so it never spills.
  const lines = countdown ? [`Dec ${day}`, countdown] : [`Dec ${day}`];
  const fs = countdown ? [12, 10] : [10.5];
  const tw = Math.min(w - 6, Math.max(30, Math.round(Math.max(...lines.map((t, i) => t.length * fs[i] * 0.58)) + 10)));
  const th = countdown ? 29 : 15;
  const tx = cx - tw / 2, ty = Math.min(bodyY + bh - th - 3, bodyY + Math.max(4, (bh - th) / 2 + 2));
  const text = lines.map((t, i) => {
    const est = t.length * fs[i] * 0.58, room = tw - 6;
    const fit = est > room ? ` textLength="${room}" lengthAdjust="spacingAndGlyphs"` : "";
    const y = countdown ? ty + (i ? 25 : 12) : ty + 11.3;
    return `<text x="${cx}" y="${y}" text-anchor="middle"${fit} font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-weight="800" font-size="${fs[i]}" fill="${i ? "#17703f" : "#b91c1c"}">${t}</text>`;
  }).join("");
  const svg = `<svg class="advent-box" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" overflow="visible">
    ${adventDefs(p)}
    <ellipse cx="${cx}" cy="${H - 2}" rx="${w / 2 + 3}" ry="2.6" fill="rgba(20,30,50,.24)"/>
    <g class="body">
      ${shade((f) => `<rect x="${bx}" y="${bodyY}" width="${w}" height="${bh}" rx="2.4" fill="${f}"/>`, box)}
      <rect x="${cx - rw / 2}" y="${bodyY}" width="${rw}" height="${bh}" fill="${ribbon}"/>
      <rect x="${bx}" y="${bodyY}" width="${w}" height="3" fill="#000" opacity=".16"/>
    </g>
    <g class="tag">
      <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="3" fill="#fffaf0" stroke="#a37d22" stroke-width="1"/>
      ${text}
    </g>
    <g class="lid">
      ${shade((f) => `<rect x="${bx - 2.5}" y="${lidY}" width="${w + 5}" height="${lh}" rx="2.4" fill="${f}"/>`, box)}
      <rect x="${cx - rw / 2}" y="${lidY}" width="${rw}" height="${lh}" fill="${ribbon}"/>
      ${bow ? `<path d="M${cx} ${lidY + 1} C${cx - 4} ${lidY - bowH * 0.8} ${cx - bowH * 1.5} ${lidY - bowH * 0.9} ${cx - bowH * 1.1} ${lidY - 1} C${cx - bowH * 0.9} ${lidY + 2} ${cx - 4} ${lidY + 2} ${cx} ${lidY + 1}Z
               M${cx} ${lidY + 1} C${cx + 4} ${lidY - bowH * 0.8} ${cx + bowH * 1.5} ${lidY - bowH * 0.9} ${cx + bowH * 1.1} ${lidY - 1} C${cx + bowH * 0.9} ${lidY + 2} ${cx + 4} ${lidY + 2} ${cx} ${lidY + 1}Z"
               fill="${ribbon}" stroke="rgba(0,0,0,.28)" stroke-width=".8"/>
             <circle cx="${cx}" cy="${lidY + 0.5}" r="${(bowH * 0.28).toFixed(1)}" fill="${ribbon}" stroke="rgba(0,0,0,.3)" stroke-width=".7"/>` : ""}
    </g>
  </svg>`;
  return { svg, width: W, height: H, boxCx: cx, lidTop: lidY, bodyTop: bodyY };
}

// Where presents sit under the advent tree, in tree units (a 300px-tall tree is 200 units wide;
// x from the tree's left edge, y up from the ground). Spot 0 is the newest, front and center;
// 3 and 4 rest on top of 1 and 2. Everything stays inside the tree's footprint.
const ADVENT_PILE = [
  { cx: 100, w: 84, bh: 42, z: 4 },
  { cx: 38, w: 54, bh: 31, z: 2 },
  { cx: 162, w: 52, bh: 30, z: 2 },
  { cx: 36, w: 42, bh: 24, z: 3, on: 1 },
  { cx: 164, w: 40, bh: 23, z: 3, on: 2 },
];

// ------------------------------------------------------------------ tree lights
// The advent tree's own string of lights: switched on when the star is placed. Swags wrap the
// cone from the bottom up; bulbs sit along them, kept clear of every ornament slot. Computed once.
const ADVENT_LIGHTS = (() => {
  // Half-width of the cone's branches (image px) at height y, a little inside the needle tips.
  const half = (y) => Math.max(0, Math.min(124, 8 + (y - 40) * 0.36));
  const cxAt = 140;
  // Keep-clear zones: a disc around each ornament's body (and a larger one around the star).
  const zones = ADVENT_SLOTS.map(([x, y], i) => (i === SANTA_ADVENT_STAR_SLOT
    ? [x, y, 30]
    : [x, y + 12.5 * ADVENT_ORN_SCALE, 14 * ADVENT_ORN_SCALE + 4]));
  const clear = (x, y) => zones.every(([zx, zy, r]) => Math.hypot(x - zx, y - zy) > r) &&
    ADVENT_SLOTS.every(([zx, zy], i) => i === SANTA_ADVENT_STAR_SLOT || Math.abs(x - zx) > 4 || y < zy - 8 || y > zy + 2); // the hook
  const colors = ["#ff3b3b", "#ffd23f", "#3b82f6", "#22c55e", "#ff7ad9", "#fb923c"];
  const swags = [];
  // From the bottom (y 352) up to just under the star, alternating direction, gently rising.
  const levels = [356, 330, 304, 278, 252, 226, 200, 174, 148, 122, 98, 76, 58];
  let wire = "";
  const bulbs = [];
  levels.forEach((y0, i) => {
    const y1 = levels[i + 1] ?? y0 - 26;
    const ltr = i % 2 === 0;
    const xa = cxAt + (ltr ? -1 : 1) * half(y0), xb = cxAt + (ltr ? 1 : -1) * half(y1);
    const sag = 10;
    const ctl = [(xa + xb) / 2, (y0 + y1) / 2 + sag];
    swags.push(`M${xa.toFixed(1)} ${y0} Q${ctl[0].toFixed(1)} ${ctl[1].toFixed(1)} ${xb.toFixed(1)} ${y1}`);
    const len = Math.hypot(xb - xa, y1 - y0);
    const n = Math.max(3, Math.round(len / 9.5));
    for (let k = 1; k < n; k++) {
      const t = k / n, u = 1 - t;
      const x = u * u * xa + 2 * u * t * ctl[0] + t * t * xb;
      const y = u * u * y0 + 2 * u * t * ctl[1] + t * t * y1;
      if (clear(x, y)) bulbs.push({ x: +x.toFixed(1), y: +y.toFixed(1) });
    }
  });
  wire = swags.join(" ");
  // Cascade order: along the string from the bottom up.
  bulbs.forEach((b, i) => { b.i = i; b.c = colors[i % colors.length]; });
  return { wire, bulbs };
})();

function adventLightsSVG(cascade) {
  const n = ADVENT_LIGHTS.bulbs.length || 1;
  const bulbs = ADVENT_LIGHTS.bulbs.map((b) => {
    const on = cascade ? (b.i / n) * 1.3 : 0; // whole string lit in ~1.3s, bottom to top
    const tw = on + 0.4 + ((b.i * 0.37) % 2.4);
    const anim = cascade
      ? `animation: advLightOn .32s ease-out ${on.toFixed(2)}s both, advTwinkle 2.6s ease-in-out ${tw.toFixed(2)}s infinite;`
      : `animation: advTwinkle 2.6s ease-in-out ${((b.i * 0.37) % 2.4).toFixed(2)}s infinite;`;
    return `<g class="adv-bulb" style="${anim}"><circle cx="${b.x}" cy="${b.y + 1.6}" r="6.2" fill="${b.c}" opacity=".32"/>` +
      `<rect x="${b.x - 1.4}" y="${b.y - 2.6}" width="2.8" height="2.2" rx=".5" fill="#2f3b2f"/>` +
      `<ellipse cx="${b.x}" cy="${b.y + 1.6}" rx="2.7" ry="3.5" fill="${b.c}"/>` +
      `<ellipse cx="${b.x - 0.7}" cy="${b.y + 0.7}" rx=".8" ry="1.1" fill="#fff" opacity=".8"/></g>`;
  }).join("");
  return `<path d="${ADVENT_LIGHTS.wire}" fill="none" stroke="#1f3a24" stroke-width="1.1" opacity=".75"/>${bulbs}`;
}

// ------------------------------------------------------------------ the reveal
// Pluggable: opens the day's item out of an open box. Today: the joke card and the
// ornament to hang. Returns a promise that settles when the reveal is done.
function adventReveal(day, ctx) {
  const item = ADVENT_ITEMS[day] || ADVENT_ITEMS[((day - 1) % SANTA_ADVENT_DAYS) + 1];
  return Advent.revealOrnamentAndJoke(day, item, ctx);
}

// ------------------------------------------------------------------- module
const Advent = (() => {
  let raw = null; // chrome.storage.local santaAdvent, as last read
  let installedAt = 0; // chrome.storage.local santaInstalledAt
  let fakeNow = 0; // Try-it: a previewed date (tests, screenshots)
  let next = null; // approval from the worker: { day, deliver } or { day: 25, wave }
  let forced = null; // Try-it: { day, deliver, preview } or { wave }
  let hold = 0; // today's present is on its way with Santa: not under the tree yet
  let preview = 0; // Try-it present (not in storage), shown with the pile
  let flying = 0; // day whose ornament is on its way to the tree (not drawn there yet)
  let cascadeNext = false; // light the tree's string with the cascade on the next paint
  let opening = null; // the present being opened
  let treeWrap = null;
  let treeSvg = null, lightsSvg = null;
  let reveal = null; // AbortController for a running reveal
  let resizeT = null;
  const pile = new Map(); // day -> { node, day, art, k }
  let more = null; // the "+N" bow tag
  const revealNodes = new Set(); // the waiting ornament and the joke card, while they are up

  const now = () => new Date(fakeNow || Date.now());
  const state = () => santaAdventState(raw, now());
  const on = () => Boolean(settings.santaActs?.advent);
  const hungCount = () => Object.keys(state()?.hung || {}).length;
  const starHung = () => state()?.hung?.[SANTA_ADVENT_STAR_DAY] != null && flying !== SANTA_ADVENT_STAR_DAY;

  // The presents waiting under the tree, oldest first.
  function pileDays() {
    if (!on()) return [];
    const days = santaAdventPile(raw, now(), installedAt).filter((d) => d !== hold);
    if (preview && !days.includes(preview)) days.push(preview);
    return days.sort((a, b) => a - b);
  }

  function wantsTree() {
    if (!on() || !santaAdventSeason(now())) return false;
    return Boolean(santaAdventDay(now())) || santaAdventChristmas(now()) || hungCount() > 0 || pileDays().length > 0;
  }
  // Ask the worker for a delivery (a new day's present, or the Christmas wave) on the next appearance?
  function wantsPresent() {
    if (!on() || opening) return false;
    const s = state(), d = now();
    if (!s) return false;
    if (santaAdventChristmas(d)) return !s.waved;
    const day = santaAdventDay(d);
    return Boolean(day) && !s.opened[day] && !s.shown[day];
  }

  // ------- the tree: its string of lights (once the star is up) and the hung ornaments,
  // drawn inside the tree so they fade with it on hover. Lights are behind the ornaments.
  function mountTree(wrap) {
    treeWrap = wrap;
    const svgNode = (cls) => {
      const n = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      n.setAttribute("class", cls);
      n.setAttribute("viewBox", "0 0 281 420");
      n.setAttribute("overflow", "visible");
      n.setAttribute("aria-hidden", "true");
      wrap.appendChild(n);
      return n;
    };
    lightsSvg = svgNode("advent-lights");
    treeSvg = svgNode("advent-orns");
    paintTree();
    renderPile();
  }
  let lightsOn = false;
  function paintTree() {
    if (!treeWrap?.isConnected || !treeSvg) return;
    const hung = Object.entries(state()?.hung || {})
      .map(([d, s]) => [Number(d), Number(s)])
      .filter(([d, s]) => d !== flying && ADVENT_SLOTS[s] && (s === SANTA_ADVENT_STAR_SLOT) === (d === SANTA_ADVENT_STAR_DAY))
      .sort((a, b) => ADVENT_SLOTS[a[1]][1] - ADVENT_SLOTS[b[1]][1]);
    treeSvg.innerHTML = adventDefs("at") + hung.map(([d, s]) => {
      const [x, y] = ADVENT_SLOTS[s];
      const star = s === SANTA_ADVENT_STAR_SLOT;
      return `<g class="${star ? "adv-star" : "adv-o"}" transform="translate(${x} ${y}) scale(${ADVENT_SLOT_SCALE(s)})">${adventOrnament(d, "at")}</g>`;
    }).join("");
    const want = starHung();
    if (want && (!lightsOn || cascadeNext)) {
      lightsSvg.innerHTML = adventLightsSVG(cascadeNext);
      cascadeNext = false;
    } else if (!want) lightsSvg.innerHTML = "";
    lightsOn = want;
  }
  // Screen point (and px per ornament unit) of a slot on the tree, or null with no tree.
  function slotPoint(slot) {
    if (!treeWrap?.isConnected || !ADVENT_SLOTS[slot]) return null;
    const r = treeWrap.getBoundingClientRect();
    if (!r.height) return null;
    const k = r.height / 420;
    return { x: r.left + ADVENT_SLOTS[slot][0] * k, y: r.top + ADVENT_SLOTS[slot][1] * k, unit: k * ADVENT_SLOT_SCALE(slot) };
  }

  // ------- where the tree stands (unscaled by hover): matches .advent-tree in stage.js
  function treeBox() {
    const th = Math.min(300, window.innerHeight * 0.42);
    const tw = th * (281 / 420);
    const vw = document.documentElement.clientWidth || window.innerWidth;
    return { left: vw - 4 - tw, width: tw, height: th, k: th / 300 };
  }

  // ------- the pile: every unopened present, newest front and center, capped with a "+N" bow tag
  function renderPile(dropDay = 0) {
    const days = treeWrap?.isConnected ? pileDays() : [];
    for (const [d, p] of pile) if (!days.includes(d) && p !== opening) { p.node.remove(); pile.delete(d); }
    if (opening) return; // re-laid out when the present being opened is gone
    for (const p of pile.values()) p.node.remove();
    pile.clear();
    more?.remove();
    more = null;
    if (!days.length) return;
    const shown = days.slice(-ADVENT_PILE.length).reverse(); // newest first
    const hidden = days.length - shown.length;
    const today = santaAdventDay(now()) || SANTA_ADVENT_DAYS;
    const occupied = new Set(shown.map((_, i) => i));
    shown.forEach((day, i) => {
      const spot = ADVENT_PILE[i];
      const vary = ((day * 7) % 5) - 2; // a little size variety, by day
      const opts = {
        w: spot.w + vary * 2, bh: spot.bh + vary,
        bow: !ADVENT_PILE.some((s, j) => s.on === i && occupied.has(j)),
        countdown: i === 0 ? santaAdventTag(Math.min(today, SANTA_ADVENT_DAYS)) : "",
      };
      placePresent(day, spot, opts, day === dropDay);
    });
    if (hidden > 0) {
      more = el("div", { className: "advent-more", title: `${hidden} more present${hidden > 1 ? "s" : ""} under the tree` });
      more.innerHTML = `<svg width="29" height="20" viewBox="0 0 34 24"><path d="M17 12 C11 1 2 2 4 10 C5 14 12 14 17 12Z M17 12 C23 1 32 2 30 10 C29 14 22 14 17 12Z" fill="#c1121f" stroke="#7f1d1d" stroke-width=".8"/>` +
        `<path d="M15 13 L10 23 L13.5 21 L15 24Z M19 13 L24 23 L20.5 21 L19 24Z" fill="#a50e1a"/><circle cx="17" cy="11.5" r="7" fill="#fffaf0" stroke="#a37d22" stroke-width="1.1"/>` +
        `<text x="17" y="15" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="9.5" fill="#b91c1c">+${hidden}</text></svg>`;
      positionAll();
    }
  }

  function placePresent(day, spot, opts, drop) {
    const art = adventPresentSVG(day, opts);
    const node = el("div", { className: "advent-present" });
    node.innerHTML = art.svg;
    node.style.zIndex = String(spot.z);
    const svg = node.firstElementChild;
    if (!svg) { node.remove(); return null; } // no SVG parser (a bare test DOM)
    svg.setAttribute("tabindex", "0");
    svg.setAttribute("role", "button");
    const label = day === SANTA_ADVENT_STAR_DAY ? `Open the Dec ${day} present (the star)` : `Open the Dec ${day} present`;
    svg.setAttribute("aria-label", opts.countdown ? `${label}, ${opts.countdown}` : label);
    const tip = document.createElementNS("http://www.w3.org/2000/svg", "title");
    tip.textContent = `Open your Dec ${day} present!`;
    svg.prepend(tip);
    const p = { node, day, art, spot, k: 1 };
    pile.set(day, p);
    const open = (e) => {
      e?.stopPropagation?.();
      e?.preventDefault?.();
      openPresent(day);
    };
    svg.addEventListener("click", open);
    svg.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });
    positionOne(p);
    if (drop) {
      node.animate(
        [{ transform: "translateY(-18px)", opacity: 0 }, { transform: "translateY(0) scale(1.04,.94)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }],
        { duration: 520, easing: "ease-out" }
      );
    }
    return p;
  }
  function spotBottom(i) {
    const s = ADVENT_PILE[i];
    if (s.on == null) return 0;
    const below = [...pile.values()].find((q) => q.spot === ADVENT_PILE[s.on]);
    if (!below) return spotBottom(s.on);
    // Rest on the lower box's lid: its full height minus the ground shadow (and no bow on it).
    return spotBottom(s.on) + below.art.height - below.art.lidTop - 4;
  }
  function positionOne(p) {
    const t = treeBox();
    const k = t.k;
    p.k = k;
    const svg = p.node.firstElementChild;
    svg.setAttribute("width", Math.round(p.art.width * k));
    svg.setAttribute("height", Math.round(p.art.height * k));
    const cx = t.left + p.spot.cx * k;
    p.node.style.left = `${Math.round(cx - p.art.boxCx * k)}px`;
    const ground = 2 + Snow.heightAt(t.left + 100 * k) * 0.3;
    p.node.style.bottom = `${Math.round(ground + spotBottom(ADVENT_PILE.indexOf(p.spot)) * k)}px`;
  }
  function positionAll() {
    for (const p of pile.values()) positionOne(p);
    if (more) {
      const front = [...pile.values()].find((q) => q.spot === ADVENT_PILE[0]);
      const t = treeBox();
      if (front) {
        const r = { left: parseFloat(front.node.style.left), bottom: parseFloat(front.node.style.bottom) };
        // On the newest present's lid, to the right of its bow.
        more.style.left = `${Math.round(r.left + (front.art.boxCx + 9) * front.k)}px`;
        more.style.bottom = `${Math.round(r.bottom + (front.art.height - front.art.lidTop - 7) * front.k)}px`;
      } else {
        more.style.left = `${Math.round(t.left + 90 * t.k)}px`;
        more.style.bottom = "6px";
      }
    }
  }
  function clearPile() {
    for (const p of pile.values()) p.node.remove();
    pile.clear();
    more?.remove();
    more = null;
  }
  // Screen point of the front-center spot (where Santa sets a new present down).
  function frontSpot() {
    const t = treeBox();
    return { cx: t.left + ADVENT_PILE[0].cx * t.k };
  }

  // ------- the act: Santa walks out and sets the present down under the tree
  async function act(signal) {
    const job = forced || next;
    forced = next = null;
    if (!job?.day) { release(); return; }
    if (job.wave) return christmasWave(signal);
    reveal?.abort();
    if (job.preview) preview = 0;
    hold = job.day;
    renderPile();
    const sc = sizeScale();
    const W = window.innerWidth;
    const width = Math.round(120 * sc);
    const { cx } = frontSpot();
    const actor = el("div", { className: "actor", style: `bottom:${4 + Snow.heightAt(cx) * 0.5}px;` });
    addShadow(actor);
    const body = createRiggedSprite(url("images/santa-walk.webp"), width, "rig-walk", "waddle", actor);
    const from = W + 10;
    const stopX = Math.min(W - width * 0.55, cx + 18 * sc); // actor's left edge, present just in front of him
    const stopBells = Sound.walk(signal);
    const ms = (d) => (Math.abs(d) / 85) * 1000;
    let placed = false;
    try {
      const walkIn = actor.animate(
        [{ transform: `translateX(${from}px) scaleX(-1)` }, { transform: `translateX(${stopX}px) scaleX(-1)` }],
        { duration: ms(from - stopX), easing: "ease-out", fill: "forwards" }
      );
      await played(walkIn, signal);
      if (signal.aborted) return;
      body.classList.remove("waddle");
      // He bends to set it down...
      await played(body.animate(
        [{ transform: "none" }, { transform: "translateY(7px) scale(1.02,.94)", offset: 0.5 }, { transform: "none" }],
        { duration: 700, easing: "ease-in-out" }
      ), signal);
      if (signal.aborted) return;
      if (job.preview) preview = job.day;
      hold = 0;
      placed = true;
      renderPile(job.day);
      spawnSpeechBubble(body, job.day === SANTA_ADVENT_STAR_DAY ? "The last one, for the top!" : "A present for you!");
      await sleep(1300, signal);
      if (signal.aborted) return;
      body.classList.add("waddle");
      const walkOut = actor.animate(
        [{ transform: `translateX(${stopX}px)` }, { transform: `translateX(${from}px)` }],
        { duration: ms(from - stopX), easing: "ease-in", fill: "forwards" }
      );
      await played(walkOut, signal);
    } finally {
      stopBells();
      actor.remove();
      // Cut short (tab hidden, page left): the present is under the tree anyway.
      if (!placed) { if (job.preview) preview = job.day; release(); }
    }
  }
  function release() {
    if (!hold) return;
    hold = 0;
    renderPile();
  }

  // Dec 25: no present. Santa comes out once, hops, and wishes a Merry Christmas; the tree shines.
  async function christmasWave(signal) {
    const sc = sizeScale();
    const W = window.innerWidth;
    const width = Math.round(120 * sc);
    const { cx } = frontSpot();
    const actor = el("div", { className: "actor", style: `bottom:${4 + Snow.heightAt(cx) * 0.5}px;` });
    addShadow(actor);
    const body = createRiggedSprite(url("images/santa-walk.webp"), width, "rig-walk", "waddle", actor);
    const from = W + 10;
    const stopX = Math.max(8, Math.min(W - width * 0.55, treeBox().left - width * 0.8)); // beside the tree, so it shows
    const stopBells = Sound.walk(signal);
    const ms = (d) => (Math.abs(d) / 85) * 1000;
    try {
      await played(actor.animate(
        [{ transform: `translateX(${from}px) scaleX(-1)` }, { transform: `translateX(${stopX}px) scaleX(-1)` }],
        { duration: ms(from - stopX), easing: "ease-out", fill: "forwards" }
      ), signal);
      if (signal.aborted) return;
      body.classList.remove("waddle");
      spawnSpeechBubble(body, "Merry Christmas!");
      const r = treeWrap?.getBoundingClientRect();
      if (r?.height) for (let i = 0; i < 12; i++) setTimeout(() => { if (!signal.aborted) sparkle(r.left + rand(0.2, 0.8) * r.width, r.top + rand(0.05, 0.85) * r.height, i % 2 === 0); }, i * 110);
      await played(body.animate(
        [{ transform: "none" }, { transform: "translateY(-14px)", offset: 0.25 }, { transform: "none", offset: 0.5 }, { transform: "translateY(-10px)", offset: 0.75 }, { transform: "none" }],
        { duration: 1300, easing: "ease-in-out" }
      ), signal);
      await sleep(1200, signal);
      if (signal.aborted) return;
      body.classList.add("waddle");
      await played(actor.animate(
        [{ transform: `translateX(${stopX}px)` }, { transform: `translateX(${from}px)` }],
        { duration: ms(from - stopX), easing: "ease-in", fill: "forwards" }
      ), signal);
    } finally {
      stopBells();
      actor.remove();
    }
  }

  // ------- opening: the lid pops, the reveal runs, then the box fades away
  async function openPresent(day) {
    const p = pile.get(day);
    if (!p || opening || reveal) return;
    opening = p;
    const ctl = new AbortController();
    reveal = ctl;
    const svg = p.node.firstElementChild;
    svg.removeAttribute("tabindex");
    svg.style.cursor = "default";
    p.node.style.zIndex = "6";
    // Record it with the worker now, so the ornament is kept even if the page is left mid-reveal.
    const slot = await new Promise((res) => {
      try {
        chrome.runtime.sendMessage({ type: "santa-advent-open", day }, (r) => {
          if (chrome.runtime.lastError || !r?.ok) return res(null);
          res(Number(r.slot));
        });
      } catch { res(null); }
    });
    if (preview === day) preview = 0;
    flying = slot == null ? 0 : day;
    paintTree();
    const lid = svg.querySelector(".lid"), tag = svg.querySelector(".tag");
    lid.style.transformBox = "fill-box";
    lid.style.transformOrigin = "20% 100%";
    lid.animate(
      [{ transform: "none" }, { transform: "translate(-4px,-22px) rotate(-14deg)", offset: 0.45 }, { transform: "translate(-22px,30px) rotate(-38deg)" }],
      { duration: 900, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" }
    );
    tag.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    const r = svg.getBoundingClientRect();
    const k = r.width / p.art.width;
    const boxTop = { x: r.left + p.art.boxCx * k, y: r.top + p.art.bodyTop * k };
    for (let i = 0; i < 8; i++) setTimeout(() => { if (!ctl.signal.aborted) sparkle(boxTop.x + rand(-20, 20) * k, boxTop.y - rand(0, 24) * k, true); }, i * 70);
    const target = slot ?? santaAdventSlot(state()?.hung, day);
    try {
      await adventReveal(day, { signal: ctl.signal, from: boxTop, unit: k, slot: target });
    } catch {}
    if (pile.get(day) === p && !ctl.signal.aborted) {
      await played(p.node.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(6px)" }], { duration: 600, fill: "forwards" }), ctl.signal);
    }
    p.node.remove();
    if (pile.get(day) === p) pile.delete(day);
    if (opening === p) opening = null;
    if (flying === day) { flying = 0; paintTree(); }
    if (reveal === ctl) reveal = null;
    renderPile();
  }

  // The default reveal: the joke on a card from the lid, the ornament rising out of the box.
  // The user clicks (or drags) the ornament and it flies up to its spot on the tree. The star
  // always flies to the treetop, wherever it is dropped.
  async function revealOrnamentAndJoke(day, item, { signal, from, slot }) {
    const sc = sizeScale();
    const star = day === SANTA_ADVENT_STAR_DAY;
    const cleanup = [];
    try {
      // --- the ornament, big, bobbing above the open box
      const big = 2.3 * sc; // px per ornament unit while waiting
      const view = star ? { x: -26, y: -26, w: 52, h: 52 } : { x: -16, y: -8, w: 32, h: 42 };
      const orn = el("div", { className: "advent-orn", title: star ? "Put me on top of the tree!" : "Hang me on the tree!" });
      orn.innerHTML = `<svg width="${view.w * big}" height="${view.h * big}" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" overflow="visible">` +
        `${adventDefs("af")}<g class="advent-bob${star ? " adv-star" : ""}">${adventOrnament(day, "af")}</g></svg>`;
      orn.setAttribute("role", "button");
      orn.setAttribute("aria-label", star ? "Put the star on top of the tree" : "Hang the ornament on the tree");
      orn.tabIndex = 0;
      revealNodes.add(orn);
      cleanup.push(() => { orn.remove(); revealNodes.delete(orn); });
      const hx = -view.x * big, hy = -view.y * big; // hook point inside the element
      orn.style.transformOrigin = `${hx}px ${hy}px`;
      const rest = { x: from.x - hx, y: Math.max(8, from.y - 96 * sc) - hy + (star ? 24 * sc : 0) };
      const rise = orn.animate(
        [{ transform: `translate(${from.x - hx}px,${from.y - hy}px) scale(.35)`, opacity: 0 },
         { transform: `translate(${rest.x}px,${rest.y}px) scale(1)`, opacity: 1 }],
        { duration: 900, easing: "cubic-bezier(.2,1.3,.4,1)", fill: "forwards" }
      );
      // --- the joke card, popping out from the lid to the left of the ornament
      const [setup, punch] = item.joke || ["", ""];
      const card = el("div", { className: "advent-card" });
      card.style.cssText = `width:${Math.round(228 * sc)}px;padding:${Math.round(11 * sc)}px ${Math.round(13 * sc)}px;border-radius:${Math.round(12 * sc)}px;`;
      card.innerHTML = `<div class="ac-day" style="font-size:${(13 * sc).toFixed(1)}px"></div>` +
        `<div class="ac-setup" style="font-size:${(15 * sc).toFixed(1)}px"></div>` +
        `<div class="ac-punch" style="font-size:${(15 * sc).toFixed(1)}px"></div>` +
        `<div class="ac-hint" style="font-size:${(13 * sc).toFixed(1)}px"></div>`;
      card.querySelector(".ac-day").textContent = `Dec ${day} \u00B7 ${ADVENT_NAMES[day] || "Ornament"}`;
      card.querySelector(".ac-setup").textContent = setup;
      card.querySelector(".ac-punch").textContent = punch;
      card.querySelector(".ac-hint").textContent = star ? "Click the star to put it on top of the tree" : "Click the ornament to hang it on the tree";
      revealNodes.add(card);
      cleanup.push(() => { card.remove(); revealNodes.delete(card); });
      const cw = card.offsetWidth || 228 * sc, ch = card.offsetHeight || 150 * sc;
      // Left of the tree, so the spot the ornament flies to stays in view.
      const cardX = Math.max(8, Math.min(treeBox().left - 10 - cw, rest.x + hx - 40 * sc - cw, window.innerWidth - cw - 8));
      const cardY = Math.max(8, from.y - 24 * sc - ch);
      card.style.left = `${Math.round(cardX)}px`;
      card.style.top = `${Math.round(cardY)}px`;
      card.style.transformOrigin = `${Math.round(from.x - cardX)}px ${Math.round(from.y - cardY)}px`;
      card.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1.03)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }],
        { duration: 620, easing: "ease-out", fill: "forwards" });
      const punchEl = card.querySelector(".ac-punch");
      sleep(1500, signal).then(() => { if (!signal.aborted) punchEl.classList.add("shown"); });

      // --- wait for a click, a drag, or (after a while) hang it ourselves
      await played(rise, signal);
      orn.classList.add("waiting");
      const at = { x: rest.x, y: rest.y };
      await new Promise((resolve) => {
        let drag = null;
        const finish = () => { clearTimeout(t); signal.removeEventListener("abort", finish); resolve(); };
        const t = setTimeout(finish, 30000);
        signal.addEventListener("abort", finish, { once: true });
        orn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          rise.cancel();
          orn.style.transform = `translate(${at.x}px,${at.y}px)`;
          drag = { x: e.clientX, y: e.clientY, ox: at.x, oy: at.y, moved: false };
          try { orn.setPointerCapture(e.pointerId); } catch {}
        });
        orn.addEventListener("pointermove", (e) => {
          if (!drag) return;
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (Math.hypot(dx, dy) > 5) drag.moved = true;
          at.x = drag.ox + dx;
          at.y = drag.oy + dy;
          orn.style.transform = `translate(${at.x}px,${at.y}px)`;
        });
        const up = (e) => { if (!drag) return; e.stopPropagation(); drag = null; finish(); };
        orn.addEventListener("pointerup", up);
        orn.addEventListener("pointercancel", up);
        orn.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); finish(); });
        orn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); finish(); } });
      });
      orn.classList.remove("waiting");
      orn.style.pointerEvents = "none";
      if (signal.aborted) return;

      // --- fly up to its spot on the tree (the star: always the treetop)
      rise.cancel();
      const target = slotPoint(star ? SANTA_ADVENT_STAR_SLOT : slot);
      if (target) {
        const s = target.unit / big;
        const tx = target.x - hx, ty = target.y - hy;
        const mid = { x: (at.x + tx) / 2, y: Math.min(at.y, ty) - 60 * sc };
        const fly = orn.animate(
          [{ transform: `translate(${at.x}px,${at.y}px) scale(1)` },
           { transform: `translate(${mid.x}px,${mid.y}px) scale(${(1 + s) / 2}) rotate(-12deg)`, offset: 0.5 },
           { transform: `translate(${tx}px,${ty}px) scale(${s})` }],
          { duration: 1100, easing: "ease-in-out", fill: "forwards" }
        );
        await played(fly, signal);
        if (signal.aborted) return;
        if (star) cascadeNext = true; // the star is up: the tree's lights come on, bottom to top
        if (flying === day) flying = 0;
        paintTree();
        const glowAt = star ? { x: target.x, y: target.y } : { x: target.x, y: target.y + 14 * target.unit };
        const spread = star ? 26 : 14;
        for (let i = 0; i < (star ? 16 : 9); i++) setTimeout(() => sparkle(glowAt.x + rand(-spread, spread), glowAt.y + rand(-spread, spread * 0.7), i % 2 === 0), i * 60);
      } else {
        // No tree to hang it on (a Try-it outside December): it floats away with a twinkle.
        await played(orn.animate([{ transform: `translate(${at.x}px,${at.y}px)`, opacity: 1 },
          { transform: `translate(${at.x}px,${at.y - 80}px) scale(.6)`, opacity: 0 }], { duration: 900, fill: "forwards" }), signal);
      }
      orn.remove();
      punchEl.classList.add("shown");
      card.querySelector(".ac-hint").textContent = star ? "Merry Christmas!" : day >= (santaAdventDay(now()) || SANTA_ADVENT_DAYS) ? "See you tomorrow!" : "What a find!";
      await sleep(2600, signal);
      if (!signal.aborted) await played(card.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-8px)" }], { duration: 500, fill: "forwards" }), signal);
    } finally {
      for (const fn of cleanup) fn();
    }
  }

  // ------- lifecycle
  // Try-it: preview a day (msg.now fakes the date). Dec 25 previews the wave.
  function summon(at) {
    if (Number(at)) fakeNow = Number(at);
    const d = now();
    const christmas = santaAdventChristmas(d);
    const day = santaAdventDay(d) || 1;
    forced = christmas ? { day: 25, wave: true, preview: true } : { day, deliver: true, preview: true };
    reveal?.abort();
    if (!christmas) {
      preview = 0;
      hold = day;
    }
    if (wantsTree() && !treeWrap?.isConnected) Decor.render();
    else renderPile();
  }
  function setNext(job) {
    next = job && job.day ? job : null;
    if (!next || next.wave) release();
  }
  // Santa's about to ask for an appearance that may carry today's delivery: keep today's present
  // out of the pile until he has walked it out (released if the worker says no).
  function holdToday() {
    const day = santaAdventDay(now());
    if (day && hold !== day) { hold = day; renderPile(); }
  }
  // Santa left the page view (tab hidden, blur, disabled): drop the DOM. The pile lives in storage.
  function hide() {
    reveal?.abort();
    reveal = null;
    opening = null;
    clearPile();
    flying = 0;
    hold = 0;
    treeWrap = null;
  }
  // Unopened presents draw on every page load (and when the page comes back), without Santa.
  function restore() {
    if (!on() || !isActiveHere() || document.fullscreenElement) return;
    if (wantsTree() && !treeWrap?.isConnected) Decor.render();
    else renderPile();
  }
  function settingsChanged() {
    if (!on()) { preview = 0; hide(); }
  }
  function forget() { preview = 0; fakeNow = 0; hide(); }

  // Hung ornaments and the pile are shared by every tab: read them, and follow changes live.
  function applyState(value) {
    const hadTree = wantsTree();
    raw = value || null;
    if (wantsTree() !== hadTree) Decor.render();
    else { paintTree(); renderPile(); }
  }
  try {
    chrome.storage.local?.get({ [SANTA_ADVENT_KEY]: null, [SANTA_INSTALLED_KEY]: 0 }, (d) => {
      if (chrome.runtime.lastError) return;
      installedAt = Number(d?.[SANTA_INSTALLED_KEY]) || 0;
      applyState(d?.[SANTA_ADVENT_KEY]);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes[SANTA_INSTALLED_KEY]) installedAt = Number(changes[SANTA_INSTALLED_KEY].newValue) || 0;
      if (changes[SANTA_ADVENT_KEY]) applyState(changes[SANTA_ADVENT_KEY].newValue);
      else if (changes[SANTA_INSTALLED_KEY]) applyState(raw);
    });
  } catch {}
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(positionAll, 220);
  });

  // Is the pointer on a present, the waiting ornament or the joke card? (Keeps the tree from fading.)
  function covers(x, y) {
    if (x < 0) return false;
    for (const n of [...[...pile.values()].map((p) => p.node), more, ...revealNodes]) {
      if (!n?.isConnected) continue;
      const r = n.getBoundingClientRect();
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) return true;
    }
    return false;
  }

  return {
    covers,
    wantsTree, wantsPresent, mountTree, paintTree, act, summon, setNext, holdToday, hide, restore,
    settingsChanged, forget, revealOrnamentAndJoke, isShowing: () => pile.size > 0,
    pileDays,
  };
})();

ACTS.advent = (signal) => Advent.act(signal);
