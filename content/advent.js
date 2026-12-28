// Santa Pop-In content script: the Advent calendar. The advent tree is its own pine at the right
// edge of the window (1/2 of the window tall, almost wholly on screen, planted in a snow bank),
// in front of everything else Santa draws. Once a day from Dec 1 to Dec 24 Santa walks out and sets a wrapped
// present down under it. Unopened presents stay there, piling up for missed days, until they are
// clicked. Opening one shows a joke on a card and lifts out that day's ornament, which the user
// drags onto the tree, anywhere on its visible cone, and can move again later; then an elf carries
// the empty box away. Dec 24 holds the star: it only ever goes on top, is locked there, and the
// tree's own string of lights comes on when it lands. Dec 25: no present, Santa comes out once to
// wish a Merry Christmas. Only today's present has a joke; an older (missed) box goes straight to
// its ornament and an elf whisks it off quickly. With more than 5 waiting, an elf drags out a
// wooden sign whose button opens them all at once, every ornament flying to its default spot.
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

// Default spot of each slot on the pine art (281 x 420 image pixels; the hook point), from
// settings.js. Slot 23 is the treetop (the cone's apex), the star's alone; the star is drawn
// centered ADVENT_STAR_LIFT image px above it, so its sleeve slips over the tip.
const ADVENT_SLOTS = SANTA_ADVENT_SLOT_XY;
const ADVENT_STAR_LIFT = 38;
const ADVENT_ORN_SCALE = 1.18; // image px per ornament unit (~25px tall on a 300px tree)
const ADVENT_STAR_SCALE = 1.75; // ~1.25px per star unit on a 300px tree: the star is ~52px across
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

// The Dec 24 star's art (see ADVENT_ORNAMENTS.star). Facets are shaded for a light from the top left.
function ADVENT_STAR_ART(p) {
  const pt = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  const f2 = (n) => n.toFixed(2);
  const mix = (c1, c2, t) => "#" + [0, 2, 4].map((i) => Math.round(parseInt(c1.slice(1 + i, 3 + i), 16) * (1 - t) + parseInt(c2.slice(1 + i, 3 + i), 16) * t).toString(16).padStart(2, "0")).join("");
  const light = [-0.55, -0.83];
  // A faceted star: each point is two triangles from the center, lit or shaded by which way it faces.
  const facets = (n, R, r, rot, dark, bright, Rs = null) => {
    let out = "";
    for (let i = 0; i < n; i++) {
      const a = rot + (i * 2 * Math.PI) / n, half = Math.PI / n;
      const tip = pt(a, Rs ? Rs[i % Rs.length] : R), v1 = pt(a - half, r), v2 = pt(a + half, r);
      for (const v of [v1, v2]) {
        const cx = (tip[0] + v[0]) / 3, cy = (tip[1] + v[1]) / 3; // the facet's centroid direction
        const nx = v[0] - tip[0], ny = v[1] - tip[1];
        const side = Math.sign(nx * (cy) - ny * (cx)) || 1;
        const nrm = [-ny * side, nx * side], len = Math.hypot(...nrm) || 1;
        const lum = Math.max(0, Math.min(1, 0.5 + 0.5 * ((nrm[0] / len) * light[0] + (nrm[1] / len) * light[1])));
        out += `<path d="M0 0 L${f2(tip[0])} ${f2(tip[1])} L${f2(v[0])} ${f2(v[1])}Z" fill="${mix(dark, bright, lum)}"/>`;
      }
    }
    return out;
  };
  const outline = (n, R, r, rot, Rs = null) => {
    let d = "";
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i * Math.PI) / n, rad = i % 2 ? r : Rs ? Rs[(i / 2) % Rs.length] : R;
      const [x, y] = pt(a, rad);
      d += `${i ? "L" : "M"}${f2(x)} ${f2(y)} `;
    }
    return d + "Z";
  };
  const up = -Math.PI / 2;
  const big = [21, 15.5]; // the 8-point star: long points up/down/left/right, shorter diagonals
  // Halo and rays (behind everything).
  let rays = "";
  for (let i = 0; i < 16; i++) {
    const a = up + (i * Math.PI) / 8 + Math.PI / 16, L = i % 2 ? 27 : 34, wd = i % 2 ? 0.7 : 1;
    const [x1, y1] = pt(a, 9), [x2, y2] = pt(a, L), [nx, ny] = pt(a + Math.PI / 2, wd);
    rays += `<path d="M${f2(x1 + nx)} ${f2(y1 + ny)} L${f2(x2)} ${f2(y2)} L${f2(x1 - nx)} ${f2(y1 - ny)}Z"/>`;
  }
  // Filigree: a scroll curling out of each valley of the big star, and a pearl at its end.
  let scrolls = "", pearls = "";
  for (let i = 0; i < 8; i++) {
    const a = up + Math.PI / 8 + (i * Math.PI) / 4;
    const P = (r, da) => pt(a + da, r).map(f2).join(" ");
    scrolls += `M${P(6.6, 0)} C${P(9.5, 0.2)} ${P(11.5, 0.05)} ${P(11.2, -0.22)} C${P(10.9, -0.42)} ${P(9.4, -0.36)} ${P(9.7, -0.16)} ` +
      `M${P(6.6, 0)} C${P(9.5, -0.2)} ${P(11.5, -0.05)} ${P(11.2, 0.22)} C${P(10.9, 0.42)} ${P(9.4, 0.36)} ${P(9.7, 0.16)} `;
    const [bx, by] = pt(a, 12.4);
    pearls += `<circle cx="${f2(bx)}" cy="${f2(by)}" r=".95" fill="url(#${p}pl)" stroke="#8a5a0c" stroke-width=".3"/>`;
  }
  const glint = (cls, x, y, r, c = "#fff") => `<g class="adv-glint ${cls}"><path d="M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z" fill="${c}"/></g>`;
  return `<defs>
      <radialGradient id="${p}jw" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#ffd0d6"/><stop offset=".3" stop-color="#ff3550"/>
        <stop offset=".75" stop-color="#b30a24"/><stop offset="1" stop-color="#5c0412"/></radialGradient>
      <radialGradient id="${p}pl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#fff1c9"/><stop offset="1" stop-color="#d9b25a"/></radialGradient>
      <linearGradient id="${p}sl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a4b08"/><stop offset=".35" stop-color="#ffe9a0"/>
        <stop offset=".6" stop-color="#d9a21e"/><stop offset="1" stop-color="#6b4006"/></linearGradient>
    </defs>` +
    `<g class="adv-glow"><circle cx="0" cy="0" r="31" fill="url(#${p}gl)"/></g>` +
    `<g class="adv-rays" fill="#fff3b8" opacity=".75">${rays}</g>` +
    // The sleeve that slips over the tree's tip.
    `<path d="M-3 13 L3 13 L2.2 21.5 L-2.2 21.5Z" fill="url(#${p}sl)" stroke="#6b4006" stroke-width=".5"/>` +
    `<rect x="-3.8" y="17.4" width="7.6" height="2" rx="1" fill="url(#${p}sl)" stroke="#6b4006" stroke-width=".4"/>` +
    `<ellipse cx="0" cy="21.6" rx="2.6" ry="1.1" fill="url(#${p}sl)" stroke="#6b4006" stroke-width=".4"/>` +
    // The big 8-point star, faceted, with a dark rim.
    `<path d="${outline(8, 0, 7.6, up, big)}" fill="#7a4b08" stroke="#5c3806" stroke-width="1.4" stroke-linejoin="round"/>` +
    facets(8, 0, 7.6, up, "#b5801a", "#fff6c4", big) +
    `<path d="${outline(8, 0, 7.6, up, big)}" fill="none" stroke="#5c3806" stroke-width=".5" stroke-linejoin="round"/>` +
    // Filigree scrolls and pearls between the points.
    `<path d="${scrolls}" fill="none" stroke="#5c3806" stroke-width="1.15" stroke-linecap="round" opacity=".8"/>` +
    `<path d="${scrolls}" fill="none" stroke="#ffe7a0" stroke-width=".55" stroke-linecap="round"/>` + pearls +
    // The 4-point star on top, pointing to the diagonals, a brighter gold.
    `<path d="${outline(4, 13.5, 4.4, up + Math.PI / 4)}" fill="#8a5a0c" stroke="#5c3806" stroke-width=".9" stroke-linejoin="round"/>` +
    facets(4, 13.5, 4.4, up + Math.PI / 4, "#d29a22", "#fffbe6") +
    // The jewel: a ruby in a gold bezel.
    `<circle cx="0" cy="0" r="5.3" fill="url(#${p}gd)" stroke="#5c3806" stroke-width=".7"/>` +
    `<circle cx="0" cy="0" r="3.9" fill="url(#${p}jw)" stroke="#6d0716" stroke-width=".4"/>` +
    `<path d="M0 -3.9 L1.3 -1.2 L3.9 0 L1.3 1.2 L0 3.9 L-1.3 1.2 L-3.9 0 L-1.3 -1.2Z" fill="#fff" opacity=".12"/>` +
    `<ellipse cx="-1.3" cy="-1.5" rx="1.3" ry=".8" fill="#fff" opacity=".85" transform="rotate(-35 -1.3 -1.5)"/>` +
    glint("g1", 0, -21, 4.2) + glint("g2", 21, 0, 3.4) + glint("g3", -10.3, -10.3, 2.8, "#fff8c8") + glint("g4", 7, 4.6, 2.2);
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
    // (0,0), about 42 units across (52px on a 300px tree): a faceted gold 8-point star under a
    // 4-point star, a ruby in a gold bezel, a ring of pearls and filigree scrolls between the
    // points, and a gold sleeve below that slips over the tree's tip. Behind it a soft halo and thin
    // rays; glints twinkle on the tips (all animated in CSS; still under reduced motion).
    star: (o, p) => ADVENT_STAR_ART(p),
  };
})();

function adventOrnament(day, p) {
  const o = ADVENT_ITEMS[day]?.ornament || { kind: "ball", color: "#d62828", deco: "band" };
  const base = (ADVENT_ORNAMENTS[o.kind] || ADVENT_ORNAMENTS.ball)(o, p);
  // Ornaments grow more elaborate as Christmas approaches: plain the
  // first week, then sparkles, then a gold halo, then a bow on top for
  // the final stretch (the Dec 24 star gets sparkles and halo).
  const tier = day <= 6 ? 0 : day <= 12 ? 1 : day <= 18 ? 2 : 3;
  if (!tier) return base;
  const spark = (x, y, s) => `<path d="M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28}Z" fill="#f5c842" stroke="#fff7d6" stroke-width=".4"/>`;
  const spots = [[-13, 7], [13, 11], [-12, 19], [12.5, 23], [-9, 27], [10, 4]];
  const n = tier === 1 ? 2 : tier === 2 ? 4 : 6;
  let deco = spots.slice(0, n).map(([x, y], i) => spark(x + (adventSpotHash(day, 7 + i) * 2 - 1) * 1.5, y, 2.2 + (i % 2) * 0.7)).join("");
  if (tier >= 2) deco = `<circle cx="0" cy="15" r="15.5" fill="none" stroke="#f5c842" stroke-width="1.1" opacity=".85"/><circle cx="0" cy="15" r="17.5" fill="none" stroke="#f5c842" stroke-width=".5" opacity=".4"/>` + deco;
  if (tier >= 3 && o.kind !== "star") {
    deco += `<g><path d="M0 1 C-5 -4 -10 -3 -9.5 1 C-9 4.5 -4 4.5 0 2 C4 4.5 9 4.5 9.5 1 C10 -3 5 -4 0 1Z" fill="#c1121f" stroke="#8f0e18" stroke-width=".6"/>`
      + `<path d="M-1.5 2.5 L-4.5 8 L-2.2 8.2 L-1 5Z M1.5 2.5 L4.5 8 L2.2 8.2 L1 5Z" fill="#c1121f" stroke="#8f0e18" stroke-width=".5"/>`
      + `<circle cx="0" cy="1.8" r="1.7" fill="#f5c842" stroke="#8a6414" stroke-width=".5"/></g>`;
  }
  return base + deco;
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
// The presents under the tree look tossed there: each day's present has its own look (shape,
// size, wrap, ribbon, bow, tilt), seeded by its day, so it looks the same on every page load.
// Each is its own little SVG button with its day's number painted on the wrap in gold foil (no
// tags: the countdown to Christmas lives in the popup header).
const ADVENT_WRAPS = [ // [paper, ribbon, print]
  ["#c1121f", "#f5c842", "#ffffff"], ["#17703f", "#f5c842", "#d9f99d"], ["#1d4ed8", "#f1f5f9", "#93c5fd"],
  ["#7c3aed", "#f5c842", "#e9d5ff"], ["#9f1239", "#f5c842", "#fecdd3"], ["#0f766e", "#fde68a", "#99f6e4"],
  ["#be185d", "#f8fafc", "#fbcfe8"], ["#15803d", "#c1121f", "#ffffff"], ["#1e3a8a", "#c1121f", "#bfdbfe"],
  ["#0e7490", "#f8fafc", "#ffffff"],
];
// Base size of each shape in tree units (a 300px tree is 200 units wide): [width, height].
// Every face leaves room for a gold numeral at least 14px tall, even on the smallest (back) spots.
const ADVENT_SHAPES = { box: [50, 33], tall: [36, 50], cube: [38, 36], flat: [62, 29], hatbox: [42, 38] };
const ADVENT_SHAPE_ORDER = ["box", "tall", "cube", "flat", "hatbox"]; // any 5 days in a row: 5 shapes
const ADVENT_TILT_MAX = 10; // degrees, either way

// A tiny seeded random generator (mulberry32): the same day always gives the same present.
function adventRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The look of a day's present. Pure: depends on the day alone.
function adventLook(day) {
  const r = adventRng(day * 2654435761 + 97);
  const star = day === SANTA_ADVENT_STAR_DAY;
  const shape = star ? "cube" : ADVENT_SHAPE_ORDER[(day * 2) % ADVENT_SHAPE_ORDER.length];
  const [w0, h0] = ADVENT_SHAPES[shape];
  const w = Math.round(w0 * (0.94 + r() * 0.14)), h = Math.round(h0 * (0.98 + r() * 0.1));
  const [paper, ribbon, print] = star ? ["#9f1239", "#e8b923", "#fecdd3"] : ADVENT_WRAPS[(day * 7) % ADVENT_WRAPS.length];
  const wrap = star ? "solid" : ["solid", "stripes", "dots"][day % 3];
  // How the ribbon goes, always leaving a clear panel on the face for the numeral:
  // "vert" one ribbon down the front, off to one side; "lid" ribbon on the lid only; "band" a band
  // low around the box and a ribbon over the lid.
  const tie = { box: r() < 0.55 ? "vert" : "lid", flat: "vert", tall: r() < 0.5 ? "band" : "lid", cube: r() < 0.5 ? "band" : "lid", hatbox: "lid" }[shape];
  const bow = star || r() < 0.7;
  const sign = r() < 0.5 ? -1 : 1;
  const tilt = +(sign * (2 + r() * 7)).toFixed(1); // 2-9 degrees either way
  const rideDx = +((r() * 2 - 1) * 5).toFixed(1);
  const ribbonX = tie === "vert" ? +((r() < 0.5 ? -1 : 1) * w * 0.3).toFixed(1) : 0;
  return { day, shape, w, h, paper, ribbon, print, wrap, tie, bow, tilt, rideDx, ribbonX };
}

// Twenty-four overlapping ground spaces, filled from the center outwards. The
// geometry depends on the viewport, never on which gifts have been opened.
// c is the first space; h0-h22 are the other 23. Legacy h23 is reassigned.
const ADVENT_PILE_MAX = SANTA_ADVENT_SHOWN_MAX;
const ADVENT_PILE_SPOTS = [{ c: 1 }, ...Array.from({ length: ADVENT_PILE_MAX - 1 }, (_, h) => ({ h }))];
const ADVENT_PILE_LIP = 3.5;
const adventSpotHash = (d, salt = 0) => { let x = (d * 2654435761 + salt * 40503) >>> 0; x ^= x >> 13; x = (x * 1274126177) >>> 0; return ((x ^ (x >> 16)) >>> 0) / 4294967296; };

function adventPileLayout(days, today, span = 200, prior = {}, unit = 1, compact = false) {
  const all = [...new Set(days)].filter(d => Number.isInteger(d) && d >= 1 && d <= ADVENT_PILE_MAX).sort((a, b) => a - b);
  // Account for the real pixel minimum when choosing spacing, including in
  // short windows. Room for every shape is reserved even when the pile is sparse.
  const rad = deg => deg * Math.PI / 180;
  // Restore the original gift scale and tree-width footprint. Seeded slots
  // spread the first few packages around the tree rather than forming a row.
  const scale = (L, slot = 0) => Math.max(ADVENT_PRESENT_MIN_F / unit, (0.8 + adventSpotHash(slot + 1, 3) * 0.12) / Math.max(1, unit));
  const halfW = (L, slot) => ((L.w / 2 + 3) * Math.cos(rad(L.tilt)) + (L.h + ADVENT_PILE_LIP) * Math.abs(Math.sin(rad(L.tilt)))) * scale(L, slot);
  const placementOrder = [11,1,22,6,18,3,20,8,15,0,23,5,17,9,13,2,21,7,16,4,19,10,14,12];
  const margin = Math.min(span / 2, Math.max(...Array.from({length:24},(_,i)=>halfW(adventLook(i+1),i))) + 5);
  const cells = placementOrder.map(col => ({ col, cx: margin + col / 23 * (span - 2 * margin) }));
  const key = sp => sp?.c === 1 ? 0 : Number.isInteger(sp?.h) && sp.h >= 0 && sp.h < ADVENT_PILE_MAX - 1 ? sp.h + 1 : -1;
  const spots = {}, taken = new Set();
  // A reserved delivery spot takes precedence over a stale storage callback.
  // All other occupied spaces remain fixed, including across date rollover.
  const order = [...all.filter(d => d === today), ...all.filter(d => d !== today).reverse()];
  for (const day of order) {
    const i = key(prior?.[day]);
    if (i >= 0 && !taken.has(i)) { spots[day] = ADVENT_PILE_SPOTS[i]; taken.add(i); }
  }
  for (const day of order) {
    if (spots[day]) continue;
    const i = ADVENT_PILE_SPOTS.findIndex((_, n) => !taken.has(n));
    spots[day] = ADVENT_PILE_SPOTS[i];
    taken.add(i);
  }
  const items = all.map(day => {
    const i = key(spots[day]), cell = cells[i], L = adventLook(day), s = scale(L, i);
    // All packages stand on the ground. Shorter packages go in front of
    // taller neighbors, leaving their wrapping and lids peeking out.
    const jitter = (adventSpotHash(i + 1, 1) * 2 - 1) * 1.5;
    const cx = Math.max(4 + halfW(L, i), Math.min(span - 4 - halfW(L, i), cell.cx + jitter));
    // Tight piles use the base gift scale to leave more of each box exposed.
    return { day, cx, y: 0, s: compact ? s : s * 1.44,
      z: day === today ? 200000 : 100000 - Math.round(L.h * s) * 100 - Math.round(L.w * s),
      tilt: L.tilt, home: i - 1, bow: L.bow, carries: false, rider: false, look: L };
  });
  return { items, spots, hidden: 0, newest: all[all.length - 1] };
}

// The carried and placed versions share this exact destination calculation.
function adventPresentPlacement(it, t, ground, art, f) {
  const rad = it.tilt * Math.PI / 180;
  const hw = ((it.look.w / 2 + 3) * Math.cos(rad) + (it.look.h + ADVENT_PILE_LIP) * Math.abs(Math.sin(rad))) * f;
  const cx = Math.max(4 + hw, Math.min(t.vw - 4 - hw, t.pileLeft + it.cx * t.u));
  const left = Math.round(cx - art.ox);
  const bottom = Math.round(ground + Math.abs(Math.sin(rad)) * it.look.w * f / 2 - (art.height - art.oy));
  return { left, bottom, top: t.vh - bottom - art.height };
}

// The day numerals painted on the presents: Playfair Display Bold Italic lining figures (SIL Open
// Font License 1.1, Copyright 2017 The Playfair Display Project Authors), as outlines so they draw
// the same everywhere with no font to load. Each: [left, right, path], baseline at y=0, height 100.
const ADVENT_NUMERALS = [
  [6.0, 84.1, "M60.5 -100Q71.1 -100 77.6 -93.1Q84.1 -86.3 84.1 -70.9Q84.1 -60.9 81.2 -50.6Q78.4 -40.3 73.2 -30.9Q68 -21.5 61.1 -14.1Q54.2 -6.6 46.1 -2.4Q38 1.9 29.1 1.9Q18.7 1.9 12.3 -5.1Q6 -12 6 -27.1Q6 -37.1 8.8 -47.4Q11.6 -57.6 16.7 -67Q21.7 -76.5 28.6 -83.9Q35.5 -91.3 43.6 -95.6Q51.7 -100 60.5 -100ZM57.9 -97.5Q53.7 -97.5 49.3 -93.1Q44.9 -88.8 40.7 -81.2Q36.6 -73.5 33.2 -63.4Q29.9 -53.3 28 -41.6Q26 -29.8 26 -17.6Q26 -8.6 27.5 -4.6Q28.9 -0.6 32 -0.6Q36.1 -0.6 40.6 -4.9Q45 -9.3 49.2 -16.9Q53.3 -24.5 56.6 -34.6Q60 -44.7 62 -56.5Q64 -68.3 64 -80.5Q64 -89.6 62.5 -93.6Q60.9 -97.5 57.9 -97.5Z"],
  [9.3, 56.1, "M56.1 -100 29.1 0H9.3L32.3 -85.7Q28.3 -84.1 23.8 -82.4Q19.3 -80.7 12 -78.7L12.5 -81.6Q21.2 -84.1 29 -87.3Q36.8 -90.4 43.1 -93.8Q49.4 -97.1 53.3 -100Z"],
  [-4.3, 77.8, "M53.2 -100Q59.8 -100 65.4 -97.9Q71.1 -95.8 74.4 -91.6Q77.8 -87.4 77.8 -80.7Q77.8 -73.5 73.8 -67Q69.8 -60.5 63.2 -54.4Q56.6 -48.2 48.6 -42.3Q40.6 -36.4 32.4 -30.3Q24.2 -24.2 17.3 -17.9Q23.7 -18.6 29.9 -17.5Q36.1 -16.5 42 -15.2Q47.9 -14 53 -14Q59.1 -14 62.6 -16.3Q66.1 -18.7 66.1 -23.3Q66.1 -27 63.4 -30.3Q60.8 -33.7 55 -36L56.4 -38Q63.3 -35.3 67 -30.9Q70.8 -26.5 70.8 -20.1Q70.8 -15.1 68.2 -10.2Q65.7 -5.4 60.2 -2.3Q54.7 0.8 45.8 0.8Q40.6 0.8 35.5 -0.1Q30.5 -1.1 24.9 -2.1Q19.3 -3.2 12.3 -3.3Q7.3 -3.5 3.9 -2.8Q0.6 -2.1 -4.3 0L-3.6 -2.9Q13.3 -16.6 25.1 -27.6Q36.8 -38.6 44 -47.6Q51.1 -56.5 54.4 -64.2Q57.8 -71.9 57.8 -78.9Q57.8 -83.5 56.4 -87.1Q55 -90.7 52.1 -92.9Q49.2 -95 44.3 -95Q40 -95 35.5 -93.1Q30.9 -91.3 27 -88.2Q23.1 -85.2 20.8 -81.3Q18.4 -77.4 18.4 -73.4Q18.4 -69.8 20.4 -68.1Q22.4 -66.5 26.5 -66.5Q30.9 -66.5 34.5 -68.4Q38.1 -70.2 42 -73.7L43.6 -71.7Q39.2 -67.5 34.4 -65.6Q29.6 -63.7 25.6 -63.7Q23.3 -63.7 20.8 -64.5Q18.3 -65.2 16.7 -67.3Q15.1 -69.4 15.1 -73.3Q15.1 -78.7 18.4 -83.5Q21.6 -88.4 27.1 -92Q32.5 -95.7 39.3 -97.9Q46.1 -100 53.2 -100Z"],
  [-0.6, 77.6, "M56.4 -100Q65.5 -100 71.5 -96.5Q77.6 -92.9 77.6 -85.6Q77.6 -79.9 74 -74.6Q70.5 -69.3 64.8 -64.9Q59 -60.5 52.5 -57.5Q46 -54.4 40.2 -53.3Q48.8 -52.9 55.9 -50.5Q63 -48.1 67.2 -43.3Q71.5 -38.5 71.5 -30.9Q71.5 -23.7 67.6 -17.7Q63.7 -11.6 57.1 -7.3Q50.6 -2.9 42.5 -0.5Q34.3 1.9 25.9 1.9Q19.7 1.9 14.4 0.6Q9.1 -0.8 5.5 -3.5Q2.9 -5.5 1.2 -8.3Q-0.6 -11.1 -0.6 -14.3Q-0.6 -17.3 0.9 -20.2Q2.4 -23.1 5.3 -24.9Q8.2 -26.7 12.5 -26.7Q16.6 -26.7 19.3 -24.7Q21.9 -22.7 21.9 -18.7Q21.9 -14 18.5 -10Q15.1 -6.1 10 -5Q11.4 -3.5 14.9 -2.2Q18.4 -1 23 -1Q30.2 -1 36.5 -4.6Q42.8 -8.2 46.7 -15Q50.7 -21.9 50.7 -31.4Q50.7 -40.4 47.2 -45.8Q43.6 -51.1 37.7 -51.7Q36 -50.6 34.2 -49.6Q32.4 -48.6 30.9 -48.6Q30.1 -48.6 29.3 -49.1Q28.5 -49.6 28.5 -50.6Q28.5 -52.1 30.1 -52.7Q31.7 -53.3 33.7 -53.4Q35.6 -53.5 36.6 -53.3Q42.1 -55.7 46.7 -59.9Q51.2 -64.1 53.9 -69.8Q56.6 -75.5 56.6 -82.1Q56.6 -87.7 54.4 -91.2Q52.1 -94.7 46 -94.7Q41.8 -94.7 37.3 -92.9Q32.8 -91.1 29.1 -88.1Q25.3 -85 23 -81.2Q20.6 -77.4 20.6 -73.4Q20.6 -69.8 22.7 -68.1Q24.8 -66.5 28.7 -66.5Q33.1 -66.5 36.7 -68.4Q40.3 -70.2 44.2 -73.7L45.8 -71.7Q41.4 -67.5 36.6 -65.6Q31.9 -63.7 27.8 -63.7Q25.5 -63.7 23 -64.5Q20.5 -65.2 18.9 -67.3Q17.3 -69.4 17.3 -73.3Q17.3 -78.7 20.6 -83.5Q23.8 -88.4 29.4 -92Q34.9 -95.7 41.9 -97.9Q48.9 -100 56.4 -100Z"],
  [-3.2, 74.4, "M70.8 -100 71.1 -96.4 4.7 -28.1 10.5 -36.1H72.6L68.7 -21.1H-2.9L-3.2 -24ZM74.4 -100 47.6 0H30.7L51.7 -78.4L70.8 -100Z"],
  [-0.4, 81.2, "M79.5 -100.7 81.2 -99.7Q77 -89.2 70.9 -83.5Q64.8 -77.8 57.1 -77.8Q52.8 -77.8 47.5 -79.2Q42.2 -80.6 37.2 -81.9Q32.1 -83.1 27.8 -82.7L16.1 -48.5Q22.3 -55 29.7 -58Q37.1 -60.9 45.4 -60.9Q57.6 -60.9 63.6 -55.6Q69.5 -50.3 69.5 -41.1Q69.5 -33.2 66 -25.6Q62.5 -18 56.2 -11.8Q50 -5.5 41.6 -1.8Q33.2 1.9 23.4 1.9Q17.3 1.9 13.1 0.4Q8.9 -1.1 5.7 -3.6Q3 -6 1.3 -8.9Q-0.4 -11.8 -0.4 -15.2Q-0.4 -18.3 1.1 -21.3Q2.6 -24.4 5.6 -26.5Q8.6 -28.5 12.7 -28.5Q17 -28.5 19.6 -26.2Q22.2 -24 22.2 -19.7Q22.2 -16.2 20.6 -13.1Q19 -10 16.3 -7.8Q13.6 -5.7 10.1 -5Q11.2 -3.3 15 -1.9Q18.7 -0.4 22.9 -0.4Q29.4 -0.4 34.2 -4.2Q39.1 -7.9 42.2 -13.9Q45.4 -19.9 47.1 -26.7Q48.8 -33.5 48.8 -39.5Q48.8 -45.6 47.1 -49.1Q45.4 -52.6 42.5 -54.2Q39.5 -55.7 35.7 -55.7Q32.7 -55.7 29.5 -54.6Q26.3 -53.6 22.6 -51.1Q18.8 -48.6 14 -44H11.5L30.2 -97.9Q35.9 -98.2 41.2 -97.3Q46.5 -96.4 52.1 -95.4Q57.8 -94.5 64.4 -94.5Q69.5 -94.5 73.1 -95.8Q76.7 -97.1 79.5 -100.7Z"],
  [5.0, 86.7, "M64.8 -100Q70.2 -100 75.2 -98.4Q80.2 -96.8 83.4 -93.7Q86.7 -90.6 86.7 -85.9Q86.7 -82.7 85 -79.6Q83.4 -76.6 80.3 -74.7Q77.3 -72.7 72.7 -72.7Q68.4 -72.7 65.8 -74.7Q63.2 -76.7 63.2 -80.7Q63.2 -85.6 66.6 -89.6Q70.1 -93.6 75.3 -95Q74.2 -96 71.8 -96.7Q69.4 -97.4 66.9 -97.4Q60.4 -97.4 54.3 -92.8Q48.2 -88.2 42.8 -80.2Q37.4 -72.2 33.4 -62Q29.4 -51.8 27.1 -40.4Q24.9 -29.1 24.9 -18Q24.9 -11.6 25.7 -7.9Q26.5 -4.2 28.3 -2.5Q30.2 -0.8 33.2 -0.8Q37.7 -0.8 41.5 -3.9Q45.3 -7.1 48.2 -12.1Q51.1 -17.2 53.2 -23.1Q55.3 -29.1 56.3 -34.8Q57.3 -40.6 57.3 -44.9Q57.3 -51.9 54.8 -54.9Q52.4 -57.9 48.5 -57.9Q45.6 -57.9 41.6 -55.9Q37.5 -53.9 33.4 -49Q29.4 -44 25.8 -35L24.2 -36.1Q27.7 -46.1 32.8 -51.7Q38 -57.3 44 -59.7Q50 -62 55.8 -62Q65.1 -62 71.3 -57.1Q77.4 -52.2 77.4 -41.3Q77.4 -33.4 74 -25.7Q70.5 -18 64.3 -11.8Q58 -5.5 49.4 -1.8Q40.9 1.9 30.5 1.9Q18.3 1.9 11.6 -4.4Q5 -10.7 5 -24.7Q5 -34.3 8 -44.7Q10.9 -55.1 16.5 -65Q22 -74.9 29.6 -82.8Q37.1 -90.7 46.1 -95.4Q55 -100 64.8 -100Z"],
  [13.0, 93.4, "M36.8 -100.3Q43.9 -100.3 49.4 -98.7Q54.8 -97.1 60.2 -95.4Q65.7 -93.6 72.3 -93.4Q77.3 -93.2 81.9 -94.4Q86.6 -95.6 88.9 -99.4H93.4Q86.8 -91.1 79.4 -82.5Q72 -73.8 65 -64.2Q57.9 -54.6 52.1 -43.5Q46.4 -32.4 43.2 -19.4Q42.2 -15.5 41.8 -12.5Q41.3 -9.4 40.7 -7.6Q39.6 -3.6 36.7 -0.8Q33.8 1.9 28.5 1.9Q23.7 1.9 21.9 -0.6Q20.1 -3 20.4 -7.3Q20.9 -14.4 24.9 -22.2Q28.9 -30.1 35.2 -38.3Q41.4 -46.5 48.8 -54.6Q56.2 -62.7 63.5 -70.2Q70.8 -77.7 76.9 -84.1Q83.1 -90.4 86.6 -95.2Q86.6 -95.2 87.4 -95.6Q88.2 -96.1 88.2 -96.1Q79.6 -87 70.6 -83.4Q61.6 -79.8 53.5 -79.8Q48.5 -79.8 44.5 -80.6Q40.4 -81.4 36.8 -82.2Q33.2 -83 29.4 -83Q24.1 -83 21.3 -80.7Q18.4 -78.5 18.4 -74.5Q18.4 -69 23.7 -65.2Q28.9 -61.4 37.3 -59.7L36.6 -57.3Q24.8 -59.6 18.9 -65Q13 -70.5 13 -79.4Q13 -84.2 15 -89Q17 -93.8 22.2 -97Q27.4 -100.3 36.8 -100.3Z"],
  [-0.4, 80.9, "M57.9 -100Q64.4 -100 69.6 -98.4Q74.8 -96.8 77.8 -93.6Q80.9 -90.3 80.9 -85.2Q80.9 -80.1 77.8 -75.5Q74.8 -70.9 69.8 -67.1Q64.8 -63.3 59.2 -60.2Q53.6 -57.1 48.5 -54.8L47.9 -56Q51.8 -59 55.1 -63.8Q58.3 -68.6 60.2 -74.3Q62.2 -80.1 62.2 -86.1Q62.2 -97.5 54.4 -97.5Q50.4 -97.5 46.9 -94.8Q43.4 -92.1 41.1 -87.7Q38.9 -83.2 38.9 -77.8Q38.9 -71.6 42 -66.9Q45 -62.2 49.5 -58.2Q54 -54.2 58.4 -50Q62.9 -45.8 65.9 -40.8Q69 -35.7 69 -28.9Q69 -22.2 65.6 -16.5Q62.2 -10.8 56.3 -6.7Q50.4 -2.6 42.8 -0.3Q35.2 1.9 26.9 1.9Q19.4 1.9 13.2 0Q7.1 -1.9 3.3 -5.9Q-0.4 -9.8 -0.4 -16.2Q-0.4 -22.2 2.9 -27.4Q6.2 -32.7 11.8 -37.1Q17.3 -41.6 24 -45Q30.7 -48.5 37.4 -51L38 -49.9Q32.8 -46.4 28.5 -40.9Q24.2 -35.5 21.7 -28.6Q19.3 -21.7 19.3 -14.3Q19.3 -8.2 21.5 -4.4Q23.8 -0.6 29.6 -0.6Q34.9 -0.6 39.6 -3.6Q44.3 -6.6 47.2 -12Q50.1 -17.3 50.1 -23.8Q50.1 -30.6 47.2 -35.6Q44.3 -40.6 40 -44.7Q35.7 -48.9 31.4 -53Q27.1 -57.1 24.2 -61.8Q21.3 -66.6 21.3 -73.1Q21.3 -79.2 24.4 -84.1Q27.4 -89.1 32.5 -92.6Q37.7 -96.1 44.3 -98.1Q50.8 -100 57.9 -100Z"],
  [2.8, 84.5, "M58.9 -100Q71.1 -100 77.8 -93.8Q84.5 -87.5 84.5 -74Q84.5 -64 81.4 -53.5Q78.4 -42.9 72.9 -33Q67.3 -23.1 59.8 -15.2Q52.2 -7.3 43.4 -2.7Q34.5 1.9 24.7 1.9Q19.4 1.9 14.3 0.3Q9.3 -1.2 6 -4.4Q2.8 -7.6 2.8 -12.3Q2.8 -15.5 4.4 -18.5Q6 -21.5 9.1 -23.4Q12.2 -25.3 16.6 -25.3Q20.9 -25.3 23.5 -23.3Q26.2 -21.2 26.2 -17.2Q26.2 -12.6 22.9 -8.7Q19.7 -4.8 14.3 -3.5Q15.2 -2.4 17.7 -1.5Q20.2 -0.6 23.1 -0.6Q29.4 -0.6 35.4 -5.1Q41.4 -9.6 46.7 -17.5Q51.9 -25.5 56 -35.7Q60 -46 62.3 -57.5Q64.5 -69.1 64.5 -80.9Q64.5 -87.5 63.4 -91.1Q62.3 -94.6 60.5 -95.9Q58.6 -97.2 56.2 -97.2Q51.8 -97.2 48 -94.3Q44.2 -91.3 41.2 -86.4Q38.2 -81.4 36.1 -75.6Q34.1 -69.7 33.1 -63.7Q32.1 -57.8 32.1 -52.9Q32.1 -46.1 34.6 -43.1Q37.1 -40.2 41 -40.2Q43.9 -40.2 47.8 -42.1Q51.7 -44 55.9 -49Q60.1 -54 63.7 -63L65.1 -61.9Q61.6 -51.9 56.4 -46.3Q51.2 -40.6 45.4 -38.3Q39.5 -36 33.8 -36Q24.4 -36 18.2 -40.9Q12 -45.8 12 -56.5Q12 -64.5 15.4 -72.3Q18.8 -80.1 25.1 -86.3Q31.3 -92.5 39.9 -96.3Q48.5 -100 58.9 -100Z"],
];

const ADVENT_NUMERAL_MIN = 14; // px: the numeral's height never goes below this
// The day's number in gold foil: light to deep gold, a fine dark-gold edge, a soft shadow and a
// thin highlight. Fitted to (and centered in) a panel of the face; height in px is at least 14.
function adventNumeral(day, p, panel, atX = 0) {
  const digits = String(day).split("").map(Number).map((d) => ADVENT_NUMERALS[d]);
  const gap = -3; // italic figures tuck together a little
  let x = 0;
  const placed = digits.map(([l, r, d], i) => { const at = i ? x + gap - l : -l; x = at + r; return [at, d]; });
  const wid = x, m = 0.6;
  const N = Math.max(ADVENT_NUMERAL_MIN, Math.min(panel.h - 2 * m, ((panel.w - 2 * m) * 100) / wid, 26));
  const k = N / 100;
  const cy = panel.y + panel.h / 2;
  // Centered on the panel, or on atX (the part of the face left in view), never off the panel.
  const cx = Math.max(panel.x + (wid * k) / 2 + m, Math.min(panel.x + panel.w - (wid * k) / 2 - m, atX || panel.x + panel.w / 2));
  const tx = cx - (wid * k) / 2, ty = cy + N / 2;
  const glyphs = (attrs) => placed.map(([at, d]) => `<path transform="translate(${at.toFixed(1)} 0)" d="${d}" ${attrs}/>`).join("");
  const svg = `<g class="numeral" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(4)})">` +
    `<g transform="translate(${(0.7 / k).toFixed(1)} ${(1 / k).toFixed(1)})">${glyphs('fill="rgba(35,15,0,.5)"')}</g>` +
    glyphs(`fill="none" stroke="#5c3806" stroke-width="${(1.5 / k).toFixed(1)}" stroke-linejoin="round"`) +
    glyphs(`fill="url(#${p}fo)"`) +
    glyphs(`fill="url(#${p}fs)"`) + `</g>`;
  return { svg, height: N, width: wid * k, box: { x: tx, y: ty - N, w: wid * k, h: N } };
}
function adventFoilDefs(p) {
  return `<linearGradient id="${p}fo" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#fff7cf"/>` +
    `<stop offset=".28" stop-color="#f6d66e"/><stop offset=".52" stop-color="#d4a12a"/><stop offset=".7" stop-color="#f2cf63"/>` +
    `<stop offset="1" stop-color="#8f5e0e"/></linearGradient>` +
    `<linearGradient id="${p}fs" x1="0" y1="0" x2="1" y2="1"><stop offset=".26" stop-color="#fff" stop-opacity="0"/>` +
    `<stop offset=".33" stop-color="#fff" stop-opacity=".75"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
}

// One present, drawn at f px per unit, tilted, its bottom center at (ox, oy) inside the SVG.
// Returns the SVG, its size, the bottom-center point and the two top corners of its ribbon/lid
// (where a tag can hang), all in the SVG's px.
let adventSeq = 0;
function adventPresentSVG(day, { f = 1, tilt = null, bow = null, look = null, nx = 0 } = {}) {
  const L = look || adventLook(day);
  const p = `ap${++adventSeq}`;
  const T = tilt == null ? L.tilt : tilt, B = bow == null ? L.bow : bow;
  const w = L.w * f, h = L.h * f, lidH = Math.max(5, Math.min(10, L.h * 0.24)) * f, lip = ADVENT_PILE_LIP * f;
  const rw = Math.max(3.4, L.w * 0.13) * f, rx = L.ribbonX * f;
  const bowR = B ? Math.max(6, L.w * 0.17) * f : 0;
  const pad = 4 * f + 2;
  const reach = Math.hypot(w / 2 + 3 * f, h + lip + bowR * 1.3); // farthest point from the bottom center
  const W = Math.ceil(reach * 2 + pad * 2), H = Math.ceil(reach + pad + 4 * f);
  const ox = W / 2, oy = H - 3 * f;
  const fx = (n) => n.toFixed(2);
  const shade = (shape) => shape(`url(#${p}dk)`) + shape(`url(#${p}sh)`).replace(/^<(\w+) /, '<$1 opacity=".5" ');
  const paint = (shape) => shape(L.paper) + (L.wrap !== "solid" ? shape(`url(#${p}pr)`) : "") + shade(shape);
  const hat = L.shape === "hatbox";
  const ey = hat ? Math.max(3.5 * f, w * 0.14) : 0; // hatbox: the ellipse's half-height
  const top = -h; // lid top (front edge)
  const lidBot = -h + lidH;
  const m = 1.1 * f; // the numeral's panel keeps this far from the ribbon and the edges
  let panel;
  const ribbonPath = (y0, y1) => `<rect x="${fx(rx - rw / 2)}" y="${fx(y0)}" width="${fx(rw)}" height="${fx(y1 - y0)}" fill="${L.ribbon}"/>` +
    `<rect x="${fx(rx - rw / 2)}" y="${fx(y0)}" width="${fx(rw * 0.32)}" height="${fx(y1 - y0)}" fill="#fff" opacity=".22"/>`;
  let body, lid;
  if (hat) {
    const sideD = `M${fx(-w / 2)} ${fx(lidBot)} L${fx(-w / 2)} ${fx(-ey)} A${fx(w / 2)} ${fx(ey)} 0 0 0 ${fx(w / 2)} ${fx(-ey)} L${fx(w / 2)} ${fx(lidBot)}Z`;
    const lw = w / 2 + 1.6 * f;
    const lidD = `M${fx(-lw)} ${fx(top)} L${fx(-lw)} ${fx(lidBot)} A${fx(lw)} ${fx(ey)} 0 0 0 ${fx(lw)} ${fx(lidBot)} L${fx(lw)} ${fx(top)}Z`;
    body = paint((c) => `<path d="${sideD}" fill="${c}"/>`) +
      `<path d="${sideD}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="${fx(0.7 * f)}"/>`;
    // The front of the drum, under the lid's rim and above its bottom curve.
    panel = { x: -w / 2 + w * 0.14, y: lidBot + ey + m * 0.5, w: w * 0.72, h: -(lidBot + ey) - m };
    lid = paint((c) => `<path d="${lidD}" fill="${c}"/>`) +
      `<ellipse cx="0" cy="${fx(top)}" rx="${fx(lw)}" ry="${fx(ey)}" fill="${L.paper}"/>` +
      (L.wrap !== "solid" ? `<ellipse cx="0" cy="${fx(top)}" rx="${fx(lw)}" ry="${fx(ey)}" fill="url(#${p}pr)"/>` : "") +
      `<ellipse cx="0" cy="${fx(top)}" rx="${fx(lw)}" ry="${fx(ey)}" fill="#fff" opacity=".28"/>` +
      ribbonPath(top - ey * 0.9, lidBot + ey * 0.9) +
      `<path d="${lidD}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="${fx(0.7 * f)}"/>` +
      `<ellipse cx="0" cy="${fx(top)}" rx="${fx(lw)}" ry="${fx(ey)}" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="${fx(0.6 * f)}"/>`;
  } else {
    const lw = w / 2 + 1.6 * f;
    const face = (c) => `<rect x="${fx(-w / 2)}" y="${fx(lidBot)}" width="${fx(w)}" height="${fx(-lidBot)}" rx="${fx(1.4 * f)}" fill="${c}"/>`;
    const lidR = (c) => `<rect x="${fx(-lw)}" y="${fx(top)}" width="${fx(lw * 2)}" height="${fx(lidH)}" rx="${fx(1.6 * f)}" fill="${c}"/>`;
    const dx = lip * 0.9; // the top face, seen from a little above
    const topD = `M${fx(-lw)} ${fx(top)} L${fx(-lw + dx)} ${fx(top - lip)} L${fx(lw + dx)} ${fx(top - lip)} L${fx(lw)} ${fx(top)}Z`;
    const ribTop = `M${fx(rx - rw / 2)} ${fx(top)} L${fx(rx - rw / 2 + dx)} ${fx(top - lip)} L${fx(rx + rw / 2 + dx)} ${fx(top - lip)} L${fx(rx + rw / 2)} ${fx(top)}Z`;
    const faceH = -lidBot;
    const bandH = rw, bandY = -faceH * 0.24 - bandH / 2; // "band": low around the box
    body = paint(face) + (L.tie === "vert" ? ribbonPath(lidBot, 0) : "") +
      (L.tie === "band" ? `<rect x="${fx(-w / 2)}" y="${fx(bandY)}" width="${fx(w)}" height="${fx(bandH)}" fill="${L.ribbon}"/>` +
        `<rect x="${fx(-w / 2)}" y="${fx(bandY)}" width="${fx(w)}" height="${fx(bandH * 0.3)}" fill="#fff" opacity=".22"/>` : "") +
      `<rect x="${fx(-w / 2)}" y="${fx(lidBot)}" width="${fx(w)}" height="${fx(2.2 * f)}" fill="#000" opacity=".16"/>` +
      `<rect x="${fx(-w / 2)}" y="${fx(lidBot)}" width="${fx(w)}" height="${fx(-lidBot)}" rx="${fx(1.4 * f)}" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="${fx(0.7 * f)}"/>`;
    const y0 = lidBot + 1.2 * f, y1 = L.tie === "band" ? bandY - m : -m;
    if (L.tie === "vert") {
      panel = rx < 0 ? { x: rx + rw / 2 + m, y: y0, w: w / 2 - rx - rw / 2 - 2 * m, h: y1 - y0 }
        : { x: -w / 2 + m, y: y0, w: rx - rw / 2 + w / 2 - 2 * m, h: y1 - y0 };
    } else panel = { x: -w / 2 + m, y: y0, w: w - 2 * m, h: y1 - y0 };
    lid = `<path d="${topD}" fill="${L.paper}"/>` + (L.wrap !== "solid" ? `<path d="${topD}" fill="url(#${p}pr)"/>` : "") +
      `<path d="${topD}" fill="#fff" opacity=".3"/><path d="${ribTop}" fill="${L.ribbon}"/>` +
      paint(lidR) + ribbonPath(top, lidBot) +
      `<rect x="${fx(-lw)}" y="${fx(top)}" width="${fx(lw * 2)}" height="${fx(lidH)}" rx="${fx(1.6 * f)}" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="${fx(0.7 * f)}"/>`;
  }
  const numeral = adventNumeral(day, p, panel, nx * f);
  body += numeral.svg;
  // The bow (or a flat knot), on the top face where the ribbon crosses.
  const kx = hat ? 0 : rx + lip * 0.45, ky = hat ? top : top - lip * 0.5;
  const knot = B
    ? `<path d="M${fx(kx)} ${fx(ky)} C${fx(kx - bowR * 0.3)} ${fx(ky - bowR * 1.15)} ${fx(kx - bowR * 1.5)} ${fx(ky - bowR * 1.05)} ${fx(kx - bowR * 1.2)} ${fx(ky - bowR * 0.05)} C${fx(kx - bowR)} ${fx(ky + bowR * 0.25)} ${fx(kx - bowR * 0.35)} ${fx(ky + bowR * 0.15)} ${fx(kx)} ${fx(ky)}Z ` +
      `M${fx(kx)} ${fx(ky)} C${fx(kx + bowR * 0.3)} ${fx(ky - bowR * 1.15)} ${fx(kx + bowR * 1.5)} ${fx(ky - bowR * 1.05)} ${fx(kx + bowR * 1.2)} ${fx(ky - bowR * 0.05)} C${fx(kx + bowR)} ${fx(ky + bowR * 0.25)} ${fx(kx + bowR * 0.35)} ${fx(ky + bowR * 0.15)} ${fx(kx)} ${fx(ky)}Z" fill="${L.ribbon}" stroke="rgba(0,0,0,.3)" stroke-width="${fx(0.6 * f)}"/>` +
      `<path d="M${fx(kx - 0.6 * f)} ${fx(ky)} l${fx(-bowR * 0.55)} ${fx(bowR * 0.75)} l${fx(bowR * 0.28)} ${fx(-bowR * 0.06)} M${fx(kx + 0.6 * f)} ${fx(ky)} l${fx(bowR * 0.55)} ${fx(bowR * 0.75)} l${fx(-bowR * 0.28)} ${fx(-bowR * 0.06)}" fill="${L.ribbon}" stroke="${L.ribbon}" stroke-width="${fx(rw * 0.5)}" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<circle cx="${fx(kx)}" cy="${fx(ky)}" r="${fx(bowR * 0.3)}" fill="${L.ribbon}" stroke="rgba(0,0,0,.3)" stroke-width="${fx(0.6 * f)}"/>`
    : `<ellipse cx="${fx(kx)}" cy="${fx(ky)}" rx="${fx(rw * 0.75)}" ry="${fx(rw * 0.45)}" fill="${L.ribbon}" stroke="rgba(0,0,0,.25)" stroke-width="${fx(0.5 * f)}"/>`;
  const pr = 5.5 * f;
  const print = L.wrap === "stripes"
    ? `<pattern id="${p}pr" patternUnits="userSpaceOnUse" width="${fx(pr)}" height="${fx(pr)}" patternTransform="rotate(35)"><rect width="${fx(pr * 0.42)}" height="${fx(pr)}" fill="${L.print}" opacity=".55"/></pattern>`
    : L.wrap === "dots"
      ? `<pattern id="${p}pr" patternUnits="userSpaceOnUse" width="${fx(pr * 1.3)}" height="${fx(pr * 1.3)}"><circle cx="${fx(pr * 0.33)}" cy="${fx(pr * 0.33)}" r="${fx(0.95 * f)}" fill="${L.print}" opacity=".7"/><circle cx="${fx(pr * 0.98)}" cy="${fx(pr * 0.98)}" r="${fx(0.95 * f)}" fill="${L.print}" opacity=".7"/></pattern>`
      : "";
  const rot = (x, y) => { // a local point -> SVG px (after the tilt about the bottom center)
    const a = (T * Math.PI) / 180;
    return { x: ox + x * Math.cos(a) - y * Math.sin(a), y: oy + x * Math.sin(a) + y * Math.cos(a) };
  };
  const svg = `<svg class="advent-box" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" overflow="visible">
    ${adventDefs(p)}<defs>${print}${adventFoilDefs(p)}</defs>
    <ellipse class="shadow" cx="${fx(ox)}" cy="${fx(oy)}" rx="${fx(w / 2 + 3 * f)}" ry="${fx(2.4 * f)}" fill="rgba(20,30,50,.22)"/>
    <g transform="translate(${fx(ox)} ${fx(oy)}) rotate(${T})">
      <g class="body">${body}</g>
      <g class="lid">${lid}${knot}</g>
    </g>
  </svg>`;
  const lw = w / 2 + 1.6 * f;
  return {
    svg, width: W, height: H, ox, oy, look: L, numeral: { height: numeral.height, box: numeral.box, panel },
    corners: { [-1]: rot(-lw + 1.5 * f, top + 1.5 * f), 1: rot(lw - 1.5 * f, top + 1.5 * f) },
    lidTop: rot(0, top - lip).y, bodyTop: rot(0, top).y, boxCx: rot(0, top).x,
  };
}

// ------------------------------------------------------------------ tree lights
// The advent tree's own string of lights: switched on when the star is placed. Swags wrap the
// cone from the bottom up; bulbs sit along them, kept clear of every ornament slot. Computed once.
const ADVENT_LIGHTS = (() => {
  // Half-width of the cone's branches (image px) at height y, a little inside the needle tips.
  const half = (y) => Math.max(0, Math.min(124, 8 + (y - 40) * 0.36));
  const cxAt = 140;
  // Keep-clear zones: a disc around each ornament's body (and a larger one around the star).
  const zones = ADVENT_SLOTS.map(([x, y], i) => (i === SANTA_ADVENT_STAR_SLOT
    ? [x, y - ADVENT_STAR_LIFT, 30]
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
const ADVENT_TREE_MIN = 220; // px: the tree's least height, so tiny windows still have a usable tree
const ADVENT_TREE_SHARE = 0.5; // the tree stands this share of the window tall
const ADVENT_TREE_MAX_SHARE = 0.6; // ...but never more than this share of a very short window
const ADVENT_PRESENT_MIN_F = 0.8; // px per unit: presents never get smaller (their numerals stay >= 14px and fit)

const Advent = (() => {
  let raw = null; // chrome.storage.local santaAdvent, as last read
  let installedAt = 0; // chrome.storage.local santaInstalledAt
  let next = null; // approval from the worker: { day, deliver } or { day: 25, wave }
  let forced = null; // Try-it: { day, deliver, preview } or { wave }
  let hold = 0; // today's present is on its way with Santa: not under the tree yet
  let preview = 0; // Try-it present (not in storage), shown with the pile
  let replayingDay = 0; // hide the old ornament during delivery on this tab
  let stripped = new Set(); // ornaments elves have taken during dismantle
  let dismantling = false;
  let placedNoDrop = 0; // delivery just set this day down by hand: render it in place, no drop-in
  let flying = 0; // day whose ornament is in the user's hand (just opened): not drawn on the tree yet
  let lifting = 0; // day of a placed ornament the user picked up to move: not drawn on the tree
  let liftingCane = -1; // index of a tree cane the user picked up to move: not drawn on the tree
  let dragging = false; // an ornament is being dragged: the tree never fades meanwhile
  let cascadeNext = false; // light the tree's string with the cascade on the next paint
  let opening = null; // the present being opened
  const sceneHolds = new Set(); // overlapping openings keep the whole Advent scene readable
  let scenePinned = false; // an opening stays readable until the pointer fully leaves the scene
  let treeWrap = null;
  let pileLayer = null;
  let todayLayer = null;
  let treeSvg = null, lightsSvg = null;
  let reveal = null; // AbortController for a running reveal
  let moveCtl = null; // AbortController for a placed ornament being moved
  let caneCtl = null; // AbortController for a tree cane being moved
  let resizeT = null;
  let mx = -1, my = -1, hoverRaf = 0;
  let deliverySpot = null; // exact reserved space, retained through placement/storage callbacks
  let pileSpots = {}; // where each waiting present sits (state.pile, kept until it is opened)
  let bulk = null; // open-all in progress: Set of days whose ornaments are still flying
  let sign = null; // the magic sign: { node, btn, going }
  let signDragged = false; // the elf drags the sign out once per page load
  let signT = null;
  let signClaim = null;
  let lifetime = new AbortController();
  const pending = new Set();
  function later(fn, ms) {
    const signal = lifetime.signal;
    const id = setTimeout(() => {
      pending.delete(id);
      if (!signal.aborted && treeWrap?.isConnected && activeHere() && canAnimateHere()) fn();
    }, ms);
    pending.add(id);
    return id;
  }
  const pile = new Map(); // day -> { node, day, art, item }
  const revealNodes = new Set(); // the waiting ornament and the joke card, while they are up
  const reduced = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  const now = () => new Date();
  const state = () => santaAdventState(raw, now());
  const on = () => Boolean(settings.santaActs?.advent);
  const hungCount = () => Object.keys(state()?.hung || {}).length;
  const caneCount = () => state()?.canes?.length || 0;
  const starHung = () => state()?.hung?.[SANTA_ADVENT_STAR_DAY] != null && replayingDay !== SANTA_ADVENT_STAR_DAY && flying !== SANTA_ADVENT_STAR_DAY && !bulk?.has(SANTA_ADVENT_STAR_DAY);
  const activeHere = () => isActiveHere() && !document.fullscreenElement;
  // Sparkles over the advent tree (the default spark sits under it).
  const glint = (x, y, gold) => {
    if (!treeWrap?.isConnected || !activeHere() || !canAnimateHere()) return;
    sparkle(x, y, gold);
    const n = layer?.lastElementChild;
    if (n?.classList?.contains("spark")) n.style.zIndex = "43";
  };

  // The presents waiting under the tree, oldest first.
  function pileDays() {
    if (!on()) return [];
    const days = santaAdventPile(raw, now(), installedAt).filter((d) => d !== hold);
    if (preview && !days.includes(preview)) days.push(preview);
    return days.sort((a, b) => a - b);
  }

  function wantsTree() {
    if (state()?.closed) return false;
    if (!on() || !santaAdventSeason(now())) return false;
    return Boolean(santaAdventDay(now())) || santaAdventChristmas(now()) || hungCount() > 0 || caneCount() > 0 || pileDays().length > 0;
  }
  // Ask the worker for a delivery (a new day's present, or the Christmas wave) on the next appearance?
  function wantsPresent() {
    if (!on() || opening) return false;
    const s = state(), d = now();
    if (!s) return false;
    if (santaAdventDismantleDue(raw, d)) return true;
    if (santaAdventChristmas(d)) return !s.waved;
    const day = santaAdventDay(d);
    return Boolean(day) && !s.opened[day] && !s.shown[day];
  }

  // ------- where the tree stands: 1/2 of the window tall (at least ADVENT_TREE_MIN), at the right
  // edge almost wholly on screen (screen edge = image x SANTA_ADVENT_EDGE_X), planted in its
  // snow bank.
  function treeBox() {
    const vh = window.innerHeight;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const th = Math.round(Math.min(vh * ADVENT_TREE_MAX_SHARE, Math.max(ADVENT_TREE_MIN, vh * ADVENT_TREE_SHARE)));
    const ki = th / SANTA_ADVENT_ART.h; // px per image px
    const width = SANTA_ADVENT_ART.w * ki;
    const left = vw - SANTA_ADVENT_EDGE_X * ki;
    const u = width / 200; // px per present unit (a tree is 200 units wide)
    // The presents: 24 overlapping ground spaces around the tree, all on screen, gathered on
    // the snow bank.
    // Keep the original footprint for the early gifts; later deliveries can
    // use more of the ground instead of enlarging or stacking the packages.
    const day = santaAdventDay(now()) || ADVENT_PILE_MAX;
    const footprint = 200 + Math.max(0, day - 8) * 12.5;
    const compact = vw <= 420 && day >= 20;
    const span = compact ? (vw - 8) / u : Math.min(footprint, (vw - 8) / u);
    const pileLeft = Math.max(4, Math.min(left + (200 - span) * u / 2, vw - 4 - span * u));
    return { left, width, height: th, ki, k: u, u, vw, vh, span, pileLeft, compact, top: vh + 6 - th };
  }
  function layoutTree() {
    if (!treeWrap) return;
    const t = treeBox();
    treeWrap.style.left = `${t.left.toFixed(1)}px`;
    treeWrap.style.width = `${t.width.toFixed(1)}px`;
    treeWrap.style.height = `${t.height}px`;
    // A snowflake ornamented on the tree rides along as it rescales.
    if (typeof SnowControl !== "undefined") SnowControl.treeChanged?.();
  }

  // ------- the tree: its own pine, in front of everything, never catching a click itself. Its
  // string of lights (once the star is up) and the placed ornaments are drawn inside it, so they
  // fade with it on hover and scale with it. Lights are behind the ornaments.
  function mountTree() {
    ensureStage();
    treeWrap?.remove();
    treeWrap = el("div", { className: "advent-tree" }, layer);
    el("img", { className: "tree-img", src: url("images/pine.webp"), alt: "" }, treeWrap);
    // The snow bank the tree stands in: a soft mound over the trunk's foot, wider than the tree
    // so the presents gather on it. It fades with the tree; the presents (drawn later, in front)
    // never do.
    const bank = el("div", { className: "advent-bank", "aria-hidden": "true" }, treeWrap);
    bank.innerHTML = `<svg viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="advbank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eef6fd"/><stop offset="1" stop-color="#d7e8f6"/></linearGradient></defs>
      <ellipse cx="150" cy="60" rx="146" ry="7" fill="rgba(70,110,160,.16)"/>
      <path d="M2 64 C26 40 62 27 102 29 C124 20 176 20 198 29 C238 27 274 40 298 64 Z" fill="url(#advbank)"/>
      <path d="M30 48 C70 32 110 27 150 27 C190 27 230 32 270 48" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".9"/>
      <circle cx="74" cy="42" r="1.8" fill="#ffffff"/><circle cx="128" cy="34" r="1.4" fill="#ffffff"/><circle cx="188" cy="36" r="1.8" fill="#ffffff"/><circle cx="232" cy="46" r="1.3" fill="#ffffff"/>
    </svg>`;
    const svgNode = (cls) => {
      const n = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      n.setAttribute("class", cls);
      n.setAttribute("viewBox", `0 0 ${SANTA_ADVENT_ART.w} ${SANTA_ADVENT_ART.h}`);
      n.setAttribute("overflow", "visible");
      treeWrap.appendChild(n);
      return n;
    };
    lightsSvg = svgNode("advent-lights");
    lightsSvg.setAttribute("aria-hidden", "true");
    treeSvg = svgNode("advent-orns");
    treeSvg.addEventListener("pointerdown", (e) => {
      const caneG = e.target?.closest?.(".adv-cane");
      if (caneG) { startCaneMove(Number(caneG.getAttribute("data-cane")), e); return; }
      const g = e.target?.closest?.(".adv-o");
      if (g) startMove(Number(g.getAttribute("data-day")), e);
    });
    lightsOn = false;
    layoutTree();
    paintTree();
    renderPile();
    // The snowflake control may be hanging on this tree as an ornament.
    if (typeof SnowControl !== "undefined") SnowControl.treeChanged?.();
  }
  function unmountTree() {
    lifetime.abort();
    lifetime = new AbortController();
    for (const id of pending) clearTimeout(id);
    pending.clear();
    signClaim = null;
    clearTimeout(resizeT);
    resizeT = null;
    if (hoverRaf) cancelAnimationFrame(hoverRaf);
    hoverRaf = 0;
    reveal?.abort();
    reveal = null;
    moveCtl?.abort();
    moveCtl = null;
    caneCtl?.abort();
    caneCtl = null;
    opening = null;
    clearPile();
    bulk = null;
    dropSign(false);
    for (const n of revealNodes) n.remove();
    revealNodes.clear();
    treeWrap?.remove();
    treeWrap = treeSvg = lightsSvg = null;
    flying = lifting = 0;
    liftingCane = -1;
    dragging = false;
    scenePinned = false;
    // A snowflake ornamented on this tree snaps back to the right side
    // (after a grace beat, so a remount keeps its spot).
    if (typeof SnowControl !== "undefined") SnowControl.treeChanged?.();
  }
  // Show the tree when the calendar wants it here, take it down when not. Called by Decor.render.
  function sync(active = activeHere(), dateChanged = false) {
    if (!active || !wantsTree()) { if (treeWrap) unmountTree(); return; }
    if (treeWrap?.isConnected && treeWrap.parentNode === layer) {
      layoutTree();
      if (dateChanged) renderPile();
      return;
    }
    mountTree();
  }

  let lightsOn = false;
  // A user-hung candy cane, drawn in the cane's own 24x48 box (the hook point
  // is the crook's top, ~(10,5)); the caller translates/rotates/scales it.
  function treeCaneArt(i) {
    return `<defs><pattern id="tc${i}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<rect width="8" height="8" fill="#fff"/><rect width="4" height="8" fill="#d62828"/></pattern></defs>` +
      `<path d="M17 45 V14 a7 7 0 0 0 -14 0" fill="none" stroke="#9b1c1c" stroke-width="7.5" stroke-linecap="round" opacity=".35"/>` +
      `<path d="M17 45 V14 a7 7 0 0 0 -14 0" fill="none" stroke="url(#tc${i})" stroke-width="6" stroke-linecap="round"/>`;
  }
  function paintTree() {
    if (!treeWrap?.isConnected || !treeSvg) return;
    const st = state();
    const hung = Object.keys(st?.hung || {}).map(Number)
      .filter((d) => d !== replayingDay && d !== flying && d !== lifting && !bulk?.has(d) && !stripped.has(d) && d >= 1 && d <= SANTA_ADVENT_DAYS)
      .map((d) => [d, santaAdventPos(st, d)])
      .filter(([, p]) => p)
      .sort((a, b) => a[1][1] - b[1][1]);
    const W = SANTA_ADVENT_ART.w, H = SANTA_ADVENT_ART.h;
    treeSvg.innerHTML = adventDefs("at") + hung.map(([d, [nx, ny]]) => {
      const star = d === SANTA_ADVENT_STAR_DAY;
      const x = (nx * W).toFixed(1), y = (ny * H - (star ? ADVENT_STAR_LIFT : 0)).toFixed(1);
      return star
        ? `<g class="adv-star" transform="translate(${x} ${y}) scale(${ADVENT_STAR_SCALE})">${adventOrnament(d, "at")}</g>`
        : `<g class="adv-o" data-day="${d}" transform="translate(${x} ${y}) scale(${ADVENT_ORN_SCALE})"><title>${ADVENT_NAMES[d] || "Ornament"}: drag to move</title>` +
          `<circle class="adv-grab" cx="0" cy="13" r="15" fill="#000" fill-opacity="0"/>${adventOrnament(d, "at")}</g>`;
    }).join("") + (st?.canes || []).map((c, i) => {
      if (i === liftingCane) return "";
      const x = (c.x * W).toFixed(1), y = (c.y * H).toFixed(1);
      const tilt = ((i * 53) % 19) - 9; // a slight hang tilt, varied per cane
      return `<g class="adv-cane" data-cane="${i}" transform="translate(${x} ${y}) rotate(${tilt}) scale(0.72) translate(-10 -5)"><title>Candy cane: drag to move</title>` +
        `<circle class="adv-grab" cx="10" cy="24" r="17" fill="#000" fill-opacity="0"/>${treeCaneArt(i)}</g>`;
    }).join("");
    const want = starHung();
    if (want && (!lightsOn || cascadeNext)) {
      lightsSvg.innerHTML = adventLightsSVG(cascadeNext);
      cascadeNext = false;
    } else if (!want) lightsSvg.innerHTML = "";
    lightsOn = want;
  }
  // Screen point of a normalized tree position (and px per ornament unit there), or null.
  function treePoint([nx, ny], star = false) {
    if (!treeWrap?.isConnected) return null;
    const r = treeWrap.getBoundingClientRect();
    if (!r.height) return null;
    const ki = r.height / SANTA_ADVENT_ART.h;
    return { x: r.left + nx * r.width, y: r.top + ny * r.height, unit: ki * (star ? ADVENT_STAR_SCALE : ADVENT_ORN_SCALE), ki };
  }
  // A screen point as a normalized tree position.
  function toTree(x, y) {
    const r = treeWrap?.getBoundingClientRect();
    if (!r?.height) return null;
    return [(x - r.left) / r.width, (y - r.top) / r.height];
  }

  // ------- hover: with the pointer over the tree's cone, the tree (ornaments, star, lights and
  // all) steps back, like the decor trees. Never while an ornament is being dragged, and never
  // over a present, the waiting ornament or the joke card.
  function overCone(x, y) {
    if (!treeWrap?.isConnected || x < 0) return false;
    const r = treeWrap.getBoundingClientRect();
    if (!r.height) return false;
    const ki = r.height / SANTA_ADVENT_ART.h;
    const ix = (x - r.left) / ki, iy = (y - r.top) / ki;
    if (iy < 6 || iy > 378) return false;
    const half = Math.min(140, (iy - 6) * 0.39) + 6 / ki;
    return Math.abs(ix - 138) <= half;
  }
  // The tree's full footprint (tree + bank + waiting presents), for the
  // textbox guard: a focused text field under any of it fades the tree.
  function adventAreaRect() {
    if (!treeWrap?.isConnected) return null;
    const nodes = [treeWrap, treeWrap.querySelector?.(".advent-bank"),
      ...[...pile.values()].filter(p => !p.carrying).map(p => p.node), ...revealNodes];
    const rects = nodes.filter(n => n?.isConnected).map(n => n.getBoundingClientRect()).filter(r => r.width || r.height);
    if (!rects.length) return null;
    return {
      left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)),
      top: Math.min(...rects.map(r => r.top)), bottom: Math.max(...rects.map(r => r.bottom)),
    };
  }
  function textboxFade() {
    const ed = santaFocusedEditable();
    if (!ed) return false;
    return santaRectsIntersect(ed.getBoundingClientRect?.(), adventAreaRect());
  }
  function checkHover() {
    hoverRaf = 0;
    checkSignHover();
    if (!treeWrap) return;
    const bank = treeWrap.querySelector?.(".advent-bank")?.getBoundingClientRect();
    const overBank = bank && mx >= bank.left && mx <= bank.right && my >= bank.top && my <= bank.bottom;
    const hoverFade = !scenePinned && (overCone(mx, my) || overBank || covers(mx, my)) && !covers(mx, my, true);
    // Never fade mid-interaction (dragging an ornament, opening a gift);
    // otherwise a focused textbox under the tree fades it just like hover.
    const fade = !dragging && !sceneHolds.size && (hoverFade || textboxFade());
    setAdventFade(Boolean(fade));
  }
  function setAdventFade(fade) {
    treeWrap?.classList.toggle("faded", fade);
    for (const p of pile.values()) p.node.classList.toggle("faded", fade && p !== opening && !p.carrying);
  }
  function holdOpeningScene(signal) {
    const token = {};
    const life = lifetime.signal;
    let timer = null, dropped = false, delayDone = false, carried = false, released = false;
    const release = () => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", release);
      life.removeEventListener("abort", release);
      sceneHolds.delete(token);
      queueHover();
    };
    sceneHolds.add(token);
    scenePinned = scenePinned || insideAdventArea(mx, my);
    setAdventFade(false);
    signal.addEventListener("abort", release, { once: true });
    life.addEventListener("abort", release, { once: true });
    return {
      dropped() {
        if (released || dropped) return;
        dropped = true;
        timer = setTimeout(() => { delayDone = true; if (carried) release(); }, 5000);
      },
      carried() { carried = true; if (delayDone || !dropped) release(); },
      cancel() { release(); if (!sceneHolds.size) scenePinned = false; },
    };
  }
  function insideAdventArea(x, y) {
    if (x < 0 || y < 0 || !treeWrap?.isConnected) return false;
    const nodes = [treeWrap, treeWrap.querySelector?.(".advent-bank"),
      ...[...pile.values()].filter(p => !p.carrying).map(p => p.node), ...revealNodes];
    const rects = nodes.filter(n => n?.isConnected).map(n => n.getBoundingClientRect());
    return x >= Math.min(...rects.map(r => r.left)) && x <= Math.max(...rects.map(r => r.right)) &&
      y >= Math.min(...rects.map(r => r.top)) && y <= Math.max(...rects.map(r => r.bottom));
  }
  function checkSignHover() {
    if (sign?.node?.isConnected) {
      const r = sign.node.getBoundingClientRect();
      sign.node.classList.toggle("faded", mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom);
    }
  }
  const queueHover = () => { if (treeWrap && !hoverRaf) hoverRaf = requestAnimationFrame(checkHover); };
  if (typeof document !== "undefined") {
    // Pointer events (not mouse events, which a drag suppresses); hover is for mice and pens only.
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      mx = e.clientX; my = e.clientY;
      if (scenePinned && !insideAdventArea(mx, my)) scenePinned = false;
      queueHover();
    }, { passive: true, capture: true });
    document.addEventListener("mouseleave", () => { scenePinned = false; mx = my = -1; queueHover(); });
    window.addEventListener("blur", () => { scenePinned = false; mx = my = -1; queueHover(); });
    // Textbox guard: focus alone triggers the fade (text visible from the
    // first character); scroll/resize/input recheck the overlap.
    document.addEventListener("focusin", queueHover, { capture: true });
    document.addEventListener("focusout", queueHover, { capture: true });
    document.addEventListener("input", queueHover, { capture: true, passive: true });
    document.addEventListener("scroll", queueHover, { capture: true, passive: true });
    window.addEventListener("resize", queueHover);
  }
  function setDragging(v) {
    dragging = v;
    if (v) setAdventFade(false);
    else queueHover();
  }

  // ------- the pile: every unopened present, tossed under the tree (see adventPileLayout), today's
  // in the closest empty space, all 24 visible; each carries its day's number in gold.
  // A present keeps its spot until it is opened: the spots live in state (worker-stored), so
  // opening one present never moves another, on this page or the next.
  function spotsEqual(a, b) {
    const ka = Object.keys(a || {}), kb = Object.keys(b || {});
    if (ka.length !== kb.length) return false;
    return ka.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
  }
  function persistPileSpots(spots) {
    safeSendMessage({ type: "santa-advent-pile", spots });
  }
  function renderPile(dropDay = 0) {
    if (bulk) return; // open-all: the boxes go when their ornaments have flown
    const days = treeWrap?.isConnected ? pileDays() : [];
    for (const [d, p] of pile) if (!days.includes(d) && p !== opening && !p.carrying) { removeP(p); pile.delete(d); }
    if (opening) return; // re-laid out when the present being opened is gone
    // Rebuild the pile, but never clear a box an elf is carrying: its node is mid-lift.
    for (const [d, p] of [...pile]) if (!p.carrying) { removeP(p); pile.delete(d); }
    if (!days.length && !hold) {
      updateSign(0);
      if (Object.keys(pileSpots).length) { pileSpots = {}; persistPileSpots(pileSpots); }
      return;
    }
    const t = treeBox();
    const prior = deliverySpot ? { ...pileSpots, [deliverySpot.day]: deliverySpot.spot } : pileSpots;
    const reservedDays = hold && !days.includes(hold) ? [...days, hold] : days;
    const { items, spots } = adventPileLayout(reservedDays, santaAdventDay(now()), t.span, prior, t.u, t.compact);
    if (!spotsEqual(spots, pileSpots)) { pileSpots = spots; persistPileSpots(spots); }
    const ground = 2;
    for (const it of items) {
      if (it.day !== hold) placePresent(it, t, ground, it.day === dropDay && it.day !== placedNoDrop);
    }
    // The sign is positioned beside the pile, so it is measured only once the
    // pile is placed again — measuring mid-rebuild shifted it during delivery.
    updateSign(days.length);
    queueHover();
  }

  function placePresent(it, t, ground, drop) {
    const day = it.day;
    const f = Math.max(ADVENT_PRESENT_MIN_F, t.u * it.s);
    const art = adventPresentSVG(day, { f, tilt: it.tilt, bow: it.bow, look: it.look, nx: it.nx || 0 });
    if (!pileLayer?.isConnected) pileLayer = el("div", { className: "advent-pile" }, layer);
    if (!todayLayer?.isConnected) todayLayer = el("div", { className: "advent-today" }, layer);
    const node = el("div", { className: "advent-present" }, day === santaAdventDay(now()) ? todayLayer : pileLayer);
    node.innerHTML = art.svg;
    node.style.zIndex = String(31 + it.z);
    const svg = node.firstElementChild;
    if (!svg) { node.remove(); return null; } // no SVG parser (a bare test DOM)
    svg.setAttribute("tabindex", "0");
    svg.setAttribute("role", "button");
    svg.setAttribute("aria-label", day === SANTA_ADVENT_STAR_DAY ? `Open the Dec ${day} present (the star)` : `Open the Dec ${day} present`);
    const tip = document.createElementNS("http://www.w3.org/2000/svg", "title");
    tip.textContent = `Open your Dec ${day} present!`;
    svg.prepend(tip);
    const { left, bottom } = adventPresentPlacement(it, t, ground, art, f);
    node.style.left = `${left}px`;
    node.style.bottom = `${bottom}px`;
    const p = { node, day, art, item: it };
    pile.set(day, p);
    const open = (e) => {
      e?.stopPropagation?.();
      e?.preventDefault?.();
      openPresent(day);
    };
    svg.addEventListener("click", open);
    svg.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });
    if (drop) {
      node.animate(
        [{ transform: "translateY(-18px)", opacity: 0 }, { transform: "translateY(0) scale(1.04,.94)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }],
        { duration: 520, easing: "ease-out" }
      );
    }
    return p;
  }

  function removeP(p) {
    p.node.remove();
  }
  function positionAll() {
    layoutTree();
    if (!opening) renderPile();
  }
  function clearPile() {
    for (const p of pile.values()) removeP(p);
    pile.clear();
  }
  // Screen point of the spot today's present will take (the closest one free), where Santa
  // sets it down — the same spot the pile layout then drops it into.
  function frontSpot(day) {
    const t = treeBox();
    const days = [...new Set([...pileDays(), day])];
    const prior = pileSpots;
    const layout = adventPileLayout(days, day, t.span, prior, t.u, t.compact);
    const it = layout.items.find(i => i.day === day);
    const cxu = it ? it.cx : t.span / 2;
    return { cx: Math.min(t.vw - 40, t.pileLeft + cxu * t.u), it, t, spot: layout.spots[day] };
  }

  // ------- the act: Santa walks out and sets the present down under the tree
  async function act(actSignal, demoJob = null) {
    const job = demoJob || forced || next;
    if (!demoJob) forced = next = null;
    if (!job?.day) { release(); return; }
    if (job.wave) return christmasWave(actSignal);
    if (job.dismantle) return dismantleTree(actSignal, job);
    if (!demoJob) {
      reveal?.abort();
      if (job.preview) preview = 0;
      hold = job.day;
      if (job.replay) { replayingDay = job.day; paintTree(); }
      renderPile();
    }
    const sc = sizeScale();
    const W = window.innerWidth;
    const width = Math.round(150 * sc); // a head taller than the elves he passes
    const { cx, it: spotIt, t: tree, spot } = frontSpot(job.day);
    if (!demoJob) deliverySpot = { day: job.day, spot };
    // Delivery Santa walks in front of the tree (z 30): he enters from the
    // left edge, sets the present down at its spot, then exits to the right.
    // (Casual walks and the sleigh stay behind the tree at the actor default.)
    // Use the sign elf's ground plane, not the snow depth beneath the tree.
    // The delivery artwork has 5% transparent padding below the boot soles.
    const bootInset = Math.round(width * 305 / 260 * 0.05);
    const actor = el("div", { className: "actor", style: `bottom:${-bootInset}px;z-index:40;` });
    const stopProtecting = demoJob ? protectSeasonalTextbox(actor) : null;
    const shadow = addShadow(actor);
    shadow.style.bottom = `${bootInset - 5}px`;
    // Bagless Santa for deliveries: he can't carry the sack and the gift.
    const body = createRiggedSprite(SANTA_CARRY_SPRITE, width, "rig-carry", "waddle", actor);
    addDeliveryArms(body);
    const dismissal = dismissibleSanta(actor, body, actSignal);
    const { signal } = dismissal;
    // The open palms support today's actual present. Keep it in the rig so
    // it follows his hands through every phase of the existing waddle.
    const rigH = Math.round(width * 305 / 260);
    let carried = null, carryArt = null, carryF = 0, giftShadow = null;
    if (spotIt) {
      carryF = Math.max(ADVENT_PRESENT_MIN_F, tree.u * spotIt.s);
      carryArt = adventPresentSVG(job.day, { f: carryF, tilt: spotIt.tilt, bow: spotIt.bow, look: spotIt.look, nx: spotIt.nx || 0 });
      carried = el("div", { className: "carried-present" }, body);
      carried.innerHTML = carryArt.svg;
      // ox/oy locate the painted bottom center, excluding the SVG's generous
      // bow/rotation padding. Every shape rests across the same open palms;
      // a little tilt allowance keeps the lower edge seated in the fingers.
      const palmX = width * 0.706;
      const palmY = rigH * 0.54 + Math.abs(Math.sin(spotIt.tilt * Math.PI / 180)) * width * 0.055;
      carried.style.left = `${palmX - carryArt.ox}px`;
      carried.style.top = `${palmY - carryArt.oy}px`;
      giftShadow = addShadow(actor, "seasonal-projection");
      giftShadow.style.cssText = `left:${palmX - carryF * .45}px;width:${carryF * .9}px;bottom:${bootInset - 5}px;`;
    }
    const from = -width - 10;
    const exitX = W + 10;
    const stopX = Math.max(8, Math.min(W - width * 0.55, cx - width + 30 * sc)); // stops short of the spot, present at his front feet
    const stopBells = Sound.walk(signal);
    const ms = (d) => (Math.abs(d) / 110) * 1000;
    let placed = false, demoPresent = null, farewellBubble = null;
    // Tie the stride to his actual ground speed: as the walk eases out
    // near the tree, the legs slow with him instead of marching in place.
    let gaitSync = false;
    const syncGait = () => {
      if (gaitSync) return;
      gaitSync = true;
      let lastX = actor.getBoundingClientRect().left;
      let lastT = performance.now();
      const tick = (t) => {
        if (!gaitSync || signal.aborted) return;
        const x = actor.getBoundingClientRect().left;
        const dt = Math.max(1, t - lastT);
        const speed = Math.abs(x - lastX) / dt * 1000;
        lastX = x; lastT = t;
        const rate = Math.max(0, Math.min(1.15, speed / 110));
        for (const a of body.getAnimations({ subtree: true })) {
          if (a.animationName !== "deliveryWave") a.playbackRate = rate;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const stopGait = () => {
      gaitSync = false;
      for (const a of body.getAnimations({ subtree: true })) a.playbackRate = 1;
    };
    try {
      syncGait();
      const walkIn = actor.animate(
        [{ transform: `translateX(${from}px)` }, { transform: `translateX(${stopX}px)` }],
        { duration: ms(stopX - from), easing: "ease-out", fill: "forwards" }
      );
      await played(walkIn, signal);
      stopGait();
      if (signal.aborted) return;
      body.classList.remove("waddle");
      // Release the box from the rig before the existing bend/lower motion,
      // preserving its screen position so placement still meets the pile.
      if (carried) {
        const r = carried.getBoundingClientRect(), a = actor.getBoundingClientRect();
        actor.appendChild(carried);
        carried.style.left = `${r.left - a.left}px`;
        carried.style.top = `${r.top - a.top}px`;
      }
      carried?.classList.add("setting-down");
      // He bends and places the present exactly on its pile spot: the
      // carried box travels to the pile node's own rect, so when the pile
      // renders there is no drop, no snap — it is already there.
      let dx = 0, dy = 0, target;
      if (carried && spotIt && carryArt) {
        const ground = 2;
        target = adventPresentPlacement(spotIt, tree, ground, carryArt, carryF);
        const r = carried.getBoundingClientRect();
        dx = target.left - r.left;
        dy = target.top - r.top;
      }
      body.style.transformOrigin = "50% 92%";
      const bend = body.animate(
        [
          { transform: "none" },
          { transform: "translateY(14px) rotate(13deg) scale(1.03,.92)", offset: 0.42 },
          { transform: "translateY(14px) rotate(13deg) scale(1.03,.92)", offset: 0.66 },
          { transform: "none" },
        ],
        { duration: 1250, easing: "ease-in-out" }
      );
      const lower = carried?.animate(
        [
          { transform: "translate(0,0)" },
          { transform: `translate(${dx}px,${dy}px)`, offset: 0.6 },
          { transform: `translate(${dx}px,${dy}px)` },
        ],
        { duration: 1250, easing: "ease-in-out", fill: "forwards" }
      );
      giftShadow?.animate(
        [{ transform: "none", opacity: .55 }, { transform: `translateX(${dx}px)`, opacity: .72, offset: .6 }, { transform: `translateX(${dx}px)`, opacity: .72 }],
        { duration: 1250, easing: "ease-in-out", fill: "forwards" }
      );
      await Promise.all([played(bend, signal), lower ? played(lower, signal) : Promise.resolve()]);
      if (signal.aborted) return;
      if (demoJob && target) {
        demoPresent = el("div", {
          className: "advent-present",
          style: `left:${target.left}px;top:${target.top}px;z-index:39;`,
        }, layer);
        demoPresent.innerHTML = carryArt.svg;
      } else if (!demoJob) {
        placedNoDrop = job.day; // the box is already on its spot: no drop-in
        // Render the set-down before acknowledging it. Until the worker commits,
        // this local placeholder is not a delivered/opened progress stamp.
        if (job.preview || job.token) preview = job.day;
        hold = 0;
        renderPile(job.day);
        placedNoDrop = 0;
      }
      carried?.remove();
      giftShadow?.remove();
      carried = null;
      // The newly placed gift stays in front of Santa throughout the exit;
      // the older gifts remain behind him.
      actor.style.zIndex = "40";
      body.querySelector(".torso").src = SANTA_FAREWELL_COAT;
      body.classList.add("delivery-farewell");
      if (!job.preview && job.token) {
        const saved = await new Promise((resolve) => {
          safeSendMessage({ type: "santa-advent-delivered", day: job.day, token: job.token }, (r) => resolve(Boolean(r?.ok)));
        });
        preview = 0;
        if (!saved) { renderPile(); return; }
      }
      placed = true;
      if (signal.aborted) return;
      farewellBubble = spawnSpeechBubble(body, job.day === SANTA_ADVENT_STAR_DAY ? "The last one, for the top!" : "A present for you!");
      await sleep(1300, signal);
      if (signal.aborted) return;
      body.classList.add("waddle");
      syncGait();
      const walkOut = actor.animate(
        [{ transform: `translateX(${stopX}px)` }, { transform: `translateX(${exitX}px)` }],
        { duration: ms(exitX - stopX), easing: "ease-in", fill: "forwards" }
      );
      await played(walkOut, signal);
      stopGait();
    } finally {
      stopGait();
      stopBells();
      farewellBubble?.remove();
      await dismissal.finish();
      stopProtecting?.();
      actor.remove();
      demoPresent?.remove();
      if (!demoJob) {
        deliverySpot = null;
        if (job.replay) { replayingDay = 0; paintTree(); renderPile(); }
        // A real delivery is committed only after placement. Interruption releases the
        // reservation, leaving today eligible on the next normal appearance.
        if (!placed) {
          if (job.token) safeSendMessage({ type: "santa-advent-release", token: job.token });
          if (job.preview) preview = job.day;
          release();
        }
      }
    }
  }
  function release() {
    if (!hold) return;
    hold = 0;
    renderPile();
  }

  // Dec 25: no present. Santa comes out once, hops, and wishes a Merry Christmas; the tree shines.
  async function christmasWave(actSignal, demo = false) {
    const sc = sizeScale();
    const W = window.innerWidth;
    const width = Math.round(150 * sc);
    const actor = el("div", { className: "actor", style: `bottom:${4 + Snow.heightAt(W * 0.6) * 0.5}px;z-index:31;` });
    const stopProtecting = demo ? protectSeasonalTextbox(actor) : null;
    addShadow(actor);
    const body = createRiggedSprite(url("images/santa-walk.webp"), width, "rig-walk", "waddle", actor);
    const dismissal = dismissibleSanta(actor, body, actSignal);
    const { signal } = dismissal;
    let greeting;
    const from = -width - 10;
    const exitX = W + 10;
    const stopX = Math.max(8, Math.min(W - width * 0.55, treeBox().left - width * 0.6)); // beside the tree, so it shows
    const stopBells = Sound.walk(signal);
    const ms = (d) => (Math.abs(d) / 110) * 1000;
    try {
      await played(actor.animate(
        [{ transform: `translateX(${from}px)` }, { transform: `translateX(${stopX}px)` }],
        { duration: ms(stopX - from), easing: "ease-out", fill: "forwards" }
      ), signal);
      if (signal.aborted) return;
      body.classList.remove("waddle");
      greeting = spawnSpeechBubble(body, "Merry Christmas!");
      const r = treeWrap?.getBoundingClientRect();
      if (r?.height) for (let i = 0; i < 12; i++) later(() => { if (!signal.aborted) glint(r.left + rand(0.2, 0.7) * r.width, r.top + rand(0.05, 0.85) * r.height, i % 2 === 0); }, i * 110);
      await played(body.animate(
        [{ transform: "none" }, { transform: "translateY(-14px)", offset: 0.25 }, { transform: "none", offset: 0.5 }, { transform: "translateY(-10px)", offset: 0.75 }, { transform: "none" }],
        { duration: 1300, easing: "ease-in-out" }
      ), signal);
      await sleep(1200, signal);
      if (signal.aborted) return;
      body.classList.add("waddle");
      await played(actor.animate(
        [{ transform: `translateX(${stopX}px)` }, { transform: `translateX(${exitX}px)` }],
        { duration: ms(exitX - stopX), easing: "ease-in", fill: "forwards" }
      ), signal);
    } finally {
      stopBells();
      greeting?.remove();
      await dismissal.finish();
      stopProtecting?.();
      actor.remove();
    }
  }

  // The Advanced previews use their own scenery and never write Advent progress.
  async function previewChristmas(signal, wave) {
    let scene, stopProtecting;
    if (!treeWrap?.isConnected) {
      const tree = treeBox();
      scene = el("div", {
        className: "advent-tree",
        style: `left:${tree.left}px;width:${tree.width}px;height:${tree.height}px;`,
      });
      el("img", { className: "tree-img", src: url("images/pine.webp"), alt: "" }, scene);
      stopProtecting = protectSeasonalTextbox(scene);
    }
    try {
      if (wave) await christmasWave(signal, true);
      else await act(signal, { day: santaAdventDay(now()) || 1, deliver: true, preview: true });
    } finally {
      stopProtecting?.();
      scene?.remove();
    }
  }

  // Bring the tree back after a preview/aborted dismantle (or a reset).
  // Remount rather than cancel the fade: a finished fill-forwards WAAPI
  // animation can keep its opacity:0 in force while no longer appearing
  // in getAnimations(), so cancel() cannot reliably undo it. A fresh
  // element has no animation stack.
  function restoreTree() {
    unmountTree();
    sync();
  }

  // Jan 1 (or the first visit Jan 2–7, or the popup's Dismantle control):
  // the elves strip the tree at a readable pace, Santa sends a streak of
  // glitter magic across to it, and the tree sparkles away. The season
  // closes only when the show completes (the
  // worker stamps `closed` on our commit message); a cut-short show releases
  // the reservation and re-runs cleanly next visit because state is
  // untouched until commit. A Try-it preview (job.preview) plays the same
  // show and restores the tree afterwards.
  async function dismantleTree(signal, job) {
    if (!treeWrap?.isConnected || dismantling) return;
    dismantling = true;
    stripped = new Set();
    const preview = Boolean(job?.preview);
    // The tree is committed to coming down: a snowflake ornamented on
    // it snaps right NOW, before the show (John, Dec 10). Previews
    // keep the remount grace instead, so the spot survives them.
    if (!preview && typeof SnowControl !== "undefined") SnowControl.dismantleStarted?.();
    let committed = false;
    try {
      const st = state();
      const order = santaAdventStripOrder(st?.hung);
      const elvesOn = Boolean(settings.santaActs?.elves) && !reduced() && typeof Ledges !== "undefined";
      if (elvesOn && order.length) await elfStrip(order, signal);
      else await fadeOrnaments(order, signal);
      if (signal.aborted) return;
      await santaSnap(signal);
      if (signal.aborted) return;
      // The show finished: close the season (a preview never does).
      if (!preview && job?.token) {
        safeSendMessage({ type: "santa-advent-dismantled", token: job.token });
        committed = true;
      }
    } finally {
      if (!committed) {
        if (job?.token) safeSendMessage({ type: "santa-advent-release", token: job.token });
        stripped = new Set();
        if (treeWrap?.isConnected) restoreTree();
      }
      dismantling = false;
    }
  }

  // 2–3 elves at a brisk, readable pace: each runs in, pauses at the
  // tree to grab its next ornament, carries it overhead off-screen, and
  // comes back for more until the tree is bare (the star is left for
  // Santa's glitter). Traffic is randomized per trip — mostly in from
  // the right, a few from the left, staggered starts, each elf in its
  // own depth lane with a jittered stopping point — so the crew never
  // converges on the same spot in lockstep. Every ornament is a
  // distinct beat, a full tree in ~12–18s.
  async function elfStrip(order, signal) {
    const queue = order.filter((d) => d !== SANTA_ADVENT_STAR_DAY);
    const crew = Math.min(3, Math.max(2, Math.ceil(queue.length / 6)));
    const pacing = santaAdventStripPacing(queue.length, crew);
    const workers = [];
    for (let i = 0; i < crew; i++) workers.push(elfStripper(queue, i, pacing, signal));
    await Promise.all(workers);
  }

  async function elfStripper(queue, lane, pacing, signal) {
    const { speed, minLeg, grabPause, liftMs } = pacing;
    const borrowed = Ledges.borrowElf();
    const t = treeBox();
    const elfPlan = santaAdventStripEntry();
    const hgt = Math.round(Math.max(58, Math.min(150, t.height * 0.32)) * borrowed.who.size * elfPlan.sizeJitter);
    const sprite = Ledges.carrierSprite(borrowed.who, hgt);
    const { box, face, wid } = sprite;
    const W = window.innerWidth;
    const groundY = window.innerHeight;
    box.style.left = "0px";
    box.style.top = `${Math.round(groundY - hgt + 2 + elfPlan.laneY)}px`;
    box.style.zIndex = elfPlan.laneY < -4 ? "39" : "40"; // back lane passes behind the front one
    // The stride beat follows each leg's effective ground speed, so the
    // feet plant instead of skating when a long leg hits the duration cap.
    const beat = (dist, dur) => sprite.face.style.setProperty("--beat",
      `${Ledges.beatFor(Math.abs(dist) / Math.max(1, dur) * 1000, hgt, borrowed.who)}s`);
    // True constant speed (John, Dec 10): duration is strictly
    // distance/speed — no cap compressing long left-side legs into a
    // sprint; the small floor only keeps micro-legs from snapping.
    const ms = (d) => Math.max(minLeg, (Math.abs(d) / speed) * 1000);
    // Legs only stride while the elf is actually moving: `still` freezes
    // the gait (and the body bob) whenever it stands — waiting to enter,
    // the grab pause, the lift — the same discipline the box carrier uses.
    const standStill = () => { box.classList.remove("arm-swing"); box.classList.add("still"); };
    const getMoving = () => {
      box.classList.remove("still");
      if (!box.classList.contains("carrying")) box.classList.add("arm-swing");
    };
    // Park off-screen, legs still, until this elf's staggered start.
    box.style.transform = `translateX(${elfPlan.fromRight ? W + 12 : -wid - 12}px)`;
    standStill();
    try {
      await sleep(elfPlan.staggerMs + lane * 250, signal);
      while (queue.length && !signal.aborted) {
        const day = queue.shift();
        const pos = santaAdventPos(state(), day);
        const pt = pos && treePoint(pos);
        if (!pt) continue;
        const trip = santaAdventStripEntry();
        // Run in from this trip's side to under the ornament, stopping at
        // a jittered point in this elf's lane.
        const from = trip.fromRight ? W + 12 : -wid - 12;
        const stand = Math.max(4, Math.min(W - wid - 4, pt.x - wid * 0.5 + trip.standJitter));
        face.style.transform = trip.fromRight ? "scaleX(-1)" : "";
        box.style.transform = `translateX(${from}px)`;
        getMoving();
        const inDur = ms(stand - from);
        beat(stand - from, inDur);
        await played(box.animate(
          [{ transform: `translateX(${from}px)` }, { transform: `translateX(${stand}px)` }],
          { duration: inDur, easing: "ease-out", fill: "forwards" }), signal);
        if (signal.aborted) return;
        // Grab pause: the elf stops under the ornament and reaches up — a
        // distinct beat while the ornament is still on the tree — then it
        // lifts into the elf's hands. Legs stand still through both.
        standStill();
        box.classList.add("carrying");
        sprite.nearArm.style.transform = "rotate(-70deg)";
        sprite.farArm.style.transform = "rotate(-110deg)";
        await sleep(grabPause, signal);
        if (signal.aborted) return;
        stripped.add(day);
        paintTree();
        const f = ornNode(day, pt.unit * 0.9, "stripping");
        f.orn.style.zIndex = "41";
        layer.appendChild(f.orn);
        const grabX = pt.x - f.hx, grabY = pt.y - f.hy;
        const carryY = groundY - hgt * 0.98 - f.hy;
        await played(f.orn.animate(
          [{ transform: `translate(${grabX}px,${grabY}px)` }, { transform: `translate(${stand + wid * 0.5 - f.hx}px,${carryY}px) rotate(-4deg)` }],
          { duration: liftMs, easing: "ease-out", fill: "forwards" }), signal);
        if (signal.aborted) { f.orn.remove(); return; }
        // Off-screen with it, out this trip's exit side — just past the
        // edge, no wasted travel beyond it.
        const to = trip.exitRight ? W + 16 : -wid - 16;
        face.style.transform = trip.exitRight ? "" : "scaleX(-1)";
        getMoving();
        const dur = ms(to - stand);
        beat(to - stand, dur);
        const run = box.animate(
          [{ transform: `translateX(${stand}px)` }, { transform: `translateX(${to}px)` }],
          { duration: dur, easing: "ease-in", fill: "forwards" });
        f.orn.animate(
          [{ transform: `translate(${stand + wid * 0.5 - f.hx}px,${carryY}px) rotate(-4deg)` },
           { transform: `translate(${to + wid * 0.5 - f.hx}px,${carryY}px) rotate(-4deg)` }],
          { duration: dur, easing: "ease-in", fill: "forwards" });
        await played(run, signal);
        f.orn.remove();
        box.classList.remove("carrying");
        // A breath off-screen before the next trip, so the crew's rhythm
        // drifts instead of marching in pairs.
        standStill();
        await sleep(Math.round(Math.random() * 200), signal);
      }
    } finally {
      box.remove();
      Ledges.returnElf(borrowed);
    }
  }

  // No elves (off / reduced motion): the ornaments twinkle out in sequence.
  async function fadeOrnaments(order, signal) {
    for (const day of order) {
      if (signal.aborted) return;
      if (day === SANTA_ADVENT_STAR_DAY) continue; // Santa's glitter takes the star
      stripped.add(day);
      paintTree();
      const pt = treePoint(santaAdventPos(state(), day) || [0.5, 0.5]);
      if (pt) glint(pt.x, pt.y, true);
      await sleep(reduced() ? 60 : 140, signal);
    }
  }

  // One mote of gold glitter: a little star or dot that twinkles, drifts
  // a touch, and fades — big enough to read as glitter in motion.
  function glitterMote(x, y) {
    if (!treeWrap?.isConnected || !activeHere() || !canAnimateHere()) return;
    const star = Math.random() < 0.55;
    const size = star ? rand(10, 16) : rand(5, 9);
    const color = ["#ffd23f", "#fff3b0", "#ffe873", "#ffffff"][Math.floor(Math.random() * 4)];
    const p = el("div", {
      className: `glitter ${star ? "star" : "dot"}`,
      style: `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color};box-shadow:0 0 ${star ? 9 : 6}px ${color};z-index:43;`,
    });
    p.animate(
      [
        { transform: "translate(-50%,-50%) scale(.3) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${rand(-6, 10)}px), calc(-50% + ${rand(2, 12)}px)) scale(1.15) rotate(${rand(-160, 160)}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(calc(-50% + ${rand(-4, 14)}px), calc(-50% + ${rand(10, 26)}px)) scale(.15) rotate(${rand(-260, 260)}deg)`, opacity: 0 },
      ],
      { duration: rand(620, 980), easing: "ease-out", fill: "forwards" }
    ).onfinish = () => p.remove();
  }

  // A stream of glitter magic traveling from Santa's hand to the tree:
  // motes emitted along a gently arcing path, gathering speed, each
  // twinkling out behind the head so the streak reads as magic moving
  // through the air — not a burst that simply appears at the tree.
  async function glitterStreak(signal, x0, y0, x1, y1) {
    if (reduced()) return;
    const dur = 820;
    const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - Math.max(34, Math.abs(x1 - x0) * 0.14);
    const at = (e) => {
      const u = 1 - e;
      return [u * u * x0 + 2 * u * e * cx + e * e * x1, u * u * y0 + 2 * u * e * cy + e * e * y1];
    };
    const t0 = performance.now();
    await new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      setTimeout(finish, dur + 500); // a hidden tab stalls rAF; never hang the show
      const step = () => {
        if (done || signal.aborted) return finish();
        const t = Math.min(1, (performance.now() - t0) / dur);
        const e = Math.pow(t, 1.45); // thrown magic: slow off the hand, gathering speed
        for (let i = 0; i < 3; i++) {
          const [x, y] = at(Math.max(0, e - i * 0.05));
          glitterMote(x + rand(-8, 8), y + rand(-6, 6));
        }
        if (Math.random() < 0.5) { const [x, y] = at(e); glint(x, y, true); }
        if (t >= 1) return finish();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // The glitter winds DOWN the tree from top to bottom (John,
  // Dec 10): a spiraling stream of gold motes descending around the
  // cone over ~1.4s, leaving sparkle along its path. The fade only
  // begins once the wind reaches the bottom. Reduced-motion skips
  // straight to the fade.
  async function glitterWindDown(signal, r) {
    if (reduced()) return;
    const dur = 1400;
    const cx = r.left + r.width * 0.5;
    const t0 = performance.now();
    await new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      setTimeout(finish, dur + 500);
      const step = () => {
        if (done || signal.aborted) return finish();
        const t = Math.min(1, (performance.now() - t0) / dur);
        const e = t * t * (3 - 2 * t); // smoothstep: gentle at top and bottom
        for (const back of [0, 0.035, 0.07]) {
          const u = Math.max(0, e - back);
          const y = r.top + r.height * (0.05 + 0.9 * u);
          const hw = r.width * (0.05 + 0.38 * u); // cone widens downward
          const x = cx + Math.sin(u * Math.PI * 5) * hw;
          glitterMote(x + rand(-6, 6), y + rand(-5, 5));
          if (back === 0 && Math.random() < 0.6) glint(x, y, true);
        }
        if (t >= 1) return finish();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // Santa strolls in beside the bare tree, sends a streak of glitter
  // magic across to it, and the tree (star last, with one final glow)
  // fades away in rising sparkles. Unopened presents sparkle away with
  // it — they've had their season. Then a wave goodbye and out.
  async function santaSnap(signal) {
    const sc = sizeScale();
    const W = window.innerWidth;
    const width = Math.round(150 * sc);
    const actor = el("div", { className: "actor", style: `bottom:${4 + Snow.heightAt(W * 0.6) * 0.5}px;z-index:31;` });
    addShadow(actor);
    const body = createRiggedSprite(url("images/santa-walk.webp"), width, "rig-walk", "waddle", actor);
    // The dismissal cancels Santa's movement. The tree's teardown is tied
    // to the stage signal so clicking Santa cannot interrupt its commit.
    let greeting;
    const dismissal = dismissibleSanta(actor, body, signal, {
      onDismiss: () => greeting?.remove(),
    });
    const walkSignal = dismissal.signal;
    const from = -width - 10;
    const exitX = W + 10;
    // Stand clear of the tree, so the glitter has room to visibly travel.
    const stopX = Math.max(8, Math.min(W - width * 0.55, treeBox().left - width * 1.3));
    const stopBells = Sound.walk(walkSignal);
    const ms = (d) => (Math.abs(d) / 110) * 1000;
    try {
      await played(actor.animate(
        [{ transform: `translateX(${from}px)` }, { transform: `translateX(${stopX}px)` }],
        { duration: ms(stopX - from), easing: "ease-out", fill: "forwards" }), walkSignal);
      if (signal.aborted) return;
      body.classList.remove("waddle");
      if (!walkSignal.aborted) greeting = spawnSpeechBubble(body, "Happy New Year!");
      await sleep(700, signal);
      if (signal.aborted) return;
      // The cast: Santa leans toward the tree, hand raised, glitter
      // gathering at his fingers — then the streak streams across.
      const rigH = Math.round(width * 305 / 260);
      const handX = stopX + width * 0.82, handY = window.innerHeight - rigH * 0.72;
      if (!walkSignal.aborted) body.animate(
        [{ transform: "none" }, { transform: "translateX(9px) rotate(4deg)", offset: 0.45 }, { transform: "none" }],
        { duration: 540, easing: "ease-out" });
      for (let i = 0; i < 7; i++) later(() => { if (!walkSignal.aborted) glint(handX + rand(-11, 11), handY + rand(-8, 8), true); }, i * 40);
      await sleep(280, signal);
      if (signal.aborted) return;
      // The tree sparkles away: the glitter streak blooms where it lands,
      // rising glints follow, a 1.5s fade, the star glowing last; unopened
      // presents twinkle out with it.
      const r = treeWrap?.getBoundingClientRect();
      if (r?.height) {
        const tx = r.left + r.width * 0.5, ty = r.top + r.height * 0.06;
        if (!walkSignal.aborted) await glitterStreak(walkSignal, handX, handY, tx, ty);
        if (signal.aborted) return;
        // The glitter winds down the tree top to bottom (John,
        // Dec 10); only when it reaches the bottom does the fade
        // below begin.
        await glitterWindDown(signal, r);
        if (signal.aborted) return;
        for (let i = 0; i < 20; i++) later(() => {
          if (signal.aborted) return;
          const bx = tx + rand(-0.3, 0.3) * r.width, by = ty + rand(-0.22, 0.38) * r.height;
          glitterMote(bx, by);
          glint(bx, by, i % 3 !== 0);
        }, i * 28);
        for (let i = 0; i < 22; i++) later(() => {
          if (!signal.aborted) glint(r.left + rand(0.15, 0.85) * r.width, r.top + rand(0.05, 0.95) * r.height, i % 3 !== 0);
        }, 160 + i * 55);
        const star = treeSvg?.querySelector(".adv-star");
        if (star) {
          star.style.filter = "brightness(1.9) drop-shadow(0 0 14px #fbbf24)";
          star.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }],
            { duration: 1900, easing: "ease-in", fill: "forwards" });
        }
      }
      for (const p of pile.values()) fadeBox(p, signal);
      if (treeWrap) await played(treeWrap.animate(
        [{ opacity: 1 }, { opacity: 0 }], { duration: 1500, easing: "ease-in", fill: "forwards" }), signal);
      if (signal.aborted) return;
      // A goodbye wave, then out.
      if (walkSignal.aborted) return;
      await played(body.animate(
        [{ transform: "none" }, { transform: "translateY(-12px)", offset: 0.3 }, { transform: "none", offset: 0.55 }, { transform: "translateY(-8px)", offset: 0.8 }, { transform: "none" }],
        { duration: 1100, easing: "ease-in-out" }), walkSignal);
      if (walkSignal.aborted) return;
      body.classList.add("waddle");
      await played(actor.animate(
        [{ transform: `translateX(${stopX}px)` }, { transform: `translateX(${exitX}px)` }],
        { duration: ms(exitX - stopX), easing: "ease-in", fill: "forwards" }), walkSignal);
    } finally {
      stopBells();
      greeting?.remove();
      await dismissal.finish();
      actor.remove();
    }
  }

  // ------- opening: the lid pops, the reveal runs, then an elf carries the empty box away
  async function openPresent(day) {
    const p = pile.get(day);
    if (!canAnimateHere() || !p || p.carrying || opening || reveal || bulk) return;
    opening = p;
    const older = !santaAdventShowsJoke(day, now()); // a missed day: no joke, a quick elf
    const ctl = new AbortController();
    reveal = ctl;
    const visibility = holdOpeningScene(ctl.signal);
    const svg = p.node.firstElementChild;
    svg.removeAttribute("tabindex");
    svg.style.cursor = "default";
    p.node.classList.add("opened");
    // Record it with the worker now, so the ornament is kept (at a default spot) even if the page
    // is left before the user places it.
    const res = await new Promise((resolve) => {
      safeSendMessage({ type: "santa-advent-open", day }, (r) => resolve(r?.ok ? r : null));
    });
    if (ctl.signal.aborted) return;
    if (!res && preview !== day) {
      visibility.cancel();
      opening = null;
      reveal = null;
      renderPile();
      return;
    }
    if (preview === day) preview = 0;
    flying = res ? day : 0;
    paintTree();
    const lid = svg.querySelector(".lid"), numeral = svg.querySelector(".numeral");
    lid.style.transformBox = "fill-box";
    lid.style.transformOrigin = "20% 100%";
    lid.animate(
      [{ transform: "none" }, { transform: "translate(-4px,-22px) rotate(-14deg)", offset: 0.45 }, { transform: "translate(-22px,30px) rotate(-38deg)" }],
      { duration: 900, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" }
    );
    numeral?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    const r = svg.getBoundingClientRect();
    const k = r.width / p.art.width;
    const boxTop = { x: r.left + p.art.boxCx * k, y: r.top + p.art.bodyTop * k };
    for (let i = 0; i < 8; i++) later(() => { if (!ctl.signal.aborted) glint(boxTop.x + rand(-20, 20) * k, boxTop.y - rand(0, 24) * k, true); }, i * 70);
    const pos = res?.pos || (day === SANTA_ADVENT_STAR_DAY ? SANTA_ADVENT_STAR_POS : santaAdventSlotPos(santaAdventSlot(state()?.hung, day)));
    let carry = null;
    const startCarry = () => { if (!carry) { p.carrying = true; carry = carryAway(p, ctl.signal, older); } };
    try {
      await adventReveal(day, { signal: ctl.signal, from: boxTop, unit: k, pos, joke: !older,
        onDrop: visibility.dropped, onPlaced: startCarry });
    } catch {}
    if (!carry && pile.get(day) === p && !ctl.signal.aborted) { p.carrying = true; carry = fadeBox(p, ctl.signal); }
    // The ornament is placed: release the opening gate now, so the next present can be
    // clicked while the elf is still carrying this empty box away.
    if (opening === p) opening = null;
    if (flying === day) { flying = 0; paintTree(); }
    if (reveal === ctl) reveal = null;
    renderPile();
    try { await carry; } catch {}
    visibility.carried();
    removeP(p);
    if (pile.get(day) === p) pile.delete(day);
    renderPile();
  }

  function fadeBox(p, signal) {
    return played(p.node.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(6px)" }], { duration: 600, fill: "forwards" }), signal);
  }

  // The empty box goes: an elf runs out from the right edge, lifts it overhead and carries it off
  // screen. With the elves off (or reduced motion) the box just fades away.
  async function carryAway(p, signal, quick = false) {
    if (signal.aborted || !p.node.isConnected) return;
    if (!settings.santaActs?.elves || reduced() || typeof Ledges === "undefined") return fadeBox(p, signal);
    // The carrying elf is a smaller-Santa event: he waits for the stage
    // rather than crossing in front of a side Santa. The lid pop and the
    // ornament reveal are the user's own action and already happened.
    const stageTok = typeof Stage === "undefined" ? {} : await Stage.wait("small", 5, signal);
    if (!stageTok || signal.aborted || !p.node.isConnected) {
      if (stageTok && typeof Stage !== "undefined") Stage.release(stageTok);
      return;
    }
    const svg = p.node.firstElementChild;
    const r = svg.getBoundingClientRect();
    const k = r.width / p.art.width;
    const groundY = window.innerHeight;
    const boxCx = r.left + p.art.ox * k;
    const t = treeBox();
    const borrowed = Ledges.borrowElf();
    const hgt = Math.round(Math.max(58, Math.min(150, t.height * 0.32)) * borrowed.who.size);
    const sprite = Ledges.carrierSprite(borrowed.who, hgt);
    const { box, face, wid } = sprite;
    const W = window.innerWidth;
    box.style.left = "0px";
    box.style.top = `${Math.round(groundY - hgt + 2)}px`;
    layer.appendChild(p.node);
    box.style.zIndex = "40";
    p.node.style.zIndex = "41";
    // The body is at 24% of the sprite's width facing right (76% facing left: the rest is broom room).
    const standLeft = boxCx - wid * 0.76; // facing left, body centered on the box
    const from = W + 12;
    const speed = quick ? 220 : 110; // px/s (an older box: a brisker stroll, still unhurried)
    const ms = (d) => Math.max(quick ? 400 : 650, (Math.abs(d) / speed) * 1000);
    sprite.face.style.setProperty("--beat", `${Ledges.beatFor(speed, hgt, borrowed.who)}s`);
    try {
      face.style.transform = "scaleX(-1)";
      box.classList.add("arm-swing"); // empty-handed: arms swing opposite the legs
      await played(box.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${standLeft}px)` }],
        { duration: ms(from - standLeft), easing: "linear", fill: "forwards" }), signal);
      if (signal.aborted) return;
      // Pick it up: the box rises onto the elf's hands (shoulder pivot at half height,
      // raised hands reach ~0.76 of the sprite), arms raising onto it as it lifts.
      box.classList.remove("arm-swing");
      box.classList.add("still");
      const lift = { x: 0, y: -(hgt * 0.74) };
      const liftMs = quick ? 380 : 650;
      sprite.nearArm.animate([{ transform: "rotate(-15deg)" }, { transform: "rotate(-70deg)" }], { duration: liftMs, easing: "ease-out", fill: "forwards" });
      sprite.farArm.animate([{ transform: "rotate(-35deg)" }, { transform: "rotate(-110deg)" }], { duration: liftMs, easing: "ease-out", fill: "forwards" });
      await played(p.node.animate([{ transform: "none" }, { transform: `translate(${lift.x}px,${lift.y}px) rotate(-4deg)` }],
        { duration: liftMs, easing: "ease-out", fill: "forwards" }), signal);
      if (signal.aborted) return;
      // Hand the arms from the lift animation to the CSS carrying bob: park the grip
      // pose inline, then cancel the WAAPI fills that would override the bob.
      sprite.nearArm.style.transform = "rotate(-70deg)";
      sprite.farArm.style.transform = "rotate(-110deg)";
      sprite.nearArm.getAnimations().forEach((a) => a.cancel());
      sprite.farArm.getAnimations().forEach((a) => a.cancel());
      await sleep(quick ? 100 : 220, signal);
      // Turn round and run off the right edge with it.
      box.classList.remove("still");
      box.classList.add("carrying"); // arms up on the box: a small bob instead of a swing
      face.style.transform = "";
      const runLeft = standLeft + wid * 0.52; // facing right now: keep the body under the box
      const to = W + wid + 20;
      const dur = ms(to - runLeft);
      const run = box.animate([{ transform: `translateX(${runLeft}px)` }, { transform: `translateX(${to}px)` }],
        { duration: dur, easing: "linear", fill: "forwards" });
      p.node.animate([{ transform: `translate(${lift.x}px,${lift.y}px) rotate(-4deg)` }, { transform: `translate(${lift.x + (to - runLeft)}px,${lift.y}px) rotate(-4deg)` }],
        { duration: dur, easing: "linear", fill: "forwards" });
      await played(run, signal);
    } finally {
      box.remove();
      Ledges.returnElf(borrowed);
      if (typeof Stage !== "undefined") Stage.release(stageTok);
    }
  }

  // ------- dragging an ornament: the opened one, or a placed one picked up again. It attaches
  // where it is let go when that is on the tree's visible cone, else it snaps to the nearest point
  // on it. The star only ever goes on the treetop, wherever it is dropped.
  // Floating ornament element: hook point at (hx, hy) inside it, `unit` px per ornament unit.
  function ornNode(day, unit, cls) {
    const star = day === SANTA_ADVENT_STAR_DAY;
    const view = star ? { x: -36, y: -36, w: 72, h: 72 } : { x: -16, y: -8, w: 32, h: 42 };
    const orn = el("div", { className: `advent-orn ${cls || ""}` });
    orn.innerHTML = `<svg width="${view.w * unit}" height="${view.h * unit}" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" overflow="visible">` +
      `${adventDefs("af" + day)}<g class="advent-bob${star ? " adv-star" : ""}">${adventOrnament(day, "af" + day)}</g></svg>`;
    const hx = -view.x * unit, hy = -view.y * unit;
    orn.style.transformOrigin = `${hx}px ${hy}px`;
    return { orn, hx, hy, view, unit };
  }
  // Where a drop lands: [nx, ny] on the tree (null with no tree).
  function landing(day, hookX, hookY) {
    if (day === SANTA_ADVENT_STAR_DAY) return [...SANTA_ADVENT_STAR_POS];
    const p = toTree(hookX, hookY);
    return p ? santaAdventSnap(p[0], p[1]) : null;
  }
  // Glide the floating ornament onto its spot on the tree (shrinking to the tree's scale), then
  // draw it there and store it. Returns the spot, or null with no tree.
  async function attach(day, f, at, s0, signal) {
    const star = day === SANTA_ADVENT_STAR_DAY;
    // The hook point on screen (the element scales about it, so it is where the user sees it).
    const pos = landing(day, at.x + f.hx, at.y + f.hy);
    const target = pos && treePoint(pos, star);
    if (!target) return null;
    const s = target.unit / f.unit;
    const ty = target.y - (star ? ADVENT_STAR_LIFT * target.ki : 0);
    const tx = target.x - f.hx, tyy = ty - f.hy;
    const far = Math.hypot(tx - at.x, tyy - at.y);
    const ms = reduced() ? 1 : Math.max(160, Math.min(520, 160 + far * 1.2));
    await played(f.orn.animate(
      [{ transform: `translate(${at.x}px,${at.y}px) scale(${s0})` }, { transform: `translate(${tx}px,${tyy}px) scale(${s})` }],
      { duration: ms, easing: "cubic-bezier(.3,.8,.4,1.1)", fill: "forwards" }
    ), signal);
    if (signal.aborted) return null;
    // Draw it on the tree right away (the worker's write follows), then store it.
    const cur = raw && typeof raw === "object" ? raw : { v: 1, year: now().getFullYear() };
    raw = { ...cur, pos: { ...(cur.pos || {}), [day]: pos }, hung: { ...(cur.hung || {}) } };
    if (raw.hung[day] == null) raw.hung[day] = star ? SANTA_ADVENT_STAR_SLOT : santaAdventSlot(raw.hung, day);
    if (star && flying === day) cascadeNext = true; // the star is up: the tree's lights come on, bottom to top
    if (flying === day) flying = 0;
    if (lifting === day) lifting = 0;
    paintTree();
    safeSendMessage({ type: "santa-advent-place", day, x: pos[0], y: pos[1] });
    return { pos, target };
  }
  // Follow the pointer from a pointerdown until it is released. Resolves with the element's last
  // top-left, or null if cut short.
  function follow(f, e, at, signal) {
    return new Promise((resolve) => {
      const id = e.pointerId;
      const grab = { x: e.clientX - at.x, y: e.clientY - at.y };
      try { f.orn.setPointerCapture(id); } catch {}
      f.orn.classList.add("dragging");
      setDragging(true);
      const move = (ev) => {
        if (ev.pointerId !== id) return;
        at.x = ev.clientX - grab.x;
        at.y = ev.clientY - grab.y;
        f.orn.style.transform = `translate(${at.x}px,${at.y}px) scale(${at.s || 1})`;
      };
      const done = (ev) => {
        if (ev && ev.pointerId !== id) return;
        ev?.stopPropagation?.();
        if (ev && ev.pointerType !== "touch") { mx = ev.clientX; my = ev.clientY; }
        f.orn.removeEventListener("pointermove", move);
        f.orn.removeEventListener("pointerup", done);
        f.orn.removeEventListener("pointercancel", done);
        signal.removeEventListener("abort", cut);
        f.orn.classList.remove("dragging");
        setDragging(false);
        resolve(signal.aborted ? null : at);
      };
      const cut = () => done(null);
      f.orn.addEventListener("pointermove", move);
      f.orn.addEventListener("pointerup", done);
      f.orn.addEventListener("pointercancel", done);
      signal.addEventListener("abort", cut, { once: true });
    });
  }

  // A placed ornament (days 1-23) picked up again: it follows the pointer and is put back where it
  // is let go (snapped onto the cone). The star is locked on the treetop and can't be picked up.
  async function startMove(day, e) {
    if (!day || day === SANTA_ADVENT_STAR_DAY || moveCtl || dragging || e.button > 0) return;
    const pos = santaAdventPos(state(), day);
    const pt = pos && treePoint(pos);
    if (!pt) return;
    e.preventDefault();
    e.stopPropagation();
    const ctl = new AbortController();
    moveCtl = ctl;
    const f = ornNode(day, pt.unit, "moving");
    const at = { x: pt.x - f.hx, y: pt.y - f.hy, s: 1.12 };
    f.orn.style.transform = `translate(${at.x}px,${at.y}px) scale(1.12)`;
    lifting = day;
    paintTree();
    try {
      const end = await follow(f, e, at, ctl.signal);
      if (end) await attach(day, f, end, 1.12, ctl.signal);
    } finally {
      f.orn.remove();
      if (lifting === day) { lifting = 0; paintTree(); }
      if (moveCtl === ctl) moveCtl = null;
    }
  }

  // ------- user-hung candy canes: a loose cane dragged onto the tree hangs
  // there as a decoration (stored in state.canes, capped — the oldest pops
  // past the cap). A hung cane can be picked up again: drop it elsewhere on
  // the cone to move it, or let go off the tree and it becomes a loose cane
  // again. Canes live in the tree's own layer, so they fade/ghost with it.
  function persistCanes() {
    safeSendMessage({ type: "santa-advent-canes", canes: state()?.canes || [] });
  }
  // Where a cane drop lands: [nx, ny] on the cone when the point is on the
  // foliage (or within a forgiving edge of it), else null.
  function caneLanding(x, y) {
    if (!treeWrap?.isConnected) return null;
    const p = toTree(x, y);
    if (!p) return null;
    const snapped = santaAdventSnap(p[0], p[1]);
    if (!snapped) return null;
    const dist = Math.hypot((snapped[0] - p[0]) * SANTA_ADVENT_ART.w, (snapped[1] - p[1]) * SANTA_ADVENT_ART.h);
    return overCone(x, y) || dist <= 16 ? snapped : null;
  }
  // A loose cane let go at (x, y): hang it if that is on the tree. Returns
  // true when it hung (the caller then retires the loose cane).
  function caneDrop(x, y) {
    if (!treeWrap?.isConnected || state()?.closed) return false;
    const landing = caneLanding(x, y);
    if (!landing) return false;
    const r = santaAdventCaneAdd(raw, Date.now(), landing[0], landing[1]);
    if (!r) return false;
    raw = r.state;
    if (r.popped) { // past the cap: the oldest cane pops off the tree
      const pt = treePoint([r.popped.x, r.popped.y]);
      if (pt) { spawnCandyGlitter(pt.x, pt.y + 14 * pt.ki); Sound.canePop(); }
    }
    persistCanes();
    paintTree();
    const pt = treePoint(landing);
    if (pt) glint(pt.x, pt.y + 10 * pt.ki, true);
    return true;
  }
  // Floating cane element for a hung cane being moved (hook at (hx, hy)).
  function caneNode(ki) {
    const h = Math.round(34.6 * ki), w = Math.round(h / 2);
    const orn = el("div", { className: "advent-orn moving" });
    orn.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 24 48" overflow="visible">${treeCaneArt("drag")}</svg>`;
    const hx = w * 10 / 24, hy = h * 5 / 48;
    orn.style.transformOrigin = `${hx}px ${hy}px`;
    return { orn, hx, hy };
  }
  // A hung cane picked up again: follows the pointer; let go on the cone to
  // move it, off the tree to take it down (it lands as a loose cane).
  async function startCaneMove(index, e) {
    if (!Number.isInteger(index) || index < 0 || caneCtl || moveCtl || dragging || e.button > 0) return;
    const cane = state()?.canes?.[index];
    const pt = cane && treePoint([cane.x, cane.y]);
    if (!pt) return;
    e.preventDefault();
    e.stopPropagation();
    const ctl = new AbortController();
    caneCtl = ctl;
    const f = caneNode(pt.ki);
    const at = { x: pt.x - f.hx, y: pt.y - f.hy, s: 1.12 };
    f.orn.style.transform = `translate(${at.x}px,${at.y}px) scale(1.12)`;
    liftingCane = index;
    paintTree();
    try {
      const end = await follow(f, e, at, ctl.signal);
      if (end && !ctl.signal.aborted) {
        const hookX = end.x + f.hx, hookY = end.y + f.hy;
        const landing = caneLanding(hookX, hookY);
        if (landing) {
          const r = santaAdventCaneMove(raw, Date.now(), index, landing[0], landing[1]);
          if (r) { raw = r.state; persistCanes(); }
        } else {
          const r = santaAdventCaneRemove(raw, Date.now(), index);
          if (r) { raw = r.state; persistCanes(); }
          dropCane(hookX - 10, end.y); // back to a loose cane where it was let go
        }
      }
    } finally {
      f.orn.remove();
      if (liftingCane === index) { liftingCane = -1; paintTree(); }
      if (caneCtl === ctl) caneCtl = null;
    }
  }

  // The default reveal: the joke on a card from the lid, the ornament rising out of the box.
  // The user drags the ornament onto the tree and lets go (keyboard: Enter puts it on its own
  // spot). onPlaced runs as it lands; the card says goodbye a moment later.
  async function revealOrnamentAndJoke(day, item, { signal, from, pos, onDrop, onPlaced, joke = true }) {
    if (signal.aborted) return;
    const sc = sizeScale();
    const star = day === SANTA_ADVENT_STAR_DAY;
    const cleanup = [];
    try {
      // --- the ornament, big, bobbing above the open box
      const big = 2.3 * sc; // px per ornament unit while waiting
      const f = ornNode(day, big, "");
      const orn = f.orn;
      orn.title = star ? "Drag me to the top of the tree!" : "Drag me onto the tree!";
      orn.setAttribute("role", "button");
      orn.setAttribute("aria-label", star ? "Drag the star to the top of the tree (or press Enter)" : "Drag the ornament onto the tree (or press Enter)");
      orn.tabIndex = 0;
      revealNodes.add(orn);
      cleanup.push(() => { orn.remove(); revealNodes.delete(orn); });
      const { hx, hy } = f;
      const rest = { x: from.x - hx, y: Math.max(8, from.y - 96 * sc) - hy + (star ? 24 * sc : 0) };
      const rise = orn.animate(
        [{ transform: `translate(${from.x - hx}px,${from.y - hy}px) scale(.35)`, opacity: 0 },
         { transform: `translate(${rest.x}px,${rest.y}px) scale(1)`, opacity: 1 }],
        { duration: 900, easing: "cubic-bezier(.2,1.3,.4,1)", fill: "forwards" }
      );
      // --- the joke card, popping out from the lid to the left of the ornament
      const [setup, punch] = item.joke || ["", ""];
      const card = joke ? el("div", { className: "advent-card" }) : null;
      let punchEl = null;
      if (card) {
        card.style.cssText = `width:${Math.round(228 * sc)}px;padding:${Math.round(11 * sc)}px ${Math.round(13 * sc)}px;border-radius:${Math.round(12 * sc)}px;`;
        card.innerHTML = `<div class="ac-day" style="font-size:${(13 * sc).toFixed(1)}px"></div>` +
          `<div class="ac-setup" style="font-size:${(15 * sc).toFixed(1)}px"></div>` +
          `<div class="ac-punch" style="font-size:${(15 * sc).toFixed(1)}px"></div>` +
          `<div class="ac-hint" style="font-size:${(13 * sc).toFixed(1)}px"></div>`;
        card.querySelector(".ac-day").textContent = `Dec ${day} \u00B7 ${ADVENT_NAMES[day] || "Ornament"}`;
        card.querySelector(".ac-setup").textContent = setup;
        card.querySelector(".ac-punch").textContent = punch;
        card.querySelector(".ac-hint").textContent = star ? "Drag the star to the top of the tree" : "Drag the ornament onto the tree";
        const dismissCard = e => { e.stopPropagation(); e.preventDefault(); card.remove(); revealNodes.delete(card); };
        card.addEventListener("click", dismissCard);
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", `${setup} ${punch}. Dismiss joke`);
        card.tabIndex = 0;
        card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") dismissCard(e); });
        revealNodes.add(card);
        cleanup.push(() => { card.remove(); revealNodes.delete(card); });
        const cw = card.offsetWidth || 228 * sc, ch = card.offsetHeight || 150 * sc;
        // Left of the tree, so the tree stays in view.
        const cardX = Math.max(8, Math.min(treeBox().left - 10 - cw, rest.x + hx - 40 * sc - cw, window.innerWidth - cw - 8));
        const cardY = Math.max(8, from.y - 48 * sc - ch);
        card.style.left = `${Math.round(cardX)}px`;
        card.style.top = `${Math.round(cardY)}px`;
        card.style.transformOrigin = `${Math.round(from.x - cardX)}px ${Math.round(from.y - cardY)}px`;
        card.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1.03)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }],
          { duration: 620, easing: "ease-out", fill: "forwards" });
        punchEl = card.querySelector(".ac-punch");
        sleep(1500, signal).then(() => { if (!signal.aborted) punchEl.classList.add("shown"); });
      }

      // --- wait for the user to drag it onto the tree (no auto-hang, no click-to-hang)
      orn.classList.add("waiting");
      const at = { x: rest.x, y: rest.y, s: 1 };
      const end = await new Promise((resolve) => {
        const quit = () => { signal.removeEventListener("abort", quit); resolve(null); };
        signal.addEventListener("abort", quit, { once: true });
        if (signal.aborted) return quit();
        orn.addEventListener("pointerdown", async (e) => {
          if (dragging || e.button > 0) return;
          e.preventDefault();
          e.stopPropagation();
          rise.cancel();
          orn.classList.remove("waiting");
          orn.style.transform = `translate(${at.x}px,${at.y}px)`;
          const got = await follow(f, e, at, signal);
          if (got) { signal.removeEventListener("abort", quit); resolve({ at: got }); }
        });
        orn.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); });
        // Keyboard: Enter or Space puts it on its own spot on the tree.
        orn.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          rise.cancel();
          signal.removeEventListener("abort", quit);
          const pt = treePoint(pos, star);
          if (!pt) { resolve({ at: { ...at } }); return; }
          resolve({ at: { x: pt.x - hx, y: pt.y - hy } });
        });
      });
      orn.classList.remove("waiting");
      if (!end || signal.aborted) return;
      try { onDrop?.(); } catch {}
      orn.style.pointerEvents = "none";
      // An older box: the elf sets off for it the moment the ornament is let go.
      if (!card) { try { onPlaced?.(); } catch {} }

      // --- it attaches where it was let go (snapped onto the cone; the star: the treetop)
      const got = await attach(day, f, end.at, 1, signal);
      if (signal.aborted) return;
      if (got) {
        const { target } = got;
        const glowAt = star ? { x: target.x, y: target.y - ADVENT_STAR_LIFT * target.ki } : { x: target.x, y: target.y + 14 * target.unit };
        const spread = star ? 26 : 14;
        for (let i = 0; i < (star ? 16 : 9); i++) later(() => glint(glowAt.x + rand(-spread, spread), glowAt.y + rand(-spread, spread * 0.7), i % 2 === 0), i * 60);
      } else {
        // No tree to hang it on (a Try-it outside December): it floats away with a twinkle.
        await played(orn.animate([{ transform: `translate(${end.at.x}px,${end.at.y}px)`, opacity: 1 },
          { transform: `translate(${end.at.x}px,${end.at.y - 80}px) scale(.6)`, opacity: 0 }], { duration: 900, fill: "forwards" }), signal);
      }
      orn.remove();
      try { onPlaced?.(); } catch {}
      if (!card) return;
      punchEl.classList.add("shown");
      card.querySelector(".ac-hint").textContent = star ? "Merry Christmas!" : day >= (santaAdventDay(now()) || SANTA_ADVENT_DAYS) ? "See you tomorrow!" : "What a find!";
      await sleep(2600, signal);
      if (!signal.aborted) await played(card.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-8px)" }], { duration: 500, fill: "forwards" }), signal);
    } finally {
      for (const fn of cleanup) fn();
    }
  }

  // ------- the magic sign: a one-time offer. The first time more than 5 presents wait, an elf
  // drags a small wooden sign out beside the pile (to its left, all on screen, never over a
  // present): "Push to magically open all gifts". That first display stamps state.signShown and
  // the sign never comes out again, pushed or declined ("No thanks" sends it away for good).
  // It goes (dragged away) once it is used, declined, or 5 or fewer are left; hovering steps
  // its board back like the tree. Elves off: it slides away. A Try-it preview shows it without stamping.
  function signBox() {
    const t = treeBox();
    let minLeft = Infinity;
    for (const p of pile.values()) {
      // Placement, not the live rect: entrance/drop animations transform the
      // node for a few hundred ms, and the sign must not chase them.
      const l = parseFloat(p.node.style.left);
      if (Number.isFinite(l)) { minLeft = Math.min(minLeft, l); continue; }
      const r = p.node.firstElementChild?.getBoundingClientRect();
      if (r?.width) minLeft = Math.min(minLeft, r.left);
    }
    if (!Number.isFinite(minLeft)) minLeft = t.pileLeft;
    // Never wider than the room left of the pile, so the sign never covers a present.
    const W = Math.round(Math.max(104, Math.min(180, t.height * 0.6, minLeft - 24))), H = Math.round(W * 0.8);
    const left = Math.max(6, Math.round(minLeft - 16 - W));
    return { W, H, left, bottom: 2, t };
  }
  function signSVG() {
    const grain = [18, 30, 44, 58, 70].map((y, i) => `<path d="M8 ${y} Q50 ${y + (i % 2 ? 2 : -2)} 90 ${y} T152 ${y}" fill="none" stroke="#5a3415" stroke-width=".7" opacity=".35"/>`).join("");
    return `<svg viewBox="0 0 160 128" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="asw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5763d"/><stop offset="1" stop-color="#7f4a1f"/></linearGradient>
        <linearGradient id="asp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b3d18"/><stop offset=".5" stop-color="#9a6030"/><stop offset="1" stop-color="#5c3313"/></linearGradient></defs>
      <rect x="30" y="70" width="11" height="58" rx="2" fill="url(#asp)"/><rect x="119" y="70" width="11" height="58" rx="2" fill="url(#asp)"/>
      <rect x="3" y="6" width="154" height="84" rx="7" fill="url(#asw)" stroke="#4a2a10" stroke-width="2.4"/>
      <rect x="9" y="12" width="142" height="72" rx="4" fill="none" stroke="#e9c48a" stroke-width="1" opacity=".35"/>${grain}
      <circle cx="12" cy="15" r="2" fill="#3a2410"/><circle cx="148" cy="15" r="2" fill="#3a2410"/><circle cx="12" cy="81" r="2" fill="#3a2410"/><circle cx="148" cy="81" r="2" fill="#3a2410"/>
      <path d="M4 10 Q10 1 24 4 Q40 0 58 4 Q80 -1 102 4 Q124 0 140 4 Q154 2 156 10 Q146 8 138 11 Q120 7 104 10 Q82 6 60 10 Q40 7 24 10 Q12 8 4 10Z" fill="#fbfdff"/>
      <path d="M22 128 Q35 120 48 128Z M112 128 Q125 120 138 128Z" fill="#f4f8fc"/>
    </svg>`;
  }
  function makeSign() {
    const b = signBox();
    const node = el("div", { className: "advent-sign moving" });
    node.style.cssText = `left:${b.left}px;bottom:${b.bottom}px;width:${b.W}px;height:${b.H}px;`;
    node.innerHTML = signSVG() + `<div class="as-text"></div><button class="as-btn" type="button"></button><button class="as-no" type="button"></button>`;
    const text = node.querySelector(".as-text"), btn = node.querySelector(".as-btn"), noBtn = node.querySelector(".as-no");
    text.textContent = "Push to magically open all gifts";
    text.style.cssText = `top:${Math.round(b.H * 0.13)}px;font-size:${(b.W * 0.074).toFixed(1)}px;`;
    btn.textContent = "Open All";
    btn.style.cssText = `top:${Math.round(b.H * 0.42)}px;font-size:${(b.W * 0.085).toFixed(1)}px;padding:${Math.round(b.W * 0.018)}px ${Math.round(b.W * 0.12)}px;`;
    btn.title = "Open every present under the tree";
    btn.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); if (!sign?.ready || sign.going) dropSign(false); else openAll(); });
    noBtn.textContent = "No thanks";
    noBtn.style.cssText = `top:${Math.round(b.H * 0.66)}px;font-size:${(b.W * 0.066).toFixed(1)}px;padding:${Math.round(b.W * 0.012)}px ${Math.round(b.W * 0.09)}px;`;
    noBtn.title = "Keep opening presents one at a time";
    noBtn.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); dropSign(sign?.ready && !sign.going); });
    const motion = new AbortController(), life = lifetime.signal;
    const abortMotion = () => motion.abort();
    life.addEventListener("abort", abortMotion, { once: true });
    node.addEventListener("click", e => {
      if (!sign?.ready || sign.going) { e.stopPropagation(); e.preventDefault(); dropSign(false); }
    });
    return { node, btn, noBtn, box: b, ready: false, going: false, motion,
      detach: () => life.removeEventListener("abort", abortMotion) };
  }
  function trackSignHover(sg) {
    cancelAnimationFrame(sg.hoverFrame);
    const tick = () => {
      if (sg.motion.signal.aborted || !sg.node.isConnected) return;
      checkSignHover();
      if (!sg.ready || sg.going) sg.hoverFrame = requestAnimationFrame(tick);
    };
    tick();
  }
  function removeSign(sg) {
    cancelAnimationFrame(sg.hoverFrame);
    sg.detach();
    sg.motion.abort();
    for (const a of sg.node.getAnimations()) a.cancel();
    sg.node.remove();
    if (sign === sg) sign = null;
  }
  // An elf drags the sign along the ground: in from the left edge (dx < 0: the sign starts that
  // far to the left), or away off the left edge. The elf walks ahead with the sign trailing.
  async function elfDragSign(sg, away) {
    const signal = sg.motion.signal;
    if (signal.aborted || !sg.node.isConnected) return;
    // The sign elf is a smaller-Santa event: he waits for the stage
    // rather than dragging the board across a side Santa. The placed
    // sign itself is set dressing and claims nothing.
    const stageTok = typeof Stage === "undefined" ? {} : await Stage.wait("small", 5, signal);
    if (!stageTok || signal.aborted || !sg.node.isConnected) {
      if (stageTok && typeof Stage !== "undefined") Stage.release(stageTok);
      return;
    }
    const b = sg.box, t = b.t;
    const borrowed = Ledges.borrowElf();
    const hgt = Math.round(Math.max(58, Math.min(150, t.height * 0.32)) * borrowed.who.size);
    const sprite = Ledges.carrierSprite(borrowed.who, hgt);
    sprite.face.style.setProperty("--beat", `${Ledges.beatFor(150, hgt, borrowed.who)}s`);
    const { box, face, wid, nearArm, farArm } = sprite;
    box.classList.add("sign-carrier");
    // Bringing the sign in: arms reach back onto it the whole way. Taking it
    // away: arms swing opposite the legs on the walk in, then reach back to
    // grab the sign once he turns.
    nearArm.style.transform = away ? "rotate(85deg)" : "rotate(150deg)";
    farArm.style.transform = away ? "rotate(85deg)" : "rotate(165deg)";
    if (away) box.classList.add("arm-swing");
    box.style.left = "0px";
    box.style.top = `${Math.round(window.innerHeight - b.bottom - hgt + 2)}px`;
    const off = -wid - b.W - 30; // fully off the left edge
    const ms = (d) => Math.max(650, (Math.abs(d) / 150) * 1000); // a slow drag, not a dash
    try {
      if (!away) {
        // Facing right, body (24% of the sprite) just past the sign's right edge, arms back on it.
        const stand = b.left + b.W - wid * 0.14;
        const d = stand - off;
        const dur = ms(d);
        const run = box.animate([{ transform: `translateX(${off}px)` }, { transform: `translateX(${stand}px)` }], { duration: dur, easing: "ease-out", fill: "forwards" });
        sg.node.animate([{ transform: `translateX(${-d}px) rotate(-4deg)` }, { transform: "translateX(0) rotate(-4deg)" }], { duration: dur, easing: "ease-out", fill: "forwards" });
        await played(run, signal);
        if (signal.aborted) return;
        box.classList.add("still");
        await played(sg.node.animate([{ transform: "rotate(-4deg)" }, { transform: "rotate(1.5deg)", offset: 0.6 }, { transform: "none" }], { duration: 320, fill: "forwards" }), signal);
        if (signal.aborted) return;
        nearArm.style.transform = "rotate(85deg)";
        farArm.style.transform = "rotate(85deg)";
        // The board is usable as soon as it lands, while this elf walks back.
        sg.ready = true;
        sg.node.classList.remove("moving");
        checkSignHover();
        await sleep(160, signal);
        if (signal.aborted) return;
        box.classList.remove("still");
        box.classList.add("arm-swing"); // sign set down: arms free, swing on the way out
        face.style.transform = "scaleX(-1)"; // turn round (body now at 76%): keep it in place, then off left
        const from = stand - wid * 0.52;
        await played(box.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${-wid - 10}px)` }], { duration: ms(from + wid), easing: "ease-in", fill: "forwards" }), signal);
        if (signal.aborted) return;
      } else {
        // In from the left edge, stop just left of the sign, turn round and drag it off to the left.
        const stand = b.left - wid * 0.36;
        await played(box.animate([{ transform: `translateX(${-wid - 10}px)` }, { transform: `translateX(${stand}px)` }], { duration: ms(stand + wid), easing: "ease-out", fill: "forwards" }), signal);
        if (signal.aborted) return;
        box.classList.add("still");
        box.classList.remove("arm-swing");
        face.style.transform = "scaleX(-1)";
        const at = stand - wid * 0.52;
        box.animate([{ transform: `translateX(${at}px)` }], { duration: 1, fill: "forwards" });
        nearArm.animate([{ transform: "rotate(85deg)" }, { transform: "rotate(150deg)" }], { duration: 300, easing: "ease-out", fill: "forwards" });
        farArm.animate([{ transform: "rotate(85deg)" }, { transform: "rotate(165deg)" }], { duration: 300, easing: "ease-out", fill: "forwards" });
        await sleep(320, signal);
        if (signal.aborted) return;
        box.classList.remove("still");
        const d = at - off;
        const dur = ms(d);
        const run = box.animate([{ transform: `translateX(${at}px)` }, { transform: `translateX(${off}px)` }], { duration: dur, easing: "ease-in", fill: "forwards" });
        sg.node.animate([{ transform: "none" }, { transform: `translateX(${-d}px) rotate(4deg)` }], { duration: dur, easing: "ease-in", fill: "forwards" });
        await played(run, signal);
        if (signal.aborted) return;
      }
    } catch {} finally {
      box.remove();
      Ledges.returnElf(borrowed);
      if (typeof Stage !== "undefined") Stage.release(stageTok);
    }
  }
  const signByElf = () => Boolean(settings.santaActs?.elves) && !reduced() && typeof Ledges !== "undefined";
  async function showSign() {
    signT = null;
    if (!canAnimateHere() || sign || signClaim || !treeWrap?.isConnected || !santaAdventSignWanted(pileDays().length, state()?.signShown)) return;
    const signal = lifetime.signal;
    const claim = {};
    signClaim = claim;
    const claimed = await new Promise((resolve) => {
      safeSendMessage({ type: "santa-advent-sign-shown" }, (r) => resolve(Boolean(r?.claimed)));
    });
    if (signClaim === claim) signClaim = null;
    if (!claimed || signal.aborted || !activeHere()) return;
    const sg = makeSign();
    sign = sg;
    trackSignHover(sg);
    const drag = !signDragged && signByElf();
    signDragged = true;
    if (drag) await elfDragSign(sg, false);
    if (signal.aborted || sign !== sg) return;
    if (!sg.ready) {
      sg.ready = true;
      sg.node.classList.remove("moving");
      checkSignHover();
    }
    if (sign === sg && !santaAdventSignWanted(pileDays().length, 0) && !bulk) dropSign(true);
  }
  // Take the sign down: animated (with or without an elf) or at once.
  async function dropSign(animated) {
    clearTimeout(signT);
    signT = null;
    const sg = sign;
    if (!sg) return;
    if (!animated) { removeSign(sg); return; }
    if (sg.going) return;
    if (animated && !sg.ready) return; // still coming out: showSign takes it down when it is there
    sg.going = true;
    sg.node.classList.add("moving");
    trackSignHover(sg);
    sg.btn.disabled = true;
    if (sg.noBtn) sg.noBtn.disabled = true;
    try {
      if (signByElf()) await elfDragSign(sg, true);
      else if (!reduced()) await played(sg.node.animate([{ transform: "none" }, { transform: `translateX(${-sg.box.left - sg.box.W - 20}px)` }], { duration: 450, fill: "forwards" }), sg.motion.signal);
    } catch {}
    removeSign(sg);
  }
  function updateSign(count) {
    // A sign already out stays out for its one display; a stamped one never comes back.
    const want = canAnimateHere() && on() && treeWrap?.isConnected && (sign ? santaAdventSignWanted(count, 0) : santaAdventSignWanted(count, state()?.signShown));
    if (want) {
      if (sign?.ready && !sign.going) { // keep it beside the pile (a resize, a box gone)
        const b = signBox();
        sign.box = b;
        Object.assign(sign.node.style, { left: `${b.left}px`, width: `${b.W}px`, height: `${b.H}px` });
      } else if (!sign && !signT) signT = later(showSign, signDragged ? 0 : 1600);
    } else if (signT) { clearTimeout(signT); signT = null; } else if (sign) dropSign(true);
  }

  // ------- open them all: every waiting present pops open with a sparkle, each ornament flies to
  // its default spot on the tree, staggered (the star last: it locks on top and the lights come
  // on), then the empty boxes vanish. No jokes. Reduced motion: everything just appears.
  async function openAll() {
    if (bulk || opening || reveal || !sign || sign.going) return;
    const signal = lifetime.signal;
    const waiting = pileDays();
    if (!waiting.length) return;
    sign.btn.disabled = true;
    if (sign.noBtn) sign.noBtn.disabled = true;
    bulk = new Set(waiting); // keep the tree and the pile as they are until the flights take over
    const res = await new Promise((resolve) => {
      safeSendMessage({ type: "santa-advent-open-all" }, (r) => resolve(r?.ok ? r : null));
    });
    if (signal.aborted) return;
    const days = (res?.days || []).map(Number).sort((a, b) => a - b);
    if (!days.length) { bulk = null; if (sign) { sign.btn.disabled = false; if (sign.noBtn) sign.noBtn.disabled = false; } paintTree(); renderPile(); return; }
    if (days.includes(preview)) preview = 0;
    bulk = new Set(days);
    // Start collection now, without waiting for the delivering elf or reveals.
    void dropSign(true);
    const starIn = days.includes(SANTA_ADVENT_STAR_DAY);
    const boxes = [...pile.values()];
    const finish = () => {
      if (signal.aborted) return;
      for (const p of boxes) removeP(p);
      pile.clear();
      bulk = null;
      if (starIn) cascadeNext = true;
      paintTree();
      renderPile();
    };
    if (reduced() || !treeWrap?.isConnected) { finish(); return; }
    const t = treeBox();
    const behind = { x: t.pileLeft + 100 * (t.span / 200) * t.u, y: window.innerHeight - 24 - 20 * t.u };
    const from = new Map();
    for (const p of boxes) {
      const svg = p.node.firstElementChild, r = svg.getBoundingClientRect(), k = r.width / p.art.width;
      const top = { x: r.left + p.art.boxCx * k, y: r.top + p.art.bodyTop * k };
      from.set(p.day, top);
      p.node.classList.add("opened");
      const lid = svg.querySelector(".lid");
      lid.style.transformBox = "fill-box";
      lid.style.transformOrigin = "20% 100%";
      lid.animate([{ transform: "none" }, { transform: "translate(-4px,-18px) rotate(-14deg)", offset: 0.5 }, { transform: "translate(-16px,22px) rotate(-36deg)", opacity: 0 }],
        { duration: 600, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" });
      svg.querySelector(".numeral")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
      for (let i = 0; i < 6; i++) later(() => glint(top.x + rand(-18, 18) * k, top.y - rand(0, 20) * k, true), i * 60);
    }
    await sleep(320, signal);
    if (signal.aborted) return;
    const gap = Math.max(70, Math.min(140, 1500 / days.length));
    const fly = async (d, i) => {
      const star = d === SANTA_ADVENT_STAR_DAY;
      await sleep(i * gap + (star ? 260 : 0), signal);
      if (signal.aborted) return;
      const pos = res.pos?.[d] || santaAdventPos(state(), d);
      const target = pos && treePoint(pos, star);
      const o = from.get(d) || { x: behind.x + rand(-20, 20), y: behind.y };
      if (!target) { bulk?.delete(d); return; }
      const f = ornNode(d, target.unit * 2, "flying");
      f.orn.style.pointerEvents = "none";
      const ty = target.y - (star ? ADVENT_STAR_LIFT * target.ki : 0);
      const tx = target.x - f.hx, tyy = ty - f.hy;
      const mx2 = (o.x - f.hx + tx) / 2 - 40, my2 = Math.min(o.y - f.hy, tyy) - 120;
      const dur = star ? 820 : 680;
      for (const k of [0.3, 0.5, 0.7]) later(() => glint(mx2 + f.hx + rand(-10, 10), my2 + f.hy + (1 - k) * 30, true), dur * k);
      try {
        await played(f.orn.animate([
          { transform: `translate(${o.x - f.hx}px,${o.y - f.hy}px) scale(.3)`, opacity: 0 },
          { transform: `translate(${mx2}px,${my2}px) scale(1)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${tx}px,${tyy}px) scale(.5)`, opacity: 1 },
        ], { duration: dur, easing: "cubic-bezier(.35,.1,.3,1)", fill: "forwards" }), signal);
      } catch {}
      f.orn.remove();
      if (signal.aborted) return;
      bulk?.delete(d);
      if (star) cascadeNext = true;
      paintTree();
      const gy = star ? ty : target.y + 14 * target.unit;
      for (let k = 0; k < (star ? 14 : 4); k++) later(() => glint(target.x + rand(-14, 14), gy + rand(-14, 10), k % 2 === 0), k * 50);
    };
    const flights = days.map((d, i) => fly(d, i));
    // The empty boxes sparkle and fade as their ornaments leave.
    boxes.forEach((p, i) => later(() => {
      const r = p.node.firstElementChild?.getBoundingClientRect();
      if (r) for (let k = 0; k < 4; k++) glint(r.left + rand(0.2, 0.8) * r.width, r.top + rand(0.3, 0.8) * r.height, true);
      p.node.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.7) translateY(6px)" }], { duration: 420, fill: "forwards" });
    }, 260 + i * 120));
    await Promise.all(flights);
    await sleep(200, signal);
    finish();
  }

  // ------- lifecycle
  // Try-it previews today's delivery; Dec 25 previews the wave.
  function summon() {
    const d = now();
    const christmas = santaAdventChristmas(d);
    const day = santaAdventDay(d) || 1;
    forced = christmas ? { day: 25, wave: true, preview: true } : { day, deliver: true, preview: true };
    reveal?.abort();
    if (!christmas) {
      preview = 0;
      hold = day;
    }
    if (wantsTree() && !treeWrap?.isConnected) sync();
    else renderPile();
  }
  // Try-it preview of the dismantle show: plays it and restores the tree
  // (no commit). Needs the tree up; outside that it is a no-op.
  function summonDismantle() {
    if (!wantsTree() || !treeWrap?.isConnected) return false;
    forced = { day: 26, dismantle: true, preview: true };
    reveal?.abort();
    return true;
  }
  // The popup's Dismantle control: claim the real dismantle from the worker
  // and run the show now. The season closes only when the show completes
  // (the worker stamps `closed` on the commit), exactly like a delivery.
  async function dismantleNow() {
    try {
      const data = await chrome.storage.sync.get(null);
      if (data) settings.santaActs = mergeSantaSettings(data).santaActs;
    } catch {}
    if (!on()) return { ok: false, status: "off", message: "Turn on the Advent calendar first, then Santa can take the tree down." };
    if (opening || bulk || reveal || dismantling) return { ok: false, status: "busy", message: "Finish opening this present first — then Santa can take the tree down." };
    if (forced || next) return { ok: false, status: "busy", message: "Santa is already on his way." };
    if (!santaAdventTreeStanding(raw, now(), installedAt)) return { ok: false, status: "notree", message: "There's no tree up to take down." };
    if (wantsTree() && !treeWrap?.isConnected) sync();
    const r = await new Promise((resolve) => {
      safeSendMessage({ type: "santa-advent-dismantle-now" }, resolve);
    });
    if (!r?.ok || !r.job?.day) {
      return { ok: false, status: r?.status || "busy", message: r?.status === "notree" ? "There's no tree up to take down." : "Santa can't take the tree down right now — try again in a moment." };
    }
    setNext(r.job);
    return { ok: true, job: r.job };
  }
  // The popup's Reset control: the worker wipes the season back to a
  // just-added calendar (past days' gifts waiting, ornaments cleared, a
  // closed season reopened). Storage changes repaint every tab; here we
  // only drop this tab's transient holds so nothing stale lingers.
  async function resetTree() {
    if (opening || bulk || reveal || dismantling) return { ok: false, status: "busy", message: "Finish opening this present first — then the tree can start over." };
    const r = await new Promise((resolve) => {
      safeSendMessage({ type: "santa-advent-reset" }, resolve);
    });
    if (!r?.ok) return { ok: false, status: r?.status || "busy", message: r?.status === "season" ? "Advent runs Dec 1–Jan 7 — there's no season to refresh right now." : "The tree couldn't be refreshed right now — try again in a moment." };
    preview = 0;
    hold = 0;
    stripped = new Set();
    if (treeWrap?.isConnected) restoreTree();
    return { ok: true };
  }
  // The popup's Gift drop-off button: claim the real delivery from the
  // worker and hand it to the act. Unlike the Try-it preview (summon), this
  // consumes the day — but only once Santa visibly sets the present down,
  // exactly like a scheduled delivery. A gift that already went out is
  // delivered again. This tab withdraws the gift or ornament during the
  // walk, and the worker resets the saved day when the replacement lands.
  async function forceDelivery() {
    // Re-read settings before the enabled check: enabling Advent in the
    // popup writes storage, and this tab's onChanged update may not have
    // landed yet — a just-enabled Advent must not report as disabled.
    try {
      const data = await chrome.storage.sync.get(null);
      if (data) settings.santaActs = mergeSantaSettings(data).santaActs;
    } catch {}
    if (!on()) return { ok: false, status: "off", message: "Turn on the Advent calendar first, then Santa can drop off today's gift." };
    if (opening || bulk || reveal || dismantling || moveCtl) return { ok: false, status: "busy", message: "Finish opening this present first — then Santa can drop off today's gift." };
    if (forced || next) return { ok: false, status: "busy", message: "Santa is already on his way with today's gift." };
    const d = now();
    const christmas = santaAdventChristmas(d);
    if (!santaAdventSeason(d)) return { ok: false, status: "season", message: "Advent gifts run Dec 1–24." };
    const s = state();
    if (s?.closed) return { ok: false, status: "closed", message: "The tree is down for the season — Reset tree brings it back." };
    if (christmas && s?.waved) return { ok: false, status: "done", message: "Santa already waved today." };
    if (wantsTree() && !treeWrap?.isConnected) sync();
    else renderPile();
    const r = await new Promise((resolve) => {
      safeSendMessage({ type: "santa-advent-force" }, resolve);
    });
    if (!r?.ok || !r.job?.day) {
      const status = r?.status || "busy";
      const message = status === "done" ? "Santa already waved today."
        : status === "closed" ? "The tree is down for the season — Reset tree brings it back."
        : status === "allopened" ? "Every gift is already open — Santa has nothing left to carry."
        : status === "season" ? "Advent gifts run Dec 1–24."
        : "Santa is already on his way with today's gift.";
      return { ok: false, status, message };
    }
    preview = 0;
    setNext(r.job);
    return { ok: true, job: r.job };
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
  // Ownership loss suspends only transient work. Explicit disable/navigation drops the tree.
  function suspend() {
    const interrupted = Boolean(reveal || moveCtl || opening || bulk || hold);
    lifetime.abort();
    lifetime = new AbortController();
    for (const id of pending) clearTimeout(id);
    pending.clear();
    signClaim = null;
    reveal?.abort(); reveal = null;
    moveCtl?.abort(); moveCtl = null;
    opening = null; bulk = null;
    flying = lifting = 0; dragging = false;
    scenePinned = false;
    dropSign(false);
    for (const n of revealNodes) n.remove();
    revealNodes.clear();
    if (next?.token) safeSendMessage({ type: "santa-advent-release", token: next.token });
    next = forced = null;
    hold = 0;
    stripped = new Set(); dismantling = false;
    if (interrupted && treeWrap?.isConnected) { paintTree(); renderPile(); }
  }
  function resumeActivity() { if (treeWrap?.isConnected) updateSign(pileDays().length); }
  function hide() {
    unmountTree();
    hold = 0;
  }
  // Unopened presents draw on every page load (and when the page comes back), without Santa.
  function restore() {
    if (!on() || !activeHere()) return;
    if (wantsTree() && !treeWrap?.isConnected) sync();
    else renderPile();
  }
  // The advent toggle: off hides the tree, the presents and the ornaments and keeps every bit of
  // state; on brings them back exactly as they were (Decor.render calls sync()).
  function settingsChanged() {
    if (!on()) { preview = 0; hide(); }
  }
  function forget() { preview = 0; hide(); }

  // Placed ornaments and the pile are shared by every tab: read them, and follow changes live.
  function applyState(value) {
    const hadTree = wantsTree();
    raw = value || null;
    pileSpots = { ...(state()?.pile || {}) };
    if (wantsTree() !== hadTree || (wantsTree() && host?.isConnected && !treeWrap?.isConnected)) sync();
    else { paintTree(); renderPile(); }
  }
  try {
    globalThis.chrome?.storage?.local?.get({ [SANTA_ADVENT_KEY]: null, [SANTA_INSTALLED_KEY]: 0 }, (d) => {
      let err = false;
      try { err = Boolean(globalThis.chrome?.runtime?.lastError); } catch { err = true; }
      if (err) return;
      installedAt = Number(d?.[SANTA_INSTALLED_KEY]) || 0;
      applyState(d?.[SANTA_ADVENT_KEY]);
    });
    globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
      if (area !== "local" || !runtimeAlive()) return;
      if (changes[SANTA_INSTALLED_KEY]) installedAt = Number(changes[SANTA_INSTALLED_KEY].newValue) || 0;
      if (changes[SANTA_ADVENT_KEY]) applyState(changes[SANTA_ADVENT_KEY].newValue);
      else if (changes[SANTA_INSTALLED_KEY]) applyState(raw);
    });
  } catch {}
  window.addEventListener("resize", () => {
    layoutTree();
    clearTimeout(resizeT);
    resizeT = later(positionAll, 220);
  });

  // Active ornaments and joke cards stay readable while the surrounding scene fades.
  function covers(x, y, revealsOnly = false) {
    if (x < 0) return false;
    for (const n of [...(revealsOnly ? [] : [...pile.values()].map((p) => p.node)), ...revealNodes]) {
      if (!n?.isConnected) continue;
      const r = (n.firstElementChild || n).getBoundingClientRect();
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) return true;
    }
    return false;
  }

  return {
    covers, sync, treeBox,
    treeRect: () => (treeWrap?.isConnected ? treeWrap.getBoundingClientRect() : null),
    wantsTree, wantsPresent, paintTree, act, previewChristmas, summon, summonDismantle, dismantleNow, resetTree, forceDelivery, setNext, holdToday, hide, restore, suspend, resumeActivity,
    magicSignOut: () => Boolean(sign),
    settingsChanged, forget, revealOrnamentAndJoke, isShowing: () => pile.size > 0,
    pileDays, overCone, isDragging: () => dragging, openAll, hasSign: () => Boolean(sign),
    caneDrop, caneDrag: (v) => setDragging(Boolean(v)),
    // External drags (snowflake control, loose canes) hold the tree's
    // hover/textbox fade off for the whole drag: dragging something TO
    // the tree must never make the tree, gifts or ornaments translucent.
    dragHold: (v) => setDragging(Boolean(v)),
  };
})();

ACTS.advent = (signal) => Advent.act(signal);
ACTS["advent-preview"] = (signal) => Advent.previewChristmas(signal, false);
ACTS["christmas-wave"] = (signal) => Advent.previewChristmas(signal, true);
