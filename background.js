importScripts("settings.js");

const KEY = "santaEnabled";
const SNOOZE_KEY = "santaSnoozeUntil";
const SNOOZE_ALARM = "santa-snooze-end";
const ignoreFailure = (promise) => promise?.catch?.(() => {});

function setBadge(enabled, snoozeUntil = 0) {
  ignoreFailure(chrome.alarms?.clear(SNOOZE_ALARM));
  const now = Date.now();
  if (!enabled) {
    ignoreFailure(chrome.action.setBadgeText({ text: "OFF" }));
    ignoreFailure(chrome.action.setBadgeBackgroundColor({ color: "#dc2626" }));
    return;
  }
  if (snoozeUntil > now) {
    ignoreFailure(chrome.action.setBadgeText({ text: "ZZZ" }));
    ignoreFailure(chrome.action.setBadgeBackgroundColor({ color: "#d97706" }));
    ignoreFailure(chrome.alarms?.create(SNOOZE_ALARM, { when: snoozeUntil + 250 }));
    return;
  }
  ignoreFailure(chrome.action.setBadgeText({ text: "ON" }));
  ignoreFailure(chrome.action.setBadgeBackgroundColor({ color: "#16a34a" }));
}

function refreshBadge() {
  chrome.storage.sync.get({ [KEY]: SANTA_DEFAULTS.santaEnabled, [SNOOZE_KEY]: 0 }, (data) => {
    if (chrome.runtime.lastError) return;
    setBadge(Boolean(data[KEY]), Number(data[SNOOZE_KEY]) || 0);
  });
}

chrome.runtime.onInstalled.addListener((details) => {
  refreshBadge();
  tidyAdvent();
  stampInstall(details?.reason);
  // Start the clock for the one-time review ask (never restarted once set).
  const days = SANTA_REVIEW_DAYS[details?.reason];
  if (!days) return;
  chrome.storage.local.get({ santaReview: null }, (d) => {
    if (chrome.runtime.lastError || d.santaReview) return;
    ignoreFailure(chrome.storage.local.set({ santaReview: { after: Date.now() + days * 864e5, done: false } }));
  });
  // And the clock for the one-time Jingle Jinx sign (likewise never restarted).
  chrome.storage.local.get({ santaJingle: null }, (d) => {
    if (chrome.runtime.lastError || d.santaJingle) return;
    ignoreFailure(chrome.storage.local.set({ santaJingle: { after: Date.now() + SANTA_JINGLE_DAYS * 864e5, done: false } }));
  });
});
chrome.runtime.onStartup?.addListener(() => { refreshBadge(); tidyAdvent(); stampInstall("startup"); });

// When Santa was installed (kept for reference: a new install still gets every missed advent
// present back to Dec 1). Set once. A fresh install stamps now; an older install (updated, or already
// running) has no known date, so it is stamped 1 ("before this season") and gets the whole advent.
function stampInstall(reason) {
  chrome.storage.local.get({ [SANTA_INSTALLED_KEY]: 0 }, (d) => {
    if (chrome.runtime.lastError || Number(d?.[SANTA_INSTALLED_KEY])) return;
    ignoreFailure(chrome.storage.local.set({ [SANTA_INSTALLED_KEY]: reason === "install" ? Date.now() : 1 }));
  });
}
chrome.alarms?.onAlarm.addListener((alarm) => {
  if (alarm.name === SNOOZE_ALARM) refreshBadge();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && (changes[KEY] || changes[SNOOZE_KEY])) refreshBadge();
});

// Only one window shows Santa: the focused one, and not again in another
// window until the minimum gap has passed.
// Serialize read/check/write across messages: simultaneous requests must not
// both read the old timestamp before either has reserved the next appearance.
// The one-time review ask rides on an approved appearance: the first one after
// the date claims it and marks it done, so it is never shown twice.
async function claimReview(now) {
  try {
    const { santaReview: r } = await chrome.storage.local.get({ santaReview: null });
    if (!r || r.done || typeof r.after !== "number" || !Number.isFinite(r.after) || now < r.after) return false;
    await chrome.storage.local.set({ santaReview: { ...r, done: true, shownAt: now } });
    return true;
  } catch {
    return false;
  }
}

// The one-time Jingle Jinx sign rides on an approved appearance too: December only, and only
// when the tab reports the advent magic sign is not out (msg.jingleOk), so the two signs never
// share the screen. Claiming marks it done, so it is never shown twice.
async function claimJingle(now, jingleOk) {
  try {
    if (!jingleOk || new Date(now).getMonth() !== 11) return false;
    const { santaJingle: j } = await chrome.storage.local.get({ santaJingle: null });
    if (!j || j.done || typeof j.after !== "number" || !Number.isFinite(j.after) || now < j.after) return false;
    await chrome.storage.local.set({ santaJingle: { ...j, done: true, shownAt: now } });
    return true;
  } catch {
    return false;
  }
}

// The day's advent delivery (or the Christmas wave) rides on an approved appearance too (never with the review ask).
// Every advent write also stamps the presents still waiting under the tree (state.unopened).
async function saveAdvent(state, now) {
  try {
    const { [SANTA_INSTALLED_KEY]: inst = 0 } = await chrome.storage.local.get({ [SANTA_INSTALLED_KEY]: 0 });
    state.unopened = santaAdventPile(state, new Date(now), inst);
  } catch {}
  await chrome.storage.local.set({ [SANTA_ADVENT_KEY]: state });
}

async function claimAdvent(now) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
    const { state, day, deliver, wave } = santaAdventClaim(old, now);
    if (!day) return null;
    await saveAdvent(state, now);
    return { day, deliver, wave };
  } catch {
    return null;
  }
}

async function openAdvent(now, day) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
    const res = santaAdventOpen(old, now, day);
    if (!res) return null;
    await saveAdvent(res.state, now);
    return { slot: res.slot, pos: res.pos };
  } catch {
    return null;
  }
}

// The user dropped an ornament on the tree (or moved one): store where, snapped onto the cone.
async function placeAdvent(now, day, x, y) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
    const res = santaAdventPlace(old, now, day, x, y);
    if (!res) return null;
    await saveAdvent(res.state, now);
    return { pos: res.pos, locked: res.locked };
  } catch {
    return null;
  }
}

// The magic sign was pressed: open every waiting present, each ornament to its default spot.
async function openAllAdvent(now) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null, [SANTA_INSTALLED_KEY]: inst = 0 } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null, [SANTA_INSTALLED_KEY]: 0 });
    const res = santaAdventOpenAll(old, now, inst);
    if (!res) return null;
    await saveAdvent(res.state, now);
    return { days: res.days, pos: res.pos };
  } catch {
    return null;
  }
}

// After December the ornaments come down: drop last season's state.
function tidyAdvent() {
  chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null }, (d) => {
    if (chrome.runtime.lastError || !d[SANTA_ADVENT_KEY]) return;
    const now = new Date();
    const s = d[SANTA_ADVENT_KEY];
    if (!santaAdventSeason(now) || s.year !== now.getFullYear()) ignoreFailure(chrome.storage.local.remove(SANTA_ADVENT_KEY));
  });
}

let appearanceQueue = Promise.resolve();
let caneQueue = Promise.resolve();
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "santa-cane-pop") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    caneQueue = caneQueue.then(async () => {
      try {
        const data = await chrome.storage.sync.get({ santaCanesCaught: 0 });
        const count = (Number(data.santaCanesCaught) || 0) + 1;
        await chrome.storage.sync.set({ santaCanesCaught: count });
        reply({ ok: true, count });
      } catch { reply({ ok: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-advent-open") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      const r = await openAdvent(Date.now(), msg.day);
      reply(r == null ? { ok: false } : { ok: true, slot: r.slot, pos: r.pos });
    });
    return true;
  }
  if (msg?.type === "santa-advent-open-all") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      const r = await openAllAdvent(Date.now());
      reply(r == null ? { ok: false } : { ok: true, days: r.days, pos: r.pos });
    });
    return true;
  }
  if (msg?.type === "santa-advent-sign-shown") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      try {
        const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
        const current = santaAdventState(old, new Date());
        const claimed = Boolean(current && !current.signShown);
        const s = santaAdventSignStamp(old, Date.now());
        if (s) await saveAdvent(s, Date.now());
        reply({ ok: Boolean(s), claimed });
      } catch { reply({ ok: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-advent-pile") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      try {
        const { [SANTA_ADVENT_KEY]: old = null, [SANTA_INSTALLED_KEY]: inst = 0 } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null, [SANTA_INSTALLED_KEY]: 0 });
        const s = santaAdventSavePile(old, msg.spots, Date.now(), inst);
        if (s) await saveAdvent(s, Date.now());
        reply({ ok: Boolean(s) });
      } catch { reply({ ok: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-advent-place") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      const r = await placeAdvent(Date.now(), msg.day, msg.x, msg.y);
      reply(r == null ? { ok: false } : { ok: true, pos: r.pos, locked: r.locked });
    });
    return true;
  }
  if (msg?.type !== "santa-may-show") return;
  const tab = sender.tab;
  if (!tab || !tab.active || sender.frameId) {
    reply({ ok: false });
    return;
  }
  appearanceQueue = appearanceQueue.then(async () => {
    try {
      const win = await chrome.windows.get(tab.windowId);
      if (!win?.focused || win.state === "minimized") return reply({ ok: false });
      const { santaLastShown = 0 } = await chrome.storage.session.get("santaLastShown");
      const now = Date.now();
      if (now - santaLastShown < (msg.gapMs || 0)) return reply({ ok: false });
      await chrome.storage.session.set({ santaLastShown: now });
      const review = await claimReview(now);
      const advent = !review && msg.advent ? await claimAdvent(now) : null;
      const jingle = !review && !advent ? await claimJingle(now, Boolean(msg.jingleOk)) : false;
      reply({ ok: true, review, advent, jingle });
    } catch {
      reply({ ok: false });
    }
  });
  return true;
});
