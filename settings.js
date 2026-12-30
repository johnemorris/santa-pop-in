// Preview IDs also name the activity preferences, except for variations of an activity.
const SANTA_SEASONAL_ACTS = {
  cocoa: "Hot Cocoa Santa",
  snowmobile: "Snowmobile Santa",
  golf: "Golfing Santa",
  vacation: "Vacation Santa",
  casual: "Casual Santa",
  humor: "Humorous signs",
  farewell: "Santa farewell",
  grazing: "Grazing reindeer",
  newYear: "New Year's Santa",
  partyDeer: "Party-hat reindeer",
};

// Shared defaults for the popup, content script, and background worker.
const SANTA_DEFAULTS = {
  santaEnabled: true,
  santaSeasonalOverride: false,
  santaFreq: 6,
  santaSize: 2, // 1 = Small, 2 = Normal, 3 = Large
  santaSound: false,
  santaConstantSnow: false, // gentle snow falling all the time, no clouds
  santaSnowLevel: 0.12, // in-page slider position 0..1; low end = gentle flurries
  santaSnowFlakeY: 12, // snowflake control's top offset (px) along the right side; user-dragged, remembered
  santaSnowFlakeOrn: null, // easter egg: [nx, ny] on the Advent tree's cone when the flake hangs there as an ornament, else null
  santaPausedSites: [],
  santaSnoozeUntil: 0,
  santaCanesCaught: 0,
  santaActs: {
    peek: true,
    walk: true,
    sleigh: true,
    cloud: true,
    sign: true,
    drop: true,
    canes: true,
    dance: true,
    quotes: true,
    blower: true,
    cardSnow: true,
    elves: true,
    advent: true, // Advent calendar: a present a day, Dec 1–24
    newYearConfetti: true,
    ...Object.fromEntries(Object.keys(SANTA_SEASONAL_ACTS).map((id) => [id, true])),
    // No fingers toggle: the Dec 15–24 finger countdown is part of the
    // side-peek act and rides on the peek toggle.
  },
  santaDecor: {
    lights: false,
    blink: true,
    lightStyle: "classic", // classic | warm | icy | candy
    lightMode: "twinkle", // twinkle | chase | steady
    trees: false,
    garland: false,
    ornaments: true,
  },
};

// Keep the original stored IDs for explicit preferences. The new default
// belongs between the two slowest choices on the slider.
const SANTA_FREQ_ORDER = [1, 6, 2, 3, 4, 5];
const FREQ_MINUTES = {
  1: [10, 20],
  2: [5, 10],
  3: [3, 6],
  4: [1.5, 3],
  5: [.66, 1.5],
  6: [8, 10],
};

// Popup wording for each frequency.
const SANTA_FREQ_TEXT = {
  1: "every 10–20 min",
  2: "every 5–10 min",
  3: "every 3–6 min",
  4: "every 1–3 min",
  5: "about every minute",
  6: "every 8–10 min",
};

// Constant snow: the in-page slider level (0..1) maps to flakes per second
// across the whole viewport, fall speed, and how fast snow piles up. The low
// end is a sparse, slow flurry (the Gentle default); the top is about twice
// a single snow cloud's drop rate. Accumulation runs at a tenth of the
// cloud-snow rate at the flurry end, rising linearly to a fifth at the top,
// so even an all-day snowfall never buries the page.
const SANTA_SNOW_CLOUD_RATE = 7; // a single cloud's base drop rate (CLOUD_RATES[0])
const santaSnowClamp01 = (n, fallback) => (Number.isFinite(Number(n)) ? Math.min(1, Math.max(0, Number(n))) : fallback);
function santaSnowRate(level) {
  const l = santaSnowClamp01(level, SANTA_DEFAULTS.santaSnowLevel);
  return {
    rate: Math.round(3 + Math.pow(l, 1.3) * (SANTA_SNOW_CLOUD_RATE * 2 - 3)),
    vyScale: 0.6 + l * 0.4,
    depositScale: 0.1 + l * 0.1,
  };
}
// Slider drag math: dragging up raises the level, one track-height of drag
// sweeps the whole range.
function santaSnowLevelFromDrag(startLevel, dyPx, trackH) {
  if (!(trackH > 0)) return santaSnowClamp01(startLevel, SANTA_DEFAULTS.santaSnowLevel);
  return santaSnowClamp01(santaSnowClamp01(startLevel, SANTA_DEFAULTS.santaSnowLevel) - dyPx / trackH, SANTA_DEFAULTS.santaSnowLevel);
}
// Absolute slider position: the level under a pointer at yPx on a track
// spanning topPx..topPx+trackH (top = full intensity). Pressing the bar
// jumps to the pointer and sliding follows it, scrollbar-style.
function santaSnowLevelFromPoint(yPx, topPx, trackH) {
  if (!(trackH > 0)) return SANTA_DEFAULTS.santaSnowLevel;
  return santaSnowClamp01(1 - (yPx - topPx) / trackH, SANTA_DEFAULTS.santaSnowLevel);
}
// The snowflake control's vertical home: a top offset in px, clamped so
// the whole flake stays inside the viewport whatever the window height.
function santaSnowFlakeClampY(y, viewportH, size = 34) {
  const vh = Number(viewportH);
  const max = Number.isFinite(vh) && vh > 0 ? Math.max(0, vh - size) : Infinity;
  const n = Number(y);
  if (!Number.isFinite(n)) return Math.min(SANTA_DEFAULTS.santaSnowFlakeY, max);
  return Math.min(max, Math.max(0, n));
}
// Easter egg: dragged near the Advent tree, the flake can hang on it as
// an ornament. Given a screen point and the tree's rect, return the
// snapped normalized cone position when the point is within radiusPx of
// the foliage (the cone), else null — the drop misses the tree.
function santaSnowFlakeTreeSnap(cx, cy, rect, radiusPx = 56) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
  const nx = (Number(cx) - rect.left) / rect.width, ny = (Number(cy) - rect.top) / rect.height;
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null;
  const snapped = santaAdventSnap(nx, ny);
  if (!snapped) return null;
  const dist = Math.hypot((snapped[0] - nx) * rect.width, (snapped[1] - ny) * rect.height);
  return dist <= radiusPx ? snapped : null;
}
// A saved ornament position, validated: snapped onto the cone, else null.
function santaSnowFlakeOrnValid(v) {
  if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isFinite)) return null;
  return santaAdventSnap(v[0], v[1]);
}
// Textbox protection: no Santa feature may cover a focused text field.
// Editable = text-like inputs, textareas, contenteditable, role=textbox.
const SANTA_TEXT_INPUT_TYPES = new Set(["", "text", "search", "email", "url", "tel", "password", "number", "date", "datetime-local", "month", "week", "time"]);
function santaIsEditableEl(el) {
  if (!el || typeof el !== "object") return false;
  if (el.isContentEditable) return true;
  const tag = String(el.tagName || "").toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") return SANTA_TEXT_INPUT_TYPES.has(String(el.type || "text").toLowerCase());
  const role = typeof el.getAttribute === "function" ? el.getAttribute("role") : el.role;
  return String(role || "").toLowerCase() === "textbox";
}
function santaRectsIntersect(a, b) {
  if (!a || !b) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}
// The focused editable element, following focus into open shadow roots.
function santaFocusedEditable(doc) {
  const d = doc || (typeof document !== "undefined" ? document : null);
  let el = d?.activeElement || null;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return santaIsEditableEl(el) ? el : null;
}

const SANTA_SIZE_TEXT = {
  1: "Small",
  2: "Normal",
  3: "Large",
};

function mergeSantaSettings(data = {}) {
  if (!data || typeof data !== "object") data = {};
  const santaDecor = { ...SANTA_DEFAULTS.santaDecor, ...(data.santaDecor || {}) };
  // Preserve the pre-lightMode "don't blink" preference across upgrades.
  if (!data.santaDecor?.lightMode && data.santaDecor?.blink === false) santaDecor.lightMode = "steady";
  const merged = {
    ...SANTA_DEFAULTS,
    ...data,
    santaPausedSites: Array.isArray(data.santaPausedSites) ? [...data.santaPausedSites] : [],
    santaActs: { ...SANTA_DEFAULTS.santaActs, ...(data.santaActs || {}) },
    santaDecor,
  };
  // The finger countdown lost its own toggle (it rides on peek now); drop
  // the stale key so old saves never resurrect it.
  delete merged.santaActs.fingers;
  for (const key of ["santaEnabled", "santaSound", "santaConstantSnow", "santaSeasonalOverride"]) {
    if (typeof merged[key] !== "boolean") merged[key] = SANTA_DEFAULTS[key];
  }
  merged.santaSnowLevel = santaSnowClamp01(merged.santaSnowLevel, SANTA_DEFAULTS.santaSnowLevel);
  // The snowflake control remembers where the user dragged it (a top
  // offset, viewport-clamped at render) and whether it hangs on the
  // Advent tree as an ornament (a snapped cone position, else null).
  merged.santaSnowFlakeY = Number.isFinite(Number(merged.santaSnowFlakeY)) && Number(merged.santaSnowFlakeY) >= 0
    ? Number(merged.santaSnowFlakeY) : SANTA_DEFAULTS.santaSnowFlakeY;
  merged.santaSnowFlakeOrn = santaSnowFlakeOrnValid(merged.santaSnowFlakeOrn);
  // The right-edge slider bar is gone (a snowflake icon at the top-right
  // opens the slider now); drop its saved position so it never resurrects.
  delete merged.santaSnowBarY;
  for (const [key, max] of [["santaFreq", 6], ["santaSize", 3]]) {
    if (!Number.isInteger(merged[key]) || merged[key] < 1 || merged[key] > max) merged[key] = SANTA_DEFAULTS[key];
  }
  for (const key of ["santaSnoozeUntil", "santaCanesCaught"]) {
    if (!Number.isFinite(merged[key]) || merged[key] < 0) merged[key] = 0;
  }
  merged.santaPausedSites = [...new Set(merged.santaPausedSites.filter((h) => typeof h === "string" && h.trim()).map((h) => h.trim().toLowerCase()))];
  for (const group of ["santaActs", "santaDecor"]) {
    for (const [key, value] of Object.entries(SANTA_DEFAULTS[group])) {
      if (typeof value === "boolean" && typeof merged[group][key] !== "boolean") merged[group][key] = value;
    }
  }
  if (!["classic", "warm", "icy", "candy"].includes(santaDecor.lightStyle)) santaDecor.lightStyle = "classic";
  if (!["twinkle", "chase", "steady"].includes(santaDecor.lightMode)) santaDecor.lightMode = "twinkle";
  return merged;
}

// The popup header's countdown: "21 days until Christmas", "Christmas Eve!", "Merry Christmas!".
function santaCountdownText(now = new Date()) {
  if (!santaAutomaticActEligible("sign", now)) return "";
  const days = santaDaysUntilChristmas(now);
  if (days === 0) return "Merry Christmas!";
  if (days === 1) return "Christmas Eve!";
  return `${days} days until Christmas`;
}

// The last week before Christmas, the sleigh act flies the full reindeer
// team: eight reindeer Dec 18-23, and on Dec 24 Rudolph leads as the ninth.
// Outside that window the classic single-reindeer sleigh poses fly.
function santaSleighTeam(now = new Date()) {
  if (now.getMonth() !== 11) return "normal";
  const day = now.getDate();
  if (day === 24) return "rudolph";
  if (day >= 18 && day <= 23) return "team";
  return "normal";
}

// Month/day pairs are one-based and may span the end of the calendar year.
function santaAnnualWindow(now, [startMonth, startDay], [endMonth, endDay]) {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  const start = startMonth * 100 + startDay;
  const end = endMonth * 100 + endDay;
  return start <= end ? day >= start && day <= end : day >= start || day <= end;
}

const SANTA_CHRISTMAS = [[11, 25], [12, 25]];
const SANTA_OFF_SEASON = [[12, 26], [11, 24]];
// February 29 also represents the end of February in years without that date.
const SANTA_WINTER = [[12, 1], [2, 29]];
const SANTA_ADVENT = [[12, 1], [12, 25]];
const SANTA_ADVENT_CLEANUP = [[1, 1], [1, 7]];
const SANTA_AUTOMATIC_WINDOWS = {
  peek: SANTA_CHRISTMAS,
  walk: SANTA_CHRISTMAS,
  sleigh: SANTA_CHRISTMAS,
  drop: SANTA_CHRISTMAS,
  decor: SANTA_CHRISTMAS,
  sign: [[10, 26], [12, 25]],
  cloud: SANTA_WINTER,
  snowmobile: SANTA_WINTER,
  cocoa: [[12, 26], SANTA_WINTER[1]],
  golf: [[3, 1], [10, 31]],
  vacation: [[6, 1], [8, 31]],
  casual: SANTA_OFF_SEASON,
  humor: SANTA_OFF_SEASON,
  grazing: SANTA_OFF_SEASON,
  farewell: [[12, 26], [12, 30]],
  "new-year-before": [[12, 31], [12, 31]],
  "new-year-after": [[1, 1], [1, 3]],
  "new-year-celebration": [[12, 31], [1, 1]],
  "party-deer": [[12, 31], [1, 3]],
  jingle: SANTA_ADVENT,
};
const SANTA_ACTIVITY_PREFERENCES = {
  "new-year-before": "newYear",
  "new-year-after": "newYear",
  "new-year-celebration": "newYear",
  "party-deer": "partyDeer",
  fingers: "peek",
};

function santaActEnabled(settings, name) {
  const key = SANTA_ACTIVITY_PREFERENCES[name] || name;
  return settings.santaActs[key] !== false;
}

function santaAutomaticActEligible(name, now = new Date()) {
  if (!Object.hasOwn(SANTA_AUTOMATIC_WINDOWS, name)) return true;
  return santaAnnualWindow(now, ...SANTA_AUTOMATIC_WINDOWS[name]);
}

// Shared date gate for seasonal access. Manual previews can choose to skip
// this gate. Automatic callers must also check ownership and page safety.
function santaSeasonAvailable(settings, name, now, development) {
  if (name === "new-year-celebration") return santaAutomaticActEligible(name, now);
  return (development === true && settings.santaSeasonalOverride) || santaAutomaticActEligible(name, now);
}

async function santaIsDevelopment() {
  try {
    return (await chrome.management.getSelf()).installType === "development";
  } catch {
    return false;
  }
}

function santaNextLocalDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
}

// Preview count for the Advanced drawer's finger-countdown preview: the
// requested count clamped to 1..10, or today's real count (10 outside the
// Dec 15-24 window) when no valid count was requested. Preview only —
// nothing here stamps the day.
function santaFingerPreviewCount(requested, now = new Date()) {
  const n = Math.trunc(Number(requested));
  if (Number.isFinite(n) && n >= 1 && n <= 10) return n;
  return santaFingerCount(now) || 10;
}

// Accurate local calendar days until Dec 25 based on the browser's clock.
function santaDaysUntilChristmas(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), 11, 25);
  if (today > target) target = new Date(now.getFullYear() + 1, 11, 25);
  return Math.round((target - today) / 86400000);
}

// Tip jar (jem6 Ko-fi). Set to "" to hide the candy-cane tip link.
const SANTA_TIP_URL = "https://ko-fi.com/jem6com";
const SANTA_REVIEW_URL = "https://chromewebstore.google.com/detail/gakhblepkjfbehjcmddijolcmhhjdaoh/reviews";
// One-time review ask: 5 days after install, 2 days after an update for people who already had Santa.
const SANTA_REVIEW_DAYS = { install: 5, update: 2 };
// One-time sign announcing the sister extension Jingle Jinx (cross-promotion, same store and
// developer): 3 days after install or update, December only, never on the same appearance as
// the review ask or an advent delivery, and never while the advent magic sign is out.
const SANTA_JINGLE_URL = "https://chromewebstore.google.com/detail/leebbhclncnnphdampckcfmhpkhdekkp";
const SANTA_JINGLE_DAYS = 3;
const SANTA_BRAND_URL = "https://jem6.com/extensions/santa-pop-in";

const SANTA_UNINSTALL_BASE = "https://jem6.com/uninstall";

function santaInstallAgeBucket(installedAt, now) {
  const stamp = Number(installedAt);
  // 1 is the "installed before install dates were tracked" marker: treat as long-standing.
  if (!Number.isFinite(stamp) || stamp <= 1) return "31d+";
  const days = (Number(now) - stamp) / 864e5;
  if (days <= 1) return "0-1d";
  if (days <= 7) return "2-7d";
  if (days <= 30) return "8-30d";
  return "31d+";
}

function santaUninstallUrl(version, installedAt, language, now) {
  const lang = String(language || "en").toLowerCase().replace(/[^a-z-]/g, "").slice(0, 12) || "en";
  const q = [
    ["ext", "santa-pop-in"],
    ["v", String(version || "")],
    ["d", santaInstallAgeBucket(installedAt, now)],
    ["l", lang],
  ].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  return `${SANTA_UNINSTALL_BASE}?${q}`;
}

// ------------------------------------------------------------ advent calendar
// One present a day from Dec 1 to Dec 24 (local time): 24 presents. Days 1-23 each hold an
// ornament; Dec 24 holds the star, which only ever goes on top of the tree. Dec 25 brings no
// present, just Santa's "Merry Christmas!" wave. The tree keeps its ornaments through Dec 31.
// Unopened presents stay under the tree (and pile up for missed days) until they are clicked.
// State (chrome.storage.local "santaAdvent"), keyed by day:
//   { v: 1, year, opened: {day: ts}, hung: {day: slot}, pos: {day: [x, y]}, shown: {day: ts}, waved: ts,
//     pile: {day: spot}, unopened: [day, ...], canes: [{x, y}, ...] }
// "canes" are candy canes the user dragged onto the tree as decorations (hook point normalized
// like "pos", oldest first, capped at SANTA_ADVENT_TREE_CANE_MAX). Decorations only: they never
// count as ornaments or gifts.
// "pos" is where each ornament hangs, as its hook point normalized to the advent tree's box
// (0..1 across, 0..1 down the 281 x 420 pine art); the user drags ornaments wherever they like on
// the cone. The Dec 24 star is always at the treetop and locked there. "hung" is the default slot
// an ornament got when it was opened (its position until the user drops it somewhere).
// "pile" is where each waiting present sits under the tree ({h: home} or {c: 1} front and
// center — 24 definite spaces), assigned once when the present is first placed (the closest
// spot free) and kept until it is opened, so opening one present never moves another.
// "unopened" is a snapshot of the presents still waiting, written with every change.
// "shown" marks the day Santa delivered a present; "santaInstalledAt" (also local) is when the
// extension was installed (a new install still gets every missed present back to Dec 1).
const SANTA_ADVENT_KEY = "santaAdvent";
const SANTA_INSTALLED_KEY = "santaInstalledAt";
const SANTA_ADVENT_DAYS = 24; // presents: Dec 1..24
const SANTA_ADVENT_SLOTS = 23; // ordinary ornament slots 0..22; slot 23 is the treetop, for the star alone
const SANTA_ADVENT_STAR_DAY = 24;
const SANTA_ADVENT_STAR_SLOT = SANTA_ADVENT_SLOTS;

// The advent tree is the pine art (281 x 420 image px), 1/2 of the window tall, standing at the
// right edge almost wholly on screen: only 3% of its widest part (the bottom boughs, image
// x 5..277) passes the screen's right edge, which sits at image x 268.84 whatever the size.
// Ornament hooks go on the visible part of the cone: a triangle a little inside the needle tips
// (apex just under the tip, base above the lowest boughs), clipped far enough inside the screen
// edge that a whole ornament shows.
const SANTA_ADVENT_ART = { w: 281, h: 420 };
const SANTA_ADVENT_WIDEST = [5, 277]; // image x of the widest boughs
const SANTA_ADVENT_OFF = 0.03; // share of the widest part past the right edge of the screen
const SANTA_ADVENT_EDGE_X = SANTA_ADVENT_WIDEST[0] + (1 - SANTA_ADVENT_OFF) * (SANTA_ADVENT_WIDEST[1] - SANTA_ADVENT_WIDEST[0]); // 268.84
const SANTA_ADVENT_FULL_CONE = [[138, 34], [30, 330], [246, 330]]; // image px: apex, base left, base right
const SANTA_ADVENT_CONE = (() => { // the visible cone: the full cone clipped to x <= EDGE_X - 15
  const xr = SANTA_ADVENT_EDGE_X - 15; // an ornament is ~28 image px wide: keep it all in view
  const poly = SANTA_ADVENT_FULL_CONE, out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (a[0] <= xr) out.push(a);
    if ((a[0] <= xr) !== (b[0] <= xr)) {
      const t = (xr - a[0]) / (b[0] - a[0]);
      out.push([xr, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);
})();
// Default spot for each slot (image px, the hook point), spread over the visible cone and ordered so each
// new ornament lands in the most open spot. Slot 23 is the treetop: the star's alone.
const SANTA_ADVENT_SLOT_XY = [
  [138, 146], [47, 306], [229, 306], [107, 226], [138, 66], [200, 226], [138, 306], [177, 266],
  [120, 106], [122, 186], [61, 266], [185, 186], [156, 106], [105, 146], [171, 146], [99, 266],
  [215, 266], [91, 186], [138, 266], [154, 186], [76, 226], [138, 226], [169, 226],
  [138, 34], // slot 23: the treetop (the cone's apex), for the Dec 24 star alone
];
const santaAdventRound = (n) => Math.round(n * 10000) / 10000;
// The star's place, normalized: the cone's apex. It never moves.
const SANTA_ADVENT_STAR_POS = [santaAdventRound(138 / 281), santaAdventRound(34 / 420)];

// Snap a normalized point (x, y in the tree's box) to the nearest point on the cone (itself when
// it is already on the cone). The math is done in image px, so the tree's aspect is respected.
function santaAdventSnap(nx, ny) {
  const W = SANTA_ADVENT_ART.w, H = SANTA_ADVENT_ART.h;
  const px = Number(nx) * W, py = Number(ny) * H;
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  const poly = SANTA_ADVENT_CONE, n = poly.length;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const P = [px, py];
  let pos = false, neg = false;
  for (let i = 0; i < n; i++) {
    const c = cross(poly[i], poly[(i + 1) % n], P);
    if (c > 0) pos = true;
    if (c < 0) neg = true;
  }
  let best = P;
  if (pos && neg) { // outside: the closest point on the outline
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const vx = b[0] - a[0], vy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy)));
      const q = [a[0] + vx * t, a[1] + vy * t];
      const d = Math.hypot(px - q[0], py - q[1]);
      if (d < bd) { bd = d; best = q; }
    }
    if (bd < 0.1) best = P; // on the outline already (to rounding): keep it, so snapping is stable
  }
  return [santaAdventRound(best[0] / W), santaAdventRound(best[1] / H)];
}

// Is a normalized point on the cone (within eps image px)?
function santaAdventOnCone(nx, ny, eps = 0.01) {
  const s = santaAdventSnap(nx, ny);
  return Boolean(s) && Math.hypot((s[0] - nx) * SANTA_ADVENT_ART.w, (s[1] - ny) * SANTA_ADVENT_ART.h) <= eps;
}

// The default position of a slot, normalized and on the cone (the star: the apex).
function santaAdventSlotPos(slot) {
  if (Number(slot) === SANTA_ADVENT_STAR_SLOT) return [...SANTA_ADVENT_STAR_POS];
  const xy = SANTA_ADVENT_SLOT_XY[Number(slot)] || SANTA_ADVENT_SLOT_XY[0];
  return santaAdventSnap(xy[0] / SANTA_ADVENT_ART.w, xy[1] / SANTA_ADVENT_ART.h);
}

// Where a day's ornament is on the tree, normalized: where the user put it, else its slot's spot.
// The star is always on the apex. null: not on the tree.
function santaAdventPos(state, day) {
  day = Number(day);
  if (!state || state.hung?.[day] == null) return null;
  if (day === SANTA_ADVENT_STAR_DAY) return [...SANTA_ADVENT_STAR_POS];
  const p = state.pos?.[day];
  if (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) return santaAdventSnap(p[0], p[1]);
  return santaAdventSlotPos(state.hung[day]);
}

// Advent day 1..24 for a local date, else 0 (Dec 25 has no present).
function santaAdventDay(now = new Date()) {
  return santaAnnualWindow(now, SANTA_ADVENT[0], [12, SANTA_ADVENT_DAYS]) ? now.getDate() : 0;
}

// Finger countdown: fingers Santa holds up for a local date — days left
// until Christmas, shown Dec 15 (10 fingers) through Dec 24 (1 finger).
// 0 outside the window (Dec 25 gets the wave instead).
function santaFingerCount(now = new Date()) {
  if (now.getMonth() !== 11) return 0;
  const day = now.getDate();
  return day >= 15 && day <= 24 ? 25 - day : 0;
}

// Christmas Day: no present, Santa waves once.
function santaAdventChristmas(now = new Date()) {
  return santaAnnualWindow(now, SANTA_ADVENT[1], SANTA_ADVENT[1]);
}

// Jan 1–7: the dismantle window. The show runs on the first approved
// appearance in the window; after Jan 7 the season closes without it.
function santaAdventDismantleWindow(now = new Date()) {
  return santaAnnualWindow(now, ...SANTA_ADVENT_CLEANUP);
}

// The tree is up when ornaments (or the star, or user-hung candy canes) are on it.
function santaAdventTreeUp(state) {
  return Object.keys(state?.hung || {}).length > 0 || (state?.canes?.length || 0) > 0;
}

// Dismantle is due: in the window, season not yet closed, tree still up.
function santaAdventDismantleDue(state, now = new Date()) {
  const s = santaAdventState(state, now);
  return Boolean(s && !s.closed && santaAdventDismantleWindow(now) && santaAdventTreeUp(s));
}

// Close the season (the dismantle show finished, or a quiet close): stamp it
// so the tree never reappears; next December starts fresh by year rollover.
function santaAdventClose(state, now = Date.now()) {
  const s = santaAdventState(state, new Date(now));
  if (!s || s.closed) return s;
  s.closed = now;
  s.canes = []; // the tree comes down: user-hung canes come down with it
  return s;
}

// The order elves strip the tree: every hung day once, the star last (Santa's
// snap takes the star). `rand` is injectable for tests.
function santaAdventStripOrder(hung, rand = Math.random) {
  const days = Object.keys(hung || {}).map(Number)
    .filter((d) => d >= 1 && d <= SANTA_ADVENT_DAYS && d !== SANTA_ADVENT_STAR_DAY);
  for (let i = days.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [days[i], days[j]] = [days[j], days[i]];
  }
  if (hung && hung[SANTA_ADVENT_STAR_DAY] != null) days.push(SANTA_ADVENT_STAR_DAY);
  return days;
}

// Elf strip pacing: brisk and readable, never frantic. The elves walk
// a touch faster than normal — 300px/s, just over the 220 quick run —
// at TRUE constant speed: every leg's duration is strictly its real
// distance over speed, both directions (John, Dec 10: left-side trips
// ran 3-4x faster because the old 1150ms duration cap compressed the
// long left crossing). Only a small floor keeps micro-legs from
// snapping. Each ornament is a distinct beat — run in, a grab pause
// at the tree while the elf reaches up, the lift, then the carry off
// — about 2s per round-trip on a typical right-side hop.
function santaAdventStripPacing(queueLength, crew) {
  const trips = Math.max(1, Math.ceil(Math.max(1, queueLength) / Math.max(1, crew)));
  const speed = 300;
  const grabPause = 260;
  const liftMs = 200;
  const minLeg = 120;
  const maxLeg = Infinity;
  const nominalLeg = Math.round((220 / speed) * 1000); // a typical hop from the right edge to the tree
  const roundTrip = nominalLeg * 2 + grabPause + liftMs;
  return { speed, minLeg, maxLeg, perTrip: nominalLeg, grabPause, liftMs, roundTrip, trips };
}

// One elf trip's traffic plan. Entries come mostly from the right (the
// tree stands there) with a few from the left, starts are staggered, and
// each elf keeps its own depth lane and a jittered stopping point — so
// the crew never converges on the same spot in lockstep.
function santaAdventStripEntry(rand = Math.random) {
  return {
    fromRight: rand() < 0.75,
    exitRight: rand() < 0.8,
    staggerMs: Math.round(rand() * 900),
    laneY: Math.round(-16 + rand() * 22), // -16..+6: depth lane at the tree
    standJitter: Math.round(-26 + rand() * 52),
    sizeJitter: 0.94 + rand() * 0.12,
  };
}

// Is there a tree standing to dismantle by hand (the popup's Dismantle
// control)? Broader than the January show's tree-up test: a bare tree with
// presents waiting under it counts too.
function santaAdventTreeStanding(state, now = new Date(), installedAt = 0) {
  const s = santaAdventState(state, now);
  if (!s || s.closed) return false;
  return santaAdventTreeUp(s) || santaAdventPile(s, now, installedAt).length > 0
    || santaAdventDay(now) > 0 || santaAdventChristmas(now);
}

// The popup's Dismantle control: hand out the dismantle job on demand, in
// season, whenever a tree is standing. Day 26 is the dismantle sentinel;
// the worker reserves it like a delivery and commits `closed` only when
// the show completes.
function santaAdventDismantleClaim(state, now = Date.now()) {
  const date = new Date(now);
  const s = santaAdventState(state, date);
  if (!s || s.closed || !santaAdventTreeStanding(s, date)) return { state: s, day: 0, deliver: false, wave: false, dismantle: false };
  return { state: s, day: 26, deliver: false, wave: false, dismantle: true };
}

// The popup's Reset control: the season starts over as if the calendar was
// just added — ornaments cleared, stamps wiped, a closed season reopened.
// Past days' presents wait unopened under the tree (the pile logic's
// catch-up), and today's delivery is claimable again. Null out of season.
function santaAdventReset(state, now = Date.now()) {
  const date = new Date(now);
  if (!santaAdventSeason(date)) return null;
  return { v: 1, year: santaAdventSeasonYear(date), opened: {}, hung: {}, pos: {}, shown: {}, waved: 0, signShown: 0, canes: [] };
}

// Gift drop-off replay: the user may have been away when Santa delivered,
// so the button can always bring the gift out again. Which present it
// (re)delivers: today's, Dec 1–24; after Christmas (Dec 26–Jan 7 catch-up)
// the latest gift still waiting unopened. 0 when there is nothing to carry
// (Christmas Day's wave, a closed season, every gift already open).
function santaAdventReplayDay(state, now = new Date(), installedAt = 0) {
  const date = now instanceof Date ? now : new Date(now);
  const s = santaAdventState(state, date);
  if (!s || s.closed) return 0;
  const day = santaAdventDay(date);
  if (day) return day;
  if (santaAdventChristmas(date)) return 0;
  const pile = santaAdventPile(s, date, installedAt);
  return pile.length ? pile[pile.length - 1] : 0;
}

// Reset one day back to undelivered so Santa can carry it out fresh: the
// pile present (or the hung ornament, or the placed star) is withdrawn and
// the day's stamps cleared. The pile spot is kept when there is one, so the
// re-delivery sets the present back where it sat. Returns the state to
// save, or null for a bad day / out of season.
function santaAdventReplayReset(state, now, day) {
  const s = santaAdventState(state, new Date(now));
  day = Number(day);
  if (!s || s.closed || !Number.isInteger(day) || day < 1 || day > SANTA_ADVENT_DAYS) return null;
  delete s.shown[day];
  delete s.opened[day];
  delete s.hung[day];
  delete s.pos[day];
  return s;
}

// Commit a replay delivery at visible placement: the day is just-delivered
// again (unopened, ornament unhung — the reset already cleared those).
// Null when the day can't commit (closed season, bad day, already opened).
function santaAdventReplayCommit(state, now, day) {
  const s = santaAdventState(state, new Date(now));
  day = Number(day);
  if (!s || s.closed || !Number.isInteger(day) || day < 1 || day > SANTA_ADVENT_DAYS) return null;
  if (s.opened[day]) return null;
  s.shown[day] = now;
  return s;
}

// The tree stays up all of December and into the first week of January, when
// Santa dismantles it. After Jan 7 the season closes quietly (no show).
function santaAdventSeason(now = new Date()) {
  return santaAnnualWindow(now, SANTA_ADVENT[0], SANTA_ADVENT_CLEANUP[1]);
}

// The December a date belongs to: January still belongs to last December.
function santaAdventSeasonYear(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

// Short countdown from an advent day: "21 days", "Christmas Eve!", "Merry Christmas!".
function santaAdventTag(day) {
  const left = 25 - day;
  if (left <= 0) return "Merry Christmas!";
  if (left === 1) return "Christmas Eve!";
  return `${left} days`;
}

// This December's state, or a fresh one. Anything from another year, or outside December, is dropped.
function santaAdventState(state, now = new Date()) {
  if (!santaAdventSeason(now)) return null;
  const year = santaAdventSeasonYear(now);
  if (state && state.v === 1 && state.year === year) {
    const pos = {};
    for (const [d, p] of Object.entries(state.pos || {})) {
      if (Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(Number(n)))) pos[d] = [Number(p[0]), Number(p[1])];
    }
    const out = { v: 1, year, opened: { ...(state.opened || {}) }, hung: { ...(state.hung || {}) }, pos, shown: { ...(state.shown || {}) }, waved: Number(state.waved) || 0, signShown: Number(state.signShown) || 0, canes: santaAdventCanesClean(state.canes) };
    if (Number(state.closed) > 0) out.closed = Number(state.closed);
    if (state.pile && typeof state.pile === "object") out.pile = santaAdventPileSpotsClean(state.pile);
    if (Array.isArray(state.unopened)) out.unopened = state.unopened.map(Number).filter(Number.isInteger);
    return out;
  }
  return { v: 1, year, opened: {}, hung: {}, pos: {}, shown: {}, waved: 0, signShown: 0, canes: [] };
}

// First advent day this install can have: always Dec 1. A new install catches up on every missed
// present back to Dec 1 (they stack up under the tree); only a stamp from a later year (a clock
// that was wrong) gives nothing this season.
function santaAdventFirstDay(installedAt, now = new Date()) {
  const t = Number(installedAt);
  if (t > 1 && new Date(t).getFullYear() > now.getFullYear()) return 99;
  return 1;
}

// Only the current day's present shows the joke card; an older (missed) box goes straight to its
// ornament. Pure: day is the present's day, now the date it is opened.
function santaAdventShowsJoke(day, now = new Date()) {
  const today = santaAdventDay(now instanceof Date ? now : new Date(now));
  return Boolean(today) && Number(day) === today;
}

// The magic sign ("Push to magically open all gifts") is a one-time offer: it comes out the
// first time more than five presents wait, and never again after that first
// display (state.signShown stamps it), whether it was pushed or ignored.
const SANTA_ADVENT_SHOWN_MAX = 24;
const SANTA_ADVENT_SIGN_THRESHOLD = 5;
function santaAdventSignWanted(unopened, signShown = 0) {
  return Number(unopened) > SANTA_ADVENT_SIGN_THRESHOLD && !Number(signShown);
}

// Stamp the sign's one display. Returns the state to save, or null outside the season; a second
// stamp keeps the first one's time.
function santaAdventSignStamp(state, now = Date.now()) {
  const s = santaAdventState(state, new Date(now));
  if (!s) return null;
  if (!s.signShown) s.signShown = now;
  return s;
}

// A pile-spot map worth keeping: days 1-24, each with one of 24 spaces (c or h0-h22).
// Legacy h23 is accepted on read and reassigned by the layout. Anything else is dropped, and the layout
// simply places that present afresh in the closest spot free.
function santaAdventPileSpotsClean(spots) {
  const out = {};
  if (!spots || typeof spots !== "object") return out;
  const homes = new Set();
  let center = false;
  for (const d of Object.keys(spots).map(Number).sort((a, b) => a - b)) {
    if (!Number.isInteger(d) || d < 1 || d > SANTA_ADVENT_DAYS) continue;
    const s = spots[d];
    if (!s || typeof s !== "object") continue;
    if (s.c === 1 && !center) { out[d] = { c: 1 }; center = true; }
    else if (Number.isInteger(s.h) && s.h >= 0 && s.h <= 23 && !homes.has(s.h)) { out[d] = { h: s.h }; homes.add(s.h); }
  }
  return out;
}

// Store where the waiting presents sit, pruned to the presents still waiting. Returns the state
// to save, or null outside the season.
function santaAdventSavePile(state, spots, now = Date.now(), installedAt = 0) {
  const date = new Date(now);
  const s = santaAdventState(state, date);
  if (!s) return null;
  const waiting = new Set(santaAdventPile(s, date, installedAt));
  const clean = santaAdventPileSpotsClean(spots);
  s.pile = {};
  for (const [d, spot] of Object.entries(clean)) if (waiting.has(Number(d))) s.pile[d] = spot;
  return s;
}

// The unopened presents under the tree, oldest first. Missed days (before today, back to Dec 1,
// new installs too) are there on their own; today's appears once Santa has delivered it.
// After Dec 24 the unopened ones stay until they are opened (through Dec 31).
function santaAdventPile(state, now = new Date(), installedAt = 0) {
  const date = now instanceof Date ? now : new Date(now);
  const s = santaAdventState(state, date);
  if (!s || s.closed) return [];
  const january = date.getMonth() === 0;
  const today = january ? 0 : date.getDate(); // in January every present is a missed one
  const last = january ? SANTA_ADVENT_DAYS : Math.min(today, SANTA_ADVENT_DAYS);
  const out = [];
  for (let d = santaAdventFirstDay(installedAt, date); d <= last; d++) {
    if (s.opened[d]) continue;
    if (d === today && !s.shown[d]) continue;
    out.push(d);
  }
  return out;
}

// Hand out today's delivery: the first approved appearance of a new day, Santa walks the
// present out (deliver). On Dec 25 he comes out once to wave. Returns { state, day, deliver, wave };
// day 0 = nothing. Unopened presents need no claim: they draw on every page from the state.
function santaAdventClaim(state, now = Date.now()) {
  const date = new Date(now);
  const s = santaAdventState(state, date);
  const none = { state: s, day: 0, deliver: false, wave: false };
  if (!s || s.closed) return none;
  if (santaAdventDismantleWindow(date)) {
    if (!santaAdventTreeUp(s)) return none;
    return { state: s, day: 26, deliver: false, wave: false, dismantle: true };
  }
  if (santaAdventChristmas(date)) {
    if (s.waved) return none;
    s.waved = now;
    return { state: s, day: 25, deliver: false, wave: true };
  }
  const day = santaAdventDay(date);
  if (!day || s.opened[day] || s.shown[day]) return none;
  s.shown[day] = now;
  return { state: s, day, deliver: true, wave: false };
}

// Where a day's ornament hangs: the Dec 24 star always on the treetop slot (and nothing else
// ever there); every other day the first open ordinary slot (slots are ordered to spread out).
function santaAdventSlot(hung, day) {
  if (Number(day) === SANTA_ADVENT_STAR_DAY) return SANTA_ADVENT_STAR_SLOT;
  const taken = new Set(Object.values(hung || {}).map(Number));
  for (let i = 0; i < SANTA_ADVENT_SLOTS; i++) if (!taken.has(i)) return i;
  return (day - 1) % SANTA_ADVENT_SLOTS;
}

// Open a day's present (today's, or an earlier missed one, through Dec 31): records it and gives
// the ornament a default spot (so it is kept even if the page is left before the user places it).
// Returns { state, slot, pos } or null when that day can't be opened. Opening twice keeps the spot.
function santaAdventOpen(state, now, day) {
  const date = new Date(now);
  if (!santaAdventSeason(date)) return null;
  const last = date.getMonth() === 0 ? SANTA_ADVENT_DAYS : Math.min(date.getDate(), SANTA_ADVENT_DAYS);
  day = Number(day);
  if (!Number.isInteger(day) || day < 1 || day > last) return null;
  const s = santaAdventState(state, date);
  if (!s || s.closed) return null;
  let slot = s.hung[day] == null ? null : Number(s.hung[day]);
  // The treetop is the star's alone: repair anything else found there.
  if (slot == null || (slot === SANTA_ADVENT_STAR_SLOT) !== (day === SANTA_ADVENT_STAR_DAY) || slot > SANTA_ADVENT_STAR_SLOT) {
    delete s.hung[day];
    slot = santaAdventSlot(s.hung, day);
    s.hung[day] = slot;
  }
  if (!s.opened[day]) s.opened[day] = now;
  if (day === SANTA_ADVENT_STAR_DAY) s.pos[day] = [...SANTA_ADVENT_STAR_POS];
  else if (!s.pos[day]) s.pos[day] = santaAdventSlotPos(slot);
  return { state: s, slot, pos: santaAdventPos(s, day) };
}

// Put (or move) an opened day's ornament at a normalized point on the tree: it is snapped to the
// nearest point on the cone. The star only ever sits on the treetop and is locked there: any
// position given for it is ignored. Returns { state, pos, locked } or null (not opened, bad input).
function santaAdventPlace(state, now, day, nx, ny) {
  const date = new Date(now);
  const s = santaAdventState(state, date);
  day = Number(day);
  if (!s || s.closed || !Number.isInteger(day) || !s.opened[day]) return null;
  if (s.hung[day] == null) s.hung[day] = santaAdventSlot(s.hung, day);
  if (day === SANTA_ADVENT_STAR_DAY) {
    s.hung[day] = SANTA_ADVENT_STAR_SLOT;
    s.pos[day] = [...SANTA_ADVENT_STAR_POS];
    return { state: s, pos: [...SANTA_ADVENT_STAR_POS], locked: true };
  }
  const p = santaAdventSnap(nx, ny);
  if (!p) return null;
  s.pos[day] = p;
  return { state: s, pos: p, locked: false };
}

// ------------------------------------------------- user-hung candy canes
// Candy canes the user dragged onto the tree: pure decoration, stored as hook
// points normalized to the tree's box (like ornament "pos"), oldest first.
// Capped so the tree never turns into a cane thicket: hanging one past the
// cap pops the oldest.
const SANTA_ADVENT_TREE_CANE_MAX = 12;

// A cane list worth keeping: finite points snapped onto the cone, oldest
// first, at most the cap (the most recent ones win).
function santaAdventCanesClean(canes) {
  if (!Array.isArray(canes)) return [];
  const out = [];
  for (const c of canes) {
    const x = Number(Array.isArray(c) ? c[0] : c?.x), y = Number(Array.isArray(c) ? c[1] : c?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const p = santaAdventSnap(x, y);
    if (p) out.push({ x: p[0], y: p[1] });
  }
  return out.slice(-SANTA_ADVENT_TREE_CANE_MAX);
}

// Hang a cane at a normalized point (snapped onto the cone). Returns
// { state, canes, popped } — popped is the oldest cane the cap pushed off
// (or null) — or null (closed season, bad input).
function santaAdventCaneAdd(state, now, nx, ny) {
  const s = santaAdventState(state, new Date(now));
  if (!s || s.closed) return null;
  const p = santaAdventSnap(nx, ny);
  if (!p) return null;
  s.canes = [...santaAdventCanesClean(s.canes), { x: p[0], y: p[1] }];
  let popped = null;
  while (s.canes.length > SANTA_ADVENT_TREE_CANE_MAX) popped = s.canes.shift();
  return { state: s, canes: s.canes, popped };
}

// Move a hung cane to a new normalized point. Returns { state, canes } or null.
function santaAdventCaneMove(state, now, index, nx, ny) {
  const s = santaAdventState(state, new Date(now));
  index = Number(index);
  if (!s || s.closed || !Number.isInteger(index) || index < 0 || index >= s.canes.length) return null;
  const p = santaAdventSnap(nx, ny);
  if (!p) return null;
  s.canes[index] = { x: p[0], y: p[1] };
  return { state: s, canes: s.canes };
}

// Take a hung cane off the tree (the user dragged it away). Returns
// { state, canes, removed } or null.
function santaAdventCaneRemove(state, now, index) {
  const s = santaAdventState(state, new Date(now));
  index = Number(index);
  if (!s || s.closed || !Number.isInteger(index) || index < 0 || index >= s.canes.length) return null;
  const [removed] = s.canes.splice(index, 1);
  return { state: s, canes: s.canes, removed };
}

// Store the content script's cane list (already mutated locally for instant
// feedback): cleaned and capped, everything else in the state untouched.
// Returns the state to save, or null outside the season / once closed.
function santaAdventCanesSave(state, now, canes) {
  const s = santaAdventState(state, new Date(now));
  if (!s || s.closed) return null;
  s.canes = santaAdventCanesClean(canes);
  return s;
}

// The magic sign: open every present waiting under the tree at once (oldest first, so the star,
// if it is there, is last). Each ornament goes to its default spot (the star to the treetop,
// locked); ornaments already on the tree keep theirs. Returns { state, days, pos: {day: [x, y]} }.
function santaAdventOpenAll(state, now, installedAt = 0) {
  const date = new Date(now);
  let s = santaAdventState(state, date);
  if (!s) return null;
  const days = santaAdventPile(s, date, installedAt);
  const pos = {};
  for (const d of days) {
    const r = santaAdventOpen(s, now, d);
    if (!r) continue;
    s = r.state;
    pos[d] = r.pos;
  }
  return { state: s, days: days.filter((d) => pos[d]), pos };
}
