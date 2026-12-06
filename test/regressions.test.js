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

test("review eligibility scheduling, atomic one-time claimReview, and malformed state", async () => {
  let onInstalled, onMessage;
  const localStore = {};
  const sessionStore = { santaLastShown: 0 };
  const event = { addListener() {} };
  const ctx = vm.createContext({
    importScripts(p) { vm.runInContext(read(p), ctx); },
    chrome: {
      action: { setBadgeText() {}, setBadgeBackgroundColor() {} },
      windows: { get: async () => ({ focused: true, state: "normal" }) },
      runtime: {
        onInstalled: { addListener(fn) { onInstalled = fn; } },
        onMessage: { addListener(fn) { onMessage = fn; } },
        onStartup: event,
      },
      storage: {
        onChanged: event,
        sync: { get(_d, cb) { cb?.({ santaEnabled: true, santaSnoozeUntil: 0 }); } },
        session: {
          async get(k) { return { [k]: sessionStore[k] }; },
          async set(v) { Object.assign(sessionStore, v); },
        },
        local: {
          get(d, cb) {
            const res = { ...d, ...localStore };
            if (cb) return cb(res);
            return Promise.resolve(res);
          },
          set(v, cb) {
            Object.assign(localStore, v);
            if (cb) return cb();
            return Promise.resolve();
          },
        },
      },
      alarms: { clear() {}, create() {}, onAlarm: event },
    },
  });
  vm.runInContext(read("background.js"), ctx);

  // Fresh install sets 5-day eligibility
  onInstalled({ reason: "install" });
  assert.equal(localStore.santaReview.done, false);
  const installAfter = localStore.santaReview.after;
  assert.ok(installAfter >= Date.now() + 4.9 * 864e5);

  // Subsequent update must NOT reset existing santaReview
  onInstalled({ reason: "update" });
  assert.equal(localStore.santaReview.after, installAfter);

  const ask = () => new Promise((r) => onMessage({ type: "santa-may-show", gapMs: 0 }, { tab: { active: true, windowId: 1 }, frameId: 0 }, r));
  assert.equal((await ask()).review, false, "Not eligible before after timestamp");

  // Once eligible, concurrent claims award review: true at most once
  localStore.santaReview.after = Date.now() - 1000;
  const [r1, r2] = await Promise.all([ask(), ask()]);
  assert.equal([r1.review, r2.review].filter(Boolean).length, 1);
  assert.equal(localStore.santaReview.done, true);
  assert.equal((await ask()).review, false, "Never claims twice");

  // Malformed or missing state fails closed
  localStore.santaReview = {};
  assert.equal((await ask()).review, false);
});

test("actReview duplicate click guard opens only one tab and cleans up", async () => {
  const opened = [];
  const buttons = [];
  let removed = false;
  const makeNode = (_tag, props = {}) => {
    const listeners = {};
    const node = {
      ...props,
      style: { cssText: props.style || "" },
      animate: () => ({ finished: Promise.resolve(), onfinish: null, oncancel: null, cancel() {} }),
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      removeEventListener: (ev, fn) => { listeners[ev] = (listeners[ev] || []).filter((v) => v !== fn); },
      click: () => (listeners.click || []).forEach((fn) => fn({ stopPropagation() {} })),
      remove: () => { removed = true; },
    };
    if (props.type === "button") buttons.push(node);
    return node;
  };
  const ctx = vm.createContext({
    window: { innerWidth: 1200, open: (...a) => opened.push(a) },
    sizeScale: () => 1, rand: (a) => a, url: (p) => p,
    el: makeNode, Sound: { sign() {} },
    played: () => Promise.resolve(),
    sleep: () => Promise.resolve(),
    spawnSpeechBubble() {},
    SANTA_REVIEW_URL: "https://chromewebstore.google.com/detail/santa-pop-in/gakhblepkjfbehjcmddijolcmhhjdaoh/reviews",
    setTimeout, clearTimeout,
  });
  vm.runInContext(read("content/acts.js"), ctx);

  const ac = new AbortController();
  const running = ctx.actReview(ac.signal);
  await new Promise((r) => setTimeout(r, 10));
  const [yes, no] = buttons;
  assert.ok(yes && no);
  yes.click();
  yes.click(); // repeated click must be ignored
  no.click();  // follow-up click must be ignored
  await running;
  assert.equal(opened.length, 1);
  assert.equal(opened[0][0], ctx.SANTA_REVIEW_URL);
  assert.equal(opened[0][1], "_blank");
  assert.equal(opened[0][2], "noopener");
  assert.equal(yes.disabled, true);
  assert.equal(no.disabled, true);
  assert.equal(removed, true);
});

test("corrupt settings normalize without enabling invalid toggles or unbounded snooze", () => {
  const ctx = vm.createContext({});
  vm.runInContext(read('settings.js'), ctx);
  const s = ctx.mergeSantaSettings({santaEnabled:'false',santaSound:1,santaFreq:Infinity,santaSize:-1,santaSnoozeUntil:Infinity,santaCanesCaught:-4,santaPausedSites:[null,3,' Example.COM ','example.com'],santaActs:{advent:false,walk:'yes'},santaDecor:{lightStyle:'invalid',lightMode:'invalid',trees:'false'}});
  assert.equal(s.santaEnabled,true);
  assert.equal(s.santaSound,false);
  assert.equal(s.santaFreq,3);
  assert.equal(s.santaSize,2);
  assert.equal(s.santaSnoozeUntil,0);
  assert.equal(s.santaCanesCaught,0);
  assert.deepEqual(Array.from(s.santaPausedSites),['example.com']);
  assert.equal(s.santaActs.advent,false);
  assert.equal(s.santaActs.walk,true);
  assert.equal(s.santaDecor.trees,false);
  assert.equal(s.santaDecor.lightStyle,'classic');
  assert.equal(s.santaDecor.lightMode,'twinkle');
  assert.equal(ctx.mergeSantaSettings(null).santaFreq,3);
});

function reviewWorker(store = {}) {
  const callbacks = {};
  const event = {addListener() {}};
  const ctx = vm.createContext({importScripts(p) {vm.runInContext(read(p),ctx);}, chrome:{
    action:{setBadgeText(){},setBadgeBackgroundColor(){}},alarms:{clear(){},onAlarm:event},
    runtime:{onInstalled:{addListener(fn){callbacks.install=fn;}},onStartup:{addListener(fn){callbacks.startup=fn;}},onMessage:event},
    storage:{onChanged:event,sync:{get(d,cb){cb(d);}},local:{
      get(d,cb){const v={...d,...store}; if(cb)return cb(v); if(ctx.readFails)return Promise.reject(Error('read'));return Promise.resolve(v);},
      set(v){if(ctx.writeFails)return Promise.reject(Error('write'));Object.assign(store,v);return Promise.resolve();},remove(){},
    }},
  }});
  vm.runInContext(read('background.js'),ctx);
  return {ctx,store,callbacks};
}

test("review update clock, storage failures, worker/browser restart and malformed state fail closed", async () => {
  let h=reviewWorker();
  h.callbacks.install({reason:'update'});
  assert.ok(Math.abs(h.store.santaReview.after-Date.now()-2*864e5)<1000);
  const after=h.store.santaReview.after;
  h.callbacks.install({reason:'update'});
  assert.equal(h.store.santaReview.after,after);
  h.store.santaReview.after=1;
  h.ctx.readFails=true;
  assert.equal(await h.ctx.claimReview(Date.now()),false);
  h.ctx.readFails=false;h.ctx.writeFails=true;
  assert.equal(await h.ctx.claimReview(Date.now()),false);
  assert.equal(h.store.santaReview.done,false);
  h.ctx.writeFails=false;
  assert.equal(await h.ctx.claimReview(Date.now()),true);
  const completed=JSON.stringify(h.store.santaReview);
  h=reviewWorker(h.store);
  h.callbacks.startup();h.callbacks.install({reason:'update'});
  assert.equal(await h.ctx.claimReview(Date.now()),false);
  assert.equal(JSON.stringify(h.store.santaReview),completed);
  for(const value of [null,{},false,'invalid',{after:'1',done:false},{after:NaN},{after:Infinity}]) {
    h.store.santaReview=value;
    assert.equal(await h.ctx.claimReview(Date.now()),false);
  }
  const otherProfile=reviewWorker();
  otherProfile.callbacks.install({reason:'install'});
  assert.ok(otherProfile.store.santaReview.after>Date.now()+4.99*864e5);
});

for (const act of ['actReview','actJingle']) {
  test(`${act} cancellation during entrance settles promptly without retaining the 25s wait`, async () => {
    const ctx=vm.createContext({window:{innerWidth:1200},sizeScale:()=>1,rand:(a)=>a,url:(p)=>p,Sound:{sign(){}},
      el:()=>({animate:()=>({}),remove(){}}), played:(_a,s)=>new Promise(r=>s.addEventListener('abort',r,{once:true})),
      setTimeout(){throw Error('Canceled entrance must not arm a new timer');},clearTimeout(){}});
    vm.runInContext(read('content/acts.js'),ctx);
    const c=new AbortController();const running=ctx[act](c.signal);c.abort();await running;
  });
}

test("candy cleanup cancels detached falling animations and remains idempotent", () => {
  let cancels=0,removed=0;
  const animation={cancel(){cancels++;}};
  const node={animate:()=>animation,getAnimations:()=>[animation],addEventListener(){},remove(){removed++;}};
  const ctx=vm.createContext({el:()=>node,window:{innerHeight:800},Snow:{heightAt:()=>0},rand:(a)=>a,clearTimeout(){}});
  vm.runInContext(read('content/effects.js'),ctx);
  ctx.dropCane(100,100);
  const record=vm.runInContext('[...activeCanes][0]',ctx);
  record.cleanup();record.cleanup();
  assert.equal(cancels,1);
  assert.equal(removed,1);
  assert.equal(vm.runInContext('activeCanes.size',ctx),0);
});
