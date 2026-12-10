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
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let reviewNext = false, adventNext = null, jingleNext = false, fingersNext = 0;
const advent = () => (typeof Advent === "undefined" ? null : Advent);

function pickAct() {
  const on = Object.keys(ACT_WEIGHTS).filter((k) => settings.santaActs[k]);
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
  if (!_safeSend({ type: reset ? "santa-schedule" : "santa-lifecycle" }, (r) => {
    if (!r?.ok) { if (!_runtimeAlive()) invalidateExtension(); return; }
    applyActivity(r);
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
  const [lo] = FREQ_MINUTES[settings.santaFreq] || FREQ_MINUTES[3];
  return new Promise((resolve) => {
    _safeSend({ type: "santa-may-show", gapMs: lo * 60000 * .8, advent: wantAdvent, fingersOk: Boolean(settings.santaActs.peek) && !(typeof fingerZoneBlocked === "function" && fingerZoneBlocked()), jingleOk: !advent()?.magicSignOut?.() }, (r) => {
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
async function fire() {
  timerId = null;
  if (!_runtimeAlive()) return invalidateExtension();
  const epoch = scheduleEpoch;
  if (!canAnimateHere() || reducedMotion?.matches || current) return;
  const wantAdvent = Boolean(advent()?.wantsPresent());
  const act = pickAct() || (wantAdvent ? "advent" : settings.santaActs.peek && santaFingerCount(new Date()) ? "fingers" : null);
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
    await run(reviewNext ? "review" : adventNext ? "advent" : fingersNext ? "fingers" : jingleNext ? "jingle" : act);
    return;
  }
  if (act && wantAdvent) advent()?.setNext(null);
  if (epoch === scheduleEpoch && canAnimateHere()) schedule();
}
function applyActivity(state) {
  if (state.revision < activityRevision) return;
  activityRevision = state.revision;
  const active = Boolean(state.active);
  const changed = ownsActivity !== active;
  ownsActivity = active;
  if (!isActiveHere() || document.fullscreenElement) return stopAll();
  if (!active || document.visibilityState !== "visible") {
    // Persistent decorations and the Advent tree belong to the page, not to
    // the animation owner: keep them following the user from tab to tab.
    Decor.render();
    if (changed || current || timerId) stopTransient();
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
// grant. It runs wherever the page is visible and Santa is active here
// (not paused/snoozed/fullscreen) and never under reduced motion.
// stopTransient()/stopAll() suspend the snow system, so every resume
// and every ownership change re-syncs the emitter.
function syncConstantSnow() {
  const on = settings.santaConstantSnow && isActiveHere() && document.visibilityState === "visible" && !document.fullscreenElement && !reducedMotion?.matches;
  SnowBar.sync(on);
  if (on) {
    const { rate, vyScale, depositScale } = santaSnowRate(settings.santaSnowLevel);
    Snow.setConstant(rate, vyScale, depositScale);
  } else {
    Snow.setConstant(0);
    Snow.evaporate(); // toggling off removes the falling snow at once, not after a slow landing
  }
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
async function run(name) {
  if (!Object.hasOwn(ACTS, name) || !canAnimateHere()) return;
  scheduleEpoch++;
  clearTimeout(timerId); timerId = null;
  current?.abort();
  const ctl = new AbortController(); current = ctl;
  try { await ACTS[name](ctl.signal); } catch {} finally {
    if (current === ctl) {
      current = null;
      if (canAnimateHere()) schedule();
    }
  }
}
function stopTransient() {
  scheduleEpoch++;
  pauseTimer();
  current?.abort(); current = null;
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
    if (!node.matches?.(".decor, .advent-tree, .advent-pile, .advent-today, .advent-present, canvas.snow, .pilehit, .snowbar")) node.remove();
  }
  layer?.classList.add("suspended");
}
function stopAll() {
  stopTransient();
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
  stopAll();
}
// Keyboard focus (omnibox, toolbar, DevTools) is not browser-window ownership.
window.addEventListener("focus", () => { if (!_runtimeAlive()) invalidateExtension(); else requestLifecycle(); }, { signal: lifecycleCtl.signal });
document.addEventListener("visibilitychange", () => {
  if (!_runtimeAlive()) return invalidateExtension();
  if (document.visibilityState === "visible") requestLifecycle();
  else stopTransient();
}, { signal: lifecycleCtl.signal });
document.addEventListener("fullscreenchange", () => {
  if (!_runtimeAlive()) return invalidateExtension();
  if (document.fullscreenElement) stopAll(); else requestLifecycle();
}, { signal: lifecycleCtl.signal });
window.addEventListener("pagehide", () => { advent()?.forget(); stopAll(); }, { signal: lifecycleCtl.signal });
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
function summonAct(msg, reply) {
  if (!isActiveHere() || document.fullscreenElement || !canAnimateHere()) return reply({ ok: false, paused: true });
  if (msg.act === "blower") { if (!Snow.hasPile()) Snow.seed(); onPileClick(null); }
  else if (msg.act === "cane") { ensureStage(); dropCane(rand(window.innerWidth * .25, window.innerWidth * .75), rand(60,140)); }
  else if (msg.act === "advent" && advent()) { advent().summon(); run("advent"); }
  else if (msg.act === "fingers") { fingersPreview = santaFingerPreviewCount(msg.count); run("fingers"); }
  // TODO: temporary preview drawer — remove after Dec 24 season.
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
  reply({ ok: true });
}
try {
  globalThis.chrome?.runtime?.onMessage?.addListener((msg, _sender, reply) => {
    if (msg?.type === "santa-ping") { reply({ ok: true, active: isActiveHere() }); return; }
    if (msg?.type === "santa-activity") { applyActivity(msg); reply({ ok: true }); return; }
    if (msg?.type !== "santa-summon") return;
    // A popup/worker preview may arrive before the tab's first ownership snapshot.
    // Revalidate with Chrome rather than requiring a click to focus the document.
    if (!_safeSend({ type: "santa-lifecycle" }, (state) => {
      if (!state?.ok) return reply({ ok: false, paused: true });
      applyActivity(state);
      summonAct(msg, reply);
    })) {
      invalidateExtension();
      reply({ ok: false, paused: true });
    }
    return true;
  });
} catch { invalidateExtension(); }
