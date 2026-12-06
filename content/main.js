// Santa Pop-In content script: Scheduler, settings sync, and popup messages. Loads last and starts Santa.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// ---------------------------------------------------------------- scheduler
let timerId = null;
let snoozeWakeId = null;
let remaining = 0;
let timerStartedAt = 0;
let current = null; // AbortController for the act on screen
let scheduleEpoch = 0;

function nextDelay() {
  const [lo, hi] = FREQ_MINUTES[settings.santaFreq] || FREQ_MINUTES[3];
  return rand(lo, hi) * 60 * 1000;
}

function pickAct() {
  const on = Object.keys(ACT_WEIGHTS).filter((k) => settings.santaActs[k]);
  if (!on.length) return null;
  let r = Math.random() * on.reduce((s, k) => s + ACT_WEIGHTS[k], 0);
  for (const k of on) if ((r -= ACT_WEIGHTS[k]) < 0) return k;
  return on[0];
}

function armTimer() {
  clearTimeout(timerId);
  timerId = null;
  if (!isActiveHere() || document.visibilityState !== "visible" || document.fullscreenElement || current) return;
  timerStartedAt = performance.now();
  timerId = setTimeout(fire, remaining);
}

function pauseTimer() {
  if (!timerId) return;
  clearTimeout(timerId);
  timerId = null;
  remaining = Math.max(0, remaining - (performance.now() - timerStartedAt));
}

function schedule() {
  scheduleEpoch++;
  remaining = nextDelay();
  armTimer();
}

function armSnoozeWake() {
  clearTimeout(snoozeWakeId);
  snoozeWakeId = null;
  if (!settings.santaEnabled || isSitePaused()) return;
  const wait = Number(settings.santaSnoozeUntil) - Date.now();
  if (wait > 0) {
    snoozeWakeId = setTimeout(() => {
      snoozeWakeId = null;
      if (isActiveHere()) {
        Decor.render();
        schedule();
      }
    }, Math.min(wait + 250, 2147483647));
  }
}

const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

let waitingForFocus = false;
let reviewNext = false; // the worker hands out the one-time review ask with an approval
let adventNext = null; // ...and the day's advent present
let jingleNext = false; // ...and the one-time Jingle Jinx sign
// The Advent module (content/advent.js); absent in some unit-test sandboxes.
const advent = () => (typeof Advent === "undefined" ? null : Advent);
function mayShow(wantAdvent = false) {
  const [lo] = FREQ_MINUTES[settings.santaFreq] || FREQ_MINUTES[3];
  // The Jingle sign never shares the screen with the advent magic sign.
  const jingleOk = !advent()?.magicSignOut?.();
  return new Promise((res) => {
    try {
      chrome.runtime.sendMessage({ type: "santa-may-show", gapMs: lo * 60 * 1000 * 0.8, advent: wantAdvent, jingleOk }, (r) => {
        if (chrome.runtime.lastError) return res(false);
        reviewNext = Boolean(r?.review);
        adventNext = r?.advent?.day ? r.advent : null;
        jingleNext = Boolean(r?.jingle);
        res(Boolean(r?.ok));
      });
    } catch (e) {
      res(false);
    }
  });
}

async function fire() {
  timerId = null;
  if (!chrome.runtime.id) return stopAll();
  const epoch = scheduleEpoch;
  if (!isActiveHere() || document.visibilityState !== "visible") return;
  if (!document.hasFocus()) {
    waitingForFocus = true;
    return;
  }
  waitingForFocus = false;
  const quiet = document.fullscreenElement || reducedMotion?.matches || current;
  const wantAdvent = !quiet && Boolean(advent()?.wantsPresent());
  const act = quiet ? null : pickAct() || (wantAdvent ? "advent" : null);
  // Today's present travels with Santa: keep it out of the pile until he has set it down.
  if (act && wantAdvent) advent()?.holdToday();
  const ok = act && (await mayShow(wantAdvent));
  if (ok) {
    // The worker can reply after a disable, pause, focus change, or summon.
    if (epoch !== scheduleEpoch || !isActiveHere() || current ||
        document.visibilityState !== "visible" || !document.hasFocus() ||
        document.fullscreenElement || reducedMotion?.matches) {
      if (wantAdvent) advent()?.setNext(null);
      return;
    }
    if (wantAdvent) advent()?.setNext(adventNext);
    await run(reviewNext ? "review" : adventNext ? "advent" : jingleNext ? "jingle" : act);
    return;
  }
  if (act && wantAdvent) advent()?.setNext(null);
  if (epoch === scheduleEpoch && isActiveHere()) schedule();
}

function resume() {
  // Reloaded/updated extensions invalidate scripts already running in old tabs.
  // Those tabs need a reload before the new manifest scripts can be injected.
  if (!chrome.runtime.id) return stopAll();
  if (!isActiveHere() || document.visibilityState !== "visible" || document.fullscreenElement) return;
  if (waitingForFocus) {
    waitingForFocus = false;
    remaining = rand(2, 5) * 1000;
  }
  Decor.render();
  advent()?.restore();
  if (!timerId && !current) armTimer();
}

window.addEventListener("focus", resume);

// Click into another window mid-act and Santa leaves this one.
window.addEventListener("blur", () => {
  setTimeout(() => {
    if (!document.hasFocus()) { pauseTimer(); stopAll(); }
  }, 400);
});

async function run(name) {
  if (!Object.hasOwn(ACTS, name) || !isActiveHere() || document.fullscreenElement) return;
  scheduleEpoch++;
  clearTimeout(timerId);
  timerId = null;
  current?.abort();
  const ctl = new AbortController();
  current = ctl;
  try {
    await ACTS[name](ctl.signal);
  } catch (e) {
    // Never let a page quirk break the schedule.
  } finally {
    if (current === ctl) {
      current = null;
      if (isActiveHere()) schedule();
    }
  }
}

function stopAll() {
  scheduleEpoch++;
  clearTimeout(timerId);
  timerId = null;
  waitingForFocus = false;
  current?.abort();
  current = null;
  blowerCtl?.abort();
  blowerCtl = null;
  for (const rec of [...activeCanes]) rec.cleanup();
  Sound.stop();
  Snow.clear();
  advent()?.hide();
  Decor.clear();
  host?.remove();
  host = root = layer = null;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") resume();
  else { pauseTimer(); stopAll(); }
});

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) { pauseTimer(); stopAll(); }
  else resume();
});
window.addEventListener("pagehide", () => { pauseTimer(); advent()?.forget(); stopAll(); });
window.addEventListener("pageshow", resume);

// ---------------------------------------------------------------- settings
function load(cb) {
  // Read raw values before merging: Chrome merges object defaults recursively,
  // which otherwise masks a legacy blink:false preference with lightMode.
  chrome.storage.sync.get(null, (data) => {
    if (chrome.runtime.lastError) return;
    settings = mergeSantaSettings(data);
    cb?.();
  });
}

load(() => {
  armSnoozeWake();
  Decor.render();
  if (isActiveHere()) schedule();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  const keys = Object.keys(changes);
  if (keys.length === 1 && keys[0] === "santaCanesCaught") {
    settings.santaCanesCaught = Number(changes.santaCanesCaught.newValue) || 0;
    return;
  }
  const wasActive = isActiveHere();
  const oldFreq = settings.santaFreq;
  load(() => {
    armSnoozeWake();
    if (!settings.santaSound) Sound.stop();
    advent()?.settingsChanged();
    const nowActive = isActiveHere();
    if (!nowActive) return stopAll();
    Decor.render();
    advent()?.restore();
    if (!wasActive || oldFreq !== settings.santaFreq) schedule();
  });
});

// "Try it now" buttons in the popup.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type !== "santa-summon") return;
  if (!isActiveHere() || document.fullscreenElement) return reply({ ok: false, paused: true });
  if (msg.act === "blower") {
    if (!Snow.hasPile()) Snow.seed();
    onPileClick(null);
  } else if (msg.act === "cane") {
    ensureStage();
    dropCane(rand(window.innerWidth * 0.25, window.innerWidth * 0.75), rand(60, 140));
  } else if (msg.act === "advent" && advent()) {
    advent().summon(msg.now); // msg.now: an optional date to preview (tests, screenshots)
    run("advent");
  } else if (Object.hasOwn(ACTS, msg.act)) {
    run(msg.act);
  }
  reply({ ok: true });
});
