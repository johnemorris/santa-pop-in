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
    advent: true, // Advent calendar: a present a day, Dec 1–24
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

// The popup header's countdown: "21 days until Christmas", "Christmas Eve!", "Merry Christmas!".
function santaCountdownText(now = new Date()) {
  const days = santaDaysUntilChristmas(now);
  if (days === 0) return "Merry Christmas!";
  if (days === 1) return "Christmas Eve!";
  return `${days} days until Christmas`;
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
// One present a day from Dec 1 to Dec 24 (local time): 24 presents. Days 1-23 each hold an
// ornament; Dec 24 holds the star, which only ever goes on top of the tree. Dec 25 brings no
// present, just Santa's "Merry Christmas!" wave. The tree keeps its ornaments through Dec 31.
// Unopened presents stay under the tree (and pile up for missed days) until they are clicked.
// State (chrome.storage.local "santaAdvent"), keyed by day:
//   { v: 1, year, opened: {day: ts}, hung: {day: slot}, shown: {day: ts}, waved: ts }
// "shown" marks the day Santa delivered a present; "santaInstalledAt" (also local) is when the
// extension was installed, so a brand-new install isn't flooded with past days.
const SANTA_ADVENT_KEY = "santaAdvent";
const SANTA_INSTALLED_KEY = "santaInstalledAt";
const SANTA_ADVENT_DAYS = 24; // presents: Dec 1..24
const SANTA_ADVENT_SLOTS = 23; // ordinary ornament slots 0..22; slot 23 is the treetop, for the star alone
const SANTA_ADVENT_STAR_DAY = 24;
const SANTA_ADVENT_STAR_SLOT = SANTA_ADVENT_SLOTS;

// Advent day 1..24 for a local date, else 0 (Dec 25 has no present).
function santaAdventDay(now = new Date()) {
  return now.getMonth() === 11 && now.getDate() <= SANTA_ADVENT_DAYS ? now.getDate() : 0;
}

// Christmas Day: no present, Santa waves once.
function santaAdventChristmas(now = new Date()) {
  return now.getMonth() === 11 && now.getDate() === 25;
}

// The tree (and its ornaments) stays up all of December.
function santaAdventSeason(now = new Date()) {
  return now.getMonth() === 11;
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
  const year = now.getFullYear();
  if (state && state.v === 1 && state.year === year) {
    return { v: 1, year, opened: { ...(state.opened || {}) }, hung: { ...(state.hung || {}) }, shown: { ...(state.shown || {}) }, waved: Number(state.waved) || 0 };
  }
  return { v: 1, year, opened: {}, hung: {}, shown: {}, waved: 0 };
}

// First advent day this install can have: Dec 1, or the install day if that's later this December.
function santaAdventFirstDay(installedAt, now = new Date()) {
  const t = Number(installedAt);
  if (!t) return 1;
  const d = new Date(t);
  if (d.getFullYear() > now.getFullYear()) return 99;
  if (d.getFullYear() === now.getFullYear() && d.getMonth() === 11) return d.getDate();
  return 1;
}

// The unopened presents under the tree, oldest first. Missed days (before today, back to Dec 1
// or the install day) are there on their own; today's appears once Santa has delivered it.
// After Dec 24 the unopened ones stay until they are opened (through Dec 31).
function santaAdventPile(state, now = new Date(), installedAt = 0) {
  const date = now instanceof Date ? now : new Date(now);
  const s = santaAdventState(state, date);
  if (!s) return [];
  const today = date.getDate();
  const last = Math.min(today, SANTA_ADVENT_DAYS);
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
  if (!s) return none;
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

// Open a day's present (today's, or an earlier missed one, through Dec 31): records it and hangs
// the ornament. Returns { state, slot } or null when that day can't be opened. Opening twice keeps the slot.
function santaAdventOpen(state, now, day) {
  const date = new Date(now);
  if (!santaAdventSeason(date)) return null;
  const last = Math.min(date.getDate(), SANTA_ADVENT_DAYS);
  day = Number(day);
  if (!Number.isInteger(day) || day < 1 || day > last) return null;
  const s = santaAdventState(state, date);
  let slot = s.hung[day] == null ? null : Number(s.hung[day]);
  // The treetop is the star's alone: repair anything else found there.
  if (slot == null || (slot === SANTA_ADVENT_STAR_SLOT) !== (day === SANTA_ADVENT_STAR_DAY) || slot > SANTA_ADVENT_STAR_SLOT) {
    delete s.hung[day];
    slot = santaAdventSlot(s.hung, day);
    s.hung[day] = slot;
  }
  if (!s.opened[day]) s.opened[day] = now;
  return { state: s, slot };
}
