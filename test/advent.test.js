const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

function settingsCtx(extra = {}) {
  const ctx = vm.createContext({ ...extra });
  vm.runInContext(read("settings.js"), ctx);
  return ctx;
}
const at = (m, d, h = 10, y = 2026) => new Date(y, m - 1, d, h).getTime();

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
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 1, 10, 2027))), false);
  assert.equal(ctx.santaAdventState({ v: 1, year: 2026, hung: { 3: 0 } }, new Date(at(1, 1, 10, 2027))), null);
  assert.equal(ctx.mergeSantaSettings({}).santaActs.advent, true, "Advent calendar is on by default");
  assert.equal(vm.runInContext("SANTA_ADVENT_DAYS", ctx), 24);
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
  // A brand-new install isn't flooded with past days.
  assert.deepEqual(pile(null, at(12, 4), at(12, 3, 18)), [3], "installed Dec 3: Dec 3 onwards");
  assert.deepEqual(pile(null, at(12, 4), at(12, 4, 8)), [], "installed today: just today's, once Santa brings it");
  assert.deepEqual(pile(null, at(12, 4), at(11, 20)), [1, 2, 3], "installed in November: back to Dec 1");
  assert.deepEqual(pile(null, at(12, 4), 0), [1, 2, 3], "no install stamp: back to Dec 1");
  assert.equal(ctx.santaAdventFirstDay(at(12, 10, 9, 2025), new Date(at(12, 4))), 1, "installed last year");
  // After Christmas Eve no new present joins, but unopened ones wait through Dec 31.
  const late = pile(null, at(12, 27), at(12, 22));
  assert.deepEqual(late, [22, 23, 24]);
  assert.deepEqual(pile(null, at(1, 2, 10, 2027)), [], "the pile is cleared in January");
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
  assert.equal(ctx.santaAdventOpen(r.state, at(1, 2, 10, 2027), 6), null, "advent stops after December");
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
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.advent, null, "handed out once");
  r = await send({ type: "santa-may-show", gapMs: 0, advent: false });
  assert.equal(r.advent, null);
  assert.equal((await send({ type: "santa-advent-open", day: 4 }, { frameId: 0 })).ok, false, "only page tabs");
  r = await send({ type: "santa-advent-open", day: 4 });
  assert.deepEqual({ ...r }, { ok: true, slot: 0 });
  assert.equal(local.santaAdvent.hung[4], 0);
  assert.ok(local.santaAdvent.opened[4]);

  // The review ask wins an appearance; the present waits for the next one.
  fakeNow = at(12, 5);
  local.santaReview = { after: 0, done: false };
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.review, true);
  assert.equal(r.advent, null);
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.advent.day, 5);
  // Christmas Day: Santa comes out once to wave.
  fakeNow = at(12, 25);
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.deepEqual([r.advent.day, r.advent.wave], [25, true]);
  r = await send({ type: "santa-may-show", gapMs: 0, advent: true });
  assert.equal(r.advent, null);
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
  const ctx = vm.createContext({ chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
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

test("advent presents: each day's look and spot are seeded, tossed (tilted, varied) and stay inside the tree", () => {
  const ctx = vm.createContext({ chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(read("content/advent.js"), ctx);
  const look = (d) => vm.runInContext(`adventLook(${d})`, ctx);
  const layout = (days, today) => JSON.parse(JSON.stringify(vm.runInContext(`adventPileLayout(${JSON.stringify(days)}, ${today})`, ctx)));
  // Looks are pure and varied.
  assert.deepEqual(look(7), look(7));
  const shapes = new Set(), wraps = new Set();
  for (let d = 1; d <= 24; d++) {
    const L = look(d);
    assert.ok(Math.abs(L.tilt) <= 10 && Math.abs(L.tilt) >= 2, `day ${d} tilt ${L.tilt}`);
    shapes.add(L.shape); wraps.add(L.wrap);
  }
  for (const s of ["box", "tall", "cube", "flat", "hatbox"]) assert.ok(shapes.has(s), s);
  for (const w of ["solid", "stripes", "dots"]) assert.ok(wraps.has(w), w);
  for (let d = 1; d <= 19; d++) assert.equal(new Set([d, d + 1, d + 2, d + 3, d + 4].map((x) => look(x).shape)).size, 5, "5 days in a row, 5 shapes");
  // Dec 4 with Dec 1-3 missed: today front and center, one present stacked.
  const a = layout([1, 2, 3, 4], 4);
  const at = (L, d) => L.items.find((i) => i.day === d);
  assert.equal(a.items.length, 4);
  assert.equal(at(a, 4).home, -1, "today's present is front and center");
  assert.equal(a.items.filter((i) => i.rider).length, 1, "3+ presents: one sits on another");
  // Seeded spots: the same pile lands the same way; adding today's present moves nothing else.
  assert.deepEqual(layout([1, 2, 3, 4], 4), a);
  const before = layout([1, 2, 3], 4); // Santa still carrying Dec 4 in
  for (const d of [1, 2, 3]) assert.deepEqual([at(before, d).cx, at(before, d).y], [at(a, d).cx, at(a, d).y], `Dec ${d} stays put when Dec 4 arrives`);
  // Opening a present that nothing sits on moves no other present.
  const ground = a.items.filter((i) => !i.rider && !i.carries && i.day !== 4)[0];
  if (ground) {
    const b = layout([1, 2, 3, 4].filter((d) => d !== ground.day), 4);
    for (const it of b.items) if (!it.rider) assert.deepEqual([it.cx, it.y], [at(a, it.day).cx, at(a, it.day).y], `Dec ${it.day} stays put`);
  }
  // Every day's numeral fits its clear panel even on the smallest spot (0.8 of a 300px tree).
  for (let d = 1; d <= 24; d++) {
    const { box, panel, height } = vm.runInContext(`adventPresentSVG(${d}, { f: 0.8 })`, ctx).numeral;
    assert.ok(height >= 14, `Dec ${d} numeral ${height}px`);
    assert.ok(box.x >= panel.x - 0.5 && box.x + box.w <= panel.x + panel.w + 0.5 && box.y >= panel.y - 0.5 && box.y + box.h <= panel.y + panel.h + 0.5,
      `Dec ${d} numeral inside its panel: ${JSON.stringify({ shape: vm.runInContext(`adventLook(${d}).shape`, ctx), box, panel })}`);
  }
  // Five shown at most, the rest counted; everything inside the tree's footprint (0-200 units).
  for (let n = 1; n <= 12; n++) for (const today of [n, 0]) {
    const days = Array.from({ length: n }, (_, i) => i + 1);
    const L = layout(days, today);
    assert.equal(L.items.length, Math.min(5, n));
    assert.equal(L.hidden, Math.max(0, n - 5));
    if (n >= 3) assert.equal(L.items.filter((i) => i.rider).length, 1, `${n} presents: one stacked`);
    for (const it of L.items) {
      assert.ok(Math.abs(it.tilt) <= 10);
      // The gold numeral fits its clear panel (clear of the ribbon), at least 14px tall on a 300px tree.
      const art = vm.runInContext(`adventPresentSVG(${it.day}, { f: ${it.s}, look: adventLook(${it.day}) })`, ctx);
      const { box, panel, height } = art.numeral;
      assert.ok(height >= 14, `Dec ${it.day} numeral ${height}px`);
      assert.ok(box.x >= panel.x - 0.5 && box.x + box.w <= panel.x + panel.w + 0.5 && box.y >= panel.y - 0.5 && box.y + box.h <= panel.y + panel.h + 0.5,
        `Dec ${it.day} numeral inside its panel at scale ${it.s}: ${JSON.stringify({ box, panel })}`);
      const hw = (it.look.w / 2 + 2) * it.s;
      assert.ok(it.cx - hw >= 0 && it.cx + hw <= 200, `Dec ${it.day} inside the tree (${it.cx})`);
    }
  }
});
