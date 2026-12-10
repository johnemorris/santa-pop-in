const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

function settingsCtx(extra = {}) {
  const ctx = vm.createContext({ AbortController, ...extra });
  vm.runInContext(read("settings.js"), ctx);
  return ctx;
}
const at = (m, d, h = 10, y = 2026) => new Date(y, m - 1, d, h).getTime();

test("opening visibility waits for both conditions, supports overlapping openings, and cancels timers", () => {
  const timers=new Map();let next=0;
  const ctx=settingsCtx({AbortController,chrome:{runtime:{},storage:{onChanged:{addListener(){}}}},window:{addEventListener(){}},ACTS:{},
    setTimeout(fn,ms){timers.set(++next,{fn,ms});return next;},clearTimeout(id){timers.delete(id);}});
  const source=read('content/advent.js').replace('    covers, sync, treeBox,','    testHold:holdOpeningScene, testCount:()=>sceneHolds.size, covers, sync, treeBox,');
  vm.runInContext(source,ctx);
  const api=vm.runInContext('Advent',ctx),ctl=new AbortController();
  const a=api.testHold(ctl.signal),b=api.testHold(ctl.signal);
  assert.equal(api.testCount(),2);assert.equal(timers.size,0,'the clock does not start when the box opens');
  a.dropped();b.dropped();
  assert.ok([...timers.values()].every(t=>t.ms===5000),'countdown starts at ornament drop');
  a.carried();assert.equal(api.testCount(),2,'early elf departure cannot end the countdown');
  const [first,second]=[...timers.keys()];
  timers.get(first).fn();timers.delete(first);assert.equal(api.testCount(),1,'another opening keeps the scene visible');
  timers.get(second).fn();timers.delete(second);assert.equal(api.testCount(),1,'expired countdown still waits for the elf');
  b.carried();assert.equal(api.testCount(),0);
  const c=api.testHold(ctl.signal);c.dropped();assert.equal(timers.size,1);
  ctl.abort();assert.equal(api.testCount(),0);assert.equal(timers.size,0,'cancellation clears the pending timeout');
});

test("advent day, season and gift-tag countdown follow the local date: 24 presents, none on Christmas", () => {
  const ctx = settingsCtx();
  assert.equal(ctx.santaAdventDay(new Date(at(12, 4))), 4);
  assert.equal(ctx.santaAdventTag(4), "21 days");
  assert.equal(ctx.santaAdventTag(1), "24 days");
  assert.equal(ctx.santaAdventTag(23), "2 days");
  assert.equal(ctx.santaAdventTag(24), "Christmas Eve!");
  assert.equal(ctx.santaAdventDay(new Date(2026, 11, 1, 0, 0, 1)), 1);
  assert.equal(ctx.santaAdventDay(new Date(2026, 10, 30, 23, 59)), 0);
  assert.equal(ctx.santaAdventDay(new Date(at(12, 24))), 24, "the 24th present is the last");
  assert.equal(ctx.santaAdventDay(new Date(at(12, 25))), 0, "no present on Christmas Day");
  assert.equal(ctx.santaAdventChristmas(new Date(at(12, 25))), true);
  assert.equal(ctx.santaAdventChristmas(new Date(at(12, 24))), false);
  assert.equal(ctx.santaAdventDay(new Date(at(12, 26))), 0, "no presents after Christmas");
  assert.equal(ctx.santaAdventSeason(new Date(at(12, 31))), true, "ornaments stay through Dec 31");
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 1, 10, 2027))), true, "the season runs into the Jan 1–7 dismantle window");
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 8, 10, 2027))), false, "Jan 8: quiet close");
  assert.equal(ctx.santaAdventState({ v: 1, year: 2026, hung: { 3: 0 } }, new Date(at(1, 1, 10, 2027))).year, 2026, "January keeps last December's state");
  assert.equal(ctx.santaAdventState({ v: 1, year: 2026, hung: { 3: 0 } }, new Date(at(1, 8, 10, 2027))), null);
  assert.equal(ctx.mergeSantaSettings({}).santaActs.advent, true, "Advent calendar is on by default");
  assert.equal(vm.runInContext("SANTA_ADVENT_DAYS", ctx), 24);
});

test("finger countdown count follows the local date: Dec 15 shows 10, Dec 24 shows 1, nothing outside", () => {
  const ctx = settingsCtx();
  assert.equal(ctx.santaFingerCount(new Date(at(12, 14))), 0, "too early");
  assert.equal(ctx.santaFingerCount(new Date(at(12, 15))), 10, "ten days left");
  assert.equal(ctx.santaFingerCount(new Date(at(12, 18))), 7);
  assert.equal(ctx.santaFingerCount(new Date(at(12, 20))), 5);
  assert.equal(ctx.santaFingerCount(new Date(at(12, 24))), 1, "Christmas Eve: one finger");
  assert.equal(ctx.santaFingerCount(new Date(at(12, 25))), 0, "Christmas Day gets the wave, not fingers");
  assert.equal(ctx.santaFingerCount(new Date(at(12, 26))), 0);
  assert.equal(ctx.santaFingerCount(new Date(at(11, 20))), 0, "December only");
  assert.equal(ctx.santaFingerCount(new Date(at(1, 15, 10, 2027))), 0);
  assert.equal("fingers" in ctx.mergeSantaSettings({}).santaActs, false, "no fingers toggle: the countdown rides on the peek act");
  assert.equal("fingers" in ctx.mergeSantaSettings({ santaActs: { fingers: false } }).santaActs, false, "a stale saved fingers key is dropped, never resurrected");
  assert.equal(ctx.mergeSantaSettings({}).santaActs.peek, true, "peek (and so the countdown) is on by default");
  assert.equal(ctx.mergeSantaSettings({ santaActs: { peek: false } }).santaActs.peek, false, "peek off gates the countdown off");
});

test("finger lean-in geometry: mid-left at eye level, tilted about the planted foot, zone follows the body", () => {
  const acts = read("content/acts.js");
  assert.match(acts, /const FINGER_SPRITE_W = 400, FINGER_SPRITE_H = 672;/, "v4 sprite canvas");
  assert.match(acts, /const FINGER_TILT_DEG = 14;/, "tilt within John's 10-20 degrees");
  assert.match(acts, /const FINGER_FOOT_X = 0\.624, FINGER_FOOT_Y = 0\.97;/, "planted-foot pivot measured from the artwork");
  // Eye-line placement (John, Dec 9): the countdown settles at the
  // peek Santa's exact eye line — actPeek's actor sits at bottom:15%
  // with a 200px-wide 400x747 sprite — not the bottom corner.
  assert.match(acts, /bottom:15%/, "peek act settles at bottom:15% (the anchor)");
  assert.match(acts, /const PEEK_EYE_FRAC = 0\.266, FINGER_EYE_FRAC = 0\.23;/, "face centers measured from both sprites");
  assert.match(acts, /return Math\.round\(window\.innerHeight \* 0\.85\) - peekH \+ Math\.round\(peekH \* PEEK_EYE_FRAC\);/, "peek eye line from its settle geometry");
  assert.match(acts, /const top = eyeY - Math\.round\(h \* FINGER_EYE_FRAC\);/, "countdown top places its eyes on the peek eye line");
  assert.doesNotMatch(acts, /const footY = window\.innerHeight - 2;/, "no bottom-edge placement remains");
  // Numeric: finger settle eye height equals peek settle eye height.
  const ctx = vm.createContext({ window: { innerHeight: 900, innerWidth: 1280 }, sizeScale: () => 1, url: (p) => p, rand: (a) => a });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(acts, ctx);
  const g = vm.runInContext("fingerGeometry()", ctx);
  const peekEye = vm.runInContext("peekEyeY()", ctx);
  assert.ok(Math.abs(g.eyeY - peekEye) <= 4, `finger eye line ${g.eyeY} matches peek eye line ${peekEye}`);
  assert.ok(g.centerY / 900 > 0.35 && g.centerY / 900 < 0.75, "countdown center sits mid-screen, at the peek Santa's height");
  assert.ok(g.left + g.w * 0.624 >= 60 && g.left + g.w * 0.624 <= 84, "planted foot at the left edge line");
  assert.match(acts, /const footX = Math\.round\(72 \* sc\);/, "planted-foot pivot ~72px in: hands on-screen after the lean, trailing boot at the edge");
  assert.match(acts, /transform-origin:\$\{FINGER_FOOT_X \* 100\}% \$\{FINGER_FOOT_Y \* 100\}%;/, "tilt pivots on the planted foot");
  assert.match(acts, /const lean = `rotate\(\$\{FINGER_TILT_DEG\}deg\)`;/, "settle pose is the tilt");
  assert.match(acts, /const away = "translate\(-190px, 12px\) rotate\(2deg\)";/, "leans in from the left edge at mid height");
  assert.match(acts, /right: footX \+ Math\.round\(h \* 0\.45\)/, "textbox zone spans the tilted body");
  assert.match(acts, /bottom: footY \+ 12,/, "textbox zone ends at the boots, mid-screen");
  const sprites = read("content/finger-sprites.js");
  for (let c = 1; c <= 10; c++) {
    assert.match(sprites, new RegExp(`^  ${c}: "data:image/webp;base64,`, "m"), `count ${c} sprite embedded`);
  }
});

test("finger entrance eases in slowly; single-hand counts wave the raised hand", () => {
  const acts = read("content/acts.js");
  // Entrance (John, Dec 10: "he comes out too aggressively"): ~1.8s
  // gentle ease-out with a soft settle past the lean, no overshoot pop.
  assert.match(acts, /\{ duration: calm \? 1 : 1800, easing: "cubic-bezier\(\.25,\.6,\.3,1\)", fill: "forwards" \}/, "entrance is a slow ease-out");
  assert.match(acts, /\{ transform: "translate\(6px, 0\) rotate\(15\.2deg\)", offset: 0\.82 \}/, "soft settle just past the lean before resting");
  assert.doesNotMatch(acts, /duration: calm \? 1 : 900, easing: "cubic-bezier\(\.22,1\.28/, "the old aggressive pop-in is gone");
  // Wave (John, Dec 10): counts 5 and under wave ONLY the hand
  // holding the digits — the body stays perfectly still. The raised
  // arm is a clipped rig layer; the base clip cuts it out.
  assert.match(acts, /const waveSide = count === 5 \? "l" : count <= 5 \? "r" : null;/, "count 5 waves the sprite-left hand; counts 4-1 the sprite-right; 6-10 no wave");
  assert.match(acts, /className: `finger-rig rig-fingers-\$\{waveSide\}`/, "single-hand counts build the arm rig");
  assert.match(acts, /className: "rig-part finger-base"/, "base layer present under the arm");
  assert.match(acts, /className: `rig-part finger-arm\$\{calm \? "" : " waving"\}`/, "arm layer waves only when not reduced-motion");
  assert.doesNotMatch(acts, /waveWrap/, "the old whole-sprite wave wrapper is gone");
  assert.doesNotMatch(acts, /let bob = null/, "no body bob during the hold");
  const hold = acts.slice(acts.indexOf("const waveSide"), acts.indexOf("let heldMs = 0"));
  assert.doesNotMatch(hold, /body\.animate\(\s*\[.*rotate/, "no rotation animation on the body during the hold");
  assert.doesNotMatch(hold, /translateY\(-5px\)/, "no idle body bob keyframes remain");
  // Click bounce is a vertical hop only — no rotation, no squash sway.
  assert.match(acts, /\{ transform: "translateY\(-14px\)", offset: 0\.35 \}/, "click bounce is a small vertical hop");
  const bounce = acts.slice(acts.indexOf("actor.addEventListener(\"click\""), acts.indexOf("let heldMs = 0"));
  assert.doesNotMatch(bounce, /rotate\(|scale\(/, "bounce never rotates or squashes the body");
  // Rig geometry in stage.js: ARC seams (John, Dec 10). The arm/base
  // boundary is an arc of the circle centered on the rotation pivot,
  // so rotation maps the seam onto itself and no background gap can
  // open at either wave extreme. Base clips are exact complements.
  const stage = read("content/stage.js");
  assert.doesNotMatch(stage, /finger-patch|wave-patch/, "no flat backing patches — arc seam plus static sprite band");
  assert.match(acts, /className: "rig-part finger-band"/, "static overlap band under the waving arm");
  assert.match(acts, /className: "rig-part wave-band"/, "sleigh builds carry the overlap band");
  // v8 rig (John, Dec 10): arm clips enclose the COMPLETE hand (the
  // old diagonal boundary cut through fingertips, doubling fingers);
  // the base layer is a pre-erased sprite variant, so no base hand
  // can ever show under the waving arm. Seams are pivot-centered
  // arcs through the cuff/sleeve.
  assert.match(stage, /\.rig-fingers-r \.finger-arm \{\s*clip-path: polygon\(72\.5% 0\.0%, 100\.0% 0\.0%, 100\.0% 34\.5%.*73\.0% 8\.9%\);\s*transform-origin: 75% 34\.52%;/, "right arm clip encloses the whole hand, deep elbow-pivot arc seam");
  assert.match(stage, /\.rig-fingers-r \.finger-band \{/, "right overlap band present");
  assert.match(stage, /\.rig-fingers-l \.finger-arm \{\s*clip-path: polygon\(0\.0% 0\.0%, 28\.0% 0\.0%.*0\.0% 17\.9%\);\s*transform-origin: 43% 39\.88%;/, "left arm clip encloses the whole hand, deep elbow-pivot arc seam");
  assert.match(stage, /\.rig-fingers-l \.finger-band \{/, "left overlap band present");
  assert.doesNotMatch(stage, /\.finger-base \{\s*clip-path/, "base layer needs no clip — its sprite is pre-erased");
  assert.match(acts, /SANTA_FINGER_BASE_SPRITES\[count\]/, "base layer uses the erased-arm sprite variant");
  assert.match(acts, /SANTA_FINGER_BAND_SPRITES\[count\]/, "band layer uses the cuff-inpainted sprite variant");
  const fingerSprites = read("content/finger-sprites.js");
  assert.match(fingerSprites, /const SANTA_FINGER_BASE_SPRITES = \{/, "erased base variants ship for the waving counts");
  assert.match(fingerSprites, /const SANTA_FINGER_BAND_SPRITES = \{/, "cuff-inpainted band variants ship for the waving counts");
  // Sleigh wave-arms use the same arc-seam construction.
  assert.match(stage, /\.rig-teamsleigh \.wave-arm \{\s*clip-path: polygon\(36\.3% 36\.0%/, "team arm seam is the pivot-centered arc");
  assert.match(stage, /\.rig-teamsleigh \.torso \{\s*clip-path: polygon\(0% 0%, 36% 0%, 36% 36%, 36\.1% 32\.7%/, "team torso clip is the arc complement");
  assert.match(stage, /\.rig-teamsleigh \.wave-band \{/, "team overlap band present");
  assert.match(stage, /\.rig-sleigh-wave \.wave-arm \{\s*clip-path: polygon\(18\.7% 33\.0%/, "lounge arm seam is the pivot-centered arc");
  assert.match(stage, /\.rig-sleigh-wave \.torso \{\s*clip-path: polygon\(0% 0%, 18\.3% 0%, 18\.3% 33%, 18\.6% 28\.5%/, "lounge torso clip is the arc complement");
  assert.match(stage, /\.rig-sleigh-wave \.wave-band \{/, "lounge overlap band present");
  assert.match(stage, /@keyframes fingerWave \{\s*from \{ transform: rotate\(-10deg\); \}\s*to\s+\{ transform: rotate\(10deg\); \}/, "casual +-10 degree hand wave, fingers stay readable");
  assert.match(stage, /\.finger-rig \.finger-arm\.waving \{ animation: fingerWave 1s ease-in-out infinite alternate; \}/, "wave pace ~1 Hz, smooth ease-in-out");
  assert.match(stage, /\.finger-rig \.finger-arm \{ z-index: 3; \}/, "arm layer renders in front of the base");
});

test("finger preview count: requested count clamps to 1..10, otherwise today's count or 10", () => {
  const ctx = settingsCtx();
  assert.equal(ctx.santaFingerPreviewCount(3, new Date(at(12, 9))), 3, "explicit count wins, even before the window");
  assert.equal(ctx.santaFingerPreviewCount(10, new Date(at(12, 24))), 10);
  assert.equal(ctx.santaFingerPreviewCount(1, new Date(at(12, 15))), 1);
  assert.equal(ctx.santaFingerPreviewCount(0, new Date(at(12, 18))), 7, "invalid request falls back to today's count");
  assert.equal(ctx.santaFingerPreviewCount(11, new Date(at(12, 9))), 10, "out of range falls back to 10 before the window");
  assert.equal(ctx.santaFingerPreviewCount(undefined, new Date(at(12, 20))), 5);
  assert.equal(ctx.santaFingerPreviewCount("nope", new Date(at(11, 20))), 10);
});

test("worker finger countdown: once per day Dec 15–24, behind review and delivery, ahead of the Jingle sign", async () => {
  const local = {};
  const session = {};
  const RealDate = Date;
  let fakeNow = at(12, 18);
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [fakeNow])); }
    static now() { return fakeNow; }
  }
  const ctx = {
    Date: FakeDate,
    importScripts: (p) => vm.runInContext(read(p), ctx),
    chrome: {
      action: { setBadgeText() {}, setBadgeBackgroundColor() {} },
      alarms: { clear() {}, create() {}, onAlarm: { addListener() {} } },
      storage: {
        sync: { get: (d, cb) => cb(d) },
        session: { async get(k) { return { [k]: session[k] }; }, async set(o) { Object.assign(session, o); } },
        local: {
          get(d, cb) {
            const out = { ...d };
            for (const k of Object.keys(d)) if (k in local) out[k] = structuredClone(local[k]);
            return cb ? cb(out) : Promise.resolve(out);
          },
          async set(o) { Object.assign(local, structuredClone(o)); },
          remove(k) { delete local[k]; },
        },
        onChanged: { addListener() {} },
      },
      runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener: (fn) => { ctx._onMsg = fn; } } },
      tabs: { get: async (id) => ({ id, active: true, windowId: 1 }) },
      windows: { get: async () => ({ focused: true, state: "normal" }) },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("background.js"), ctx);
  const tab = { tab: { active: true, windowId: 1 }, frameId: 0 };
  const send = (msg, sender = tab) => new Promise((res) => ctx._onMsg(msg, sender, res));
  const show = (extra = {}) => send({ type: "santa-may-show", gapMs: 0, advent: false, fingersOk: true, jingleOk: true, ...extra });

  // Dec 18: the delivery rides first; fingers wait for the next appearance.
  let r = await show({ advent: true });
  assert.equal(r.advent.day, 18, "the delivery rides first");
  assert.equal(r.fingers, 0, "fingers wait behind the delivery");
  assert.equal(local.santaFingers ?? null, null, "a blocked claim spends nothing");
  await send({ type: "santa-advent-delivered", day: 18, token: r.advent.token });
  // Next appearance: fingers (7) ride ahead of the Jingle sign.
  local.santaJingle = { after: 0, done: false };
  r = await show();
  assert.equal(r.fingers, 7, "Dec 18 shows seven fingers");
  assert.equal(r.jingle, false, "the Jingle sign waits behind the fingers");
  assert.deepEqual([local.santaFingers.year, local.santaFingers.day, local.santaFingers.count], [2026, 18, 7], "claiming stamps the day");
  r = await show();
  assert.equal(r.fingers, 0, "once per day");
  assert.equal(r.jingle, true, "with fingers spent, the Jingle sign rides");
  // A released claim (appearance lost before Santa leaned in) restores the day.
  fakeNow = at(12, 19);
  r = await show();
  assert.equal(r.fingers, 6, "Dec 19 shows six");
  assert.equal((await send({ type: "santa-fingers-release" })).ok, true);
  r = await show();
  assert.equal(r.fingers, 6, "released: the count still gets shown today");
  // Peek off (fingersOk false) spends nothing.
  fakeNow = at(12, 20);
  r = await show({ fingersOk: false });
  assert.equal(r.fingers, 0, "peek off: no countdown");
  r = await show();
  assert.equal(r.fingers, 5, "turned back on the same day: still shown");
  // The review ask wins the appearance; fingers wait.
  fakeNow = at(12, 21);
  local.santaReview = { after: 0, done: false };
  r = await show();
  assert.equal(r.review, true);
  assert.equal(r.fingers, 0, "fingers wait behind the review ask");
  r = await show();
  assert.equal(r.fingers, 4, "Dec 21 shows four on the next appearance");
  // Window edges: Dec 24 shows 1; Dec 14 and Dec 25 show nothing.
  fakeNow = at(12, 24);
  r = await show();
  assert.equal(r.fingers, 1, "Christmas Eve: one finger");
  session.santaLastShown = 0;
  fakeNow = at(12, 14);
  r = await show();
  assert.equal(r.fingers, 0, "Dec 14 is too early");
  fakeNow = at(12, 25);
  r = await show({ advent: true });
  assert.equal(r.fingers, 0, "Christmas Day: the wave, not fingers");
  assert.equal(r.advent.wave, true);
});

test("advent claim: Santa delivers each new day's present once; unopened ones never need a re-show; Christmas is one wave", () => {
  const ctx = settingsCtx();
  assert.equal(vm.runInContext("typeof SANTA_ADVENT_RESHOW_MS", ctx), "undefined", "the 20-minute re-show is gone");
  let r = ctx.santaAdventClaim(null, at(12, 4));
  assert.equal(r.day, 4);
  assert.equal(r.deliver, true, "first time today Santa delivers it");
  assert.ok(r.state.shown[4]);
  let again = ctx.santaAdventClaim(r.state, at(12, 4) + 1000);
  assert.equal(again.day, 0, "not again today");
  again = ctx.santaAdventClaim(r.state, at(12, 4, 22));
  assert.equal(again.day, 0, "still not hours later: the unopened present just stays under the tree");
  const opened = ctx.santaAdventOpen(r.state, at(12, 4, 11), 4);
  assert.equal(ctx.santaAdventClaim(opened.state, at(12, 4, 15)).day, 0, "opened today: nothing more");
  r = ctx.santaAdventClaim(opened.state, at(12, 5, 9));
  assert.equal(r.day, 5);
  assert.equal(r.deliver, true, "every new day's present is walked out by Santa");
  r = ctx.santaAdventClaim(r.state, at(12, 24, 9));
  assert.deepEqual([r.day, r.deliver], [24, true], "the star's present on Christmas Eve");
  // Christmas Day: no present, one wave.
  let x = ctx.santaAdventClaim(r.state, at(12, 25, 9));
  assert.deepEqual([x.day, x.deliver, x.wave], [25, false, true]);
  assert.equal(ctx.santaAdventClaim(x.state, at(12, 25, 15)).day, 0, "he waves once");
  assert.equal(ctx.santaAdventClaim(x.state, at(12, 26)).day, 0);
  // Last year's state never blocks this year.
  const old = { v: 1, year: 2025, opened: { 4: 1 }, hung: { 4: 0 }, shown: { 4: 1 } };
  assert.equal(ctx.santaAdventClaim(old, at(12, 4)).day, 4);
});

test("advent pile: unopened presents accumulate back to Dec 1 or the install day, today's once delivered", () => {
  const ctx = settingsCtx();
  const pile = (s, when, inst = 1) => [...ctx.santaAdventPile(s, new Date(when), inst)];
  // Missed Dec 1-3; today (Dec 4) not delivered yet.
  assert.deepEqual(pile(null, at(12, 4)), [1, 2, 3]);
  const r = ctx.santaAdventClaim(null, at(12, 4));
  assert.deepEqual(pile(r.state, at(12, 4)), [1, 2, 3, 4], "delivered today: it joins the pile");
  const o = ctx.santaAdventOpen(r.state, at(12, 4, 11), 2);
  assert.deepEqual(pile(o.state, at(12, 4, 11)), [1, 3, 4], "opening one takes only that one away");
  // A brand-new install catches up too: every missed present back to Dec 1.
  assert.deepEqual(pile(null, at(12, 4), at(12, 3, 18)), [1, 2, 3], "installed Dec 3: back to Dec 1");
  assert.deepEqual(pile(null, at(12, 4), at(12, 4, 8)), [1, 2, 3], "installed today: the missed days, today's once Santa brings it");
  assert.deepEqual(pile(null, at(12, 4), at(11, 20)), [1, 2, 3], "installed in November: back to Dec 1");
  assert.deepEqual(pile(null, at(12, 4), 0), [1, 2, 3], "no install stamp: back to Dec 1");
  assert.equal(ctx.santaAdventFirstDay(at(12, 10, 9, 2025), new Date(at(12, 4))), 1, "installed last year");
  // After Christmas Eve no new present joins, but unopened ones wait through Dec 31.
  const late = pile(null, at(12, 27), at(12, 22));
  assert.deepEqual(late, Array.from({ length: 24 }, (_, i) => i + 1));
  assert.deepEqual(pile(null, at(1, 2, 10, 2027)), Array.from({ length: 24 }, (_, i) => i + 1), "in the Jan 1–7 window every present still waits (dismantle week)");
  assert.deepEqual(pile(null, at(1, 8, 10, 2027)), [], "the pile is cleared after Jan 7");
});

test("advent open: each ornament in its own slot, the treetop only ever holds the Dec 24 star", () => {
  const ctx = settingsCtx();
  const STAR = vm.runInContext("SANTA_ADVENT_STAR_SLOT", ctx);
  assert.equal(STAR, 23);
  let s = null;
  const slots = [];
  for (const d of [1, 2, 3]) {
    const r = ctx.santaAdventOpen(s, at(12, 3), d);
    s = r.state;
    slots.push(r.slot);
  }
  assert.deepEqual(slots, [0, 1, 2]);
  assert.equal(ctx.santaAdventOpen(s, at(12, 3), 4), null, "tomorrow's present can't be opened today");
  assert.equal(ctx.santaAdventOpen(s, at(12, 3), 0), null);
  assert.equal(ctx.santaAdventOpen(s, at(12, 3), "x"), null);
  assert.equal(ctx.santaAdventOpen(s, at(12, 3), 25), null, "there is no Dec 25 present");
  assert.equal(ctx.santaAdventOpen(s, at(12, 3), 2).slot, 1, "opening twice keeps the same spot");
  let r = ctx.santaAdventOpen(s, at(12, 9), 7);
  assert.equal(r.slot, 3, "a missed day takes the next open spot");
  r = ctx.santaAdventOpen(r.state, at(12, 24), 24);
  assert.equal(r.slot, STAR, "the star goes on top");
  r = ctx.santaAdventOpen(r.state, at(12, 27), 5);
  assert.notEqual(r.slot, STAR, "an unopened present still opens after Christmas, never onto the treetop");
  assert.notEqual(ctx.santaAdventOpen(r.state, at(1, 2, 10, 2027), 6), null, "a missed present still opens in the dismantle week");
  assert.equal(ctx.santaAdventOpen(r.state, at(1, 8, 10, 2027), 6), null, "advent stops after Jan 7");
  // A stray ornament recorded on the treetop is moved off it; the star is moved onto it.
  const bad = ctx.santaAdventOpen({ v: 1, year: 2026, opened: {}, hung: { 9: STAR, 24: 4 } }, at(12, 24), 9);
  assert.notEqual(bad.slot, STAR);
  assert.equal(ctx.santaAdventOpen(bad.state, at(12, 24), 24).slot, STAR);
  // A full tree: 23 ordinary days land in 23 different ordinary slots, the star on top.
  let full = null;
  const seen = new Set();
  for (let d = 24; d >= 1; d--) { const x = ctx.santaAdventOpen(full, at(12, 24), d); full = x.state; if (d < 24) seen.add(x.slot); }
  assert.equal(seen.size, 23);
  assert.ok([...seen].every((n) => n >= 0 && n < STAR));
  assert.equal(full.hung[24], STAR);
  for (let d = 1; d <= 23; d++) assert.equal(ctx.santaAdventSlot(full.hung, d) === STAR, false);
});

test("worker hands out the advent present with an approved appearance, records opens, and never pairs it with the review ask", async () => {
  const local = {};
  const session = {};
  const RealDate = Date;
  let fakeNow = at(12, 4);
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [fakeNow])); }
    static now() { return fakeNow; }
  }
  const ctx = {
    Date: FakeDate,
    importScripts: (p) => vm.runInContext(read(p), ctx),
    chrome: {
      action: { setBadgeText() {}, setBadgeBackgroundColor() {} },
      alarms: { clear() {}, create() {}, onAlarm: { addListener() {} } },
      storage: {
        sync: { get: (d, cb) => cb(d) },
        session: { async get(k) { return { [k]: session[k] }; }, async set(o) { Object.assign(session, o); } },
        local: {
          get(d, cb) {
            const out = { ...d };
            for (const k of Object.keys(d)) if (k in local) out[k] = structuredClone(local[k]);
            return cb ? cb(out) : Promise.resolve(out);
          },
          async set(o) { Object.assign(local, structuredClone(o)); },
          remove(k) { delete local[k]; },
        },
        onChanged: { addListener() {} },
      },
      runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener: (fn) => { ctx._onMsg = fn; } } },
      tabs: { get: async (id) => ({ id, active: true, windowId: 1 }) },
      windows: { get: async () => ({ focused: true, state: "normal" }) },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("background.js"), ctx);
  const tab = { tab: { active: true, windowId: 1 }, frameId: 0 };
  const send = (msg, sender = tab) => new Promise((res) => ctx._onMsg(msg, sender, res));

  let r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.ok, true);
  assert.equal(r.advent.day, 4);
  assert.equal(r.advent.deliver, true);
  assert.equal(local.santaAdvent?.shown?.[4], undefined, "reservation does not consume the gift");
  const firstToken = r.advent.token;
  assert.equal((await send({type:"santa-advent-release",token:firstToken})).ok,true);
  r = await send({type:"santa-may-show",gapMs:0,advent:true});
  assert.equal(r.advent.day,4,"interruption leaves the same daily delivery eligible");
  assert.notEqual(r.advent.token,firstToken);
  assert.equal((await send({type:"santa-advent-delivered",day:4,token:firstToken})).ok,false,"old placement cannot consume a replacement job");
  assert.equal((await send({type:"santa-advent-delivered",day:4,token:r.advent.token})).ok,true);
  assert.equal(local.santaAdvent.shown[4],fakeNow,"placement commits the daily gift");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.advent, null, "delivered once");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false });
  assert.equal(r.advent, null);
  assert.equal((await send({ type: "santa-advent-open", day: 4 }, { frameId: 0 })).ok, false, "only page tabs");
  r = await send({ type: "santa-advent-open", day: 4 });
  assert.equal(r.ok, true);
  assert.equal(r.slot, 0);
  assert.deepEqual([...r.pos], [...ctx.santaAdventSlotPos(0)], "a fresh ornament starts on its slot's spot");
  assert.equal(local.santaAdvent.hung[4], 0);
  assert.ok(local.santaAdvent.opened[4]);
  assert.deepEqual(local.santaAdvent.unopened, [1, 2, 3], "the waiting presents are stamped with every write");
  // Dropping it on the tree stores where (snapped onto the visible cone), relative to the tree.
  r = await send({ type: "santa-advent-place", day: 4, x: 0.4, y: 0.5 });
  assert.equal(r.ok, true);
  assert.deepEqual([...r.pos], [0.4, 0.5]);
  assert.deepEqual([...local.santaAdvent.pos[4]], [0.4, 0.5]);
  r = await send({ type: "santa-advent-place", day: 4, x: 0.98, y: 0.5 });
  assert.ok(r.pos[0] < 0.8 && ctx.santaAdventOnCone(r.pos[0], r.pos[1], 0.05), "a drop off the visible cone snaps back onto it");
  assert.equal((await send({ type: "santa-advent-place", day: 3, x: 0.4, y: 0.5 })).ok, false, "an unopened day can't be placed");
  assert.equal((await send({ type: "santa-advent-place", day: 4, x: 0.4, y: 0.5 }, { frameId: 0 })).ok, false, "only page tabs");

  // The review ask wins an appearance; the present waits for the next one.
  fakeNow = at(12, 5);
  local.santaReview = { after: 0, done: false };
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.review, true);
  assert.equal(r.advent, null);
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.advent.day, 5);
  // The Jingle sign: December only, after its date, never with the review ask or a delivery,
  // and only when the tab says the magic sign is not out. Claimed once, then never again.
  fakeNow = at(12, 6);
  local.santaJingle = { after: 0, done: false };
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true, jingleOk: true });
  assert.equal(r.advent.day, 6, "the delivery rides first");
  assert.equal(r.jingle, false, "the Jingle sign waits behind the delivery");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false, jingleOk: false });
  assert.equal(r.jingle, false, "not while the magic sign is out");
  assert.equal(local.santaJingle.done, false, "a blocked claim spends nothing");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false, jingleOk: true });
  assert.equal(r.jingle, true, "the Jingle sign rides this appearance");
  assert.equal(local.santaJingle.done, true, "claiming marks it done");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false, jingleOk: true });
  assert.equal(r.jingle, false, "shown once, never again");
  local.santaJingle = { after: 0, done: false };
  session.santaLastShown = 0; // the clock steps back to November for this check
  fakeNow = at(11, 20);
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false, jingleOk: true });
  assert.equal(r.jingle, false, "December only");
  local.santaJingle = { after: at(12, 20), done: false };
  fakeNow = at(12, 10);
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false, jingleOk: true });
  assert.equal(r.jingle, false, "not before its date");
  // Gift drop-off (forced): bypasses the appearance gap and the review ask,
  // reserves like a scheduled delivery, and a delivered day can be
  // delivered again (the user may have been away for it).
  fakeNow = at(12, 7);
  session.santaLastShown = fakeNow; // the gap would block a normal appearance
  local.santaReview = { after: 0, done: false }; // the review ask is due too
  r = await send({ type: "santa-advent-force" });
  assert.equal(r.ok, true, "the user asked for the gift, not a random appearance");
  assert.equal(r.job.day, 7);
  assert.equal(local.santaAdvent?.shown?.[7], undefined, "forcing reserves; placement still commits");
  assert.equal(local.santaReview.done, false, "forcing does not spend the review ask");
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.status], [false, "busy"], "one delivery at a time");
  assert.equal((await send({ type: "santa-advent-delivered", day: 7, token: (await send({ type: "santa-advent-force" })).job?.token })).ok, false, "a busy reply carries no token to commit with");
  r = await send({ type: "santa-advent-release", token: session.santaDelivery.token });
  assert.equal(r.ok, true);
  r = await send({ type: "santa-advent-force" });
  assert.equal(r.ok, true, "an interrupted forced delivery can be forced again");
  assert.equal((await send({ type: "santa-advent-delivered", day: 7, token: r.job.token })).ok, true);
  assert.equal(local.santaAdvent.shown[7], fakeNow);
  // Replay from the pile (delivered, unopened): the gift is withdrawn and
  // Santa carries it out again; placement stamps it just-delivered.
  r = await send({ type: "santa-advent-force" });
  assert.equal(r.ok, true, "already dropped off: replayable, not disabled");
  assert.deepEqual([r.job.day, r.job.replay], [7, true]);
  assert.equal(local.santaAdvent.shown[7], undefined, "the pile gift is withdrawn at claim time");
  assert.ok(!local.santaAdvent.unopened.includes(7), "today leaves the pile until Santa sets it down again");
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.status], [false, "busy"], "one delivery at a time, replays included");
  assert.equal((await send({ type: "santa-advent-release", token: session.santaDelivery.token })).ok, true);
  assert.equal(local.santaAdvent.shown[7], undefined, "an interrupted replay leaves the day undelivered, not lost");
  r = await send({ type: "santa-advent-force" });
  assert.equal(r.ok, true, "and it can be forced again");
  assert.equal((await send({ type: "santa-advent-delivered", day: 7, token: r.job.token })).ok, true);
  assert.equal(local.santaAdvent.shown[7], fakeNow, "replay placement stamps just-delivered");
  assert.ok(local.santaAdvent.unopened.includes(7), "the fresh gift waits unopened");
  // Replay after opening + hanging: the ornament comes down, the day resets.
  r = await send({ type: "santa-advent-open", day: 7 });
  assert.equal(r.ok, true);
  assert.notEqual(local.santaAdvent.hung[7], undefined, "the ornament hangs on its slot");
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.job.day, r.job.replay], [true, 7, true]);
  assert.equal(local.santaAdvent.opened[7], undefined, "opened stamp cleared for the replay");
  assert.equal(local.santaAdvent.hung[7], undefined, "the ornament is taken down");
  assert.equal(local.santaAdvent.pos[7], undefined);
  assert.equal((await send({ type: "santa-advent-delivered", day: 7, token: r.job.token })).ok, true);
  assert.equal(local.santaAdvent.shown[7], fakeNow);
  assert.equal(local.santaAdvent.opened[7], undefined, "just-delivered: the user can open it again");
  assert.equal((await send({ type: "santa-advent-force" }, { frameId: 0 })).ok, false, "only page tabs");
  local.santaReview = { after: 0, done: true };

  // Christmas Eve replay: the placed star comes down, Santa re-delivers
  // day 24, and the star can be placed again.
  fakeNow = at(12, 24);
  local.santaAdvent = { v: 1, year: 2026, opened: { 24: fakeNow }, hung: { 24: 23 }, pos: { 24: [0.49, 0.08] }, shown: { 24: fakeNow }, waved: 0, signShown: 0, pile: {}, unopened: [] };
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.job.day, r.job.replay], [true, 24, true]);
  assert.equal(local.santaAdvent.hung[24], undefined, "the star is taken down");
  assert.equal(local.santaAdvent.opened[24], undefined);
  assert.equal((await send({ type: "santa-advent-delivered", day: 24, token: r.job.token })).ok, true);
  assert.equal(local.santaAdvent.shown[24], fakeNow);
  r = await send({ type: "santa-advent-open", day: 24 });
  assert.equal(r.slot, 23, "the star goes back on top when re-opened");

  // Christmas Day: Santa comes out once to wave, and the button forces that wave.
  fakeNow = at(12, 25);
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.job.day, r.job.wave], [true, 25, true]);
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.status], [false, "done"], "he waves once");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.advent, null);

  // January catch-up: the button replays the latest gift still waiting
  // unopened; once every gift is open there is nothing to carry.
  fakeNow = at(1, 3, 10, 2027);
  local.santaAdvent = { v: 1, year: 2026, opened: { 1: 1, 2: 1, 3: 1 }, hung: { 1: 0, 2: 1, 3: 2 }, pos: {}, shown: {}, waved: 1, signShown: 0, pile: {}, unopened: [] };
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.job.day, r.job.replay], [true, 24, true], "the latest waiting gift replays first");
  assert.equal((await send({ type: "santa-advent-delivered", day: 24, token: r.job.token })).ok, true);
  assert.equal(local.santaAdvent.shown[24], fakeNow, "January replay placement commits");
  assert.equal(local.santaAdvent.opened[24], undefined, "still unopened, ready to open");
  const allOpened = {};
  for (let d = 1; d <= 24; d++) allOpened[d] = 1;
  local.santaAdvent = { v: 1, year: 2026, opened: allOpened, hung: {}, pos: {}, shown: {}, waved: 1, signShown: 0, pile: {}, unopened: [] };
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.status], [false, "allopened"], "every gift open: nothing to carry");
  local.santaAdvent.closed = fakeNow;
  r = await send({ type: "santa-advent-force" });
  assert.deepEqual([r.ok, r.status], [false, "closed"], "a dismantled season stays closed");
});

test("gift replay helpers: replay day picks today in December, the latest waiting gift after Christmas", () => {
  const ctx = settingsCtx();
  const state = (over = {}) => ({ v: 1, year: 2026, opened: {}, hung: {}, pos: {}, shown: {}, waved: 0, signShown: 0, ...over });
  assert.equal(ctx.santaAdventReplayDay(state(), new Date(at(12, 9))), 9, "December: today");
  assert.equal(ctx.santaAdventReplayDay(state({ shown: { 9: 1 } }), new Date(at(12, 9))), 9, "delivered today still replays today");
  assert.equal(ctx.santaAdventReplayDay(state({ opened: { 9: 1 }, hung: { 9: 0 } }), new Date(at(12, 9))), 9, "opened and hung still replays today");
  assert.equal(ctx.santaAdventReplayDay(state(), new Date(at(12, 25))), 0, "Christmas Day is the wave");
  assert.equal(ctx.santaAdventReplayDay(state({ opened: { 24: 1 } }), new Date(at(12, 27))), 23, "after Christmas: latest unopened");
  assert.equal(ctx.santaAdventReplayDay(state({ opened: { 1: 1 } }), new Date(at(1, 3, 10, 2027))), 24, "January: Dec 24 first");
  const allOpened = {};
  for (let d = 1; d <= 24; d++) allOpened[d] = 1;
  assert.equal(ctx.santaAdventReplayDay(state({ opened: allOpened }), new Date(at(1, 3, 10, 2027))), 0, "all open: nothing to replay");
  assert.equal(ctx.santaAdventReplayDay(state({ closed: 5 }), new Date(at(12, 9))), 0, "closed season replays nothing");
  assert.equal(ctx.santaAdventReplayDay(state(), new Date(at(11, 20))), 0, "out of season");

  // Reset withdraws the day (gift, ornament, star) but keeps its pile spot.
  const hung = state({ shown: { 24: 5 }, opened: { 24: 6 }, hung: { 24: 23 }, pos: { 24: [0.49, 0.08] }, pile: { 9: { h: 3 } } });
  const reset = ctx.santaAdventReplayReset(hung, at(12, 24), 24);
  assert.equal(reset.shown[24], undefined);
  assert.equal(reset.opened[24], undefined);
  assert.equal(reset.hung[24], undefined, "the star comes down");
  assert.equal(reset.pos[24], undefined);
  assert.equal(reset.pile[9].h, 3, "other presents keep their spots");
  assert.equal(ctx.santaAdventReplayReset(hung, at(12, 24), 25), null, "bad day");
  assert.equal(ctx.santaAdventReplayReset(state({ closed: 5 }), at(12, 9), 9), null, "closed season");

  // Commit stamps just-delivered and refuses an opened day.
  const committed = ctx.santaAdventReplayCommit(reset, at(12, 24), 24);
  assert.equal(committed.shown[24], at(12, 24));
  assert.equal(ctx.santaAdventReplayCommit(state({ opened: { 9: 1 } }), at(12, 9), 9), null, "an opened day cannot commit as delivered");
});

test("worker stamps santaInstalledAt once: now on a fresh install, 'before this season' for an older install", () => {
  for (const [reason, want] of [["install", "now"], ["update", 1]]) {
    const local = {};
    let installed;
    const fakeNow = at(12, 3, 18);
    const ctx = {
      Date: class extends Date { static now() { return fakeNow; } },
      importScripts: (p) => vm.runInContext(read(p), ctx),
      chrome: {
        action: { setBadgeText() {}, setBadgeBackgroundColor() {} },
        alarms: { clear() {}, create() {}, onAlarm: { addListener() {} } },
        storage: {
          sync: { get: (d, cb) => cb(d) },
          local: { get(d, cb) { const out = { ...d }; for (const k of Object.keys(d)) if (k in local) out[k] = local[k]; return cb ? cb(out) : Promise.resolve(out); }, set(o) { Object.assign(local, o); return Promise.resolve(); }, remove() {} },
          onChanged: { addListener() {} },
        },
        runtime: { onInstalled: { addListener: (fn) => { installed = fn; } }, onStartup: { addListener() {} }, onMessage: { addListener() {} } },
      },
    };
    vm.createContext(ctx);
    vm.runInContext(read("background.js"), ctx);
    installed({ reason });
    assert.equal(local.santaInstalledAt, want === "now" ? fakeNow : want, reason);
    local.santaInstalledAt = 42;
    installed({ reason: "update" });
    assert.equal(local.santaInstalledAt, 42, "never overwritten");
  }
});

test("every advent day has an ornament the content script can draw, and a two-line joke; one star, on top only", () => {
  const ctx = vm.createContext({ AbortController, chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(read("content/advent.js"), ctx);
  const items = vm.runInContext("ADVENT_ITEMS", ctx);
  const slots = vm.runInContext("ADVENT_SLOTS", ctx);
  const names = vm.runInContext("ADVENT_NAMES", ctx);
  assert.equal(slots.length, vm.runInContext("SANTA_ADVENT_SLOTS", ctx) + 1, "23 ornament slots + the treetop");
  assert.equal(items[25], undefined, "no Dec 25 present");
  const kinds = new Set();
  for (let d = 1; d <= 24; d++) {
    const it = items[d];
    assert.ok(it, `day ${d}`);
    assert.ok(names[d], `name for day ${d}`);
    assert.equal(it.joke.length, 2);
    assert.ok(it.joke.every((t) => typeof t === "string" && t.length > 4));
    const svg = vm.runInContext(`adventOrnament(${d}, "t")`, ctx);
    assert.match(svg, /<(path|circle|ellipse|rect)/);
    kinds.add(JSON.stringify(it.ornament));
    if (d < 24) {
      assert.notEqual(it.ornament.kind, "star", `day ${d} is not a star`);
      assert.notEqual(it.ornament.deco, "stars", `day ${d} has no star print`);
    }
  }
  assert.equal(kinds.size, 24, "24 distinct ornaments");
  assert.equal(items[24].ornament.kind, "star", "Dec 24 is the star");
  assert.equal(Object.values(items).filter((i) => i.ornament.kind === "star").length, 1, "the one and only star");
  assert.equal(vm.runInContext("ADVENT_ORNAMENTS.topper", ctx), undefined, "the old Dec 25 topper is gone");
  // Ornament slots never overlap: each ~25px ornament has its own room on the cone.
  const s = vm.runInContext("ADVENT_ORN_SCALE", ctx);
  const box = ([x, y]) => [x - 11 * s, y - 2.7 * s, x + 11 * s, y + 31 * s];
  for (let i = 0; i < 23; i++) for (let j = i + 1; j < 23; j++) {
    const [a, b] = [box(slots[i]), box(slots[j])];
    assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `slots ${i} and ${j} overlap`);
  }
  // The treetop is above every ornament slot.
  assert.ok(slots.slice(0, 23).every(([, y]) => y > slots[23][1] + 30));
  // The lights: bulbs, none under an ornament slot.
  const lights = vm.runInContext("ADVENT_LIGHTS", ctx);
  assert.ok(lights.bulbs.length > 20);
  for (const b of lights.bulbs) for (let i = 0; i < 23; i++) {
    const [x, y] = slots[i];
    assert.ok(Math.hypot(b.x - x, b.y - (y + 12.5 * s)) > 14 * s, `bulb under the ornament in slot ${i}`);
  }
  assert.equal(typeof ctx.ACTS.advent, "function");
  // No tags: each present carries its day's number in gold foil on its wrap, at least 14px tall,
  // and the countdown lives in the popup header.
  const front = vm.runInContext(`adventPresentSVG(4).svg`, ctx);
  assert.match(front, /class="numeral"/);
  assert.doesNotMatch(front, /<text|Dec 4|days/, "no tag, no countdown on the present");
  assert.equal(ctx.santaCountdownText(new Date(2026, 11, 4)), "21 days until Christmas");
  assert.equal(ctx.santaCountdownText(new Date(2026, 11, 24)), "Christmas Eve!");
  assert.equal(ctx.santaCountdownText(new Date(2026, 11, 25)), "Merry Christmas!");
  // The star: the new ornate topper (8-point over 4-point, a jewel, a halo, rays, glints).
  const star = vm.runInContext(`adventOrnament(24, "t")`, ctx);
  for (const part of ["adv-glow", "adv-rays", "adv-glint", "tjw"]) assert.ok(star.includes(part), `star has ${part}`);
});

test("advent presents: 24 distinct spaces, today in front, stable occupied spaces and closest empty delivery", () => {
  const ctx = vm.createContext({ AbortController, chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(read("content/advent.js"), ctx);
  const layout = (days, today, prior = {}, span = 200, unit = 1) => JSON.parse(JSON.stringify(vm.runInContext(`adventPileLayout(${JSON.stringify(days)},${today},${span},${JSON.stringify(prior)},${unit})`,ctx)));
  const days = Array.from({length:24},(_,i)=>i+1);
  const position = it => [it.cx,it.y,it.home];
  for (const [span,unit] of [[320,1.4],[200,1],[320,.6],[145,.8]]) {
    const full = layout(days,24,{},span,unit);
    assert.equal(full.items.length,24);
    assert.equal(full.hidden,0,"no gifts wait out of sight");
    assert.ok(full.items.every(it=>it.y===0),"all gifts stand on the ground, never on another gift");
    assert.ok(full.items.every(it=>it.s*unit<=.93*1.44),"gift artwork retains both requested 20% size increases even with a tall tree");
    assert.equal(new Set(full.items.map(it=>it.home)).size,24);
    assert.equal(new Set(full.items.map(it=>`${it.cx},${it.y}`)).size,24);
    const today = full.items.find(it=>it.day===24);
    assert.ok(full.items.every(it=>it.day===24 || it.z<today.z),"today is in front of every other gift");
    for(const gone of days) {
      const rest=layout(days.filter(d=>d!==gone),24,full.spots,span,unit);
      assert.equal(rest.items.length,23);
      for(const it of rest.items) assert.deepEqual(position(it),position(full.items.find(old=>old.day===it.day)),"opening never moves or reveals another gift");
    }
  }
  // A newly delivered gift reuses the closest vacated space without moving incumbents.
  const original=layout([1,2,3,4],4);
  const opened=layout([1,2,3],4,original.spots);
  const arrived=layout([1,2,3,5],5,opened.spots);
  assert.deepEqual(arrived.spots[5],original.spots[4],"reuse the empty front space");
  for(const it of opened.items) assert.deepEqual(position(it),position(arrived.items.find(n=>n.day===it.day)));
  const rollover=layout([1,2,3,4,5],5,original.spots);
  for(const it of original.items) assert.deepEqual(position(it),position(rollover.items.find(n=>n.day===it.day)),"rollover preserves occupied spaces");
  assert.deepEqual(layout([1,2,3,4],4),original,"layout is deterministic");
  assert.equal(vm.runInContext("ADVENT_PILE_SPOTS.length",ctx),24);
});

test("advent gifts retain varied shapes, readable numerals and saved spaces", () => {
  const ctx = vm.createContext({ AbortController, chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
  vm.runInContext(read("settings.js"),ctx);
  vm.runInContext(read("content/advent.js"),ctx);
  const shapes=new Set(),wraps=new Set();
  for(let day=1;day<=24;day++) {
    const look=vm.runInContext(`adventLook(${day})`,ctx);
    shapes.add(look.shape);wraps.add(look.wrap);
    assert.ok(Math.abs(look.tilt)<=10 && Math.abs(look.tilt)>=2);
    for(const f of [.8,.9,1.4]) {
      const {box,panel,height}=vm.runInContext(`adventPresentSVG(${day},{f:${f}})`,ctx).numeral;
      assert.ok(height>=14);
      assert.ok(box.x>=panel.x-.5 && box.x+box.w<=panel.x+panel.w+.5 && box.y>=panel.y-.5 && box.y+box.h<=panel.y+panel.h+.5,`day ${day}: numeral fits`);
    }
  }
  assert.deepEqual([...shapes].sort(),["box","cube","flat","hatbox","tall"]);
  assert.equal(wraps.size,3);
  const spots=JSON.parse(JSON.stringify(vm.runInContext("adventPileLayout(Array.from({length:24},(_,i)=>i+1),24).spots",ctx)));
  const saved=ctx.santaAdventSavePile({v:1,year:2026,opened:{5:1},shown:{24:1}},spots,at(12,24,12),0);
  assert.equal(Object.keys(saved.pile).length,23);
  assert.equal(saved.pile[5],undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.santaAdventState(saved,new Date(at(12,24,13))).pile)),JSON.parse(JSON.stringify(saved.pile)));
  const messy=ctx.santaAdventPileSpotsClean({1:{h:1},2:{h:1},3:{h:9},4:{on:2},5:{c:1},6:{c:1},7:{h:24},99:{h:0}});
  assert.deepEqual(JSON.parse(JSON.stringify(messy)),{1:{h:1},3:{h:9},5:{c:1}});
});

test("advent snapping: drops on the visible cone stay put, anything else snaps to the nearest point on it", () => {
  const ctx = settingsCtx();
  const W = 281, H = 420;
  const cone = vm.runInContext("SANTA_ADVENT_CONE", ctx).map((p) => [...p]);
  const edgeX = vm.runInContext("SANTA_ADVENT_EDGE_X", ctx);
  assert.equal(edgeX, 268.84, "the screen's right edge leaves the widest boughs almost wholly on screen (3% past the edge)");
  assert.ok(cone.every(([x]) => x <= edgeX - 14), "the whole cone (and a whole ornament on it) is on screen");
  const snap = (x, y) => [...ctx.santaAdventSnap(x / W, y / H)].map((v, i) => +(v * [W, H][i]).toFixed(1));
  // Inside: unchanged.
  assert.deepEqual(snap(138, 200), [138, 200]);
  assert.deepEqual(snap(60, 320), [60, 320]);
  // Below the cone: straight up to its base.
  assert.deepEqual(snap(120, 400), [120, 330]);
  // Off the right: onto the right edge, nearest point (perpendicular foot).
  const [A, B, C] = cone;
  const r = snap(270, 280);
  const onAC = Math.abs((C[0] - A[0]) * (r[1] - A[1]) - (C[1] - A[1]) * (r[0] - A[0])) / Math.hypot(C[0] - A[0], C[1] - A[1]);
  assert.ok(onAC < 0.3, "lands on the right edge");
  const rd = Math.hypot(r[0] - 270, r[1] - 280);
  for (let t = 0; t <= 1; t += 0.01) {
    const q = [A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t];
    assert.ok(Math.hypot(q[0] - 270, q[1] - 280) >= rd - 0.3, "nearest point");
  }
  // Off the left: onto the left edge, nearest point (perpendicular foot).
  const l = snap(10, 150);
  const onAB = Math.abs((B[0] - A[0]) * (l[1] - A[1]) - (B[1] - A[1]) * (l[0] - A[0])) / Math.hypot(B[0] - A[0], B[1] - A[1]);
  assert.ok(onAB < 0.3, "lands on the left edge");
  const d = Math.hypot(l[0] - 10, l[1] - 150);
  for (let t = 0; t <= 1; t += 0.01) {
    const q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
    assert.ok(Math.hypot(q[0] - 10, q[1] - 150) >= d - 0.3, "nearest point");
  }
  // Above the tip: onto the apex.
  assert.deepEqual(snap(138, 0), [138, 34]);
  // Every snapped point is on the cone; snapping twice changes nothing.
  for (let i = 0; i < 400; i++) {
    const x = (i * 37) % 320 - 20, y = (i * 53) % 460 - 20;
    const p = ctx.santaAdventSnap(x / W, y / H);
    assert.ok(ctx.santaAdventOnCone(p[0], p[1], 0.05), `${x},${y} -> ${p}`);
    assert.deepEqual([...ctx.santaAdventSnap(p[0], p[1])], [...p]);
  }
  assert.equal(ctx.santaAdventSnap("x", 1), null);
  // Default spots are all on the cone, all different, none on the treetop.
  const seen = new Set();
  for (let sl = 0; sl < 23; sl++) {
    const p = ctx.santaAdventSlotPos(sl);
    assert.ok(ctx.santaAdventOnCone(p[0], p[1]), `slot ${sl}`);
    seen.add(p.join());
  }
  assert.equal(seen.size, 23);
});

test("advent positions: placed ornaments are stored relative to the tree and restored exactly; the star is locked on top", () => {
  const ctx = settingsCtx();
  const STAR_POS = [...vm.runInContext("SANTA_ADVENT_STAR_POS", ctx)];
  let s = null;
  for (const d of [1, 2, 3, 24]) s = ctx.santaAdventOpen(s, at(12, 24), d).state;
  // Opened: each ornament has a default spot until the user puts it somewhere.
  assert.deepEqual([...ctx.santaAdventPos(s, 2)], [...ctx.santaAdventSlotPos(1)]);
  assert.deepEqual([...ctx.santaAdventPos(s, 24)], STAR_POS, "the star starts (and stays) on the treetop");
  // Placing and moving.
  let r = ctx.santaAdventPlace(s, at(12, 24), 1, 0.45, 0.6);
  assert.deepEqual([...r.pos], [0.45, 0.6]);
  r = ctx.santaAdventPlace(r.state, at(12, 24, 12), 2, 0.3, 0.7);
  r = ctx.santaAdventPlace(r.state, at(12, 24, 13), 1, 0.55, 0.4); // moved again later
  assert.deepEqual([...ctx.santaAdventPos(r.state, 1)], [0.55, 0.4]);
  // The star: any drop lands on the treetop, and it never moves again.
  for (const [x, y] of [[0.1, 0.9], [0.5, 0.5], [2, -1]]) {
    const st = ctx.santaAdventPlace(r.state, at(12, 24), 24, x, y);
    assert.equal(st.locked, true);
    assert.deepEqual([...st.pos], STAR_POS);
    assert.deepEqual([...st.state.pos[24]], STAR_POS);
  }
  assert.equal(ctx.santaAdventPlace(r.state, at(12, 24), 5, 0.5, 0.5), null, "unopened days can't be placed");
  assert.equal(ctx.santaAdventPlace(r.state, at(12, 24), 1, "a", 0.5), null);
  // Restore: a save/load round trip (JSON, like chrome.storage) gives back exactly the same spots,
  // whatever the tree's size on screen (positions are fractions of the tree's box).
  const saved = JSON.parse(JSON.stringify(r.state));
  const back = ctx.santaAdventState(saved, new Date(at(12, 26)));
  for (const d of [1, 2, 3, 24]) assert.deepEqual([...ctx.santaAdventPos(back, d)], [...ctx.santaAdventPos(r.state, d)], `Dec ${d}`);
  assert.deepEqual(Object.keys(back.opened).map(Number).sort((a, b) => a - b), [1, 2, 3, 24]);
  // Opening again (another tab) keeps the placed spot.
  assert.deepEqual([...ctx.santaAdventOpen(back, at(12, 26), 1).pos], [0.55, 0.4]);
  // A spot stored off the cone (an older build, a hand edit) is drawn snapped onto it.
  const odd = ctx.santaAdventState({ v: 1, year: 2026, opened: { 1: 1 }, hung: { 1: 0 }, pos: { 1: [0.99, 0.5] } }, new Date(at(12, 5)));
  assert.ok(ctx.santaAdventOnCone(...ctx.santaAdventPos(odd, 1)));
  // An ornament from before positions existed sits on its slot's spot.
  const legacy = ctx.santaAdventState({ v: 1, year: 2026, opened: { 1: 1 }, hung: { 1: 5 } }, new Date(at(12, 5)));
  assert.deepEqual([...ctx.santaAdventPos(legacy, 1)], [...ctx.santaAdventSlotPos(5)]);
});

test("advent tree is its own element in front of everything, never the decor tree, and the presents stay on screen", () => {
  const stage = read("content/stage.js"), decor = read("content/decor.js"), advent = read("content/advent.js");
  assert.doesNotMatch(decor, /adventWrap|advent-tree/, "the decor right tree is no longer the advent tree");
  assert.match(decor, /trees = \[createTree\("l"\), createTree\("r"\)\]/, "both decor trees always draw with Trees on");
  const z = (sel) => Number(new RegExp(`${sel.replace(/[.]/g, "\\.")} \\{[^}]*z-index: (\\d+)`).exec(stage)?.[1]);
  const tree = z(".advent-tree");
  for (const other of [".actor", ".decor", "canvas.snow", ".elfbox", ".glitter", ".cane-actor", ".note"]) {
    assert.ok(tree > z(other), `advent tree (${tree}) in front of ${other} (${z(other)})`);
  }
  // Speech bubbles are the one exception: Santa's words stay readable in
  // front of the tree (the delivery bubble used to hide behind it).
  assert.ok(z(".speech") > tree, `speech (${z(".speech")}) in front of advent tree (${tree})`);
  assert.match(stage, /\.advent-tree \{[^}]*pointer-events: none/, "the tree never catches a click");
  assert.match(stage, /\.advent-tree\.faded \{ opacity: \.16/, "hover fade matches the decor trees");
  assert.doesNotMatch(advent, /setTimeout\(finish, 30000\)/, "no auto-hang");
  // Presents: laid out over the on-screen part of the tree only.
  const ctx = vm.createContext({ AbortController, chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(read("content/advent.js"), ctx);
  for (let n = 1; n <= 8; n++) {
    const L = JSON.parse(JSON.stringify(vm.runInContext(`adventPileLayout(${JSON.stringify(Array.from({ length: n }, (_, i) => i + 1))}, ${n}, 145)`, ctx)));
    for (const it of L.items) {
      const hw = (it.look.w / 2 + 2) * it.s;
      assert.ok(it.cx - hw >= 0 && it.cx + hw <= 145, `Dec ${it.day} inside the on-screen span (${it.cx})`);
    }
  }
  // The smallest presents (a tiny window) still carry a numeral of at least 14px inside its panel.
  const minF = vm.runInContext("ADVENT_PRESENT_MIN_F", ctx);
  for (let d = 1; d <= 24; d++) {
    const { box, panel, height } = vm.runInContext(`adventPresentSVG(${d}, { f: ${minF} })`, ctx).numeral;
    assert.ok(height >= 14);
    assert.ok(box.x >= panel.x - 0.5 && box.x + box.w <= panel.x + panel.w + 0.5 && box.y >= panel.y - 0.5 && box.y + box.h <= panel.y + panel.h + 0.5,
      `Dec ${d} numeral fits at f=${minF}: ${JSON.stringify({ box, panel })}`);
  }
});

test("v5 backlog: a new install mid-December gets every missed present back to Dec 1, stacked under the tree", () => {
  const ctx = settingsCtx();
  const inst = at(12, 15, 9);
  const days = (s, when) => [...ctx.santaAdventPile(s, new Date(when), inst)];
  const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
  assert.deepEqual(days(null, at(12, 15, 9, 2026)), upTo(14), "installed Dec 15: Dec 1-14 waiting, today's once Santa brings it");
  const r = ctx.santaAdventClaim(null, at(12, 15, 10));
  assert.deepEqual(days(r.state, at(12, 15, 10)), upTo(15));
  assert.equal(ctx.santaAdventFirstDay(inst, new Date(at(12, 15))), 1);
  assert.equal(ctx.santaAdventFirstDay(at(12, 2, 9, 2027), new Date(at(12, 15))), 99, "a stamp from a later year (bad clock): nothing");
  // Every waiting gift is drawn; opening one only removes that gift.
  const load = () => {
    const c = vm.createContext({ AbortController, chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
    vm.runInContext(read("settings.js"), c);
    vm.runInContext(read("content/advent.js"), c);
    return c;
  };
  const c = load();
  const shown = (list, today) => JSON.parse(JSON.stringify(vm.runInContext(`adventPileLayout(${JSON.stringify(list)}, ${today})`, c))).items.map((it) => it.day).sort((a, b) => a - b);
  assert.deepEqual(shown(upTo(15), 15), upTo(15));
  assert.deepEqual(shown(upTo(15).filter((d) => d !== 13), 15), upTo(15).filter(d=>d!==13), "opening does not reveal a hidden gift");
  assert.equal(JSON.parse(JSON.stringify(vm.runInContext(`adventPileLayout(${JSON.stringify(upTo(15))}, 15)`, c))).hidden, 0);
});

test("v5 jokes: only the current day's present shows the joke card; older (missed) boxes skip it", () => {
  const ctx = settingsCtx();
  assert.equal(ctx.santaAdventShowsJoke(15, new Date(at(12, 15))), true, "today's present: the joke");
  assert.equal(ctx.santaAdventShowsJoke(14, new Date(at(12, 15))), false, "yesterday's: straight to the ornament");
  assert.equal(ctx.santaAdventShowsJoke(1, at(12, 15)), false);
  assert.equal(ctx.santaAdventShowsJoke(24, new Date(at(12, 24))), true, "the star on Christmas Eve keeps its joke");
  assert.equal(ctx.santaAdventShowsJoke(24, new Date(at(12, 27))), false, "after Christmas every box is an older one");
  const advent = read("content/advent.js");
  assert.match(advent, /const older = !santaAdventShowsJoke\(day, now\(\)\)/, "openPresent asks the rule");
  assert.match(advent, /joke: !older/, "the reveal gets no card for an older box");
  assert.match(advent, /carryAway\(p, ctl\.signal, older\)/, "and a quick elf");
  assert.match(advent, /const speed = quick \? 220 : 110/, "the quick elf hurries about twice as fast, both at a stroll");
  assert.match(advent, /Math\.abs\(d\) \/ 150/, "the sign elf drags slowly too");
  assert.match(advent, /ADVENT_TREE_SHARE = 0\.5/, "the tree stands half the window tall");
  assert.match(advent, /ADVENT_TREE_MIN = 220/, "with a 220px floor for short windows");
  assert.match(advent, /advent-bank/, "the tree is planted in a snow bank");
  assert.match(read("content/stage.js"), /\.advent-bank \{[^}]*width: 152%/, "the bank is wider than the tree");
});

test("v5 sign: the magic sign is a one-time offer, out only with more than 5 unopened presents and only before its first display", () => {
  const ctx = settingsCtx();
  for (const [n, want] of [[0, false], [1, false], [5, false], [6, true], [14, true], [24, true]]) {
    assert.equal(ctx.santaAdventSignWanted(n), want, `${n} unopened, never shown`);
    assert.equal(ctx.santaAdventSignWanted(n, 0), want, `${n} unopened, signShown 0`);
    assert.equal(ctx.santaAdventSignWanted(n, at(12, 10, 12)), false, `${n} unopened, already shown once`);
  }
  // The stamp: first display sticks, a second keeps the first time, and it survives sanitize.
  const s1 = ctx.santaAdventSignStamp(null, at(12, 10, 12));
  assert.equal(s1.signShown, at(12, 10, 12));
  const s2 = ctx.santaAdventSignStamp(s1, at(12, 12, 12));
  assert.equal(s2.signShown, at(12, 10, 12), "second stamp keeps the first");
  assert.equal(ctx.santaAdventState(s2, new Date(at(12, 20, 12))).signShown, at(12, 10, 12), "sanitize keeps the stamp");
  assert.equal(ctx.santaAdventSignStamp(null, at(1, 8, 12, 2027)), null, "no stamp after the season closes");
  const adventSrc = read("content/advent.js");
  assert.match(adventSrc, /santa-advent-sign-shown/, "the content script reports the first display");
  assert.equal(vm.runInContext("SANTA_ADVENT_SHOWN_MAX", ctx), 24, "all 24 gifts can be visible");
  const stage = read("content/stage.js"), advent = read("content/advent.js");
  assert.match(stage, /\.advent-sign \{[^}]*pointer-events: none/, "the sign itself never blocks a click");
  assert.match(stage, /\.advent-sign \.as-btn \{[^}]*pointer-events: auto/, "only its button does");
  assert.match(advent, /Push to magically open all gifts/);
  assert.match(advent, /minLeft - 24/, "the sign is never wider than the room left of the pile");
  // The one-time Jingle Jinx sign: Santa-only cross-promo, worker-claimed, December only.
  const acts = read("content/acts.js");
  assert.match(acts, /jingle: actJingle/, "the Jingle sign is a registered act");
  // One walking gait everywhere: planted stance, lifted swing, beat matched to ground speed.
  assert.match(read("content/stage.js"), /@keyframes elfStride \{[\s\S]*?translateY\(-5%\)/);
  assert.match(read("content/stage.js"), /@keyframes elfBob/);
  assert.match(read("content/ledges.js"), /function beatFor\(speed, hgt, who\)/);
  assert.match(advent, /Ledges\.beatFor\(speed, hgt, borrowed\.who\)/);
  assert.match(advent, /Ledges\.beatFor\(150, hgt, borrowed\.who\)/);
  // The carried box rests on the elf's hands, arms raising onto it during the lift.
  assert.match(advent, /y: -\(hgt \* 0\.74\)/);
  assert.match(advent, /sprite\.nearArm\.animate/);
  assert.match(acts, /My elf friend Jingle Jinx/, "the sign names the sister extension");
  assert.match(acts, /window\.open\(SANTA_JINGLE_URL/, "the button opens the Jingle store page");
  assert.match(read("settings.js"), /SANTA_JINGLE_URL = "https:\/\/chromewebstore\.google\.com\/detail\/leebbhclncnnphdampckcfmhpkhdekkp"/, "the Jingle store URL is the live item");
  assert.match(read("content/main.js"), /jingleNext \? "jingle"/, "the sign rides an approved appearance behind review and advent");
  assert.match(read("content/main.js"), /magicSignOut/, "the sign never shares the screen with the magic sign");
  assert.match(advent, /const ADVENT_PILE_MAX = SANTA_ADVENT_SHOWN_MAX/);
  assert.doesNotMatch(advent, /new Audio|fetch\(|XMLHttpRequest/, "no sounds, no network");
});

test("v5 open all: every waiting present is opened, each ornament at its default spot, the star locked on top", () => {
  const ctx = settingsCtx();
  const STAR = vm.runInContext("SANTA_ADVENT_STAR_SLOT", ctx);
  // Dec 24, a new install from Dec 15 that opened Dec 3 and moved it; today's (the star) delivered.
  let s = ctx.santaAdventOpen(null, at(12, 15), 3).state;
  s = ctx.santaAdventPlace(s, at(12, 15), 3, 0.5, 0.5).state;
  const moved = [...s.pos[3]];
  s = ctx.santaAdventClaim(s, at(12, 24, 9)).state;
  const res = ctx.santaAdventOpenAll(s, at(12, 24, 10), at(12, 15, 9));
  const all = Array.from({ length: 24 }, (_, i) => i + 1);
  assert.deepEqual([...res.days], all.filter((d) => d !== 3), "every unopened present, oldest first, the star last");
  assert.equal(res.days[res.days.length - 1], 24);
  for (const d of all) assert.ok(res.state.opened[d], `Dec ${d} opened`);
  assert.deepEqual([...ctx.santaAdventPile(res.state, new Date(at(12, 24, 10)), at(12, 15, 9))], [], "nothing left under the tree");
  assert.equal(res.state.hung[24], STAR, "the star on the treetop slot");
  assert.deepEqual([...res.pos[24]], [...vm.runInContext("SANTA_ADVENT_STAR_POS", ctx)]);
  const slots = all.filter((d) => d !== 24).map((d) => res.state.hung[d]);
  assert.equal(new Set(slots).size, 23, "23 ornaments in 23 different slots");
  assert.ok(slots.every((n) => n >= 0 && n < STAR));
  for (const d of all.filter((x) => x !== 3 && x !== 24)) assert.deepEqual([...res.pos[d]], [...ctx.santaAdventSlotPos(res.state.hung[d])], `Dec ${d} at its default spot`);
  assert.deepEqual([...res.state.pos[3]], moved, "an ornament already on the tree keeps where the user put it");
  // Afterwards the ornaments move as usual; the star stays locked.
  const mv = ctx.santaAdventPlace(res.state, at(12, 24, 11), 7, 0.45, 0.6);
  assert.deepEqual([...mv.state.pos[7]], [...ctx.santaAdventSnap(0.45, 0.6)]);
  const st = ctx.santaAdventPlace(mv.state, at(12, 24, 11), 24, 0.2, 0.9);
  assert.equal(st.locked, true);
  assert.deepEqual([...st.pos], [...vm.runInContext("SANTA_ADVENT_STAR_POS", ctx)]);
  // Mid-month: today's not delivered yet, so only the missed days open.
  const mid = ctx.santaAdventOpenAll(null, at(12, 15, 10), at(12, 15, 9));
  assert.deepEqual([...mid.days], Array.from({ length: 14 }, (_, i) => i + 1));
  assert.equal(ctx.santaAdventOpenAll(null, at(1, 8, 10, 2027)), null, "nothing after Jan 7");
});

test("v5 worker: the sign's button opens everything in one write and stamps nothing left unopened", async () => {
  const local = { santaInstalledAt: at(12, 15, 9) };
  let listener;
  const fakeNow = at(12, 15, 12);
  const ctx = {
    Date: class extends Date { static now() { return fakeNow; } },
    importScripts: (p) => vm.runInContext(read(p), ctx),
    chrome: {
      action: { setBadgeText() {}, setBadgeBackgroundColor() {} },
      alarms: { clear() {}, create() {}, onAlarm: { addListener() {} } },
      storage: {
        sync: { get: (d, cb) => (cb ? cb(d) : Promise.resolve(d)) },
        session: { get: () => Promise.resolve({}), set: () => Promise.resolve() },
        local: { get(d, cb) { const out = { ...d }; for (const k of Object.keys(d)) if (k in local) out[k] = local[k]; return cb ? cb(out) : Promise.resolve(out); }, set(o) { Object.assign(local, o); return Promise.resolve(); }, remove() {} },
        onChanged: { addListener() {} },
      },
      runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener: (fn) => { listener = fn; } } },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("background.js"), ctx);
  const r = await new Promise((resolve) => listener({ type: "santa-advent-open-all" }, { tab: { id: 1 }, frameId: 0 }, resolve));
  assert.equal(r.ok, true);
  assert.deepEqual([...r.days], Array.from({ length: 14 }, (_, i) => i + 1));
  assert.deepEqual([...local.santaAdvent.unopened], []);
  assert.equal(Object.keys(local.santaAdvent.opened).length, 14);
  const bad = await new Promise((resolve) => listener({ type: "santa-advent-open-all" }, { frameId: 0 }, resolve));
  assert.equal(bad.ok, false, "only from a tab");
});

test("v6 worker: the sign-shown report stamps the one-time offer once and keeps the first time", async () => {
  const local = { santaInstalledAt: at(12, 15, 9) };
  let listener;
  const fakeNow = at(12, 15, 12);
  const ctx = {
    Date: class extends Date { static now() { return fakeNow; } },
    importScripts: (p) => vm.runInContext(read(p), ctx),
    chrome: {
      action: { setBadgeText() {}, setBadgeBackgroundColor() {} },
      alarms: { clear() {}, create() {}, onAlarm: { addListener() {} } },
      storage: {
        sync: { get: (d, cb) => (cb ? cb(d) : Promise.resolve(d)) },
        session: { get: () => Promise.resolve({}), set: () => Promise.resolve() },
        local: { get(d, cb) { const out = { ...d }; for (const k of Object.keys(d)) if (k in local) out[k] = local[k]; return cb ? cb(out) : Promise.resolve(out); }, set(o) { Object.assign(local, o); return Promise.resolve(); }, remove() {} },
        onChanged: { addListener() {} },
      },
      runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener: (fn) => { listener = fn; } } },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("background.js"), ctx);
  const r1 = await new Promise((resolve) => listener({ type: "santa-advent-sign-shown" }, { tab: { id: 1 }, frameId: 0 }, resolve));
  assert.equal(r1.ok, true);
  assert.equal(r1.claimed, true);
  assert.equal(local.santaAdvent.signShown, fakeNow);
  local.santaAdvent.signShown = at(12, 14, 9); // an earlier first display
  const r2 = await new Promise((resolve) => listener({ type: "santa-advent-sign-shown" }, { tab: { id: 1 }, frameId: 0 }, resolve));
  assert.equal(r2.ok, true);
  assert.equal(r2.claimed, false);
  assert.equal(local.santaAdvent.signShown, at(12, 14, 9), "the first display's time is kept");
  const bad = await new Promise((resolve) => listener({ type: "santa-advent-sign-shown" }, { frameId: 0 }, resolve));
  assert.equal(bad.ok, false, "only from a tab");
  delete local.santaAdvent.signShown;
  const askSign = () => new Promise((resolve) => listener({ type: "santa-advent-sign-shown" }, { tab: { id: 1 }, frameId: 0 }, resolve));
  const claims = await Promise.all([askSign(), askSign(), askSign()]);
  assert.equal(claims.filter((r) => r.claimed).length, 1, "concurrent tabs claim exactly one magic sign");
  // Pile spots: stored from a tab, pruned to the presents still waiting.
  const spots = { 1: { c: 1 }, 2: { h: 1 }, 3: { h: 0 }, 4: { h: 3 }, 5: { h: 2 } };
  const rp = await new Promise((resolve) => listener({ type: "santa-advent-pile", spots }, { tab: { id: 1 }, frameId: 0 }, resolve));
  assert.equal(rp.ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(local.santaAdvent.pile)), spots, "the pile spots are stored");
  const badPile = await new Promise((resolve) => listener({ type: "santa-advent-pile", spots: {} }, { frameId: 0 }, resolve));
  assert.equal(badPile.ok, false, "only from a tab");
  assert.deepEqual(JSON.parse(JSON.stringify(local.santaAdvent.pile)), spots, "a rejected write changes nothing");
});

test("dismantle window: the season runs through Jan 7, then closes quietly", () => {
  const ctx = settingsCtx();
  assert.equal(ctx.santaAdventSeason(new Date(at(12, 31))), true, "tree twinkles through Dec 31");
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 1, 10, 2027))), true, "Jan 1: dismantle day");
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 7, 10, 2027))), true, "Jan 7: last catch-up day");
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 8, 10, 2027))), false, "Jan 8: quiet close");
  assert.equal(ctx.santaAdventSeasonYear(new Date(at(1, 3, 10, 2027))), 2026, "January belongs to last December");
});

test("dismantle claim: Jan 1 with a hung tree hands out the show; Dec 31 and Jan 8 do not", () => {
  const ctx = settingsCtx();
  let r = ctx.santaAdventClaim(null, at(12, 20, 9));
  r.state.hung = { 1: 0, 2: 1, 24: 23 };
  let d31 = ctx.santaAdventClaim(r.state, at(12, 31, 9));
  assert.equal(Boolean(d31.dismantle), false, "Dec 31: no dismantle");
  let j1 = ctx.santaAdventClaim(r.state, at(1, 1, 9, 2027));
  assert.deepEqual([j1.day, j1.dismantle, j1.deliver, j1.wave], [26, true, false, false], "Jan 1: dismantle job");
  assert.equal(Boolean(j1.state.closed), false, "claim does not close the season");
  assert.equal(ctx.santaAdventClaim(r.state, at(1, 5, 9, 2027)).dismantle, true, "Jan 5: catch-up show");
  assert.equal(ctx.santaAdventClaim(r.state, at(1, 8, 9, 2027)).day, 0, "Jan 8: quiet close, no job");
});

test("dismantle needs a tree: nothing hung, no show; closed seasons never re-show", () => {
  const ctx = settingsCtx();
  let bare = ctx.santaAdventClaim(null, at(12, 20, 9)).state;
  assert.equal(ctx.santaAdventDismantleDue(bare, new Date(at(1, 1, 9, 2027))), false, "no ornaments: no show");
  assert.equal(ctx.santaAdventClaim(bare, at(1, 1, 9, 2027)).day, 0);
  let hung = { ...bare, hung: { 3: 2 } };
  assert.equal(ctx.santaAdventDismantleDue(hung, new Date(at(1, 2, 9, 2027))), true);
  const closed = ctx.santaAdventClose(hung, at(1, 2, 10, 2027));
  assert.ok(closed.closed > 0, "close stamps the season");
  assert.equal(ctx.santaAdventDismantleDue(closed, new Date(at(1, 3, 9, 2027))), false, "closed: never re-shows");
  assert.equal(ctx.santaAdventClaim(closed, at(1, 3, 9, 2027)).day, 0);
  assert.ok(ctx.santaAdventState(closed, new Date(at(1, 4, 9, 2027))).closed > 0, "the closed stamp survives the state round-trip");
  const next = ctx.santaAdventState(closed, new Date(at(12, 1, 9, 2027)));
  assert.deepEqual([next.year, Object.keys(next.hung).length, Boolean(next.closed)], [2027, 0, false], "next December starts fresh");
});

test("strip order: every hung ornament once, the star last", () => {
  const ctx = settingsCtx();
  const hung = { 5: 0, 24: 23, 2: 1, 9: 2 };
  const order = ctx.santaAdventStripOrder(hung, () => 0.5);
  assert.deepEqual([...order].sort((a, b) => a - b), [2, 5, 9, 24], "all hung days, once each");
  assert.equal(order[order.length - 1], 24, "the star goes last");
  assert.deepEqual([...ctx.santaAdventStripOrder({}, () => 0.5)], [], "bare tree: empty order");
  assert.deepEqual([...ctx.santaAdventStripOrder({ 24: 23 }, () => 0.5)], [24], "star alone still strips");
});

test("strip pacing: brisk walk, each ornament a readable beat — full tree in 12–18s", () => {
  const ctx = settingsCtx();
  const full = ctx.santaAdventStripPacing(23, 3);
  assert.ok(full.speed >= 150 && full.speed <= 300, "a touch faster than normal walking, never the old rush");
  assert.ok(full.roundTrip >= 1700 && full.roundTrip <= 2400, "full tree: round-trip in the readable band");
  const total = full.trips * full.roundTrip;
  assert.ok(total >= 12000 && total <= 18000, `full tree strips in ~12–18s (got ${total}ms)`);
  assert.ok(full.grabPause >= 250, "a real grab pause at the tree");
  assert.ok(Math.abs(full.perTrip * 2 + full.grabPause + full.liftMs - full.roundTrip) <= 2, "legs + pause + lift make the round-trip");
  // True constant speed (John, Dec 10): no duration cap may compress
  // a long left-side leg into a sprint — left and right legs run the
  // same px/s; only a small floor keeps micro-legs from snapping.
  assert.ok(full.minLeg <= 150, "micro-leg floor stays small");
  assert.equal(full.maxLeg, Infinity, "no duration cap — long crossings run at the same speed");
  const legMs = (d) => Math.max(full.minLeg, (Math.abs(d) / full.speed) * 1000);
  const rightSpeed = 250 / legMs(250) * 1000;
  const leftSpeed = 1300 / legMs(1300) * 1000;
  assert.ok(Math.abs(leftSpeed - rightSpeed) / rightSpeed <= 0.1, `left/right speeds match within 10% (${leftSpeed.toFixed(0)} vs ${rightSpeed.toFixed(0)} px/s)`);
  const sparse = ctx.santaAdventStripPacing(2, 2);
  assert.ok(sparse.roundTrip >= 1700, "a sparse tree still reads, never rushed");
  const one = ctx.santaAdventStripPacing(1, 2);
  assert.ok(one.roundTrip >= 1700 && one.trips === 1, "one ornament still gets its full beat");
});

test("strip traffic: mostly in from the right, staggered, lanes and stops varied", () => {
  const ctx = settingsCtx();
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let right = 0, exitsRight = 0;
  const staggers = new Set(), lanes = new Set(), jitters = new Set();
  for (let i = 0; i < 400; i++) {
    const e = ctx.santaAdventStripEntry(rand);
    if (e.fromRight) right++;
    if (e.exitRight) exitsRight++;
    assert.ok(e.staggerMs >= 0 && e.staggerMs <= 900, "stagger within bounds");
    assert.ok(e.laneY >= -16 && e.laneY <= 6, "lane within bounds");
    assert.ok(Math.abs(e.standJitter) <= 26, "stop jitter within bounds");
    assert.ok(e.sizeJitter >= 0.94 && e.sizeJitter <= 1.06, "size jitter within bounds");
    staggers.add(e.staggerMs); lanes.add(e.laneY); jitters.add(e.standJitter);
  }
  assert.ok(right / 400 >= 0.6 && right / 400 <= 0.9, `entries mostly from the right (got ${right}/400)`);
  assert.ok(exitsRight / 400 >= 0.65, "exits mostly to the right");
  assert.ok(staggers.size > 50 && lanes.size > 10 && jitters.size > 20, "starts, lanes and stops genuinely vary");
});

test("dismantle show: elves pause to grab; Santa's glitter travels to the tree", () => {
  const src = read("content/advent.js");
  assert.match(src, /santaAdventStripPacing\(queue\.length, crew\)/, "the strip takes its pacing from the helper");
  assert.match(src, /santaAdventStripEntry\(\)/, "each trip rolls its own traffic plan");
  assert.match(src, /await sleep\(grabPause, signal\)/, "the elf pauses at the tree before the ornament lifts");
  assert.match(src, /async function glitterStreak\(signal, x0, y0, x1, y1\)/, "the glitter streak travels hand to tree");
  assert.match(src, /await glitterStreak\(signal, handX, handY, tx, ty\)/, "the streak lands before the tree fades");
  // Wind-down (John, Dec 10): after landing, glitter winds top to
  // bottom; the fade starts only when it reaches the bottom.
  assert.match(src, /async function glitterWindDown\(signal, r\)/, "the wind-down runs after the streak lands");
  assert.match(src, /const dur = 1400;/, "wind-down takes ~1.4s");
  const snap = src.slice(src.indexOf("async function santaSnap"));
  assert.ok(snap.indexOf("await glitterWindDown(signal, r)") > snap.indexOf("await glitterStreak"), "wind-down follows the streak");
  assert.ok(snap.indexOf("await glitterWindDown(signal, r)") < snap.indexOf("treeWrap.animate"), "the tree fades only after the wind reaches the bottom");
  assert.match(src, /if \(reduced\(\)\) return;\n    const dur = 1400;/, "reduced motion skips the wind straight to the fade");
  // Flake snaps right at dismantle start (John, Dec 10); previews keep grace.
  assert.match(src, /if \(!preview && typeof SnowControl !== "undefined"\) SnowControl\.dismantleStarted\?\.\(\);/, "real dismantle snaps the flake right at show start");
  const snow = read("content/snow.js");
  assert.match(snow, /function dismantleStarted\(\) \{\s*if \(!wrap \|\| !orn\) return;\s*snapRightNow\(\);/, "dismantleStarted snaps immediately, no grace timer");
  assert.match(snow, /return \{ sync, treeChanged, dismantleStarted \};/, "dismantleStarted is exported");
  // Pulse states (John, Dec 10 — corrected): on the tree = solid
  // steady, hover brightens statically, NO pulse cycle; off the
  // tree the resting flake breathes slowly.
  const css = read("content/stage.js");
  assert.doesNotMatch(css, /snowctlOrnPulse/, "the ornament hover pulse is gone");
  assert.match(css, /\.snowctl\.orn:hover \.snowctl-icon \{ filter: drop-shadow\(0 0 13px/, "ornament hover is a static glow brighten");
  assert.match(css, /\.snowctl:not\(\.orn\):not\(\.open\):not\(\.dragging\):not\(\.ghost\):not\(\.intro\):not\(:hover\) \.snowctl-icon \{\s*animation: snowctlBreathe 2\.8s ease-in-out infinite; \}/, "resting flake breathes slowly off-tree");
  assert.match(css, /@keyframes snowctlBreathe/, "breathing keyframes present");
  assert.match(css, /\.snowctl\.orn \.snowctl-icon \{ cursor: pointer; \}/, "ornament flake shows a pointer cursor");
  assert.ok(!/const speed = 520/.test(src), "the old frantic 520px/s rush is gone");
  assert.ok(!/lane % 2/.test(src), "entry sides no longer alternate deterministically by lane");
});

test("strip gait: legs stride only while moving — still through the grab and the wait", () => {
  const src = read("content/advent.js");
  const stripper = src.slice(src.indexOf("async function elfStripper"), src.indexOf("async function fadeOrnaments"));
  assert.match(stripper, /standStill\(\);\s*\n\s*box\.classList\.add\("carrying"\)/, "the grab pause stands the elf still");
  assert.match(stripper, /classList\.add\("still"\)/, "the still class freezes the gait");
  assert.match(stripper, /classList\.remove\("still"\)/, "moving legs resume only for a leg");
  const stillAt = stripper.indexOf("standStill();\n        box.classList.add");
  const liftAt = stripper.indexOf("f.orn.animate");
  const moveAt = stripper.indexOf("getMoving();", liftAt);
  assert.ok(stillAt > -1 && liftAt > stillAt && moveAt > liftAt, "still spans grab pause and lift; strides resume for the exit");
  const css = read("content/stage.js");
  assert.match(css, /\.elfbox\.advent-carrier\.still \.elf\.trick img\.leg \{ animation: none !important; \}/, "the still class stops the leg stride");
});

test("manual dismantle claim: a standing tree in December hands out the show; closed or out of season does not", () => {
  const ctx = settingsCtx();
  let r = ctx.santaAdventClaim(null, at(12, 20, 9));
  r.state.hung = { 1: 0, 2: 1 };
  const job = ctx.santaAdventDismantleClaim(r.state, at(12, 20, 12));
  assert.deepEqual([job.day, job.dismantle], [26, true], "Dec 20: manual dismantle job");
  assert.equal(ctx.santaAdventTreeStanding(r.state, new Date(at(12, 20, 12))), true);
  // A bare tree with presents waiting still stands (Dec 10, nothing opened).
  let bare = ctx.santaAdventClaim(null, at(12, 10, 9)).state;
  assert.equal(ctx.santaAdventTreeStanding(bare, new Date(at(12, 10, 9))), true, "waiting presents: tree stands");
  assert.equal(ctx.santaAdventDismantleClaim(bare, at(12, 10, 9)).dismantle, true);
  // Closed season: nothing to dismantle, and deliveries stop too.
  const closed = ctx.santaAdventClose(r.state, at(12, 20, 13));
  assert.equal(ctx.santaAdventDismantleClaim(closed, at(12, 21, 9)).day, 0, "closed: no dismantle job");
  assert.equal(ctx.santaAdventTreeStanding(closed, new Date(at(12, 21, 9))), false, "closed: no tree standing");
  assert.equal(ctx.santaAdventClaim(closed, at(12, 21, 9)).day, 0, "closed: no December delivery either");
  assert.deepEqual([...ctx.santaAdventPile(closed, new Date(at(12, 21, 9)))], [], "closed: no pile");
  // Out of season: no job.
  assert.equal(ctx.santaAdventDismantleClaim(r.state, at(11, 20, 9)).day, 0, "November: no dismantle");
});

test("reset tree: past days wait unopened, ornaments cleared, today claimable again", () => {
  const ctx = settingsCtx();
  // Dec 10: gifts 1–5 opened and hung, 6–9 waiting, 10 delivered.
  let r = ctx.santaAdventClaim(null, at(12, 10, 9));
  let s = r.state;
  for (const d of [1, 2, 3, 4, 5]) s = ctx.santaAdventOpen(s, at(12, 10, 9), d).state;
  s.shown[10] = at(12, 10, 9);
  s.signShown = at(12, 9, 9);
  const fresh = ctx.santaAdventReset(s, at(12, 10, 15));
  assert.deepEqual([fresh.year, Object.keys(fresh.hung).length, Object.keys(fresh.opened).length, Boolean(fresh.closed)], [2026, 0, 0, false], "reset wipes stamps and ornaments");
  assert.deepEqual([...ctx.santaAdventPile(fresh, new Date(at(12, 10, 15)))], [1, 2, 3, 4, 5, 6, 7, 8, 9], "Dec 10 reset: gifts 1–9 wait unopened, none hung");
  const claim = ctx.santaAdventClaim(fresh, at(12, 10, 16));
  assert.deepEqual([claim.day, claim.deliver], [10, true], "today's delivery is claimable after reset");
});

test("reset tree after close: the season reopens with the full backlog; January opens work", () => {
  const ctx = settingsCtx();
  let r = ctx.santaAdventClaim(null, at(12, 20, 9));
  r.state.hung = { 1: 0, 24: 23 };
  const closed = ctx.santaAdventClose(r.state, at(1, 2, 10, 2027));
  assert.equal(ctx.santaAdventClaim(closed, at(1, 3, 9, 2027)).day, 0, "closed before reset");
  const fresh = ctx.santaAdventReset(closed, at(1, 3, 11, 2027));
  assert.deepEqual([fresh.year, Boolean(fresh.closed)], [2026, false], "reset reopens last December's season");
  assert.deepEqual([...ctx.santaAdventPile(fresh, new Date(at(1, 3, 11, 2027)))], Array.from({ length: 24 }, (_, i) => i + 1), "January reset: all 24 gifts wait");
  assert.equal(ctx.santaAdventClaim(fresh, at(1, 3, 12, 2027)).day, 0, "nothing hung yet: no dismantle show");
  const opened = ctx.santaAdventOpen(fresh, at(1, 3, 12, 2027), 24);
  assert.ok(opened && opened.slot === 23, "the star can still be opened in January");
  assert.equal(ctx.santaAdventDismantleDue(opened.state, new Date(at(1, 4, 9, 2027))), true, "once hung, the January show is due again");
  assert.equal(ctx.santaAdventReset(closed, at(11, 20, 9)), null, "out of season: nothing to reset");
});

test("tree canes: hang, persist through the state round-trip, move, and take down", () => {
  const ctx = settingsCtx();
  let s = ctx.santaAdventState(null, new Date(at(12, 10)));
  assert.deepEqual([...s.canes], [], "fresh season: no canes");
  const add = ctx.santaAdventCaneAdd(s, at(12, 10, 12), 0.5, 0.5);
  assert.ok(add && add.canes.length === 1 && add.popped === null, "first cane hangs");
  assert.ok(ctx.santaAdventOnCone(add.canes[0].x, add.canes[0].y), "hung cane sits on the cone");
  // Round-trip: the stored state keeps the canes (reloads/tabs).
  const back = ctx.santaAdventState(JSON.parse(JSON.stringify(add.state)), new Date(at(12, 11)));
  assert.equal(back.canes.length, 1, "canes survive storage");
  assert.deepEqual([back.canes[0].x, back.canes[0].y], [add.canes[0].x, add.canes[0].y]);
  // Off-cone drops snap onto the cone.
  const snapped = ctx.santaAdventCaneAdd(back, at(12, 11, 12), 0.02, 0.5);
  assert.ok(ctx.santaAdventOnCone(snapped.canes[1].x, snapped.canes[1].y), "off-cone point snaps to the cone");
  // Move + remove.
  const moved = ctx.santaAdventCaneMove(snapped.state, at(12, 11, 13), 0, 0.55, 0.35);
  assert.ok(moved && moved.canes.length === 2, "move keeps both canes");
  assert.ok(Math.abs(moved.canes[0].y - ctx.santaAdventSnap(0.55, 0.35)[1]) < 0.001, "moved cane at the new spot");
  const removed = ctx.santaAdventCaneRemove(moved.state, at(12, 11, 14), 0);
  assert.ok(removed && removed.canes.length === 1 && removed.removed, "dragging off takes the cane down");
  assert.equal(ctx.santaAdventCaneMove(removed.state, at(12, 11, 15), 9, 0.5, 0.5), null, "bad index rejected");
  assert.equal(ctx.santaAdventCaneAdd(removed.state, at(12, 11, 16), "a", 0.5), null, "bad point rejected");
  // Canes are decorations only: no day counting, no ornament interference.
  assert.equal(Object.keys(removed.state.hung).length, 0, "canes never count as ornaments");
  assert.deepEqual([...ctx.santaAdventPile(removed.state, new Date(at(12, 11)), 0)].length > 0, true, "pile unaffected");
});

test("tree canes: the cap pops the oldest; dismantle and refresh clear them", () => {
  const ctx = settingsCtx();
  const MAX = vm.runInContext("SANTA_ADVENT_TREE_CANE_MAX", ctx);
  let s = ctx.santaAdventState(null, new Date(at(12, 10)));
  let popped = null;
  for (let i = 0; i < MAX + 2; i++) {
    const r = ctx.santaAdventCaneAdd(s, at(12, 10, 12), 0.3 + i * 0.03, 0.3 + i * 0.04);
    s = r.state;
    if (r.popped) popped = r.popped;
  }
  assert.equal(s.canes.length, MAX, "cap holds");
  assert.ok(popped, "hanging past the cap pops the oldest");
  // A canes-only tree still stands for the January dismantle.
  assert.equal(ctx.santaAdventTreeUp(s), true, "canes alone keep the tree up");
  assert.equal(ctx.santaAdventDismantleDue(s, new Date(at(1, 2, 9, 2027))), true, "canes-only tree is dismantled in January");
  const closed = ctx.santaAdventClose(s, at(1, 2, 10, 2027));
  assert.deepEqual([...closed.canes], [], "dismantle takes the canes down with the tree");
  assert.equal(ctx.santaAdventCaneAdd(closed, at(1, 3, 9, 2027), 0.5, 0.5), null, "closed season: no hanging");
  const fresh = ctx.santaAdventReset(s, at(12, 15, 9));
  assert.deepEqual([...fresh.canes], [], "Refresh clears the canes");
  // The worker save path cleans and caps whatever the content script sends.
  const saved = ctx.santaAdventCanesSave(s, at(12, 12, 9), [{ x: 0.5, y: 0.5 }, { x: "bad", y: 1 }, [0.4, 0.6]]);
  assert.equal(saved.canes.length, 2, "save keeps valid canes, drops junk");
  assert.equal(ctx.santaAdventCanesSave(closed, at(1, 3, 9, 2027), []), null, "closed season: no save");
  // Corrupt storage is cleaned on read.
  const dirty = ctx.santaAdventState({ v: 1, year: 2026, canes: [{ x: 0.5, y: 0.5 }, null, { x: NaN, y: 2 }] }, new Date(at(12, 10)));
  assert.equal(dirty.canes.length, 1, "state read cleans the cane list");
});

test("tree canes: content wiring — drag threshold, hang on drop, tree layer render", () => {
  const effects = read("content/effects.js");
  assert.match(effects, /Math\.hypot\(e\.clientX - dragState\.sx, e\.clientY - dragState\.sy\) <= 5/, "5px threshold separates click from drag");
  assert.match(effects, /justDraggedAt/, "the click after a drag is suppressed");
  assert.match(effects, /Advent\.caneDrop\?\.?\(r\.left \+ r\.width \/ 2, r\.top \+ 4\)/, "release over the tree hangs the cane");
  assert.match(effects, /fallToGround\(\)/, "release off-tree drops back to the ground");
  assert.match(effects, /rec\.dragging/, "the leaf blower never grabs a dragged cane");
  const advent = read("content/advent.js");
  assert.match(advent, /class="adv-cane" data-cane="\$\{i\}"/, "canes render in the tree layer");
  assert.match(advent, /santa-advent-canes/, "cane changes persist through the worker");
  assert.match(advent, /startCaneMove/, "hung canes can be picked up again");
  assert.match(advent, /dropCane\(hookX - 10, end\.y\)/, "dragging off the tree returns a loose cane");
  const bg = read("background.js");
  assert.match(bg, /santa-advent-canes/, "worker stores cane changes");
  const stage = read("content/stage.js");
  assert.match(stage, /\.adv-cane \{ pointer-events: visiblePainted; cursor: grab; \}/, "tree canes are grabbable");
  assert.match(stage, /\.cane-actor\.dragging-cane/, "dragged cane lifts above the page");
});
