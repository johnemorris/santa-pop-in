const controlledDate = require("./controlled-date");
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

const christmasTime = new Date(2026, 11, 20, 12).getTime();
const christmasDate = controlledDate(() => christmasTime);
const testAppearanceDue = christmasTime + 9 * 60000;

function scheduler() {
  let approval;
  const tasks = new Map();
  let id = 0, starts = 0;
  const ctx = vm.createContext({
    setTimeout: (fn) => { tasks.set(++id, fn); return id; }, clearTimeout: (id) => tasks.delete(id),
    performance, AbortController, Object, Date: christmasDate,
    window: { addEventListener() {}, matchMedia: () => ({ matches: false }) },
    document: { visibilityState: "visible", fullscreenElement: null, hasFocus: () => true, addEventListener() {} },
    ACT_WEIGHTS: { walk: 1 }, rand: (a) => a,
    isActiveHere() { return ctx.enabled; }, isSitePaused: () => false, enabled: true,
    Decor: { render() {}, clear() {}, activity() {} }, Sound: { stop() {} }, Snow: { clear() {}, suspend() {}, setConstant() {}, evaporate() {} }, SnowControl: { sync() {} }, activeCanes: [],
    ACTS: { walk: async () => { starts++; } },
    chrome: {
      runtime: { id: "test-extension", sendMessage(m, cb) { if (m.type === "santa-may-show") approval = cb; else cb({ok:true,active:true,revision:1,due:testAppearanceDue}); }, onMessage: { addListener() {} } },
      storage: { sync: { get(_d, cb) { cb({}); } }, onChanged: { addListener() {} } },
    },
  });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext("let ownsActivity=true; function canAnimateHere(){return ownsActivity && isActiveHere() && document.visibilityState === 'visible' && !document.fullscreenElement;} let settings=mergeSantaSettings(); let blowerCtl=null; let host=null,root=null,layer=null;", ctx);
  vm.runInContext(read("content/main.js"), ctx);
  return { ctx, tasks, starts: () => starts, approve: () => approval({ ok: true }) };
}

for (const change of ["disable", "disable and re-enable", "fullscreen", "ownership loss", "hidden", "new schedule"]) {
  test(`worker approval arriving after ${change} must not resurrect Santa`, async () => {
    const s = scheduler();
    const pending = s.ctx.fire();
    if (change.startsWith("disable")) {
      s.ctx.enabled = false;
      s.ctx.stopAll();
      if (change.includes("re-enable")) s.ctx.enabled = true;
    } else if (change === "fullscreen") s.ctx.document.fullscreenElement = {};
    else if (change === "ownership loss") s.ctx.applyActivity({active:false,revision:2,due:Date.now()+180000});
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
  assert.deepEqual([...s.tasks.values()].filter((task) => task === s.ctx.fire), [s.ctx.fire]);
  assert.equal(s.tasks.size, 2, "the calendar wake is separate from the single appearance timer");
});

test("simultaneous multi-tab worker requests reserve only one appearance", async () => {
  const store = {};
  let onMessage;
  const event = { addListener() {} };
  const ctx = vm.createContext({ importScripts() {}, chrome: {
    runtime: { onMessage: { addListener(fn) { onMessage = fn; } }, onInstalled: event, onStartup: event },
    storage: { onChanged: event, session: { async get() { return { ...store }; }, async set(v) { Object.assign(store, v); } } },
    tabs: { get: async (id) => ({ id, active: true, windowId: 1 }) },
    windows: { async getLastFocused() { return { id: 1, focused: true }; } }, alarms: { onAlarm: event },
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
  const classList = { add() {}, remove() {}, contains() { return false; } };
  const actor = () => ({ classList, style: { setProperty() {} }, addEventListener() {}, remove() {} });
  const ctx = vm.createContext({
    AbortController,
    window: { innerWidth: 1000 }, sizeScale: () => 1, rand: (a) => a, url: (p) => p,
    el: actor, addShadow() {}, createRiggedSprite: actor,
    crossScreen: () => ({ trip: {}, duration: 1 }),
    Sound: { blower: () => () => {} }, Snow: { setBlower(fn) { nozzle = fn; }, fadePile() { fades++; } },
    played: (_trip, signal) => new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true })),
  });
  vm.runInContext(read("content/stage.js") + read("content/effects.js") + read("content/acts.js"), ctx);
  // stage.js/effects.js define the real DOM helpers; restore the stubs above
  // (createHumanWalker from stage.js stays real — the blower walks with it).
  Object.assign(ctx, { el: actor, addShadow() {}, createRiggedSprite: actor,
    crossScreen: () => ({ trip: { cancel() {} }, duration: 1 }),
    played: (_trip, signal) => new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true })) });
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
      tabs: { get: async (id) => ({ id, active: true, windowId: 1 }) },
      windows: { getLastFocused: async () => ({ id: 1, focused: true, state: "normal" }) },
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
  assert.equal(s.santaFreq,6);
  assert.equal(s.santaSize,2);
  assert.equal(s.santaSnoozeUntil,0);
  assert.equal(s.santaCanesCaught,0);
  assert.deepEqual(Array.from(s.santaPausedSites),['example.com']);
  assert.equal(s.santaActs.advent,false);
  assert.equal(s.santaActs.walk,true);
  assert.equal(s.santaDecor.trees,false);
  assert.equal(s.santaDecor.lightStyle,'classic');
  assert.equal(s.santaDecor.lightMode,'twinkle');
  assert.equal(ctx.mergeSantaSettings(null).santaFreq,6);
  assert.equal(ctx.mergeSantaSettings({santaFreq:3}).santaFreq,3);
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
  const W = 1000, cw = 138, comp = cw * get("COMPANION_SCALE");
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
  assert.ok(get("MAX_FLAKES") <= 4400, "flake cap holds across every cloud");
  assert.match(get('cloudSVG')(),/width="138" height="70"/,'clouds widen without becoming taller');
});

test("cloud snowfall fans out with descent and keeps smoothly varying bounded wind", () => {
  const ctx=vm.createContext({window:{addEventListener(){}},Float32Array});
  vm.runInContext(read('content/snow.js'),ctx);
  const drift=vm.runInContext('cloudSnowDrift',ctx);
  const gap=y=>drift({y,sy:0,fan:1,phase:1,drift:0},2,0)-drift({y,sy:0,fan:-1,phase:1,drift:0},2,0);
  assert.equal(gap(0),0,'flakes leave the cloud together');
  assert.ok(gap(600)>gap(60)*2,'the falling stream progressively fans out');
  const f={y:500,sy:20,fan:.6,phase:2,drift:8};
  assert.notEqual(drift(f,2,10),drift(f,8,10),'local wisps change direction over time');
  assert.ok(Math.abs(drift(f,2.016,10)-drift(f,2,10))<1,'wind changes continuously between frames');
  for(const y of [0,100,800,2000])for(const wind of [-100,0,100])assert.ok(Math.abs(drift({...f,y},3,wind))<=100);
});

test("settled card snow has stable uneven ridges instead of a perfectly straight pyramid", () => {
  const ctx=vm.createContext({AbortController,window:{addEventListener(){}},document:{addEventListener(){}},Float32Array});
  const source=read('content/ledges.js').replace('return { frame, catchFlake,','return { terrain:capAt, frame, catchFlake,');
  vm.runInContext(source,ctx);
  const cap=vm.runInContext('Ledges.terrain',ctx);
  const l={h:new Float32Array(100),padL:5,padR:5,roughSeed:42};
  const heights=Array.from({length:100},(_,i)=>cap(l,i));
  assert.deepEqual(Array.from({length:100},(_,i)=>cap(l,i)),heights,'the surface does not jitter between frames');
  assert.equal(heights[0],0);assert.equal(heights[99],0);
  assert.ok(heights.every(h=>h>=0 && h<=90));
  const slopes=heights.slice(15,40).map((h,i)=>h-heights[i+14]);
  assert.ok(Math.max(...slopes)-Math.min(...slopes)>.5,'the flank contains small ridges and hollows');
  assert.notDeepEqual(Array.from({length:100},(_,i)=>cap({...l,roughSeed:84},i)),heights,'different surfaces have different imperfections');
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

test("multi-cloud snow shares a global cap, gusts are bounded, and clear releases the frame loop", () => {
  let now=0, next=0; const frames=new Map();
  const drawing={setTransform(){},clearRect(){},createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},save(){},restore(){},arc(){},rotate(){},drawImage(){}};
  const nodes=[];
  const node=()=>({isConnected:true,style:{},classList:{toggle(){}},getContext:()=>drawing,addEventListener(){},remove(){this.isConnected=false;}});
  const ctx=vm.createContext({
    window:{innerWidth:1200,innerHeight:2000,devicePixelRatio:1,addEventListener(){}},document:{createElement:()=>node()},
    Float32Array,performance:{now:()=>now},rand:(a,b)=>(a+b)/2,
    requestAnimationFrame(fn){frames.set(++next,fn);return next;},cancelAnimationFrame(id){frames.delete(id);},setTimeout,clearTimeout,
    el:()=>{const n=node();nodes.push(n);return n;},Ledges:{frame(){},catchFlake:()=>false,draw(){},busy:()=>false,clear(){}},
    blowCanes(){},settings:{santaActs:{blower:false}},
  });
  // Test-only closure inspection lives in this VM, never in the shipped file.
  const source=read('content/snow.js').replace('return { suspend, emit,', 'return { inspect:()=>({flakes, puffs, emitters, raf}), suspend, emit,');
  vm.runInContext(source,ctx);const snow=vm.runInContext('Snow',ctx);
  const clouds=[snow.emit(()=>({x0:100,x1:101,y:0}),140),snow.emit(()=>({x0:500,x1:501,y:0}),84),snow.emit(()=>({x0:900,x1:901,y:0}),84)];
  const advance=(n)=>{for(let i=0;i<n;i++){now+=16;const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(now);}};
  advance(1400); // long enough that spawn randomness can't leave the cap unreached
  assert.equal(snow.inspect().flakes.length,4400);
  for(const x of [100,500,900]) assert.ok(snow.inspect().flakes.some(f=>Math.abs(f.x-x)<150),'All clouds receive some capacity');
  snow.gust(Array.from({length:1000},()=>({x:80,y:100})),1);
  assert.equal(snow.inspect().puffs.length,420);
  snow.setConstant(12);
  snow.evaporate(true);
  assert.ok(snow.inspect().flakes.some(f=>f.constant && f.evap));
  assert.ok(snow.inspect().flakes.every(f=>f.constant || !f.evap), "constant snow leaves cloud flakes alone");
  snow.setConstant(0);
  snow.setConstant(12);
  clouds.forEach(e=>e.stop());snow.evaporate(false);
  assert.ok(snow.inspect().flakes.some(f=>f.constant && !f.evap), "cloud dismissal leaves constant snow alone");
  snow.setConstant(0);snow.evaporate(true);advance(300);
  assert.equal(snow.inspect().flakes.length,0);assert.equal(snow.inspect().puffs.length,0);assert.equal(snow.inspect().emitters.length,0);assert.equal(snow.inspect().raf,null);
  snow.seed();const ground=snow.heightAt(100);assert.ok(ground>0);snow.suspend();assert.equal(snow.heightAt(100),ground,"Suspension preserves settled ground snow");assert.equal(frames.size,0);
  snow.clear();assert.equal(frames.size,0);
});

test("constant snow fills gradually from the top with soft flakes and opaque piles", () => {
  let now=0, next=0; const frames=new Map(); const stops=[];
  const drawing={setTransform(){},clearRect(){},createLinearGradient(){return {addColorStop(o,c){stops.push(c);}};},createRadialGradient(){return {addColorStop(){}};},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},save(){},restore(){},arc(){},rotate(){},drawImage(){}};
  const nodes=[];
  const node=()=>({isConnected:true,style:{},classList:{toggle(){}},getContext:()=>drawing,addEventListener(){},remove(){this.isConnected=false;}});
  const ctx=vm.createContext({
    window:{innerWidth:1200,innerHeight:800,devicePixelRatio:1,addEventListener(){}},document:{createElement:()=>node()},
    Float32Array,performance:{now:()=>now},rand:(a,b)=>(a+b)/2,
    requestAnimationFrame(fn){frames.set(++next,fn);return next;},cancelAnimationFrame(id){frames.delete(id);},setTimeout,clearTimeout,
    el:()=>{const n=node();nodes.push(n);return n;},Ledges:{frame(){},catchFlake:()=>false,draw(){},busy:()=>false,clear(){}},
    blowCanes(){},settings:{santaActs:{blower:false}},
  });
  const source=read('content/snow.js').replace('return { suspend, emit,', 'return { inspect:()=>({flakes, puffs, emitters, raf}), suspend, emit,');
  vm.runInContext(source,ctx);const snow=vm.runInContext('Snow',ctx);
  const advance=(n)=>{for(let i=0;i<n;i++){now+=16;const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(now);}};
  const midCount=()=>snow.inspect().flakes.filter(f=>f.y>320).length;

  snow.setConstant(14, 1, 0.2);
  advance(30); // ~0.5s in: flakes exist but only near the top
  const early=snow.inspect().flakes;
  assert.ok(early.length>0, "first flakes appear within a second of enabling");
  assert.ok(early.every(f=>f.y<140), "early flakes stay in the top band — no instant full column");
  assert.equal(midCount(), 0, "mid-screen is still bare at half a second");
  assert.ok(early.every(f=>(f.a>=0.15 && f.a<=0.40) || (f.a>=0.8 && f.a<=1)), "constant flakes render at alpha: 1/3 full (0.8-1), 2/3 soft (0.15-0.40)");

  advance(220); // ~4s total: the front is descending but has not reached mid-screen
  assert.equal(midCount(), 0, "mid-screen still bare at four seconds — the column is filling, not filled");
  const totalAt4=snow.inspect().flakes.length;

  advance(375); // ~10s total: the front has reached mid-screen and density grew
  assert.ok(midCount()>0, "mid-screen density grows as the column fills");
  assert.ok(snow.inspect().flakes.length>totalAt4, "total flake count grows over time");

  // Settled snow draws fully opaque: seed a pile, run a frame, and check
  // the pile gradient stops the canvas actually received.
  stops.length=0;
  snow.seed(); advance(2);
  assert.ok(stops.includes("#ffffff") && stops.includes("#e2eaf5"), "pile gradient uses opaque stops");
  assert.ok(!stops.some(c=>/rgba\(255,255,255,\.95\)|rgba\(226,234,245,\.92\)/.test(c)), "no translucent pile stops reach the canvas");
  snow.setConstant(0); snow.clear();
});

test("snowflake control: icon opens the slider, drag adjusts, leave collapses, double-click turns snow off", () => {
  const timers = new Map(); let timerSeq = 0;
  let clock = 0; // performance.now() stub the test can advance
  const flushTimers = () => { const fns = [...timers.values()]; timers.clear(); for (const fn of fns) fn(); };
  let rafSeq = 0; const rafs = new Map();
  const flushRaf = () => { const fns = [...rafs.values()]; rafs.clear(); for (const fn of fns) fn(0); };
  const saved = [];
  const dragHolds = [];
  const docListeners = new Map(), winListeners = new Map();
  const addTo = (map) => (ev, fn, opts) => {
    if (!map.has(ev)) map.set(ev, new Set());
    const rec = { fn }; map.get(ev).add(rec);
    opts?.signal?.addEventListener("abort", () => map.get(ev).delete(rec), { once: true });
  };
  const emit = (map, ev) => { for (const { fn } of [...(map.get(ev) || [])]) fn({}); };
  const drawing = { setTransform() {}, clearRect() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, save() {}, restore() {}, arc() {}, rotate() {}, drawImage() {} };
  const created = [];
  class Node {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase(); this.children = []; this.parent = null;
      this.style = {}; this.attrs = {}; this.listeners = new Map(); this.isConnected = true;
      this._classes = new Set(); this.hover = false; this.innerHTML = "";
      this.classList = {
        add: (...cs) => cs.forEach((c) => this._classes.add(c)),
        remove: (...cs) => cs.forEach((c) => this._classes.delete(c)),
        toggle: (c, f) => { const on = f === undefined ? !this._classes.has(c) : Boolean(f); on ? this._classes.add(c) : this._classes.delete(c); return on; },
        contains: (c) => this._classes.has(c),
      };
    }
    set className(v) { this._classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this._classes].join(" "); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(ev, fn, opts) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
      const rec = { fn }; this.listeners.get(ev).add(rec);
      opts?.signal?.addEventListener("abort", () => this.listeners.get(ev).delete(rec), { once: true });
    }
    dispatch(ev, data = {}) { for (const { fn } of [...(this.listeners.get(ev) || [])]) fn({ type: ev, preventDefault() {}, stopPropagation() {}, ...data }); }
    getBoundingClientRect() {
      if (this._classes.has("snowctl-track")) return { left: 1240, right: 1262, top: 100, bottom: 220, width: 22, height: 120 };
      if (this._classes.has("snowctl-icon")) return { left: 1224, right: 1258, top: 12, bottom: 46, width: 34, height: 34 };
      if (this._classes.has("snowctl")) return { left: 1224, right: 1258, top: 12, bottom: this._classes.has("open") ? 230 : 46, width: 34, height: this._classes.has("open") ? 218 : 34 };
      return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
    }
    matches(sel) { return sel === ":hover" ? this.hover : false; }
    focus() { this.focused = true; }
    setPointerCapture() {}
    getContext() { return drawing; }
    remove() { this.isConnected = false; if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
  }
  const documentStub = { createElement: (t) => new Node(t), addEventListener: addTo(docListeners), activeElement: null };
  // The Advent tree stands at the right edge (1280x800 viewport).
  let treeRectStub = { left: 1000, right: 1268, top: 400, bottom: 800, width: 268, height: 400 };
  const ctx = vm.createContext({
    AbortController, Float32Array, performance: { now: () => clock },
    setTimeout: (fn) => { timers.set(++timerSeq, fn); return timerSeq; },
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame: (fn) => { rafs.set(++rafSeq, fn); return rafSeq; },
    cancelAnimationFrame: (id) => rafs.delete(id),
    window: { innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, addEventListener: addTo(winListeners) },
    document: documentStub,
    rand: (a, b) => (a + b) / 2,
    el: (tag, props = {}, parent) => { const n = new Node(tag); Object.assign(n, props); n.parent = parent || null; parent?.children.push(n); created.push(n); return n; },
    Ledges: { frame() {}, catchFlake: () => false, draw() {}, busy: () => false, clear() {} },
    blowCanes() {}, layer: null,
    settings: { santaConstantSnow: true, santaSnowLevel: 0.12, santaSnowFlakeY: 12, santaSnowFlakeOrn: null, santaActs: { blower: false } },
    Advent: { treeRect: () => treeRectStub, dragHold: (v) => dragHolds.push(Boolean(v)) },
    chrome: { storage: { sync: { set: (v) => saved.push(v) } } },
  });
  vm.runInContext(read("settings.js") + "\n" + read("content/snow.js"), ctx);
  const control = vm.runInContext("SnowControl", ctx);
  const byClass = (c) => created.find((n) => n._classes.has(c));

  // Snow on: the snowflake appears top-right, panel closed.
  control.sync(true);
  const wrap = byClass("snowctl"), icon = byClass("snowctl-icon"), track = byClass("snowctl-track");
  assert.ok(wrap && icon && track, "snowflake icon and slider panel are built");
  assert.equal(track.tabIndex, 0, "the slider is reachable from the keyboard");
  assert.match(icon.innerHTML, /#38bdf8/, "the snowflake is icy blue");
  assert.equal(wrap.classList.contains("open"), false, "panel starts collapsed to the flake");
  assert.equal(icon.getAttribute("aria-expanded"), "false");

  // Pointer click opens after the double-click grace beat.
  icon.dispatch("click", { detail: 1 });
  assert.equal(wrap.classList.contains("open"), false, "click waits out the double-click beat");
  flushTimers();
  assert.equal(wrap.classList.contains("open"), true, "click opens the slider panel");
  assert.equal(icon.getAttribute("aria-expanded"), "true");

  // Dragging the track adjusts live and saves on release.
  track.dispatch("pointerdown", { pointerId: 1, clientY: 130 });
  assert.equal(ctx.settings.santaSnowLevel, 0.75, "track click jumps to the pointer");
  track.dispatch("pointermove", { pointerId: 1, clientY: 190 });
  assert.equal(ctx.settings.santaSnowLevel, 0.25, "dragging follows the pointer");
  track.dispatch("pointerup", { pointerId: 1 });
  assert.equal(saved.at(-1).santaSnowLevel, 0.25, "release saves the level");

  // Moving away collapses after the grace delay; re-entering cancels it.
  wrap.dispatch("mouseleave");
  flushTimers();
  assert.equal(wrap.classList.contains("open"), false, "moving away collapses back to the flake");
  icon.dispatch("click", { detail: 0 });
  assert.equal(wrap.classList.contains("open"), true, "keyboard click opens at once");
  wrap.dispatch("mouseleave");
  wrap.dispatch("mouseenter");
  flushTimers();
  assert.equal(wrap.classList.contains("open"), true, "re-entering before the grace delay keeps the panel open");

  // Arrows adjust while open; Escape closes.
  assert.equal(track.focused, true, "keyboard opening moves focus into the slider");
  const writesBeforeKeys = saved.length;
  wrap.dispatch("keydown", { key: "ArrowUp" });
  wrap.dispatch("keydown", { key: "ArrowUp" });
  assert.ok(Math.abs(ctx.settings.santaSnowLevel - 0.35) < 1e-9, "each ArrowUp raises the live level");
  assert.equal(saved.length, writesBeforeKeys, "a key burst does not write on each repeat");
  flushTimers();
  assert.equal(saved.length, writesBeforeKeys + 1);
  assert.ok(Math.abs(saved.at(-1).santaSnowLevel - 0.35) < 1e-9);
  wrap.dispatch("keydown", { key: "Escape" });
  assert.equal(wrap.classList.contains("open"), false, "Escape collapses the panel");

  // A focused textbox under the flake ghosts the control; blur restores it.
  documentStub.activeElement = { tagName: "INPUT", type: "text", getBoundingClientRect: () => ({ left: 1100, right: 1270, top: 8, bottom: 40 }) };
  emit(docListeners, "focusin"); flushRaf();
  assert.equal(wrap.classList.contains("ghost"), true, "focused textbox under the flake ghosts it");
  documentStub.activeElement = null;
  emit(docListeners, "focusout"); flushRaf();
  assert.equal(wrap.classList.contains("ghost"), false, "blur restores the flake");

  // A short press is still a click, not a drag.
  icon.dispatch("pointerdown", { pointerId: 5, pointerType: "mouse", button: 0, clientX: 1241, clientY: 29 });
  icon.dispatch("pointermove", { pointerId: 5, clientX: 1243, clientY: 31 });
  icon.dispatch("pointerup", { pointerId: 5, clientX: 1243, clientY: 31 });
  icon.dispatch("click", { detail: 1 }); flushTimers();
  assert.equal(wrap.classList.contains("open"), true, "sub-threshold press still clicks open");
  icon.dispatch("click", { detail: 0 });
  assert.equal(wrap.classList.contains("open"), false, "keyboard click closes again");

  // Dragging the flake down the right side moves it and remembers Y;
  // the drag's click is suppressed.
  icon.dispatch("pointerdown", { pointerId: 6, pointerType: "mouse", button: 0, clientX: 1241, clientY: 29 });
  icon.dispatch("pointermove", { pointerId: 6, clientX: 1241, clientY: 329 });
  assert.equal(wrap.classList.contains("dragging"), true, "past the threshold the press is a drag");
  assert.deepEqual(dragHolds, [true], "drag start holds the tree fade off (tree stays visible mid-drag)");
  icon.dispatch("pointerup", { pointerId: 6, clientX: 1241, clientY: 329 });
  assert.deepEqual(dragHolds, [true, false], "drag end releases the fade hold");
  assert.equal(ctx.settings.santaSnowFlakeY, 312, "drop remembers the new Y");
  assert.equal(saved.at(-1).santaSnowFlakeY, 312, "Y persists to storage");
  assert.equal(saved.at(-1).santaSnowFlakeOrn, null, "free drop clears any ornament spot");
  assert.equal(wrap.style.top, "312.0px", "flake parks at the dropped height");
  assert.equal(wrap.style.left, "1212.0px", "flake stays on the right side");
  icon.dispatch("click", { detail: 1 }); flushTimers();
  assert.equal(wrap.classList.contains("open"), false, "the drag's click never opens the panel");

  // Dropping the flake on the tree hangs it as an ornament; the panel
  // still opens from the tree.
  icon.dispatch("pointerdown", { pointerId: 7, pointerType: "mouse", button: 0, clientX: 1241, clientY: 29 });
  icon.dispatch("pointermove", { pointerId: 7, clientX: 1132, clientY: 600 });
  assert.equal(wrap.classList.contains("near"), true, "near the foliage the drop previews a hang");
  icon.dispatch("pointerup", { pointerId: 7, clientX: 1132, clientY: 600 });
  assert.ok(Array.isArray(ctx.settings.santaSnowFlakeOrn), "drop on the tree hangs the flake");
  assert.equal(saved.at(-1).santaSnowFlakeOrn, ctx.settings.santaSnowFlakeOrn, "ornament spot persists");
  assert.equal(wrap.classList.contains("orn"), true, "flake wears the ornament state");
  icon.dispatch("click", { detail: 1 }); flushTimers(); // the drag's trailing click, suppressed
  assert.equal(wrap.classList.contains("open"), false, "hanging the flake does not open the panel");
  icon.dispatch("click", { detail: 0 });
  assert.equal(wrap.classList.contains("open"), true, "panel opens from the ornament");
  wrap.dispatch("keydown", { key: "Escape" });
  assert.equal(wrap.classList.contains("open"), false, "Escape closes the panel on the tree");

  // The tree goes away: after the remount grace the flake snaps back
  // to the right side at its tree height and forgets the ornament.
  treeRectStub = null;
  control.treeChanged();
  assert.equal(wrap.classList.contains("orn"), true, "snap-back waits out the remount grace");
  flushTimers();
  assert.equal(wrap.classList.contains("orn"), false, "tree gone: flake leaves the tree");
  assert.equal(ctx.settings.santaSnowFlakeOrn, null, "snap-back forgets the ornament spot");
  assert.equal(saved.at(-1).santaSnowFlakeOrn, null, "snap-back persists");
  assert.equal(wrap.style.left, "1212.0px", "flake snaps horizontally back to the right");
  assert.equal(wrap.style.top, "583.0px", "snap-back keeps the tree height");

  // The tree returning does not re-hang the flake on its own.
  treeRectStub = { left: 1000, right: 1268, top: 400, bottom: 800, width: 268, height: 400 };
  control.treeChanged();
  assert.equal(wrap.classList.contains("orn"), false, "returning tree never auto-reattaches the flake");

  // Double-click turns constant snow off and removes the control.
  clock = 10000; // well past the last drag, so it reads as a real double-click
  icon.dispatch("dblclick");
  assert.equal(ctx.settings.santaConstantSnow, false, "double-click turns snow off");
  assert.equal(saved.at(-1).santaConstantSnow, false, "double-click syncs the popup toggle off");
  assert.equal(wrap.isConnected, false, "snow off removes the icon entirely");

  // Turning snow back on rebuilds the flake; sync off removes it again.
  ctx.settings.santaConstantSnow = true;
  control.sync(true);
  const rebuilt = created.filter((n) => n._classes.has("snowctl")).at(-1);
  assert.ok(rebuilt.isConnected, "snow on brings the flake back");
  control.sync(false);
  assert.equal(rebuilt.isConnected, false, "snow off leaves no icon");
});

test("snowflake placement helpers: Y clamp, tree snap radius, ornament validation", () => {
  const ctx = vm.createContext({});
  vm.runInContext(read("settings.js"), ctx);
  const clampY = vm.runInContext("santaSnowFlakeClampY", ctx);
  const snap = vm.runInContext("santaSnowFlakeTreeSnap", ctx);
  const valid = vm.runInContext("santaSnowFlakeOrnValid", ctx);
  const merge = vm.runInContext("mergeSantaSettings", ctx);
  assert.equal(clampY(312, 800), 312, "in-range Y kept");
  assert.equal(clampY(-5, 800), 0, "Y clamps at the top");
  assert.equal(clampY(900, 800), 766, "Y clamps so the flake stays on screen");
  assert.equal(clampY("junk", 800), 12, "junk Y falls back to the default");
  const rect = { left: 1000, top: 400, width: 268, height: 400 };
  assert.deepEqual([...snap(1132, 600, rect, 56)], [0.4925, 0.5], "drop on the foliage snaps to the cone");
  assert.ok(snap(1132, 380, rect, 56), "drop just above the treetop snaps to the apex");
  assert.equal(snap(1132, 320, rect, 56), null, "drop well above the tree misses");
  assert.equal(snap(700, 600, rect, 56), null, "drop far left of the tree misses");
  assert.ok(snap(1040, 600, rect, 56), "drop within the snap radius of the foliage hangs");
  assert.equal(snap(1132, 600, null, 56), null, "no tree, no snap");
  assert.deepEqual([...valid([0.4925, 0.5])], [0.4925, 0.5], "saved ornament spot validates");
  assert.equal(valid([2, 0.5])?.[0] <= 1, true, "out-of-range ornament snaps back onto the cone");
  assert.equal(valid("junk"), null, "junk ornament rejected");
  assert.equal(valid(null), null, "no ornament stays none");
  const merged = merge({ santaSnowFlakeY: 250, santaSnowFlakeOrn: [0.4925, 0.5] });
  assert.equal(merged.santaSnowFlakeY, 250, "merge keeps the remembered Y");
  assert.deepEqual([...merged.santaSnowFlakeOrn], [0.4925, 0.5], "merge keeps the ornament spot");
  assert.equal(merge({ santaSnowFlakeY: -3 }).santaSnowFlakeY, 12, "merge repairs a bad Y");
});

test("gust scheduling tracks frequency and cancels pending powder and detached tree animations", () => {
  const now=christmasTime;
  let id=0, enabled=true, powder=0;const timers=new Map(), animations=[];
  class Node {
    constructor(cls=''){this.className=cls;this.children=[];this.style={};this.isConnected=true;this.classList={contains:c=>this.className.split(' ').includes(c),toggle(){}};}
    append(...ns){this.children.push(...ns);} prepend(n){this.children.unshift(n);}setAttribute(){} remove(){this.isConnected=false;}
    getBoundingClientRect(){return this.className.includes(' l')?{left:-75,right:75,top:570,bottom:800,width:150,height:230}:{left:925,right:1075,top:570,bottom:800,width:150,height:230};}
    animate(){const a={cancel(){this.canceled=true;this.oncancel?.();}};animations.push(a);return a;}
  }
  const layer=new Node();const motion={matches:false};
  const ctx=vm.createContext({
    window:{innerWidth:1000,innerHeight:800,addEventListener(){}},document:{visibilityState:'visible',hasFocus:()=>true,fullscreenElement:null,addEventListener(){},createElementNS:()=>new Node()},
    Date:controlledDate(() => now),reducedMotion:motion,developmentInstall:false,
    setTimeout(fn,ms){timers.set(++id,{fn,at:now+ms});return id;},clearTimeout(id){timers.delete(id);},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
    ensureStage(){},layer,url:p=>p,snowInSeason:()=>ctx.santaAutomaticActEligible("cloud"),isActiveHere:()=>enabled,canAnimateHere:()=>enabled,Snow:{gust(){powder++;},hasPile:()=>false},
    el(_tag,p={},parent=layer){const n=new Node(p.className);parent.append(n);return n;},
  });
  vm.runInContext(read('settings.js')+'\nlet settings=mergeSantaSettings({santaDecor:{trees:true,ornaments:false}});\n'+read('content/decor.js'),ctx);
  const decor=vm.runInContext('Decor',ctx);decor.render();
  const due=()=>[...timers.values()].find(t=>t.at-now>=240000)?.at;
  const oldDue=due();vm.runInContext('settings.santaFreq=5',ctx);decor.render();assert.ok(due()<oldDue,'Frequency change brings next gust forward');
  assert.equal(decor.gust(1),true);assert.equal(decor.gust(1),false,'A rapid repeat cannot stack gust animations');
  decor.clear();for(const t of [...timers.values()])t.fn();
  assert.equal(powder,0,'Canceled powder never reaches Snow.gust');assert.ok(animations.every(a=>a.canceled));assert.equal(timers.size,0);
  decor.render();motion.matches=true;assert.equal(decor.gust(1),false);motion.matches=false;enabled=false;assert.equal(decor.gust(1),false);decor.clear();
});

test("document keyboard focus loss does not invalidate a foreground appearance approval", async () => {
  const s=scheduler();s.ctx.document.hasFocus=()=>false;s.tasks.clear();
  const pending=s.ctx.fire();s.approve();await pending;assert.equal(s.starts(),1);
});

test("worker lifecycle revokes old owners first, keeps one deadline, and rechecks live tabs", async () => {
  let handler, active=1, focused=true, minimized=false, staleLastFocused=false;
  const session={}, messages=[], hooks={};
  const event=name=>({addListener(fn){hooks[name]=fn;}});
  const live=id=>({id,active:id===active,windowId:1});
  const ctx=vm.createContext({
    importScripts(p){vm.runInContext(read(p),ctx);},
    chrome:{
      runtime:{onMessage:{addListener(fn){handler=fn;}},onInstalled:event('install'),onStartup:event('startup')},
      storage:{onChanged:event('storage'),sync:{get(_d,cb){cb({santaFreq:3});}},session:{async get(k){return {[k]:session[k]};},async set(v){Object.assign(session,v);}}},
      alarms:{onAlarm:event('alarm')},
      tabs:{async get(id){return live(id);},async query(){return [live(active)];},async sendMessage(id,m){messages.push({id,...m});},onActivated:event('tab'),onRemoved:event('remove'),onAttached:event('attach')},
      windows:{async get(){return {id:1,focused,state:minimized?'minimized':'normal'};},async getLastFocused(){return staleLastFocused ? {id:2,focused:false,state:'minimized'} : this.get();},async getAll(){return [await this.get()];},onFocusChanged:event('focus'),onBoundsChanged:event('bounds')},
    },
  });
  vm.runInContext(read('background.js'),ctx);
  const send=(type,id=active)=>new Promise(resolve=>handler({type},{tab:live(id),frameId:0},resolve));
  const first=await send('santa-lifecycle');assert.equal(first.active,true);const due=first.due;
  session.santaDelivery = { token: "old", tabId: 1 };
  active=2;const second=await send('santa-lifecycle');assert.equal(second.active,true);assert.equal(second.due,due);
  assert.equal(session.santaDelivery, null, "worker revokes the old delivery even with no release message");
  assert.deepEqual(messages.slice(-2).map(m=>[m.id,m.active]),[[1,false],[2,true]]);
  assert.deepEqual(messages.slice(-2).map(m=>m.selected),[false,true]);
  focused=false;const away=await send('santa-lifecycle');assert.equal(away.active,false);assert.equal(away.due,due);
  focused=true;minimized=true;assert.equal((await send('santa-lifecycle')).active,false);
  minimized=false;assert.equal((await send('santa-lifecycle')).active,true);
  staleLastFocused=true;
  assert.equal((await send('santa-lifecycle')).active,true,"a restored window can report focus before the last-focused record updates");
  staleLastFocused=false;
  // An approval's sender snapshot may say active even though a switch already happened.
  const denied=await new Promise(resolve=>handler({type:'santa-may-show',gapMs:0},{tab:{id:1,active:true,windowId:1},frameId:0},resolve));
  assert.equal(denied.ok,false);assert.equal(session.santaLastShown,undefined);
  for(let i=0;i<20;i++){active=active===1?2:1;await send('santa-lifecycle');}
  assert.equal(session.santaAppearanceClock.due,due);assert.equal(session.santaActivityOwner,active);
  assert.ok(hooks.tab&&hooks.focus&&hooks.bounds,'Chrome events drive ownership');
});

test("invalidated extension context cleans up safely without breaking disable/re-enable", () => {
  const winListeners = new Map(), docListeners = new Map();
  const addTo = (map) => (ev, fn, opts) => {
    if (!map.has(ev)) map.set(ev, new Set());
    const set = map.get(ev);
    const rec = { fn };
    set.add(rec);
    opts?.signal?.addEventListener("abort", () => set.delete(rec), { once: true });
  };
  const emit = (map, ev) => { for (const { fn } of [...(map.get(ev) || [])]) fn(); };
  let syncData = { santaEnabled: true }, storageChanged, decorRenders = 0, snowClears = 0, hostRemoved = false;
  const ctx = vm.createContext({
    AbortController, setTimeout, clearTimeout,
    performance: { now: () => 0 },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    window: {
      location: { hostname: "example.com" },
      addEventListener: addTo(winListeners),
    },
    document: {
      visibilityState: "visible",
      fullscreenElement: null,
      addEventListener: addTo(docListeners),
    },
    Sound: { stop() {} },
    Snow: { clear() { snowClears++; }, suspend() {}, setConstant() {}, evaporate() {} },
    SnowControl: { sync() {} },
    Decor: { render() { decorRenders++; }, clear() {}, activity() {} },
    host: { remove() { hostRemoved = true; } }, root: null, layer: null,
    ACTS: {}, activeCanes: new Set(), blowerCtl: null,
    mergeSantaSettings: (d) => ({ santaEnabled: true, santaFreq: 3, santaActs: { peek: true }, santaPausedSites: [], santaSnoozeUntil: 0, ...d }),
    chrome: {
      runtime: {
        id: "ext-id",
        getURL: (p) => `chrome-extension://ext-id/${p}`,
        sendMessage: (_m, cb) => cb({ ok: true, active: true, revision: 1, due: Date.now() + 60000 }),
        onMessage: { addListener() {} },
      },
      storage: {
        sync: { get: (_d, cb) => cb(syncData) },
        onChanged: { addListener(fn) { storageChanged = fn; } },
      },
    },
  });
  vm.runInContext(read("settings.js") + "\n" + read("content/core.js") + "\n" + read("content/main.js"), ctx);
  assert.ok(decorRenders >= 1);

  // Ordinary disable -> re-enable must remain reversible and keep listeners attached.
  syncData = { santaEnabled: false };
  storageChanged({ santaEnabled: { newValue: false } }, "sync");
  assert.equal(hostRemoved, true);
  const rendersBeforeReenable = decorRenders;
  syncData = { santaEnabled: true };
  storageChanged({ santaEnabled: { newValue: true } }, "sync");
  assert.ok(decorRenders > rendersBeforeReenable, "re-enabling restores decorations");
  assert.ok(winListeners.get("focus")?.size > 0, "focus listener stays attached across disable/re-enable");

  // Permanent context invalidation: chrome.runtime disappears completely.
  delete ctx.chrome.runtime;
  assert.doesNotThrow(() => emit(winListeners, "focus"));
  assert.doesNotThrow(() => emit(docListeners, "visibilitychange"));
  assert.doesNotThrow(() => emit(docListeners, "fullscreenchange"));
  assert.doesNotThrow(() => emit(winListeners, "pageshow"));
  assert.doesNotThrow(() => storageChanged({ santaEnabled: { newValue: true } }, "sync"));
  assert.equal(vm.runInContext('url("images/santa-walk.webp")', ctx), "");
  assert.equal(ctx.safeSendMessage({ type: "santa-ping" }), false);
  assert.equal(ctx.isActiveHere(), false);
  assert.equal(winListeners.get("focus")?.size || 0, 0, "focus listener detached after permanent invalidation");
  assert.equal(docListeners.get("visibilitychange")?.size || 0, 0, "visibility listener detached after permanent invalidation");
  assert.ok(snowClears >= 2);
});

test("constant snow toggle shows the snowflake icon and starts flakes at once; off removes both", () => {
  const winListeners = new Map(), docListeners = new Map();
  const addTo = (map) => (ev, fn, opts) => {
    if (!map.has(ev)) map.set(ev, new Set());
    const set = map.get(ev);
    const rec = { fn };
    set.add(rec);
    opts?.signal?.addEventListener("abort", () => set.delete(rec), { once: true });
  };
  const emit = (map, ev) => { for (const { fn } of [...(map.get(ev) || [])]) fn(); };
  let syncData = { santaEnabled: true, santaConstantSnow: true }, storageChanged;
  let activeReply = false, rev = 0;
  const barSyncs = [], constantRates = [];
  let evaporations = 0;
  const ctx = vm.createContext({
    AbortController, setTimeout, clearTimeout,
    performance: { now: () => 0 },
    window: {
      location: { hostname: "example.com" },
      addEventListener: addTo(winListeners),
    },
    document: {
      visibilityState: "visible",
      fullscreenElement: null,
      addEventListener: addTo(docListeners),
    },
    Sound: { stop() {} },
    Snow: { clear() {}, suspend() {}, setConstant(rate) { constantRates.push(rate); }, evaporate() { evaporations++; } },
    SnowControl: { sync(on) { barSyncs.push(on); } },
    Decor: { render() {}, clear() {}, activity() {} },
    host: { remove() {} }, root: null, layer: null,
    ACTS: {}, activeCanes: new Set(), blowerCtl: null,
    chrome: {
      runtime: {
        id: "ext-id",
        getURL: (p) => `chrome-extension://ext-id/${p}`,
        sendMessage: (_m, cb) => cb({ ok: true, active: activeReply, revision: ++rev, due: Date.now() + 60000 }),
        onMessage: { addListener() {} },
      },
      storage: {
        sync: { get: (_d, cb) => cb(syncData) },
        onChanged: { addListener(fn) { storageChanged = fn; } },
      },
    },
  });
  vm.runInContext(read("settings.js") + "\n" + read("content/core.js") + "\n" + read("content/main.js"), ctx);
  // Page load with the toggle already on, and no ownership grant yet:
  // constant snow is decoupled from the appearance system, so the bar and
  // flakes start at load — no appearance clock, cloud act, or mayShow.
  assert.equal(barSyncs.at(-1), true, "snowflake icon shows on page load when constant snow is on");
  assert.equal(constantRates.at(-1), 4, "flakes start on page load at the gentle default rate");

  // Toggle OFF: bar and snow go away immediately.
  syncData = { santaEnabled: true, santaConstantSnow: false };
  storageChanged({ santaConstantSnow: { newValue: false } }, "sync");
  assert.equal(barSyncs.at(-1), false, "disabling removes the snowflake icon");
  assert.equal(constantRates.at(-1), 0, "disabling stops the snow");
  assert.ok(evaporations > 0, "disabling evaporates falling flakes at once");

  // Toggle ON (the popup's storage write): bar appears and flakes start on
  // the current page with no reload or appearance wait.
  syncData = { santaEnabled: true, santaConstantSnow: true };
  storageChanged({ santaConstantSnow: { newValue: true } }, "sync");
  assert.equal(barSyncs.at(-1), true, "enabling shows the snowflake icon immediately");
  assert.equal(constantRates.at(-1), 4, "enabling starts flakes at the gentle default rate");

  // Ownership changes (another window takes/releases the animation) never
  // gate constant snow: it is a persistent visual like the decorations.
  activeReply = true;
  emit(winListeners, "focus");
  assert.equal(barSyncs.at(-1), true, "icon stays after the ownership grant");
  assert.equal(constantRates.at(-1), 4, "snow keeps falling after the ownership grant");
  activeReply = false;
  emit(winListeners, "focus");
  assert.equal(barSyncs.at(-1), true, "icon stays after ownership loss");
  assert.equal(constantRates.at(-1), 4, "snow keeps falling after ownership loss");
  ctx.applyActivity({ active: false, selected: false, revision: rev + 1 });
  assert.equal(barSyncs.at(-1), false, "an inactive tab stops snowfall even with a visible document");
  assert.equal(constantRates.at(-1), 0);
});

test("cloud drag suppresses only completed-drag clicks and never swallows clicks after pointercancel", () => {
  const makeNode = (className = "") => {
    const listeners = new Map();
    const classes = new Set(className.split(/\s+/).filter(Boolean));
    const node = {
      style: {}, innerHTML: "",
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
      addEventListener: (ev, fn) => { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
      dispatch: (ev, data = {}) => { for (const fn of listeners.get(ev) || []) fn({ type: ev, stopPropagation() {}, preventDefault() {}, ...data }); },
      animate: () => ({ currentTime: 0, playState: "running", pause() { this.playState = "paused"; }, play() { this.playState = "running"; }, cancel() {}, onfinish: null, oncancel: null }),
      getBoundingClientRect: () => ({ left: 100, right: 220, top: 40, bottom: 110, width: 120, height: 70 }),
      setPointerCapture() {}, remove() {},
    };
    return node;
  };
  const setupCloud = () => {
    let actorNode = null, stopped = false;
    const pending = [];
    const ctx = vm.createContext({
      AbortController, clearTimeout, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
      setTimeout: (fn) => { pending.push(fn); return pending.length; },
      performance: { now: () => 0 },
      reducedMotion: { matches: false, addEventListener() {}, removeEventListener() {} },
      window: { innerWidth: 1000, matchMedia: () => ({ matches: false }) },
      el: (_tag, props = {}) => {
        const n = makeNode(props.className || "");
        if ((props.className || "").includes("cloudy")) actorNode = n;
        return n;
      },
      Snow: { emit: () => ({ rate: 7, heavy: false, stop() { stopped = true; } }), evaporate() {} },
      Sound: { cloud: () => () => {} },
      played: () => new Promise(() => {}),
      rand: (a) => a,
    });
    vm.runInContext(read("settings.js") + "\n" + read("content/core.js") + "\n" + read("content/acts.js"), ctx);
    ctx.actCloud(new AbortController().signal);
    const flush = () => { while (pending.length) pending.shift()(); };
    return { actor: actorNode, isStopped: () => stopped, flush };
  };

  // Cancelled drag: pointercancel must NOT suppress the next legitimate click.
  const c1 = setupCloud();
  c1.actor.dispatch("pointerdown", { pointerId: 1, button: 0, clientX: 100 });
  c1.actor.dispatch("pointermove", { pointerId: 1, buttons: 1, clientX: 140 });
  c1.actor.dispatch("pointercancel", { pointerId: 1 });
  assert.equal(c1.isStopped(), false);
  c1.actor.dispatch("click");
  c1.flush();
  assert.equal(c1.isStopped(), true, "click after pointercancel dismisses cloud");

  // Completed drag: synthesized click is suppressed, but subsequent click dismisses cloud.
  const c2 = setupCloud();
  c2.actor.dispatch("pointerdown", { pointerId: 2, button: 0, clientX: 100 });
  c2.actor.dispatch("pointermove", { pointerId: 2, buttons: 1, clientX: 150 });
  c2.actor.dispatch("pointerup", { pointerId: 2 });
  c2.actor.dispatch("click");
  c2.flush();
  assert.equal(c2.isStopped(), false, "completed drag does not dismiss cloud");
  c2.actor.dispatch("click");
  c2.flush();
  assert.equal(c2.isStopped(), true, "subsequent click after completed drag dismisses cloud");
});

// ---------------------------------------------------------- stage exclusivity
// John, Dec 9: the large side Santa (peek, finger countdown) never shares
// the screen with a smaller-Santa event; whoever is due second waits.
function stageHarness() {
  const sent = [];
  let approval = null;
  const gates = {};
  const mkAct = (name) => (signal) => new Promise((res) => {
    gates[name].started++;
    gates[name].release = res;
    signal?.addEventListener?.("abort", () => res(), { once: true });
  });
  for (const n of ["walk", "peek", "fingers", "advent", "sleigh", "cloud"]) gates[n] = { started: 0, release: null };
  const ctx = vm.createContext({
    setTimeout: () => 1, clearTimeout() {}, performance, AbortController, Object, Promise, Date: christmasDate,
    window: { addEventListener() {}, matchMedia: () => ({ matches: false }) },
    document: { visibilityState: "visible", fullscreenElement: null, hasFocus: () => true, addEventListener() {} },
    ACT_WEIGHTS: { walk: 1 }, rand: (a) => a,
    isActiveHere() { return ctx.enabled; }, isSitePaused: () => false, enabled: true,
    Decor: { render() {}, clear() {}, activity() {} }, Sound: { stop() {} },
    Snow: { clear() {}, suspend() {}, setConstant() {}, evaporate() {} }, SnowControl: { sync() {} }, activeCanes: [],
    ACTS: { walk: mkAct("walk"), peek: mkAct("peek"), fingers: mkAct("fingers"), advent: mkAct("advent"), sleigh: mkAct("sleigh"), cloud: mkAct("cloud") },
    chrome: {
      runtime: { id: "test-extension", sendMessage(m, cb) { sent.push(m); if (m.type === "santa-may-show") approval = cb; else cb({ ok: true, active: true, revision: 1, due: testAppearanceDue }); }, onMessage: { addListener() {} } },
      storage: { sync: { get(_d, cb) { cb({}); } }, onChanged: { addListener() {} } },
    },
  });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext("let ownsActivity=true; function canAnimateHere(){return ownsActivity && isActiveHere() && document.visibilityState === 'visible' && !document.fullscreenElement;} let settings=mergeSantaSettings(); let blowerCtl=null; let host=null,root=null,layer=null; let sleighTeamPreview=null; let fingersPreview=0;", ctx);
  vm.runInContext(read("content/main.js"), ctx);
  return { ctx, gates, sent, approve: (r) => approval(r), Stage: vm.runInContext("Stage", ctx) };
}
const stageTick = async () => { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); };

test("stage: a side act waits for a running smaller event, then runs", async () => {
  const h = stageHarness();
  h.ctx.run("walk");
  await stageTick();
  assert.equal(h.gates.walk.started, 1);
  h.ctx.run("fingers");
  await stageTick();
  assert.equal(h.gates.fingers.started, 0, "countdown Santa waits while the stroll is out");
  h.gates.walk.release();
  await stageTick();
  assert.equal(h.gates.fingers.started, 1, "countdown runs once the stage clears");
});

test("stage: a smaller event waits for a running side act", async () => {
  const h = stageHarness();
  h.ctx.run("peek");
  await stageTick();
  assert.equal(h.gates.peek.started, 1);
  h.ctx.run("walk");
  h.ctx.run("advent");
  await stageTick();
  assert.equal(h.gates.walk.started, 0, "stroll waits for the lean-in");
  assert.equal(h.gates.advent.started, 0, "delivery waits for the lean-in");
  h.gates.peek.release();
  await stageTick();
  assert.equal(h.gates.advent.started, 1, "delivery goes first when the side act finishes");
  assert.equal(h.gates.walk.started, 0);
  h.gates.advent.release();
  await stageTick();
  assert.equal(h.gates.walk.started, 1);
});

test("stage: small-over-small preempts, but a waiting countdown keeps precedence", async () => {
  const h = stageHarness();
  h.ctx.run("walk");
  await stageTick();
  h.ctx.run("fingers"); // waits behind the stroll
  h.ctx.run("sleigh"); // Try-it: preempts the stroll
  await stageTick();
  assert.equal(h.gates.fingers.started, 1, "the waiting countdown takes the freed stage first");
  assert.equal(h.gates.sleigh.started, 0, "the preempting Try-it queues behind it");
  h.gates.fingers.release();
  await stageTick();
  assert.equal(h.gates.sleigh.started, 1);
});

test("stage: a deferred finger countdown claims its day only when the stage is clear", async () => {
  const h = stageHarness();
  const tok = h.Stage.claim("small"); // an out-of-band event (blower) holds the stage
  assert.ok(tok);
  const pending = h.ctx.fire();
  await stageTick();
  assert.equal(h.sent.some((m) => m.type === "santa-may-show"), false, "no worker claim (no stamp) while the stage is busy");
  h.Stage.release(tok);
  await stageTick();
  assert.equal(h.sent.some((m) => m.type === "santa-may-show"), true, "the appearance fires once the stage clears");
  h.approve({ ok: true, fingers: 5 });
  await pending;
  await stageTick();
  assert.equal(h.gates.fingers.started, 1, "the countdown shows right after its claim");
});

test("stage: a queued countdown hands its stamp back when the appearance is lost", async () => {
  const h = stageHarness();
  h.ctx.run("walk");
  await stageTick();
  vm.runInContext("fingersNext = 5", h.ctx); // claimed, waiting for the stage
  h.ctx.run("fingers");
  await stageTick();
  assert.equal(h.gates.fingers.started, 0);
  h.ctx.stopTransient();
  await stageTick();
  assert.equal(h.sent.some((m) => m.type === "santa-fingers-release"), true, "the day's stamp is released, not consumed");
  assert.equal(h.gates.fingers.started, 0, "the countdown never showed");
  assert.equal(h.Stage.busy(), false, "the stage is free after suspend");
});

test("stage: out-of-band actor events claim the stage (blower, sweep, gift carry, sign elf)", () => {
  assert.match(read("content/acts.js"), /Stage\.wait\("small", 5, signal\)/, "leaf blower waits for the stage");
  assert.match(read("content/ledges.js"), /Stage\.request\("small", 5/, "elf sweep session claims the stage");
  assert.match(read("content/advent.js"), /Stage\.wait\("small", 5, signal\)/, "gift carry and sign elf wait for the stage");
  assert.match(read("content/main.js"), /const SIDE_ACTS = new Set\(\["peek", "fingers"\]\)/, "side acts are peek and the countdown");
  const h = stageHarness();
  h.ctx.run("cloud", { automatic: true });
  assert.equal(h.gates.cloud.started, 1, "an eligible ambient cloud starts");
  assert.equal(h.Stage.busy(), false, "the ambient cloud never claims the stage");
  h.gates.cloud.release();
});
