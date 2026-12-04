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

test("advent day, season and gift-tag countdown follow the local date", () => {
  const ctx = settingsCtx();
  assert.equal(ctx.santaAdventDay(new Date(at(12, 4))), 4);
  assert.equal(ctx.santaAdventTag(4), "21 days");
  assert.equal(ctx.santaAdventTag(1), "24 days");
  assert.equal(ctx.santaAdventTag(23), "2 days");
  assert.equal(ctx.santaAdventTag(24), "Christmas Eve!");
  assert.equal(ctx.santaAdventTag(25), "Merry Christmas!");
  assert.equal(ctx.santaAdventDay(new Date(2026, 11, 1, 0, 0, 1)), 1);
  assert.equal(ctx.santaAdventDay(new Date(2026, 10, 30, 23, 59)), 0);
  assert.equal(ctx.santaAdventDay(new Date(at(12, 26))), 0, "no presents after Christmas");
  assert.equal(ctx.santaAdventSeason(new Date(at(12, 31))), true, "ornaments stay through Dec 31");
  assert.equal(ctx.santaAdventSeason(new Date(at(1, 1, 10, 2027))), false);
  assert.equal(ctx.santaAdventState({ v: 1, year: 2026, hung: { 3: 0 } }, new Date(at(1, 1, 10, 2027))), null);
  assert.equal(ctx.mergeSantaSettings({}).santaActs.advent, true, "Advent calendar is on by default");
});

test("advent claim hands out the day's present once, re-shows an unopened one later, never an opened one", () => {
  const ctx = settingsCtx();
  const gap = vm.runInContext("SANTA_ADVENT_RESHOW_MS", ctx);
  let r = ctx.santaAdventClaim(null, at(12, 4));
  assert.equal(r.day, 4);
  assert.equal(r.deliver, true, "first time today Santa delivers it");
  r = ctx.santaAdventClaim(r.state, at(12, 4) + 1000);
  assert.equal(r.day, 0, "not again right away");
  r = ctx.santaAdventClaim(r.state, at(12, 4) + gap + 1000);
  assert.equal(r.day, 4);
  assert.equal(r.deliver, false, "a later page gets the waiting present back, without the walk");
  const opened = ctx.santaAdventOpen(r.state, at(12, 4, 11), 4);
  assert.equal(ctx.santaAdventClaim(opened.state, at(12, 4, 15)).day, 0, "opened today: nothing more");
  r = ctx.santaAdventClaim(opened.state, at(12, 5, 9));
  assert.equal(r.day, 5);
  assert.equal(r.deliver, true);
  assert.equal(ctx.santaAdventClaim(opened.state, at(12, 26)).day, 0);
  // Last year's state never blocks this year.
  const old = { v: 1, year: 2025, opened: { 4: 1 }, hung: { 4: 0 }, shown: { 4: 1 } };
  assert.equal(ctx.santaAdventClaim(old, at(12, 4)).day, 4);
});

test("advent open hangs each ornament in its own slot: spread slots, Eve spot, tree-top star, missed days", () => {
  const ctx = settingsCtx();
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
  assert.equal(ctx.santaAdventOpen(s, at(12, 3), 2).slot, 1, "opening twice keeps the same spot");
  // A missed day can still be opened later: it takes the next open spot.
  let r = ctx.santaAdventOpen(s, at(12, 9), 7);
  assert.equal(r.slot, 3);
  r = ctx.santaAdventOpen(r.state, at(12, 24), 24);
  assert.equal(r.slot, vm.runInContext("SANTA_ADVENT_SLOTS", ctx));
  r = ctx.santaAdventOpen(r.state, at(12, 25), 25);
  assert.equal(r.slot, vm.runInContext("SANTA_ADVENT_SLOTS", ctx) + 1);
  assert.equal(Object.keys(r.state.hung).length, 6);
  assert.equal(ctx.santaAdventOpen(r.state, at(12, 26), 5), null, "advent stops after Christmas");
  // A full tree: 23 ordinary days land in 23 different slots.
  let full = null;
  const seen = new Set();
  for (let d = 1; d <= 23; d++) { const x = ctx.santaAdventOpen(full, at(12, 23), d); full = x.state; seen.add(x.slot); }
  assert.equal(seen.size, 23);
  assert.ok([...seen].every((n) => n >= 0 && n < vm.runInContext("SANTA_ADVENT_SLOTS", ctx)));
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
});

test("every advent day has an ornament the content script can draw, and a two-line joke", () => {
  const ctx = vm.createContext({ chrome: { runtime: {}, storage: { onChanged: { addListener() {} } } }, window: { addEventListener() {} }, ACTS: {} });
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(read("content/advent.js"), ctx);
  const items = vm.runInContext("ADVENT_ITEMS", ctx);
  const slots = vm.runInContext("ADVENT_SLOTS", ctx);
  assert.equal(slots.length, vm.runInContext("SANTA_ADVENT_SLOTS", ctx) + 2);
  const kinds = new Set();
  for (let d = 1; d <= 25; d++) {
    const it = items[d];
    assert.ok(it, `day ${d}`);
    assert.equal(it.joke.length, 2);
    assert.ok(it.joke.every((t) => typeof t === "string" && t.length > 4));
    const svg = vm.runInContext(`adventOrnament(${d}, "t")`, ctx);
    assert.match(svg, /<(path|circle|ellipse|rect)/);
    kinds.add(JSON.stringify(it.ornament));
  }
  assert.equal(kinds.size, 25, "25 distinct ornaments");
  assert.equal(items[25].ornament.kind, "topper");
  assert.equal(typeof ctx.ACTS.advent, "function");
  assert.match(vm.runInContext("adventPresentSVG(4).svg", ctx), />21 days</);
});
