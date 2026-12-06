const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("finished sleeps and animations release abort listeners; pre-aborted waits settle", async () => {
  const ctx = vm.createContext({ setTimeout, clearTimeout, chrome: {}, window: {} });
  vm.runInContext(read("settings.js") + read("content/core.js") + read("content/stage.js"), ctx);
  const signal = new EventTarget();
  let listeners = 0;
  signal.addEventListener = (...args) => { listeners++; EventTarget.prototype.addEventListener.call(signal, ...args); };
  signal.removeEventListener = (...args) => { listeners--; EventTarget.prototype.removeEventListener.call(signal, ...args); };
  const sleep = vm.runInContext("sleep", ctx);
  await sleep(1, signal);
  assert.equal(listeners, 0);
  const anim = { cancel() {} };
  const finished = ctx.played(anim, signal);
  anim.onfinish();
  await finished;
  assert.equal(listeners, 0);
  const ctl = new AbortController();
  ctl.abort();
  let canceled = false;
  await ctx.played({ cancel() { canceled = true; } }, ctl.signal);
  assert.equal(canceled, true);
  await sleep(10000, ctl.signal);
});

test("sound off stops one-shots, loops and pending fades immediately, even without animation frames", () => {
  const tracks = [];
  class Audio {
    cloneNode() { const a = new Audio(); tracks.push(a); return a; }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const ctx = vm.createContext({ Audio, performance, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    chrome: { runtime: { getURL: (s) => s } }, window: {} });
  vm.runInContext(read("settings.js") + read("content/core.js"), ctx);
  vm.runInContext("settings.santaSound = true", ctx);
  const sound = vm.runInContext("Sound", ctx);
  const ctl = new AbortController();
  const stop = sound.walk(ctl.signal);
  stop(); // Leave the fade pending, as in a background tab.
  sound.dance();
  sound.stop();
  assert.equal(tracks.length, 2);
  assert.ok(tracks.every((a) => a.paused));
  sound.walk(AbortSignal.abort());
  assert.equal(tracks.length, 2, "A pre-aborted act must not start sound");
});

function scheduler() {
  let approval;
  const tasks = new Map();
  let id = 0, starts = 0;
  const ctx = vm.createContext({
    setTimeout: (fn) => { tasks.set(++id, fn); return id; }, clearTimeout: (id) => tasks.delete(id),
    performance, AbortController, Object,
    window: { addEventListener() {}, matchMedia: () => ({ matches: false }) },
    document: { visibilityState: "visible", fullscreenElement: null, hasFocus: () => true, addEventListener() {} },
    FREQ_MINUTES: { 3: [3, 6] }, ACT_WEIGHTS: { walk: 1 }, rand: (a) => a,
    isActiveHere() { return ctx.enabled; }, isSitePaused: () => false, enabled: true,
    Decor: { render() {}, clear() {} }, Sound: { stop() {} }, Snow: { clear() {} }, activeCanes: [],
    ACTS: { walk: async () => { starts++; } },
    chrome: {
      runtime: { id: "test-extension", sendMessage(_m, cb) { approval = cb; }, onMessage: { addListener() {} } },
      storage: { sync: { get(_d, cb) { cb({}); } }, onChanged: { addListener() {} } },
    },
  });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext("let settings=mergeSantaSettings(); let blowerCtl=null; let host=null,root=null,layer=null;", ctx);
  vm.runInContext(read("content/main.js"), ctx);
  return { ctx, tasks, starts: () => starts, approve: () => approval({ ok: true }) };
}

for (const change of ["disable", "disable and re-enable", "fullscreen", "blur", "hidden", "new schedule"]) {
  test(`worker approval arriving after ${change} must not resurrect Santa`, async () => {
    const s = scheduler();
    const pending = s.ctx.fire();
    if (change.startsWith("disable")) {
      s.ctx.enabled = false;
      s.ctx.stopAll();
      if (change.includes("re-enable")) s.ctx.enabled = true;
    } else if (change === "fullscreen") s.ctx.document.fullscreenElement = {};
    else if (change === "blur") s.ctx.document.hasFocus = () => false;
    else if (change === "hidden") s.ctx.document.visibilityState = "hidden";
    else s.ctx.schedule();
    s.approve();
    await pending;
    assert.equal(s.starts(), 0);
  });
}

test("normal worker approval starts one act and leaves one scheduled timer", async () => {
  const s = scheduler();
  // fire normally consumes the outstanding timeout before entering this function.
  s.tasks.clear();
  const pending = s.ctx.fire();
  s.approve();
  await pending;
  assert.equal(s.starts(), 1);
  assert.equal(s.tasks.size, 1);
});

test("simultaneous multi-tab worker requests reserve only one appearance", async () => {
  const store = {};
  let onMessage;
  const event = { addListener() {} };
  const ctx = vm.createContext({ importScripts() {}, chrome: {
    runtime: { onMessage: { addListener(fn) { onMessage = fn; } }, onInstalled: event, onStartup: event },
    storage: { onChanged: event, session: { async get() { return { ...store }; }, async set(v) { Object.assign(store, v); } } },
    windows: { async get() { return { focused: true }; } }, alarms: { onAlarm: event },
  } });
  vm.runInContext(read("background.js"), ctx);
  const ask = () => new Promise((resolve) => onMessage({ type: "santa-may-show", gapMs: 60000 }, { tab: { active: true, windowId: 1 }, frameId: 0 }, resolve));
  const replies = await Promise.all([ask(), ask(), ask()]);
  assert.equal(replies.filter((r) => r.ok).length, 1);
});

test("multi-tab candy clicks increment from stored state without losing updates", async () => {
  const store = { santaCanesCaught: 7 };
  let onMessage;
  const event = { addListener() {} };
  const ctx = vm.createContext({ importScripts() {}, chrome: {
    runtime: { onMessage: { addListener(fn) { onMessage = fn; } }, onInstalled: event, onStartup: event },
    storage: { onChanged: event, sync: { async get() { return { ...store }; }, async set(v) { Object.assign(store, v); } } },
    alarms: { onAlarm: event },
  } });
  vm.runInContext(read("background.js"), ctx);
  const ask = () => new Promise((resolve) => onMessage({ type: "santa-cane-pop" }, { tab: { id: 1 }, frameId: 0 }, resolve));
  const replies = await Promise.all([ask(), ask(), ask()]);
  assert.deepEqual(replies.map((r) => r.count), [8, 9, 10]);
  assert.equal(store.santaCanesCaught, 10);
});

test("aborted blower cleanup cannot clear the replacement blower's ownership", async () => {
  let nozzle, fades = 0;
  const actor = () => ({ remove() {} });
  const ctx = vm.createContext({
    window: { innerWidth: 1000 }, sizeScale: () => 1, rand: (a) => a, url: (p) => p,
    el: actor, addShadow() {}, createRiggedSprite: actor,
    crossScreen: () => ({ trip: {}, duration: 1 }), makeDanceable() {}, HOP_FRAMES: [],
    Sound: { blower: () => () => {} }, Snow: { setBlower(fn) { nozzle = fn; }, fadePile() { fades++; } },
    played: (_trip, signal) => new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true })),
  });
  vm.runInContext(read("content/acts.js"), ctx);
  const first = new AbortController(), second = new AbortController();
  const oldAct = ctx.actBlower(first.signal);
  first.abort();
  const newAct = ctx.actBlower(second.signal);
  await oldAct;
  assert.equal(vm.runInContext("blowing", ctx), true);
  assert.equal(typeof nozzle, "function");
  second.abort();
  await newAct;
  assert.equal(nozzle, null);
  assert.equal(fades, 0, "Abort never starts a new melting timer");
});

test("blizzard companion clouds fit the window and new flake shapes mix in", () => {
  const ctx = vm.createContext({ setTimeout, clearTimeout, chrome: { runtime: { getURL: (s) => s } },
    window: { addEventListener() {}, innerWidth: 1000, innerHeight: 800 }, Float32Array });
  vm.runInContext(["settings.js", "content/core.js", "content/stage.js", "content/acts.js", "content/snow.js"].map(read).join("\n"), ctx);
  const get = (n) => vm.runInContext(n, ctx);
  const layout = get("companionLayout"), offset = get("companionOffset"), pick = get("pickFlakeKind");
  const CLOUD_RATES = get("CLOUD_RATES"), BLIZZARD_LEVEL = get("BLIZZARD_LEVEL");

  // Only real blizzards: never a light flurry from a double or triple click.
  assert.ok(BLIZZARD_LEVEL > 3 && BLIZZARD_LEVEL < CLOUD_RATES.length);
  // Every level darkens and blues the bank; companions sit lighter than the main cloud.
  const tone = get("cloudTone");
  const bright = (f) => Number(f.match(/brightness\(([\d.]+)\)/)[1]);
  assert.ok(bright(tone(7)) < bright(tone(4)) && bright(tone(4)) < bright(tone(1)));
  assert.ok(bright(tone(7, 0.14)) > bright(tone(7, 0.07)) && bright(tone(7, 0.07)) > bright(tone(7)));
  assert.match(tone(7), /hue-rotate\(-21deg\)/);
  // Companions stagger vertically around the main cloud, one low, one high.
  const drops = get("COMPANION_DROPS");
  assert.ok(drops[0] > 0 && drops[1] < 0);
  // Narrow windows get fewer, closer companions; wide ones two.
  assert.equal(layout(1280).count, 2);
  assert.equal(layout(500).count, 1);
  assert.equal(layout(360).count, 0);
  assert.ok(layout(500).spread <= layout(1280).spread);
  // Companions stay on screen, and tuck in behind (never in front of) a cloud at the edge.
  const W = 1000, cw = 120, comp = cw * get("COMPANION_SCALE");
  for (const left of [-200, -60, 0, 40, 300, 820, 900, 1100]) {
    for (const side of [-1, 1]) {
      const dx = offset(side, 110, left, W);
      assert.ok(side < 0 ? dx <= 0 && dx >= -110 : dx >= 0 && dx <= 110, `offset stays on its own side (${left}, ${side})`);
      const x = left + (cw - comp) / 2 + dx;
      if (left >= 0 && left + cw <= W) assert.ok(x >= 0 && x + comp <= W, `on screen at ${left}, side ${side}`);
    }
  }
  assert.equal(offset(-1, 110, 400, W), -110);
  assert.equal(offset(1, 110, 400, W), 110);

  // Flake mix: all five kinds appear, and blizzards carry more plates and clumps.
  const share = (heavy) => {
    const n = [0, 0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) n[pick(heavy, i / 1000)]++;
    return n;
  };
  const light = share(false), heavy = share(true);
  assert.ok(light.every((k) => k > 0) && heavy.every((k) => k > 0));
  assert.ok(heavy[3] + heavy[4] > light[3] + light[4]);
  assert.ok(light[0] + light[1] + light[2] > 700, "the classic crystals still lead in light snow");
  assert.equal(get("FLAKE_KINDS"), 5);
  assert.ok(get("MAX_FLAKES") <= 700, "flake cap holds across every cloud");
});

test("wind gust through the pines is rare and follows the frequency slider", () => {
  const ctx = vm.createContext({ setTimeout, clearTimeout, chrome: { runtime: { getURL: (s) => s } },
    document: { addEventListener() {} }, window: { addEventListener() {}, innerWidth: 1000, innerHeight: 800 } });
  vm.runInContext(["settings.js", "content/core.js", "content/decor.js"].map(read).join("\n"), ctx);
  const delay = vm.runInContext("gustDelay", ctx), MIN = vm.runInContext("GUST_MIN_MS", ctx);
  assert.ok(MIN >= 3 * 60 * 1000, "never more often than every few minutes");
  for (const f of [1, 2, 3, 4, 5]) for (const r of [0, 0.5, 1]) assert.ok(delay(f, r) >= MIN);
  assert.ok(delay(1, 0.5) > delay(3, 0.5) && delay(3, 0.5) > delay(5, 0.5), "busier slider, more frequent gusts");
  assert.ok(delay(5, 0) <= 6 * 60 * 1000);
});
