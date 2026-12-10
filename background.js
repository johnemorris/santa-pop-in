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
  refreshUninstallUrl();
  // No install welcome tab in 1.7.0: the jem6 welcome page ships in a later release.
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
chrome.runtime.onStartup?.addListener(() => { refreshBadge(); tidyAdvent(); stampInstall("startup"); refreshUninstallUrl(); });

// Keep Chrome's uninstall questionnaire URL current (its age bucket ages with the install).
// Anonymous parameters only; a failure here must never disturb anything else.
function refreshUninstallUrl() {
  try {
    chrome.storage.local.get({ [SANTA_INSTALLED_KEY]: 0 }, (d) => {
      if (chrome.runtime.lastError) return;
      const version = chrome.runtime.getManifest?.().version || "";
      const language = chrome.i18n?.getUILanguage?.() || "en";
      const installedAt = Number(d?.[SANTA_INSTALLED_KEY]) || Date.now();
      ignoreFailure(chrome.runtime.setUninstallURL?.(santaUninstallUrl(version, installedAt, language, Date.now())));
    });
  } catch { /* uninstall URL is best-effort */ }
}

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

// The finger countdown rides on an approved appearance too: Dec 15–24, once
// per local day, after the review ask and the day's delivery, before the
// Jingle sign. Claiming stamps the day; the tab releases the stamp if the
// appearance is lost before Santa leans in, so the count still gets shown.
async function claimFingers(now, fingersOk) {
  try {
    if (!fingersOk) return 0;
    const date = new Date(now);
    const count = santaFingerCount(date);
    if (!count) return 0;
    const { santaFingers: f } = await chrome.storage.local.get({ santaFingers: null });
    if (f && f.year === date.getFullYear() && f.day === date.getDate()) return 0;
    await chrome.storage.local.set({ santaFingers: { year: date.getFullYear(), day: date.getDate(), count, shownAt: now } });
    return count;
  } catch {
    return 0;
  }
}

async function releaseFingers(now) {
  try {
    const date = new Date(now);
    const { santaFingers: f } = await chrome.storage.local.get({ santaFingers: null });
    if (f && f.year === date.getFullYear() && f.day === date.getDate()) {
      await chrome.storage.local.set({ santaFingers: null });
    }
  } catch {}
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

// Reserve, then commit at visible placement. A lost tab/worker cannot consume a gift.
let deliverySerial = 0;
async function claimAdvent(now, tabId) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
    const { state, day, deliver, wave, dismantle } = santaAdventClaim(old, now);
    if (!day) return null;
    if (wave) { await saveAdvent(state, now); return { day, deliver, wave }; }
    if (dismantle) {
      const { santaDelivery: pending } = await chrome.storage.session.get("santaDelivery");
      if (pending && pending.tabId === tabId && pending.expires > now && pending.day === day && pending.year === state.year) return null;
      const token = `${now}:${tabId}:${++deliverySerial}`;
      await chrome.storage.session.set({ santaDelivery: { token, tabId, day, year: state.year, expires: now + 180000 } });
      return { day, deliver, wave, dismantle, token };
    }
    const { santaDelivery: pending } = await chrome.storage.session.get("santaDelivery");
    if (pending && pending.tabId === tabId && pending.expires > now && pending.day === day && pending.year === state.year) return null;
    const token = `${now}:${tabId}:${++deliverySerial}`;
    await chrome.storage.session.set({ santaDelivery: { token, tabId, day, year: state.year, expires: now + 120000 } });
    return { day, deliver, wave, token };
  } catch { return null; }
}

// The user pressed "Gift drop-off": claim the delivery right now. This
// skips the appearance gap and the review/Jingle precedence (the user asked
// for the gift, not a random appearance), but the reservation still commits
// only at visible placement. A gift that already went out can be delivered
// again. The tab hides the old gift or ornament during the walk, and the
// worker resets that day at placement. After Christmas the button replays
// the latest gift still waiting unopened.
async function forceAdvent(now, tabId) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null, [SANTA_INSTALLED_KEY]: inst = 0 } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null, [SANTA_INSTALLED_KEY]: 0 });
    const date = new Date(now);
    const state = santaAdventState(old, date);
    if (!state) return { ok: false, status: "season" };
    if (state.closed) return { ok: false, status: "closed" };
    if (santaAdventChristmas(date)) {
      if (state.waved) return { ok: false, status: "done" };
      const job = await claimAdvent(now, tabId);
      return job ? { ok: true, job } : { ok: false, status: "busy" };
    }
    const day = santaAdventReplayDay(state, date, inst);
    if (!day) return { ok: false, status: "allopened" };
    const { santaDelivery: pending } = await chrome.storage.session.get("santaDelivery");
    // This request was checked against the live foreground tab. A different
    // tab's token can be replaced even if its cancellation message was lost.
    if (pending && pending.tabId === tabId && pending.expires > now && pending.year === state.year) return { ok: false, status: "busy" };
    const replay = Boolean(state.shown[day] || state.opened[day]) || day !== santaAdventDay(date);
    const token = `${now}:${tabId}:${++deliverySerial}`;
    await chrome.storage.session.set({ santaDelivery: { token, tabId, day, year: state.year, expires: now + 120000, replay } });
    return { ok: true, job: { day, deliver: true, wave: false, token, replay } };
  } catch { return { ok: false, status: "busy" }; }
}

// The user pressed "Take down tree": reserve the dismantle show right now,
// whatever the date (the January show rides claimAdvent instead). The
// season closes only when the show completes and the tab commits.
async function dismantleAdvent(now, tabId) {
  try {
    const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
    const { state, day, dismantle } = santaAdventDismantleClaim(old, now);
    if (!dismantle) return { ok: false, status: "notree" };
    const { santaDelivery: pending } = await chrome.storage.session.get("santaDelivery");
    if (pending && pending.expires > now && pending.day === day && pending.year === state.year) return { ok: false, status: "busy" };
    const token = `${now}:${tabId}:${++deliverySerial}`;
    await chrome.storage.session.set({ santaDelivery: { token, tabId, day, year: state.year, expires: now + 180000 } });
    return { ok: true, job: { day, deliver: false, wave: false, dismantle: true, token } };
  } catch { return { ok: false, status: "busy" }; }
}

// The user confirmed "Refresh tree": the season starts over as if the
// calendar was just added. Any in-flight reservation is voided first so a
// stale token can never commit onto the fresh state.
async function resetAdvent(now) {
  try {
    const fresh = santaAdventReset(null, now);
    if (!fresh) return { ok: false, status: "season" };
    await chrome.storage.session.set({ santaDelivery: null });
    await saveAdvent(fresh, now);
    return { ok: true };
  } catch { return { ok: false, status: "busy" }; }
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
    if (!santaAdventSeason(now) || s.year !== santaAdventSeasonYear(now)) ignoreFailure(chrome.storage.local.remove(SANTA_ADVENT_KEY));
  });
}

let appearanceQueue = Promise.resolve();
let caneQueue = Promise.resolve();
// One shared wall-clock deadline survives tab switches and MV3 worker suspension.
// No background interval/alarm is needed: only the foreground owner arms a timer.
async function appearanceClock(reset = false) {
  const values = await new Promise((resolve) => chrome.storage.sync.get(null, resolve));
  const freq = mergeSantaSettings(values).santaFreq;
  const { santaAppearanceClock: saved } = await chrome.storage.session.get("santaAppearanceClock");
  if (!reset && saved?.freq === freq && Number.isFinite(saved.due)) return saved;
  const ranges = { 1: [10,20], 2: [5,10], 3: [3,6], 4: [1.5,3], 5: [.66,1.5] };
  const [lo, hi] = ranges[freq];
  const clock = { freq, due: Date.now() + (lo + Math.random() * (hi-lo)) * 60000 };
  await chrome.storage.session.set({ santaAppearanceClock: clock });
  return clock;
}
async function popupOpen(windowId) {
  // While the action popup is open it holds OS focus, so the browser window
  // reports focused:false even though the user is right there. Popup contexts
  // carry no windowId, but a popup always attaches to the last-focused
  // window, so: popup open + this is the last-focused normal window.
  try {
    const contexts = await chrome.runtime.getContexts({ contextTypes: ["POPUP"] });
    if (!contexts.length) return false;
    const last = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
    return last?.id === windowId;
  } catch { return false; }
}
async function windowForeground(win) {
  return Boolean(win && win.state !== "minimized" && (win.focused || await popupOpen(win.id)));
}
async function activityWindow() {
  const options = { windowTypes: ["normal"] };
  const last = await chrome.windows.getLastFocused(options);
  if (await windowForeground(last)) return last;
  // The last-focused record can lag the live focus during minimize/restore.
  return (await chrome.windows.getAll(options)).find((win) => win.focused && win.state !== "minimized");
}
async function foregroundTab(tab) {
  // sender.tab is a snapshot. Use the same last-focused window as ownership,
  // including when two window snapshots briefly report focused during a switch.
  const live = await chrome.tabs.get(tab.id);
  return live.active && (await activityWindow())?.id === live.windowId;
}
let lifecycleQueue = Promise.resolve();
let lifecycleRevision = Date.now();
async function refreshOwnership() {
  const { santaActivityOwner: previous = null } = await chrome.storage.session.get("santaActivityOwner");
  const win = await activityWindow();
  const [tab] = win ? await chrome.tabs.query({ active: true, windowId: win.id }) : [];
  const owner = tab?.id ?? null;
  const clock = await appearanceClock();
  const revision = ++lifecycleRevision;
  // Revoke the old owner before granting another. No broadcast to every webpage.
  if (previous != null && previous !== owner) {
    const release = appearanceQueue.then(async () => {
      const { santaDelivery } = await chrome.storage.session.get("santaDelivery");
      if (santaDelivery?.tabId === previous) await chrome.storage.session.set({ santaDelivery: null });
    });
    appearanceQueue = release.catch(() => {});
    await appearanceQueue;
    try {
      const oldTab = await chrome.tabs.get(previous);
      await chrome.tabs.sendMessage(previous, { type: "santa-activity", active: false, selected: oldTab.active, revision, due: clock.due }, { frameId: 0 });
    } catch {}
  }
  await chrome.storage.session.set({ santaActivityOwner: owner });
  if (owner != null) {
    try { await chrome.tabs.sendMessage(owner, { type: "santa-activity", active: true, selected: true, revision, due: clock.due }, { frameId: 0 }); } catch {}
  }
  return { owner, revision, due: clock.due };
}
function ownershipChanged() {
  lifecycleQueue = lifecycleQueue.then(refreshOwnership).catch(() => {});
}
chrome.tabs?.onActivated?.addListener(ownershipChanged);
chrome.tabs?.onAttached?.addListener(ownershipChanged);
chrome.tabs?.onRemoved?.addListener(ownershipChanged);
chrome.windows?.onFocusChanged?.addListener(ownershipChanged);
chrome.windows?.onBoundsChanged?.addListener(ownershipChanged);

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "santa-lifecycle" || msg?.type === "santa-schedule") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    lifecycleQueue = lifecycleQueue.then(async () => {
      try {
        if (msg.type === "santa-schedule" && await foregroundTab(sender.tab)) await appearanceClock(true);
        const state = await refreshOwnership();
        const active = state.owner === sender.tab.id;
        const selected = active || (await chrome.tabs.get(sender.tab.id)).active;
        reply({ ok: true, active, selected, revision: state.revision, due: state.due });
      } catch { reply({ ok: false, active: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-fingers-release") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      await releaseFingers(Date.now());
      reply({ ok: true });
    });
    return true;
  }
  if (msg?.type === "santa-advent-delivered" || msg?.type === "santa-advent-release") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      try {
        const { santaDelivery: pending } = await chrome.storage.session.get("santaDelivery");
        if (!pending || pending.tabId !== sender.tab.id || pending.token !== msg.token) return reply({ ok: false });
        if (msg.type === "santa-advent-delivered") {
          const now = Date.now();
          if (pending.expires < now || !await foregroundTab(sender.tab)) return reply({ ok: false });
          const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
          if (pending.replay) {
            const reset = santaAdventReplayReset(old, now, pending.day);
            const committed = reset && santaAdventReplayCommit(reset, now, pending.day);
            if (!committed || pending.day !== msg.day || committed.year !== pending.year) return reply({ ok: false });
            await saveAdvent(committed, now);
          } else {
            const { state, day } = santaAdventClaim(old, now);
            if (day !== pending.day || day !== msg.day || state.year !== pending.year) return reply({ ok: false });
            await saveAdvent(state, now);
          }
        }
        await chrome.storage.session.set({ santaDelivery: null });
        reply({ ok: true });
      } catch { reply({ ok: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-advent-dismantled") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      try {
        const { santaDelivery: pending } = await chrome.storage.session.get("santaDelivery");
        if (!pending || pending.tabId !== sender.tab.id || pending.token !== msg.token) return reply({ ok: false });
        const now = Date.now();
        await chrome.storage.session.set({ santaDelivery: null });
        const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
        const closed = santaAdventClose(old, now);
        if (closed) await saveAdvent(closed, now);
        reply({ ok: true });
      } catch { reply({ ok: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-advent-dismantle-now") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      reply(await dismantleAdvent(Date.now(), sender.tab.id));
    });
    return true;
  }
  if (msg?.type === "santa-advent-reset") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      reply(await resetAdvent(Date.now()));
    });
    return true;
  }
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
  if (msg?.type === "santa-advent-canes") {
    if (!sender.tab || sender.frameId) { reply({ ok: false }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      try {
        const { [SANTA_ADVENT_KEY]: old = null } = await chrome.storage.local.get({ [SANTA_ADVENT_KEY]: null });
        const s = santaAdventCanesSave(old, Date.now(), msg.canes);
        if (s) await saveAdvent(s, Date.now());
        reply({ ok: Boolean(s), canes: s?.canes || [] });
      } catch { reply({ ok: false }); }
    });
    return true;
  }
  if (msg?.type === "santa-advent-force") {
    if (!sender.tab || sender.frameId) { reply({ ok: false, status: "tab" }); return; }
    appearanceQueue = appearanceQueue.then(async () => {
      try {
        if (!await foregroundTab(sender.tab)) return reply({ ok: false, status: "tab" });
        reply(await forceAdvent(Date.now(), sender.tab.id));
      } catch { reply({ ok: false, status: "busy" }); }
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
      if (!await foregroundTab(tab)) return reply({ ok: false });
      const { santaLastShown = 0 } = await chrome.storage.session.get("santaLastShown");
      const now = Date.now();
      if (now - santaLastShown < (msg.gapMs || 0)) return reply({ ok: false });
      await chrome.storage.session.set({ santaLastShown: now });
      const review = await claimReview(now);
      const advent = !review && msg.advent ? await claimAdvent(now, tab.id) : null;
      const fingers = !review && !advent ? await claimFingers(now, Boolean(msg.fingersOk)) : 0;
      const jingle = !review && !advent && !fingers ? await claimJingle(now, Boolean(msg.jingleOk)) : false;
      reply({ ok: true, review, advent, fingers, jingle });
    } catch {
      reply({ ok: false });
    }
  });
  return true;
});
