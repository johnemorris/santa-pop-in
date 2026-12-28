// Persistent visuals belong to the page; transient work belongs to Chrome's foreground tab.
const _runtimeAlive = typeof runtimeAlive === "function" ? runtimeAlive : () => { try { return Boolean(globalThis.chrome?.runtime?.id); } catch { return false; } };
const _safeSend = typeof safeSendMessage === "function" ? safeSendMessage : (msg, cb) => {
  if (!_runtimeAlive()) { cb?.(null); return false; }
  try {
    globalThis.chrome.runtime.sendMessage(msg, (resp) => {
      let err = false;
      try { err = Boolean(globalThis.chrome?.runtime?.lastError); } catch { err = true; }
      cb?.(err ? null : resp);
    });
    return true;
  } catch { cb?.(null); return false; }
};
let timerId = null, snoozeWakeId = null;
let remaining = 0, timerStartedAt = 0;
let current = null;
let scheduleEpoch = 0, activityRevision = 0, appearanceDue = 0;
let selectedTab = true;
let developmentInstall = false;
let calendarWakeId = null, calendarDay = 0, winterVisuals = false;
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let reviewNext = false, adventNext = null, jingleNext = false, fingersNext = 0;
const advent = () => (typeof Advent === "undefined" ? null : Advent);

// Stage occupancy (John, Dec 9): the large side Santa (peek lean-in, finger
// countdown) must never share the screen with a smaller-Santa event, and a
// smaller event must never start while the side Santa is out. Whoever is
// due second WAITS — deferred, not skipped — and runs when the stage
// clears. Decorations and the snow cloud are ambient and never claim the
// stage. One occupant at a time; waiters run in precedence order (review,
// delivery, fingers, Jingle, peek, then the rest), FIFO within a rank.
// Out-of-band actor events (leaf blower, elf sweep, gift-box carry, the
// magic-sign elf) claim the stage through Stage.wait/request so the rule
// holds for them too. Defined here (main.js loads last); other files
// reach it at call time behind a typeof guard.
const Stage = (() => {
  let owner = null; // { kind: "side" | "small", token }
  const queue = []; // { kind, rank, start(token), onCancel }
  const claim = (kind) => {
    if (owner) return null;
    const token = {};
    owner = { kind, token };
    return token;
  };
  const pump = () => {
    if (owner || !queue.length) return;
    queue.sort((a, b) => a.rank - b.rank);
    const item = queue.shift();
    item.start(claim(item.kind));
  };
  const release = (token) => {
    if (!owner || owner.token !== token) return;
    owner = null;
    pump();
  };
  const enqueue = (kind, rank, start, onCancel) => { queue.push({ kind, rank, start, onCancel }); };
  const request = (kind, rank, start, onCancel) => {
    const token = claim(kind);
    if (token) { start(token); return true; }
    enqueue(kind, rank, start, onCancel);
    return false;
  };
  // Promise form for out-of-band events: resolves with the stage token
  // when the stage is theirs, or null if their signal aborts (or the
  // stage is cleared) while waiting.
  const wait = (kind, rank, signal) => new Promise((resolve) => {
    if (signal?.aborted) return resolve(null);
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; signal?.removeEventListener("abort", onAbort); resolve(v); } };
    const onAbort = () => { cancel(item); done(null); };
    const item = { kind, rank, start: (t) => done(t), onCancel: () => done(null) };
    const cancel = (it) => { const i = queue.indexOf(it); if (i >= 0) queue.splice(i, 1); };
    signal?.addEventListener("abort", onAbort, { once: true });
    const token = claim(kind);
    if (token) done(token);
    else queue.push(item);
  });
  const clear = () => {
    owner = null;
    for (const item of queue.splice(0)) item.onCancel?.();
  };
  return {
    busy: () => owner !== null,
    kind: () => owner?.kind || null,
    claim, release, enqueue, request, wait, clear,
    queued: () => queue.length,
  };
})();
// Acts that render the large side Santa. Everything else with an actor is
// a smaller-Santa event; the cloud is ambient and claims nothing.
const SIDE_ACTS = new Set(["peek", "fingers"]);
const actRank = (name) =>
  name === "review" ? 0 : name === "advent" ? 1 : name === "fingers" ? 2 : name === "jingle" ? 3 : SIDE_ACTS.has(name) ? 4 : 5;
let currentKind = null, currentToken = null, cloudCtl = null;
let fireFromStage = false, fireQueued = false;
const queuedActs = new Set(); // act names waiting for the stage (claims held)
function releaseQueuedClaims(name) {
  if (name === "fingers") releaseFingers();
  if (name === "advent" && adventNext) { releaseDelivery(adventNext); adventNext = null; advent()?.setNext(null); }
}

function canRunAutomaticAct(name, now = new Date()) {
  if (!santaActEnabled(settings, name)) return false;
  if (name === "fingers") return Boolean(fingersNext && fingersNext === santaFingerCount(now));
  if (name === "advent") {
    if (adventNext?.dismantle) return santaAdventDismantleWindow(now);
    if (adventNext?.wave) return santaAdventChristmas(now);
    return Boolean(adventNext?.day && adventNext.day === santaAdventDay(now));
  }
  return santaSeasonAvailable(settings, name, now, developmentInstall);
}

function pickAct() {
  const now = new Date();
  const on = Object.keys(ACT_WEIGHTS).filter((k) => canRunAutomaticAct(k, now));
  if (!on.length) return null;
  let r = Math.random() * on.reduce((s, k) => s + ACT_WEIGHTS[k], 0);
  for (const k of on) if ((r -= ACT_WEIGHTS[k]) < 0) return k;
  return on[0];
}
function armTimer() {
  clearTimeout(timerId); timerId = null;
  if (!canAnimateHere() || reducedMotion?.matches || current) return;
  timerStartedAt = performance.now();
  timerId = setTimeout(fire, remaining);
}
function pauseTimer() {
  if (!timerId) return;
  clearTimeout(timerId); timerId = null;
  remaining = Math.max(0, remaining - (performance.now() - timerStartedAt));
}
function requestLifecycle(reset = false) {
  if (!_runtimeAlive()) return invalidateExtension();
  syncCalendarDate();
  if (!_safeSend({ type: reset ? "santa-schedule" : "santa-lifecycle" }, (r) => {
    if (!r?.ok) { if (!_runtimeAlive()) invalidateExtension(); return; }
    applyActivity(r, true);
  })) invalidateExtension();
}
function schedule() { scheduleEpoch++; requestLifecycle(true); }
function armSnoozeWake() {
  clearTimeout(snoozeWakeId); snoozeWakeId = null;
  if (!settings.santaEnabled || isSitePaused()) return;
  const wait = Number(settings.santaSnoozeUntil) - Date.now();
  if (wait > 0) snoozeWakeId = setTimeout(() => {
    snoozeWakeId = null;
    Decor.render(); requestLifecycle();
  }, Math.min(wait + 250, 2147483647));
}
function mayShow(wantAdvent = false) {
  const [lo] = FREQ_MINUTES[settings.santaFreq] || FREQ_MINUTES[SANTA_DEFAULTS.santaFreq];
  return new Promise((resolve) => {
    _safeSend({ type: "santa-may-show", gapMs: lo * 60000 * .8, advent: wantAdvent, fingersOk: santaActEnabled(settings, "fingers") && !(typeof fingerZoneBlocked === "function" && fingerZoneBlocked()), jingleOk: !advent()?.magicSignOut?.() }, (r) => {
      if (!r) return resolve(false);
      reviewNext = Boolean(r.review); adventNext = r.advent?.day ? r.advent : null; jingleNext = Boolean(r.jingle);
      fingersNext = Number(r.fingers) || 0;
      resolve(Boolean(r.ok));
    });
  });
}
function releaseDelivery(job) {
  if (!job?.token) return;
  _safeSend({ type: "santa-advent-release", token: job.token });
}
function releaseFingers() {
  if (!fingersNext) return;
  fingersNext = 0;
  _safeSend({ type: "santa-fingers-release" });
}
function deferFire() {
  // An out-of-band event (blower, elf sweep, gift carry) holds the stage:
  // wait for it to finish, then fire fresh. Nothing is claimed from the
  // worker yet, so a deferred finger countdown still stamps only on show.
  if (fireQueued) return;
  fireQueued = true;
  Stage.enqueue("small", 1, (token) => {
    fireQueued = false;
    fireFromStage = true;
    fire().catch(() => {}).finally(() => { fireFromStage = false; Stage.release(token); });
  }, () => { fireQueued = false; });
}
async function fire() {
  timerId = null;
  if (!_runtimeAlive()) return invalidateExtension();
  syncCalendarDate();
  const epoch = scheduleEpoch;
  if (!canAnimateHere() || reducedMotion?.matches || current) return;
  if (!fireFromStage && Stage.busy()) return deferFire();
  const wantAdvent = Boolean(advent()?.wantsPresent());
  const act = pickAct() || (wantAdvent ? "advent" : santaActEnabled(settings, "fingers") && santaFingerCount() ? "fingers" : null);
  if (act && wantAdvent) advent()?.holdToday();
  const ok = act && await mayShow(wantAdvent);
  if (ok) {
    if (epoch !== scheduleEpoch || !canAnimateHere() || current || reducedMotion?.matches) {
      releaseDelivery(adventNext);
      releaseFingers();
      if (wantAdvent) advent()?.setNext(null);
      return;
    }
    if (wantAdvent) advent()?.setNext(adventNext);
    await run(reviewNext ? "review" : adventNext ? "advent" : fingersNext ? "fingers" : jingleNext ? "jingle" : act, { automatic: true });
    return;
  }
  if (act && wantAdvent) advent()?.setNext(null);
  if (epoch === scheduleEpoch && canAnimateHere()) schedule();
}
function applyActivity(state, lifecycleReply = false) {
  if (state.revision < activityRevision) return;
  activityRevision = state.revision;
  if (lifecycleReply) developmentInstall = state.development === true;
  const active = Boolean(state.active);
  const changed = ownsActivity !== active;
  const selectionChanged = selectedTab !== (state.selected !== false);
  ownsActivity = active;
  selectedTab = state.selected !== false;
  if (!isActiveHere() || document.fullscreenElement) return stopAll();
  if (!active || document.visibilityState !== "visible") {
    // Persistent decorations and the Advent tree belong to the page, not to
    // the animation owner: keep them following the user from tab to tab.
    Decor.render();
    if (changed || selectionChanged || current || timerId) stopTransient();
    syncConstantSnow(); // after stopTransient's suspend: constant snow is a persistent visual, not an appearance
    layer?.classList.add("suspended");
    return;
  }
  if (appearanceDue !== state.due) { clearTimeout(timerId); timerId = null; }
  appearanceDue = state.due;
  remaining = Math.max(0, state.due - Date.now());
  resume();
}
// Constant snow is a persistent visual like the decorations, fully
// decoupled from the appearance system: it starts the moment the toggle
// turns on and on page load when already on — no waiting for the
// appearance clock, a cloud act, mayShow, or the worker's ownership
// grant. It runs on a visible, selected tab where Santa is active
// (not paused/snoozed/fullscreen) and never under reduced motion.
// stopTransient()/stopAll() suspend the snow system, so every resume
// and every ownership change re-syncs the emitter.
function syncConstantSnow() {
  const on = settings.santaConstantSnow && snowInSeason() && selectedTab && isActiveHere() && document.visibilityState === "visible" && !document.fullscreenElement && !reducedMotion?.matches;
  SnowControl.sync(on);
  if (on) {
    const { rate, vyScale, depositScale } = santaSnowRate(settings.santaSnowLevel);
    Snow.setConstant(rate, vyScale, depositScale);
  } else {
    Snow.setConstant(0);
    Snow.evaporate(true); // the constant flakes fade without disturbing a cloud
  }
}
function snowInSeason(now = new Date()) {
  return santaSeasonAvailable(settings, "cloud", now, developmentInstall);
}
// A single local-day wake for persistent visuals, including sessions with
// reduced motion or no automatic acts enabled. It never starts an appearance.
function syncCalendarDate() {
  clearTimeout(calendarWakeId); calendarWakeId = null;
  if (document.visibilityState !== "visible") return;
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const nextWinter = snowInSeason(now);
  if (winterVisuals && !nextWinter) {
    cloudCtl?.abort(); cloudCtl = null;
    Snow.clear();
  }
  winterVisuals = nextWinter;
  if (midnight !== calendarDay) {
    calendarDay = midnight;
    Decor.render(true);
    syncConstantSnow();
  }
  calendarWakeId = setTimeout(() => {
    if (!_runtimeAlive()) return invalidateExtension();
    syncCalendarDate();
  }, santaNextLocalDay(now) - now);
}
function resume() {
  if (!_runtimeAlive()) return invalidateExtension();
  if (!isActiveHere() || document.fullscreenElement) return;
  Decor.render();
  if (layer) layer.classList.toggle("suspended", !canAnimateHere());
  if (canAnimateHere()) {
    Decor.activity(true);
    advent()?.resumeActivity?.();
    if (!timerId && !current) armTimer();
  }
  syncConstantSnow();
}
function startAct(name, token, automatic) {
  queuedActs.delete(name);
  if (!canAnimateHere() || (automatic && !canRunAutomaticAct(name))) {
    // The appearance was lost while waiting for the stage: hand the
    // worker claims back so the delivery/count still happen later.
    releaseQueuedClaims(name);
    Stage.release(token);
    if (canAnimateHere()) schedule();
    return;
  }
  scheduleEpoch++;
  clearTimeout(timerId); timerId = null;
  current?.abort();
  const ctl = new AbortController();
  current = ctl; currentKind = SIDE_ACTS.has(name) ? "side" : "small"; currentToken = token;
  (async () => {
    try { await ACTS[name](ctl.signal, automatic); } catch {} finally {
      if (current === ctl) {
        current = null; currentKind = null;
        const t = currentToken; currentToken = null;
        Stage.release(t); // a waiter (side act, delivery, Try-it) goes next
        if (!current && canAnimateHere()) schedule();
      }
    }
  })();
}
// The snow cloud is ambient (John's list): it drifts on its own
// controller and never claims the stage, so appearances proceed while it
// crosses. Its tail events (elf sweep, leaf blower) claim the stage
// themselves when they come due.
function runCloud() {
  cloudCtl?.abort();
  const ctl = new AbortController();
  cloudCtl = ctl;
  (async () => {
    try { await ACTS.cloud(ctl.signal); } catch {} finally { if (cloudCtl === ctl) cloudCtl = null; }
  })();
  if (!current && canAnimateHere()) schedule();
}
function run(name, { automatic = false } = {}) {
  if (!Object.hasOwn(ACTS, name) || !canAnimateHere()) return;
  if (name === "cloud") {
    if (!automatic || canRunAutomaticAct(name)) return runCloud();
    schedule();
    return;
  }
  const kind = SIDE_ACTS.has(name) ? "side" : "small";
  const start = (token) => startAct(name, token, automatic);
  if (current && currentKind === "small" && kind === "small") {
    // Small-over-small keeps the old Try-it feel: the running act gives
    // way. Releasing the stage first lets any higher-precedence waiter
    // (a deferred countdown, a delivery) go before this one.
    const ctl = current, t = currentToken;
    current = null; currentKind = null; currentToken = null;
    ctl.abort();
    queuedActs.add(name);
    Stage.enqueue(kind, actRank(name), start, () => { queuedActs.delete(name); releaseQueuedClaims(name); });
    Stage.release(t);
    return;
  }
  // Side acts never preempt and are never preempted: they wait for the
  // stage to clear, and smaller events wait for them in turn.
  queuedActs.add(name);
  Stage.request(kind, actRank(name), start, () => { queuedActs.delete(name); releaseQueuedClaims(name); });
}
function stopTransient() {
  scheduleEpoch++;
  pauseTimer();
  current?.abort(); current = null; currentKind = null; currentToken = null;
  cloudCtl?.abort(); cloudCtl = null;
  Stage.clear(); // deferred acts hand their worker claims back via onCancel
  blowerCtl?.abort(); blowerCtl = null;
  for (const rec of [...activeCanes]) rec.cleanup();
  Sound.stop(); Snow.suspend();
  advent()?.suspend?.();
  Decor.activity(false);
  // Persistent tree/decor stay mounted. Cancel leftover transient WAAPI effects.
  root?.getAnimations?.().forEach((a) => {
    if (!a.effect?.target?.closest?.(".decor, .advent-tree")) a.cancel();
  });
  for (const node of [...(layer?.children || [])]) {
    if (!node.matches?.(".decor, .advent-tree, .advent-pile, .advent-today, .advent-present, canvas.snow, .pilehit, .snowctl")) node.remove();
  }
  layer?.classList.add("suspended");
}
function stopAll() {
  stopTransient();
  SnowControl.sync(false);
  Snow.clear(); advent()?.hide(); Decor.clear();
  root?.getAnimations?.().forEach((a) => a.cancel());
  host?.remove(); host = root = layer = null;
}
let _invalidated = false;
const lifecycleCtl = new AbortController();
function invalidateExtension() {
  if (_invalidated) return;
  _invalidated = true;
  if (typeof contextInvalidated !== "undefined") contextInvalidated = true;
  lifecycleCtl.abort();
  clearTimeout(snoozeWakeId); snoozeWakeId = null;
  clearTimeout(calendarWakeId); calendarWakeId = null;
  stopAll();
}
// Keyboard focus (omnibox, toolbar, DevTools) is not browser-window ownership.
window.addEventListener("focus", () => { if (!_runtimeAlive()) invalidateExtension(); else requestLifecycle(); }, { signal: lifecycleCtl.signal });
document.addEventListener("visibilitychange", () => {
  if (!_runtimeAlive()) return invalidateExtension();
  if (document.visibilityState === "visible") requestLifecycle();
  else { clearTimeout(calendarWakeId); calendarWakeId = null; stopTransient(); SnowControl.sync(false); }
}, { signal: lifecycleCtl.signal });
document.addEventListener("fullscreenchange", () => {
  if (!_runtimeAlive()) return invalidateExtension();
  if (document.fullscreenElement) stopAll(); else requestLifecycle();
}, { signal: lifecycleCtl.signal });
window.addEventListener("pagehide", () => { clearTimeout(calendarWakeId); calendarWakeId = null; advent()?.forget(); stopAll(); }, { signal: lifecycleCtl.signal });
window.addEventListener("pageshow", () => { if (!_runtimeAlive()) invalidateExtension(); else requestLifecycle(); }, { signal: lifecycleCtl.signal });
reducedMotion?.addEventListener?.("change", () => {
  if (!_runtimeAlive()) return invalidateExtension();
  stopTransient(); requestLifecycle();
}, { signal: lifecycleCtl.signal });
function load(cb) {
  if (!_runtimeAlive()) return invalidateExtension();
  try {
    globalThis.chrome.storage.sync.get(null, (data) => {
      let err = false;
      try { err = Boolean(globalThis.chrome?.runtime?.lastError); } catch { err = true; }
      if (err) { if (!_runtimeAlive()) invalidateExtension(); return; }
      settings = mergeSantaSettings(data); cb?.();
    });
  } catch { invalidateExtension(); }
}
load(() => { armSnoozeWake(); Decor.render(); syncConstantSnow(); requestLifecycle(); });
try {
  globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
    if (!_runtimeAlive()) return invalidateExtension();
    if (area !== "sync") return;
    const keys = Object.keys(changes);
    if (keys.length === 1 && keys[0] === "santaCanesCaught") {
      settings.santaCanesCaught = Number(changes.santaCanesCaught.newValue) || 0; return;
    }
    load(() => {
      armSnoozeWake();
      if (!settings.santaSound) Sound.stop();
      advent()?.settingsChanged();
      if (!isActiveHere()) return stopAll();
      Decor.render(); syncConstantSnow(); requestLifecycle();
    });
  });
} catch { invalidateExtension(); }
// Public popup actions include ordinary Try buttons and the real Advent
// actions, which keep their own date and state checks.
const PUBLIC_SUMMONS = new Set(["peek", "walk", "sleigh", "sign", "drop", "cane", "blower", "cloud", "gift", "dismantle", "reset-tree"]);
function summonAct(msg, reply, development) {
  if (development !== true && (!PUBLIC_SUMMONS.has(msg.act) || (msg.act === "dismantle" && msg.preview))) {
    return reply({ ok: false, message: "This preview requires an unpacked development installation." });
  }
  if (!isActiveHere() || document.fullscreenElement || !canAnimateHere()) return reply({ ok: false, paused: true });
  if (msg.act === "blower") { if (!Snow.hasPile()) Snow.seed(); onPileClick(null); }
  else if (msg.act === "cane") { ensureStage(); dropCane(rand(window.innerWidth * .25, window.innerWidth * .75), rand(60,140)); }
  else if (msg.act === "advent" && advent()) { advent().summon(); run("advent"); }
  else if (msg.act === "fingers") { fingersPreview = santaFingerPreviewCount(msg.count); run("fingers"); }
  else if (msg.act === "sleigh-team") { sleighTeamPreview = "team"; run("sleigh"); }
  else if (msg.act === "sleigh-rudolph") { sleighTeamPreview = "rudolph"; run("sleigh"); }
  else if (msg.act === "dismantle" && advent()) {
    if (msg.preview) { if (advent().summonDismantle()) run("advent"); reply({ ok: true }); return; }
    advent().dismantleNow().then((r) => {
      if (r?.ok) {
        if (!canAnimateHere() || document.fullscreenElement) {
          releaseDelivery(r.job);
          advent()?.setNext(null);
          reply({ ok: false, message: "Santa can't take the tree down on this tab right now — try again in a moment." });
          return;
        }
        run("advent"); reply({ ok: true });
      } else reply({ ok: false, message: r?.message || "Santa can't take the tree down right now." });
    }).catch(() => reply({ ok: false, message: "Santa can't take the tree down right now." }));
    return;
  }
  else if (msg.act === "reset-tree" && advent()) {
    advent().resetTree().then((r) => {
      reply(r?.ok ? { ok: true, reset: true, message: "Tree refreshed — past days' gifts are waiting under the tree." } : { ok: false, message: r?.message || "The tree couldn't be refreshed right now." });
    }).catch(() => reply({ ok: false, message: "The tree couldn't be refreshed right now." }));
    return;
  }
  else if (msg.act === "gift" && advent()) {
    advent().forceDelivery().then((r) => {
      if (r?.ok) {
        // Eligibility can be lost during the worker roundtrip (tab hidden,
        // fullscreen, ownership moved). run() would silently no-op and the
        // reservation would linger, so release this tab's token and clear
        // the pending job instead — the gift stays undelivered and eligible.
        if (!canAnimateHere() || document.fullscreenElement) {
          releaseDelivery(r.job);
          advent()?.setNext(null);
          reply({ ok: false, gift: "busy", message: "Santa can't drop off today's gift on this tab right now — try again in a moment." });
          return;
        }
        run("advent"); reply({ ok: true });
      }
      else reply({ ok: false, gift: r?.status || "busy", message: r?.message || "Santa can't drop off today's gift right now." });
    }).catch(() => reply({ ok: false, message: "Santa can't drop off today's gift right now." }));
    return;
  }
  else if (Object.hasOwn(ACTS, msg.act)) run(msg.act);
  else return reply({ ok: false, message: "This page doesn't have that activity yet. Reload it and try again." });
  reply({ ok: true });
}
try {
  globalThis.chrome?.runtime?.onMessage?.addListener((msg, _sender, reply) => {
    if (msg?.type === "santa-ping") {
      reply({
        ok: true,
        active: isActiveHere(),
        previewReady: typeof msg.previewAct === "string" && Object.hasOwn(ACTS, msg.previewAct),
      });
      return;
    }
    if (msg?.type === "santa-activity") { applyActivity(msg); reply({ ok: true }); return; }
    if (msg?.type !== "santa-summon") return;
    // A popup/worker preview may arrive before the tab's first ownership snapshot.
    // Revalidate with Chrome rather than requiring a click to focus the document.
    if (!_safeSend({ type: "santa-lifecycle" }, (state) => {
      if (!state?.ok) return reply({ ok: false, paused: true });
      applyActivity(state, true);
      summonAct(msg, reply, state.development);
    })) {
      invalidateExtension();
      reply({ ok: false, paused: true });
    }
    return true;
  });
} catch { invalidateExtension(); }
