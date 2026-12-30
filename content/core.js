// Santa Pop-In content script: Shared settings, helpers, and the Sound player. Loads first.
// Content scripts share one isolated world, so top-level names here are
// visible to the other content/*.js files (see manifest.json for load order).

// ---------------------------------------------------------------- settings
// SANTA_DEFAULTS, mergeSantaSettings, and santaDaysUntilChristmas are loaded from settings.js.

const SIZE_SCALES = { 1: 0.78, 2: 1.0, 3: 1.28 };

// How often each scheduled act is picked (among the ones switched on).
// Countdown sign and top-edge rope drop are occasional treats.
const ACT_WEIGHTS = {
  peek: 44, walk: 22, sleigh: 11, cloud: 12, sign: 6, drop: 5, farewell: 5,
  cocoa: 5, snowmobile: 5, golf: 5, vacation: 5, casual: 5, humor: 5,
  grazing: 5, "new-year-before": 5, "new-year-after": 5, "new-year-celebration": 5, "party-deer": 5,
};

let settings = mergeSantaSettings();

const runtimeAlive = () => { try { return Boolean(globalThis.chrome?.runtime?.id); } catch { return false; } };
let contextInvalidated = false;

function safeSendMessage(msg, cb) {
  if (!runtimeAlive()) { cb?.(null); return false; }
  try {
    globalThis.chrome.runtime.sendMessage(msg, (resp) => {
      let err = false;
      try { err = Boolean(globalThis.chrome?.runtime?.lastError); } catch { err = true; }
      cb?.(err ? null : resp);
    });
    return true;
  } catch {
    cb?.(null);
    return false;
  }
}

const url = (p) => {
  try { return globalThis.chrome?.runtime?.getURL?.(p) || ""; } catch { return ""; }
};
const rand = (a, b) => a + Math.random() * (b - a);
const sizeScale = () => SIZE_SCALES[settings.santaSize] || 1;
const sleep = (ms, signal) =>
  new Promise((resolve) => {
    const done = () => {
      clearTimeout(t);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const t = setTimeout(done, ms);
    if (signal?.aborted) done();
    else signal?.addEventListener("abort", done, { once: true });
  });

function isChristmasHoliday() {
  const now = new Date();
  return now.getMonth() === 11 && (now.getDate() === 24 || now.getDate() === 25);
}

function currentHost() {
  return (window.location.hostname || "").toLowerCase();
}

function isSitePaused() {
  const hostName = currentHost();
  if (!hostName) return false;
  return Array.isArray(settings.santaPausedSites) && settings.santaPausedSites.includes(hostName);
}

function isSnoozed() {
  return Number(settings.santaSnoozeUntil) > Date.now();
}

function isActiveHere() {
  return !contextInvalidated && Boolean(settings.santaEnabled) && !isSitePaused() && !isSnoozed();
}

// Browser tab/window ownership comes from the MV3 worker, independently of keyboard focus.
let ownsActivity = false;
function canAnimateHere() {
  return ownsActivity && isActiveHere() && document.visibilityState === "visible" && !document.fullscreenElement;
}

// ------------------------------------------------------------------ audio
// Optional soft sounds (off by default): real sleigh-bell and ho-ho-ho
// recordings (CC0, see sounds/CREDITS.md). Santa's leaf blower is a real backpack blower recording.
const Sound = (() => {
  const BASE_VOL = 0.35;
  const cache = {};
  const playing = new Set();
  let loop = null;
  let chuckle = null;

  function audio(name) {
    if (!cache[name]) {
      const a = new Audio(url(`sounds/${name}.ogg`));
      a.preload = "auto";
      cache[name] = a;
    }
    return cache[name];
  }

  function play(name, vol = 1) {
    if (!settings.santaSound) return;
    try {
      track(name, vol); // the page may not allow sound yet
    } catch {
      // ignore audio errors
    }
  }

  function track(name, vol, signal, looping = false) {
    const a = audio(name).cloneNode();
    a.loop = looping;
    a.volume = Math.min(1, BASE_VOL * vol);
    let stopped = false, fadeRaf = 0;
    const abort = () => me.stop(true);
    const release = () => {
      signal?.removeEventListener("abort", abort);
      playing.delete(me);
      if (loop === me) loop = null;
      if (chuckle === me) chuckle = null;
    };
    const me = { stop(immediate = false) {
      if (immediate) {
        if (fadeRaf) cancelAnimationFrame(fadeRaf);
        fadeRaf = 0;
        a.pause();
        stopped = true;
        release();
        return;
      }
      if (stopped) return;
      stopped = true;
      signal?.removeEventListener("abort", abort);
      if (loop === me) loop = null;
      const v0 = a.volume, t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / 400);
        a.volume = v0 * (1 - k);
        if (k < 1) fadeRaf = requestAnimationFrame(step);
        else { fadeRaf = 0; a.pause(); release(); }
      };
      step();
    } };
    playing.add(me);
    a.onended = a.onerror = () => { stopped = true; release(); };
    signal?.addEventListener("abort", abort, { once: true });
    a.play().catch(() => me.stop(true));
    return me;
  }

  // A quiet looping sound tied to an act; returns a stop function that fades it out.
  function loopFor(name, vol, signal) {
    stopLoop();
    if (!settings.santaSound || signal?.aborted) return () => {};
    try {
      const me = track(name, vol, signal, true);
      loop = me;
      return () => me.stop();
    } catch { return () => {}; }
  }
  function stopLoop() { loop?.stop(); }

  return {
    canePop: () => play("cane-pop", 0.8),
    dance: () => play("dance", 1),
    chuckle: (signal) => {
      if (!settings.santaSound || signal.aborted) return;
      loop?.stop(true);
      chuckle?.stop(true);
      try { chuckle = track("chuckle", .82, signal); } catch { /* audio is optional */ }
    },
    sleigh: (signal) => loopFor("sleigh-bells", 0.35, signal),
    walk: (signal) => loopFor("walk-bells", 0.225, signal),
    sign: () => play("sign", 0.7),
    cloud: (level) => play("cloud", 0.4 + Math.min(level, 6) * 0.08),
    blower: (signal) => loopFor("blower", 0.075, signal), // real petrol leaf blower, 10% of 1.4.4 level
    stop: () => { for (const sound of [...playing]) sound.stop(true); },
  };
})();
