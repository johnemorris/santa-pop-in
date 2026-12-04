// Shared defaults for the popup, content script, and background worker.
const SANTA_DEFAULTS = {
  santaEnabled: true,
  santaFreq: 3,
  santaSize: 2, // 1 = Small, 2 = Normal, 3 = Large
  santaSound: false,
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
    advent: true, // Advent calendar: a present a day, Dec 1–25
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

// Popup wording for each slider step (minutes of visible tab time).
const SANTA_FREQ_TEXT = {
  1: "every 10–20 min",
  2: "every 5–10 min",
  3: "every 3–6 min",
  4: "every 1–3 min",
  5: "about every minute",
};

const SANTA_SIZE_TEXT = {
  1: "Small",
  2: "Normal",
  3: "Large",
};

function mergeSantaSettings(data = {}) {
  const santaDecor = { ...SANTA_DEFAULTS.santaDecor, ...(data.santaDecor || {}) };
  // Preserve the pre-lightMode "don't blink" preference across upgrades.
  if (!data.santaDecor?.lightMode && data.santaDecor?.blink === false) santaDecor.lightMode = "steady";
  return {
    ...SANTA_DEFAULTS,
    ...data,
    santaPausedSites: Array.isArray(data.santaPausedSites) ? [...data.santaPausedSites] : [],
    santaActs: { ...SANTA_DEFAULTS.santaActs, ...(data.santaActs || {}) },
    santaDecor,
  };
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
const SANTA_REVIEW_URL = "https://chromewebstore.google.com/detail/santa-pop-in/gakhblepkjfbehjcmddijolcmhhjdaoh/reviews";
// One-time review ask: 5 days after install, 2 days after an update for people who already had Santa.
const SANTA_REVIEW_DAYS = { install: 5, update: 2 };
const SANTA_BRAND_URL = "https://jem6.com/extensions/santa-pop-in";

// ------------------------------------------------------------ advent calendar
// One present a day from Dec 1 to Dec 25 (local time). Opening it hangs that
// day's ornament on the advent tree; the tree keeps its ornaments through Dec 31.
// State (chrome.storage.local "santaAdvent"), keyed by day so missed days can be
// offered later:  { v: 1, year, opened: {day: ts}, hung: {day: slot}, shown: {day: ts} }
const SANTA_ADVENT_KEY = "santaAdvent";
const SANTA_ADVENT_SLOTS = 23; // ordinary slots; slot 23 is the Christmas Eve spot, 24 the tree-top star
const SANTA_ADVENT_RESHOW_MS = 20 * 60 * 1000; // an unopened present returns on a later visit, at most this often

// Advent day 1..25 for a local date, else 0.
function santaAdventDay(now = new Date()) {
  return now.getMonth() === 11 && now.getDate() <= 25 ? now.getDate() : 0;
}

// The tree (and its ornaments) stays up all of December.
function santaAdventSeason(now = new Date()) {
  return now.getMonth() === 11;
}

// Gift tag text for a day: "21 days", "Christmas Eve!", "Merry Christmas!".
function santaAdventTag(day) {
  const left = 25 - day;
  if (left <= 0) return "Merry Christmas!";
  if (left === 1) return "Christmas Eve!";
  return `${left} days`;
}

// This December's state, or a fresh one. Anything from another year, or outside December, is dropped.
function santaAdventState(state, now = new Date()) {
  if (!santaAdventSeason(now)) return null;
  const year = now.getFullYear();
  if (state && state.v === 1 && state.year === year) {
    return { v: 1, year, opened: { ...(state.opened || {}) }, hung: { ...(state.hung || {}) }, shown: { ...(state.shown || {}) } };
  }
  return { v: 1, year, opened: {}, hung: {}, shown: {} };
}

// Hand out today's present: first time today Santa delivers it, later (still unopened) it may
// come back on another page after SANTA_ADVENT_RESHOW_MS. Returns { state, day, deliver }; day 0 = nothing.
function santaAdventClaim(state, now = Date.now(), gapMs = SANTA_ADVENT_RESHOW_MS) {
  const date = new Date(now);
  const day = santaAdventDay(date);
  const s = santaAdventState(state, date);
  if (!day || s.opened[day]) return { state: s, day: 0, deliver: false };
  const last = Number(s.shown[day]) || 0;
  if (last && now - last < gapMs) return { state: s, day: 0, deliver: false };
  s.shown[day] = now;
  return { state: s, day, deliver: !last };
}

// Where a day's ornament hangs: Dec 25 is the tree-top star, Dec 24 its own spot,
// every other day the first open slot (slots are ordered to spread out nicely).
function santaAdventSlot(hung, day) {
  if (day === 25) return SANTA_ADVENT_SLOTS + 1;
  if (day === 24) return SANTA_ADVENT_SLOTS;
  const taken = new Set(Object.values(hung || {}).map(Number));
  for (let i = 0; i < SANTA_ADVENT_SLOTS; i++) if (!taken.has(i)) return i;
  return (day - 1) % SANTA_ADVENT_SLOTS;
}

// Open a day's present (today's, or an earlier missed day): records it and hangs the ornament.
// Returns { state, slot } or null when that day can't be opened yet. Opening twice keeps the first slot.
function santaAdventOpen(state, now, day) {
  const date = new Date(now);
  const today = santaAdventDay(date);
  day = Number(day);
  if (!today || !Number.isInteger(day) || day < 1 || day > today) return null;
  const s = santaAdventState(state, date);
  if (s.hung[day] == null) s.hung[day] = santaAdventSlot(s.hung, day);
  if (!s.opened[day]) s.opened[day] = now;
  return { state: s, slot: Number(s.hung[day]) };
}
