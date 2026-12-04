// Santa Pop-In content script: the Advent calendar. Once a day from Dec 1 to Dec 25 Santa
// walks out from behind the bottom-right tree and sets a wrapped present at its foot. Opening it
// shows a joke on a card and lifts out that day's ornament, which the user hangs on the tree.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// ------------------------------------------------------------ content table
// One entry per day: the ornament that rises out of the box, and a joke [setup, punchline].
// To change a day, edit its line. Ornament kinds are drawn by ADVENT_ORNAMENTS below.
const ADVENT_ITEMS = {
  1: { ornament: { kind: "ball", color: "#d62828", deco: "band" }, joke: ["Why did the ornament stay calm all December?", "It knew how to hang in there!"] },
  2: { ornament: { kind: "snowflake", color: "#7cc4f0" }, joke: ["What does a snowman eat for lunch?", "An iceberg-er!"] },
  3: { ornament: { kind: "cane" }, joke: ["Why did the candy cane study so hard?", "It wanted to be mint-elligent!"] },
  4: { ornament: { kind: "bell", color: "#e8b923", bow: "#c1121f" }, joke: ["What did one sleigh bell say to the other?", "\u201CLet\u2019s ring in the fun!\u201D"] },
  5: { ornament: { kind: "gingerbread" }, joke: ["Why did the elf put his bed in the fireplace?", "He wanted to sleep like a log!"] },
  6: { ornament: { kind: "ball", color: "#1f8a4c", deco: "dots" }, joke: ["What do you call a gingerbread man who tells jokes?", "A smart cookie!"] },
  7: { ornament: { kind: "stocking" }, joke: ["Why was the Christmas tree so good at sewing?", "It always had plenty of needles!"] },
  8: { ornament: { kind: "present", color: "#2563eb", ribbon: "#f5c842" }, joke: ["What did the wrapping paper say to the present?", "\u201CDon\u2019t worry, I\u2019ve got you covered!\u201D"] },
  9: { ornament: { kind: "pinecone" }, joke: ["Why are snowflakes such good friends?", "They always stick together!"] },
  10: { ornament: { kind: "icicle" }, joke: ["What does a penguin wear to a holiday party?", "Something cool!"] },
  11: { ornament: { kind: "star", color: "#d62828" }, joke: ["What do elves use to take pictures?", "An elf-ie stick!"] },
  12: { ornament: { kind: "drop", color: "#7c3aed" }, joke: ["What kind of bird loves Christmas songs?", "A carol-dinal!"] },
  13: { ornament: { kind: "heart", color: "#e11d48" }, joke: ["Why did the reindeer wear sunglasses?", "The Christmas lights were too bright!"] },
  14: { ornament: { kind: "mitten", color: "#15803d" }, joke: ["What is a polar bear\u2019s favorite holiday treat?", "Brrr-ownies!"] },
  15: { ornament: { kind: "ball", color: "#e8b923", deco: "zig" }, joke: ["How does a snowman get around town?", "He rides an icicle!"] },
  16: { ornament: { kind: "snowman" }, joke: ["Why did the hot cocoa get invited to every party?", "It was a mug-nificent guest!"] },
  17: { ornament: { kind: "drum" }, joke: ["What is a cat\u2019s favorite Christmas song?", "\u201CDeck the Halls with Balls of Yarn!\u201D"] },
  18: { ornament: { kind: "bell", color: "#cbd5e1", bow: "#15803d" }, joke: ["Why did the star get the job on top of the tree?", "It always looked on the bright side!"] },
  19: { ornament: { kind: "holly" }, joke: ["What did the snowman say to the sun?", "\u201CPlease don\u2019t make me sweat it!\u201D"] },
  20: { ornament: { kind: "ball", color: "#1d4ed8", deco: "stars" }, joke: ["Why did the bell join the band?", "It had a really nice ring to it!"] },
  21: { ornament: { kind: "drop", color: "#e8b923" }, joke: ["What do reindeer hang on their Christmas trees?", "Horn-aments!"] },
  22: { ornament: { kind: "present", color: "#c1121f", ribbon: "#16a34a" }, joke: ["Why did the mitten look so sad?", "It couldn\u2019t find its other half!"] },
  23: { ornament: { kind: "candy" }, joke: ["Why did the cookie stay up late on Christmas Eve?", "It wanted to meet Santa first!"] },
  24: { ornament: { kind: "angel" }, joke: ["Why is Christmas Eve a busy night for reindeer?", "They have a sleigh-ful of places to go!"] },
  25: { ornament: { kind: "topper" }, joke: ["What did the tree say on Christmas morning?", "\u201CI\u2019m so glad you\u2019re all present!\u201D"] },
};

// Where each slot hangs on the pine art (281 x 420 image pixels; the hook point).
// Ordered so each new ornament lands in the most open spot. 23 = Christmas Eve, 24 = tree-top star.
const ADVENT_SLOTS = [
  [122, 176], [70, 332], [158, 294], [162, 100], [56, 254], [182, 214], [132, 254], [118, 100],
  [100, 138], [180, 138], [44, 294], [68, 214], [146, 332], [140, 138], [108, 332], [82, 294],
  [120, 294], [94, 254], [170, 254], [106, 214], [144, 214], [84, 176], [160, 176],
  [140, 44], // Christmas Eve: the angel, high in the middle
  [140, 2], // Christmas Day: the star on top
];
const ADVENT_SLOT_SCALE = (slot) => (slot === 24 ? 2 : slot === 23 ? 1.7 : 1.4);

// ------------------------------------------------------------- ornament art
// Each ornament hangs from (0,0) and is about 24 wide by 28 tall in its own units.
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
    stars: () => [[-4.5, 10, 2.6], [4.5, 13, 2.2], [-1, 19, 2.4], [6, 20, 1.6]].map(([x, y, s]) =>
      `<path d="${star5(x, y, s, s * 0.45)}" fill="#fff" opacity=".9"/>`).join(""),
  };
  return {
    ball: (o, p) => {
      const c = (f) => `<circle cx="0" cy="14.5" r="10.5" fill="${f}"/>`;
      return cap(p) + c(o.color) + (ballDeco[o.deco] ? ballDeco[o.deco](p) : "") + c(`url(#${p}dk)`) + c(`url(#${p}sh)`);
    },
    drop: (o, p) => cap(p) + soft((f) => `<path d="M0 3.6 C6.5 8.5 10.5 15 8.6 21 C7 26.5 -7 26.5 -8.6 21 C-10.5 15 -6.5 8.5 0 3.6Z" fill="${f}"/>`, o.color, p) +
      `<path d="M-6 16 Q0 19 6 16" fill="none" stroke="url(#${p}gd)" stroke-width="1.4"/><circle cx="0" cy="27" r="1.6" fill="url(#${p}gd)"/>`,
    star: (o, p) => loop(3) + soft((f) => `<path d="${star5(0, 15, 12, 5.2)}" fill="${f}" stroke-linejoin="round"/>`, o.color, p) +
      `<path d="${star5(0, 15, 12, 5.2)}" fill="none" stroke="url(#${p}gd)" stroke-width="1"/>`,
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
      return loop(3.5) + `<g stroke="${o.color}" stroke-width="2.2" stroke-linecap="round" fill="none">${arms}</g>` +
        `<g stroke="#ffffff" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".85">${arms}</g><circle cx="0" cy="14" r="2.2" fill="#fff"/>`;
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
    icicle: (o, p) => cap(p) + `<path d="M-5 3.8 L5 3.8 L3.4 12 L1.8 22 L0 31 L-1.8 22 L-3.4 12Z" fill="url(#${p}sv)" stroke="#9fb8cc" stroke-width=".6"/>` +
      `<path d="M-2.6 5 L-1 20" stroke="#fff" stroke-width="1.1" opacity=".9"/><path d="M5 9 l1 1.6 1.6 1 -1.6 1 -1 1.6 -1 -1.6 -1.6 -1 1.6 -1Z" fill="#fff"/>`,
    heart: (o, p) => loop(6) + soft((f) => `<path d="M0 26 C-14 17 -12 5.4 -5.4 5.6 C-2.6 5.6 -.8 7.6 0 9.4 C.8 7.6 2.6 5.6 5.4 5.6 C12 5.4 14 17 0 26Z" fill="${f}"/>`, o.color, p) +
      `<path d="M-6 13 Q0 16 6 13" fill="none" stroke="url(#${p}gd)" stroke-width="1.3"/>`,
    mitten: (o, p) => loop(3) + soft((f) => `<path d="M-6 9 L-6 20 C-6 25.6 7 26.4 7.4 20 L7.6 12 C10.4 11 10.8 7.4 8 7.2 C6.6 7.2 6 8.4 5.6 10 L5.6 9Z" fill="${f}"/>`, o.color, p) +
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
    holly: (o, p) => loop(8) + soft((f) => `<path d="M0 12 C-3 8 -8 8 -11 10 C-10 12 -12 14 -10 16 C-11 18 -8 20 -6 19 C-4 21 -1 18 0 12Z" fill="${f}"/>`, "#1f8a4c", p) +
      soft((f) => `<path d="M0 12 C3 8 8 8 11 10 C10 12 12 14 10 16 C11 18 8 20 6 19 C4 21 1 18 0 12Z" fill="${f}"/>`, "#15803d", p) +
      soft((f) => `<circle cx="-2.6" cy="12.6" r="3.2" fill="${f}"/><circle cx="2.6" cy="12.6" r="3.2" fill="${f}"/><circle cx="0" cy="9" r="3.2" fill="${f}"/>`, "#d62828", p),
    candy: (o, p) => loop(10) + `<path d="M-7 15 L-12.6 10.6 L-12 19.6Z M7 15 L12.6 10.6 L12 19.6Z" fill="#ef4444" stroke="#991b1b" stroke-width=".6"/>` +
      soft((f) => `<ellipse cx="0" cy="15" rx="7.6" ry="5.6" fill="${f}"/>`, "#fff", p) +
      `<path d="M-5 11 L-1 19.6 M0 10 L4 19.8 M4.4 10.8 L7 16" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>` +
      `<ellipse cx="0" cy="15" rx="7.6" ry="5.6" fill="url(#${p}sh)"/>`,
    angel: (o, p) => loop(2.6) +
      `<path d="M-1 15 C-12 8 -15 17 -10 22 C-7 20 -4 19 -1 17Z M1 15 C12 8 15 17 10 22 C7 20 4 19 1 17Z" fill="#ffffff" stroke="#cbd5e1" stroke-width=".7"/>` +
      soft((f) => `<path d="M0 11 L-8.6 30 C-3 32 3 32 8.6 30Z" fill="${f}"/>`, "#e8b923", p) +
      `<path d="M-7 27.6 Q0 30 7 27.6" fill="none" stroke="#fff4b8" stroke-width="1"/>` +
      `<circle cx="0" cy="8" r="3.8" fill="#f8d7b5" stroke="#e0b48c" stroke-width=".5"/><path d="M-3.8 7 C-3.6 3.4 3.6 3.4 3.8 7 C2 5.6 -2 5.6 -3.8 7Z" fill="#e8b923"/>` +
      `<ellipse cx="0" cy="3" rx="4.6" ry="1.5" fill="none" stroke="url(#${p}gd)" stroke-width="1.3"/>`,
    topper: (o, p) => `<circle cx="0" cy="0" r="22" fill="url(#${p}gl)"/>` +
      `<path d="${star5(0, 0, 14, 6)}" fill="url(#${p}gd)" stroke="#9a6b12" stroke-width="1" stroke-linejoin="round"/>` +
      `<path d="${star5(0, 0, 14, 6)}" fill="url(#${p}sh)"/><path d="${star5(0, 0, 6.6, 2.8)}" fill="#fff8d6" opacity=".7"/>`,
  };
})();

function adventOrnament(day, p) {
  const o = ADVENT_ITEMS[day]?.ornament || { kind: "ball", color: "#d62828", deco: "band" };
  return (ADVENT_ORNAMENTS[o.kind] || ADVENT_ORNAMENTS.ball)(o, p);
}

// ------------------------------------------------------------------ present
let adventSeq = 0;
function adventPresentSVG(day) {
  const p = `ap${++adventSeq}`;
  const tag = santaAdventTag(day);
  const red = day % 2 === 0;
  const box = red ? "#c1121f" : "#17703f";
  const tagW = Math.round(tag.length * 8.4 + 30);
  const bx = tagW + 8, W = bx + 72, H = 100;
  const cx = bx + 33;
  const shade = (shape, c) => shape(c) + shape(`url(#${p}dk)`) + shape(`url(#${p}sh)`).replace("<rect ", '<rect opacity=".5" ');
  const svg = `<svg class="advent-box" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" overflow="visible">
    ${adventDefs(p)}
    <ellipse cx="${cx}" cy="96" rx="40" ry="4" fill="rgba(20,30,50,.22)"/>
    <g class="body">
      ${shade((f) => `<rect x="${bx}" y="46" width="66" height="50" rx="3" fill="${f}"/>`, box)}
      <rect x="${cx - 5}" y="46" width="10" height="50" fill="url(#${p}gd)"/>
      <rect x="${bx}" y="46" width="66" height="4" fill="#000" opacity=".18"/>
    </g>
    <g class="tag">
      <path d="M${cx} 34 C${cx - 18} 40 ${tagW + 4} 48 ${tagW - 7} 64" fill="none" stroke="#a37d22" stroke-width="1.4"/>
      <g transform="rotate(-5 ${tagW - 7} 64)">
        <path d="M3 54 L${tagW - 14} 54 L${tagW} 64 L${tagW} 70 L${tagW - 14} 80 L3 80 Q1 80 1 78 L1 56 Q1 54 3 54Z"
              fill="#fffaf0" stroke="#17703f" stroke-width="2"/>
        <path d="M3 54 L${tagW - 14} 54 L${tagW} 64 L${tagW} 67 L3 67Z" fill="#fff" opacity=".5"/>
        <circle cx="${tagW - 7}" cy="67" r="2.4" fill="#fff" stroke="#a37d22" stroke-width="1.2"/>
        <text x="${(tagW - 12) / 2 + 2}" y="72" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif"
              font-weight="800" font-size="14" fill="${day >= 24 ? "#17703f" : "#b91c1c"}">${tag}</text>
      </g>
    </g>
    <g class="lid">
      ${shade((f) => `<rect x="${bx - 4}" y="33" width="74" height="15" rx="3" fill="${f}"/>`, box)}
      <rect x="${cx - 5}" y="33" width="10" height="15" fill="url(#${p}gd)"/>
      <path d="M${cx} 33 C${cx - 6} 20 ${cx - 26} 12 ${cx - 22} 26 C${cx - 20} 32 ${cx - 8} 33 ${cx} 33Z" fill="url(#${p}gd)" stroke="#8a6414" stroke-width="1"/>
      <path d="M${cx} 33 C${cx + 6} 20 ${cx + 26} 12 ${cx + 22} 26 C${cx + 20} 32 ${cx + 8} 33 ${cx} 33Z" fill="url(#${p}gd)" stroke="#8a6414" stroke-width="1"/>
      <path d="M${cx - 2} 33 L${cx - 10} 46 L${cx - 5} 44 L${cx - 4} 49Z M${cx + 2} 33 L${cx + 10} 46 L${cx + 5} 44 L${cx + 4} 49Z" fill="#d9a520" stroke="#8a6414" stroke-width=".8"/>
      <circle cx="${cx}" cy="32" r="5" fill="url(#${p}gd)" stroke="#8a6414" stroke-width="1"/>
      <path d="M${cx - 16} 22 Q${cx - 12} 18 ${cx - 7} 24" fill="none" stroke="#fff6c8" stroke-width="1.4" opacity=".8"/>
    </g>
  </svg>`;
  return { svg, width: W, height: H, boxCx: cx, boxLeft: bx, boxTop: 33 };
}

// ------------------------------------------------------------------ the reveal
// Pluggable: opens the day's item out of an open box. Today: the joke card and the
// ornament to hang. Returns a promise that settles when the reveal is done.
function adventReveal(day, ctx) {
  const item = ADVENT_ITEMS[day] || ADVENT_ITEMS[((day - 1) % 25) + 1];
  return Advent.revealOrnamentAndJoke(day, item, ctx);
}

// ------------------------------------------------------------------- module
const Advent = (() => {
  let raw = null; // chrome.storage.local santaAdvent, as last read
  let pending = null; // { day } a present waiting on this page
  let present = null; // { node, day, geo }
  let next = null; // approval from the worker: { day, deliver }
  let forced = null; // Try-it: { day, preview: true }
  let flying = 0; // day whose ornament is on its way to the tree (not drawn there yet)
  let treeWrap = null;
  let reveal = null; // AbortController for a running reveal
  let resizeT = null;
  const revealNodes = new Set(); // the waiting ornament and the joke card, while they are up

  const state = () => santaAdventState(raw);
  const on = () => Boolean(settings.santaActs?.advent);
  const hungCount = () => Object.keys(state()?.hung || {}).length;

  function wantsTree() {
    if (!on() || !santaAdventSeason()) return false;
    return Boolean(santaAdventDay()) || hungCount() > 0;
  }
  function wantsPresent() {
    return on() && Boolean(santaAdventDay()) && !present && !pending;
  }

  // ------- the tree's ornaments (drawn inside the tree, so they fade with it on hover)
  let treeSvg = null;
  function mountTree(wrap) {
    treeWrap = wrap;
    treeSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    treeSvg.setAttribute("class", "advent-orns");
    treeSvg.setAttribute("viewBox", "0 0 281 420");
    treeSvg.setAttribute("overflow", "visible");
    wrap.appendChild(treeSvg);
    paintTree();
  }
  function paintTree() {
    if (!treeWrap?.isConnected || !treeSvg) return;
    const svg = treeSvg;
    const hung = Object.entries(state()?.hung || {})
      .map(([d, s]) => [Number(d), Number(s)])
      .filter(([d, s]) => d !== flying && ADVENT_SLOTS[s])
      .sort((a, b) => ADVENT_SLOTS[a[1]][1] - ADVENT_SLOTS[b[1]][1]);
    svg.innerHTML = adventDefs("at") + hung.map(([d, s]) => {
      const [x, y] = ADVENT_SLOTS[s];
      return `<g transform="translate(${x} ${y}) scale(${ADVENT_SLOT_SCALE(s)})">${adventOrnament(d, "at")}</g>`;
    }).join("");
  }
  // Screen point (and px per ornament unit) of a slot on the tree, or null with no tree.
  function slotPoint(slot) {
    if (!treeWrap?.isConnected || !ADVENT_SLOTS[slot]) return null;
    const r = treeWrap.getBoundingClientRect();
    if (!r.height) return null;
    const k = r.height / 420;
    return { x: r.left + ADVENT_SLOTS[slot][0] * k, y: r.top + ADVENT_SLOTS[slot][1] * k, unit: k * ADVENT_SLOT_SCALE(slot) };
  }

  // ------- where the present sits: at the foot of the bottom-right tree, just left of its skirt
  function spot() {
    const th = Math.min(270, window.innerHeight * 0.36); // .advent-tree height (see stage.js)
    const tw = th * (281 / 420);
    const skirt = window.innerWidth - tw * 0.76; // left edge of the tree's visible lower branches
    return { cx: skirt - 2 * sizeScale(), bottom: 0 };
  }

  function placePresent(day, drop) {
    removePresent();
    const sc = sizeScale();
    const art = adventPresentSVG(day);
    const node = el("div", { className: "advent-present" });
    node.innerHTML = art.svg;
    const svg = node.firstElementChild;
    svg.setAttribute("width", Math.round(art.width * sc));
    svg.setAttribute("height", Math.round(art.height * sc));
    svg.setAttribute("tabindex", "0");
    svg.setAttribute("role", "button");
    svg.setAttribute("aria-label", `Open today's present (${santaAdventTag(day)})`);
    const tip = document.createElementNS("http://www.w3.org/2000/svg", "title");
    tip.textContent = "Open today's present!";
    svg.prepend(tip);
    present = { node, day, art, sc };
    position();
    const open = (e) => {
      e?.stopPropagation?.();
      e?.preventDefault?.();
      openPresent();
    };
    svg.addEventListener("click", open);
    svg.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });
    if (drop) {
      node.animate(
        [{ transform: "translateY(-18px)", opacity: 0 }, { transform: "translateY(0) scale(1.04,.94)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }],
        { duration: 520, easing: "ease-out" }
      );
    }
    return node;
  }
  function position() {
    if (!present) return;
    const { node, art, sc } = present;
    const { cx } = spot();
    node.style.left = `${Math.round(cx - art.boxCx * sc)}px`;
    node.style.bottom = `${Math.round(2 + Snow.heightAt(cx) * 0.3)}px`;
  }
  function removePresent() {
    present?.node.remove();
    present = null;
  }

  // ------- the act: Santa walks out from behind the tree and sets the present down
  async function act(signal) {
    const job = forced || next;
    forced = next = null;
    if (!job?.day) return;
    if (present && present.opening) return;
    reveal?.abort();
    pending = { day: job.day, preview: Boolean(job.preview) };
    if (!job.deliver) {
      placePresent(job.day, true);
      return;
    }
    removePresent();
    const sc = sizeScale();
    const W = window.innerWidth;
    const width = Math.round(120 * sc);
    const { cx } = spot();
    const actor = el("div", { className: "actor", style: `bottom:${4 + Snow.heightAt(cx) * 0.5}px;` });
    addShadow(actor);
    const body = createRiggedSprite(url("images/santa-walk.webp"), width, "rig-walk", "waddle", actor);
    const from = W + 10;
    const stopX = Math.min(W - width * 0.55, cx + 6 * sc); // actor's left edge, present just in front of him
    const stopBells = Sound.walk(signal);
    const ms = (d) => (Math.abs(d) / 85) * 1000;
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
      if (pending?.day === job.day) placePresent(job.day, true);
      spawnSpeechBubble(body, "A present for you!");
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
    }
  }

  // ------- opening: the lid pops, the reveal runs, then the box fades away
  async function openPresent() {
    if (!present || present.opening) return;
    const p = present;
    p.opening = true;
    const day = p.day;
    const ctl = new AbortController();
    reveal = ctl;
    pending = null;
    const svg = p.node.firstElementChild;
    svg.removeAttribute("tabindex");
    svg.style.cursor = "default";
    // Record it with the worker now, so the ornament is kept even if the page is left mid-reveal.
    const slot = await new Promise((res) => {
      try {
        chrome.runtime.sendMessage({ type: "santa-advent-open", day }, (r) => {
          if (chrome.runtime.lastError || !r?.ok) return res(null);
          res(Number(r.slot));
        });
      } catch { res(null); }
    });
    flying = slot == null ? 0 : day;
    paintTree();
    const lid = svg.querySelector(".lid"), tag = svg.querySelector(".tag");
    lid.style.transformBox = "fill-box";
    lid.style.transformOrigin = "20% 100%";
    lid.animate(
      [{ transform: "none" }, { transform: "translate(-6px,-30px) rotate(-14deg)", offset: 0.45 }, { transform: "translate(-30px,40px) rotate(-38deg)" }],
      { duration: 900, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" }
    );
    tag.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    const r = svg.getBoundingClientRect();
    const k = r.width / p.art.width;
    const boxTop = { x: r.left + p.art.boxCx * k, y: r.top + 46 * k };
    for (let i = 0; i < 8; i++) setTimeout(() => { if (!ctl.signal.aborted) sparkle(boxTop.x + rand(-26, 26) * k, boxTop.y - rand(0, 30) * k, true); }, i * 70);
    try {
      await adventReveal(day, { signal: ctl.signal, from: boxTop, unit: k, slot: slot ?? santaAdventSlot(state()?.hung, day) });
    } catch {}
    if (present === p && !ctl.signal.aborted) {
      await played(p.node.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(6px)" }], { duration: 600, fill: "forwards" }), ctl.signal);
    }
    if (present === p) removePresent();
    if (flying === day) { flying = 0; paintTree(); }
    if (reveal === ctl) reveal = null;
  }

  // The default reveal: the joke on a card from the lid, the ornament rising out of the box.
  // The user clicks (or drags) the ornament and it flies up to its spot on the tree.
  async function revealOrnamentAndJoke(day, item, { signal, from, unit, slot }) {
    const sc = sizeScale();
    const cleanup = [];
    try {
      // --- the ornament, big, bobbing above the open box
      const big = 2.3 * sc; // px per ornament unit while waiting
      const view = { x: -24, y: -26, w: 48, h: 62 }; // room for the topper's glow and the angel's wings
      const orn = el("div", { className: "advent-orn", title: "Hang me on the tree!" });
      orn.innerHTML = `<svg width="${view.w * big}" height="${view.h * big}" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" overflow="visible">` +
        `${adventDefs("af")}<g class="advent-bob">${adventOrnament(day, "af")}</g></svg>`;
      orn.setAttribute("role", "button");
      orn.setAttribute("aria-label", "Hang the ornament on the tree");
      orn.tabIndex = 0;
      revealNodes.add(orn);
      cleanup.push(() => { orn.remove(); revealNodes.delete(orn); });
      const hx = -view.x * big, hy = -view.y * big; // hook point inside the element
      orn.style.transformOrigin = `${hx}px ${hy}px`;
      const rest = { x: from.x - hx, y: Math.max(8, from.y - 96 * sc) - hy };
      const rise = orn.animate(
        [{ transform: `translate(${from.x - hx}px,${from.y - hy}px) scale(.35)`, opacity: 0 },
         { transform: `translate(${rest.x}px,${rest.y}px) scale(1)`, opacity: 1 }],
        { duration: 900, easing: "cubic-bezier(.2,1.3,.4,1)", fill: "forwards" }
      );
      // --- the joke card, popping out from the lid to the left of the ornament
      const [setup, punch] = item.joke || ["", ""];
      const card = el("div", { className: "advent-card" });
      card.style.cssText = `width:${Math.round(228 * sc)}px;padding:${Math.round(11 * sc)}px ${Math.round(13 * sc)}px;border-radius:${Math.round(12 * sc)}px;`;
      card.innerHTML = `<div class="ac-day" style="font-size:${(13 * sc).toFixed(1)}px">Day ${day}</div>` +
        `<div class="ac-setup" style="font-size:${(15 * sc).toFixed(1)}px"></div>` +
        `<div class="ac-punch" style="font-size:${(15 * sc).toFixed(1)}px"></div>` +
        `<div class="ac-hint" style="font-size:${(13 * sc).toFixed(1)}px">Click the ornament to hang it on the tree</div>`;
      card.querySelector(".ac-setup").textContent = setup;
      card.querySelector(".ac-punch").textContent = punch;
      revealNodes.add(card);
      cleanup.push(() => { card.remove(); revealNodes.delete(card); });
      const cw = card.offsetWidth || 228 * sc, ch = card.offsetHeight || 150 * sc;
      const cardX = Math.max(8, Math.min(rest.x + hx - 34 * sc - cw, window.innerWidth - cw - 8));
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

      // --- fly up to its spot on the tree
      rise.cancel();
      const target = slotPoint(slot);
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
        if (flying === day) { flying = 0; paintTree(); }
        const glowAt = { x: target.x, y: target.y + 14 * target.unit };
        for (let i = 0; i < 9; i++) setTimeout(() => sparkle(glowAt.x + rand(-14, 14), glowAt.y + rand(-14, 10), i % 2 === 0), i * 60);
      } else {
        // No tree to hang it on (a Try-it outside December): it floats away with a twinkle.
        await played(orn.animate([{ transform: `translate(${at.x}px,${at.y}px)`, opacity: 1 },
          { transform: `translate(${at.x}px,${at.y - 80}px) scale(.6)`, opacity: 0 }], { duration: 900, fill: "forwards" }), signal);
      }
      orn.remove();
      punchEl.classList.add("shown");
      card.querySelector(".ac-hint").textContent = santaAdventDay() === 25 ? "Merry Christmas!" : "See you tomorrow!";
      await sleep(2600, signal);
      if (!signal.aborted) await played(card.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-8px)" }], { duration: 500, fill: "forwards" }), signal);
    } finally {
      for (const fn of cleanup) fn();
    }
  }

  // ------- lifecycle
  function summon(now) {
    const day = santaAdventDay(new Date(Number(now) || Date.now())) || 1;
    forced = { day, deliver: true, preview: true };
    pending = null;
    reveal?.abort();
    removePresent();
  }
  function setNext(job) { next = job && job.day ? job : null; }
  // Santa left the page view (tab hidden, blur, disabled): drop the DOM, keep a waiting present.
  function hide() {
    reveal?.abort();
    reveal = null;
    removePresent();
    if (flying) { flying = 0; }
    treeWrap = null;
  }
  function restore() {
    if (!pending || present || !on() || !isActiveHere() || document.fullscreenElement) return;
    if (!santaAdventDay() && !pending.preview) { pending = null; return; }
    placePresent(pending.day, false);
  }
  function settingsChanged() {
    if (!on()) { pending = null; hide(); }
  }
  function forget() { pending = null; hide(); }

  // Hung ornaments are shared by every tab: read them, and follow changes live.
  function applyState(value) {
    const hadTree = wantsTree();
    raw = value || null;
    if (wantsTree() !== hadTree) Decor.render();
    else paintTree();
  }
  try {
    chrome.storage.local?.get({ [SANTA_ADVENT_KEY]: null }, (d) => {
      if (chrome.runtime.lastError) return;
      applyState(d?.[SANTA_ADVENT_KEY]);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes[SANTA_ADVENT_KEY]) applyState(changes[SANTA_ADVENT_KEY].newValue);
    });
  } catch {}
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(position, 220);
  });
  window.addEventListener("pagehide", () => { pending = null; });

  // Is the pointer on the present, the waiting ornament or the joke card? (Keeps the tree from fading.)
  function covers(x, y) {
    if (x < 0) return false;
    for (const n of [present?.node, ...revealNodes]) {
      if (!n?.isConnected) continue;
      const r = n.getBoundingClientRect();
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) return true;
    }
    return false;
  }

  return {
    covers,
    wantsTree, wantsPresent, mountTree, paintTree, act, summon, setNext, hide, restore,
    settingsChanged, forget, revealOrnamentAndJoke, isShowing: () => Boolean(present || pending),
  };
})();

ACTS.advent = (signal) => Advent.act(signal);
