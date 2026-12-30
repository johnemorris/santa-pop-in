const controlledDate = require("./controlled-date");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const CONTENT_FILES = ["core", "stage", "effects", "acts", "snow", "ledges", "decor", "carry-sprite", "full-team-sprites", "finger-sprites", "advent", "seasonal-art", "seasonal", "main"].map((f) => `content/${f}.js`);

function runPopup(ctx) {
  const query = ctx.document.querySelector;
  const popupNodes = {
    "#extensionVersion": {},
    "#seasonalActivities": { append() {} },
    "#copyDiagnostics": { addEventListener() {} },
  };
  ctx.document.querySelector = (selector) => query(selector) ?? popupNodes[selector];
  ctx.document.createElement = () => ({ append() {}, dataset: {} });
  ctx.document.addEventListener = () => {};
  ctx.chrome.runtime.getManifest = () => ({ version: "test" });
  ctx.chrome.storage.local ??= { get: (defaults, callback) => callback(defaults), set() {} };
  ctx.setTimeout = (callback, delay) => setTimeout(callback, delay).unref();
  ctx.clearTimeout = clearTimeout;
  return vm.runInContext(`(async () => {\n${read("popup.js")}\n})()`, ctx);
}

test("manifest.json and package.json versions and scripts are consistent", () => {
  const manifest = JSON.parse(read("manifest.json"));
  const pkg = JSON.parse(read("package.json"));
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.version, manifest.version);
  assert.deepEqual(manifest.content_scripts[0].js, ["settings.js", ...CONTENT_FILES]);
  for (const f of manifest.content_scripts[0].js) assert.ok(fs.existsSync(path.join(ROOT, f)), `Missing content script: ${f}`);
  assert.ok(manifest.permissions.includes("storage"));
  assert.ok(manifest.permissions.includes("alarms"));
  for (const res of manifest.web_accessible_resources[0].resources) {
    assert.ok(fs.existsSync(path.join(ROOT, res)), `Missing web_accessible_resource: ${res}`);
  }
  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(ROOT, iconPath)), `Missing icon: ${iconPath}`);
  }
});

test("recurring Santa calendar boundaries, leap days and preferences", () => {
  const ctx = vm.createContext({});
  vm.runInContext(read("settings.js"), ctx);
  const date = (year, month, day) => new Date(year, month - 1, day, 23, 59);
  const cases = [
    ["sign", [10, 26], [12, 25]],
    ["peek", [11, 25], [12, 25]], ["walk", [11, 25], [12, 25]],
    ["drop", [11, 25], [12, 25]], ["sleigh", [11, 25], [12, 25]], ["decor", [11, 25], [12, 25]],
    ["casual", [12, 26], [11, 24]], ["humor", [12, 26], [11, 24]], ["grazing", [12, 26], [11, 24]],
    ["farewell", [12, 26], [12, 30]],
    ["new-year-before", [12, 31], [12, 31]],
    ["new-year-after", [1, 1], [1, 3]], ["party-deer", [12, 31], [1, 3]],
    ["cloud", [12, 1], [2, 29]], ["snowmobile", [12, 1], [2, 29]], ["cocoa", [12, 26], [2, 29]],
    ["golf", [3, 1], [10, 31]], ["vacation", [6, 1], [8, 31]],
  ];
  for (const year of [2027, 2028]) {
    for (const [act, [sm, sd], [em, ed]] of cases) {
      const endDay = em === 2 ? new Date(year, 2, 0).getDate() : ed;
      assert.equal(ctx.santaAutomaticActEligible(act, date(year, sm, sd - 1)), false, `${year} ${act} eve`);
      assert.equal(ctx.santaAutomaticActEligible(act, date(year, sm, sd)), true, `${year} ${act} start`);
      assert.equal(ctx.santaAutomaticActEligible(act, date(year, em, endDay)), true, `${year} ${act} end`);
      assert.equal(ctx.santaAutomaticActEligible(act, date(year, em, endDay + 1)), false, `${year} ${act} after`);
    }
    assert.equal(ctx.santaCountdownText(date(year, 10, 25)), "");
    assert.equal(ctx.santaCountdownText(date(year, 10, 26)), "60 days until Christmas");
    assert.equal(ctx.santaCountdownText(date(year, 12, 24)), "Christmas Eve!");
    assert.equal(ctx.santaCountdownText(date(year, 12, 25)), "Merry Christmas!");
    assert.equal(ctx.santaCountdownText(date(year, 12, 26)), "");
    assert.equal(ctx.santaAdventDay(date(year, 11, 30)), 0);
    assert.equal(ctx.santaAdventDay(date(year, 12, 1)), 1);
    assert.equal(ctx.santaAdventDay(date(year, 12, 24)), 24);
    assert.equal(ctx.santaAdventDay(date(year, 12, 25)), 0);
    assert.equal(ctx.santaAdventChristmas(date(year, 12, 25)), true);
    assert.equal(ctx.santaAdventDismantleWindow(date(year + 1, 1, 7)), true);
    assert.equal(ctx.santaAdventSeason(date(year + 1, 1, 8)), false);
  }
  const saved = { santaFreq: 4, santaSeasonalOverride: true, santaActs: { snowmobile: false, newYear: false, partyDeer: false } };
  const merged = ctx.mergeSantaSettings(saved);
  assert.equal(merged.santaFreq, 4);
  for (const act of ["snowmobile", "new-year-before", "new-year-after", "party-deer"]) {
    assert.equal(ctx.santaActEnabled(merged, act), false);
  }
  assert.equal(ctx.santaSeasonAvailable(merged, "snowmobile", date(2028, 3, 1), false), false);
  assert.equal(ctx.santaSeasonAvailable(merged, "snowmobile", date(2028, 3, 1), true), true);
  // Confetti Santa: public window Dec 31-Jan 1; dev seasonal override previews year-round.
  assert.equal(ctx.santaSeasonAvailable(merged, "new-year-celebration", date(2028, 12, 31), false), true);
  assert.equal(ctx.santaSeasonAvailable(merged, "new-year-celebration", date(2029, 1, 1), false), true);
  assert.equal(ctx.santaSeasonAvailable(merged, "new-year-celebration", date(2028, 12, 30), false), false);
  assert.equal(ctx.santaSeasonAvailable(merged, "new-year-celebration", date(2029, 1, 2), false), false);
  assert.equal(ctx.santaSeasonAvailable(merged, "new-year-celebration", date(2028, 3, 1), false), false);
  assert.equal(ctx.santaSeasonAvailable(merged, "new-year-celebration", date(2028, 3, 1), true), true);
  assert.deepEqual(saved.santaActs, { snowmobile: false, newYear: false, partyDeer: false });
});

test("settings.js mergeSantaSettings and santaDaysUntilChristmas", () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);

  const merged = ctx.mergeSantaSettings({
    santaFreq: 5,
    santaActs: { peek: false },
    santaDecor: { trees: true },
    santaPausedSites: ["example.com"],
  });
  assert.equal(merged.santaFreq, 5);
  assert.equal(merged.santaActs.peek, false);
  assert.equal(merged.santaActs.walk, true);
  assert.equal(merged.santaDecor.trees, true);
  assert.equal(merged.santaDecor.ornaments, true);
  assert.deepEqual(Array.from(merged.santaPausedSites), ["example.com"]);
  assert.equal(ctx.mergeSantaSettings({ santaDecor: { blink: false } }).santaDecor.lightMode, "steady");

  // Constant snow: opt-in toggle, slider parked at the gentle low end by default.
  assert.equal(merged.santaConstantSnow, false);
  assert.equal(merged.santaSnowLevel, 0.12);
  assert.equal("santaSnowBarY" in merged, false, "the retired slider-bar position is dropped");
  assert.equal(ctx.mergeSantaSettings({ santaConstantSnow: true }).santaConstantSnow, true);
  assert.equal(ctx.mergeSantaSettings({ santaConstantSnow: "yes" }).santaConstantSnow, false);
  assert.equal(ctx.mergeSantaSettings({ santaSnowLevel: 7 }).santaSnowLevel, 1);
  assert.equal(ctx.mergeSantaSettings({ santaSnowLevel: -2 }).santaSnowLevel, 0);
  assert.equal(ctx.mergeSantaSettings({ santaSnowLevel: "deep" }).santaSnowLevel, 0.12);
  assert.equal("santaSnowBarY" in ctx.mergeSantaSettings({ santaSnowBarY: 0.8 }), false, "a stale saved bar position never resurrects");
  assert.equal(ctx.santaSnowBarYFromDrag, undefined, "bar-position drag math is retired");

  // Slider mapping: the default level is a sparse slow flurry; the top is
  // about twice a single cloud's drop rate; bad levels fall back to gentle.
  assert.equal(ctx.santaSnowRate(0.12).rate, 4);
  assert.equal(ctx.santaSnowRate(1).rate, 14, "top of the slider is 2x a single cloud (7/s)");
  assert.ok(ctx.santaSnowRate(0.5).rate > ctx.santaSnowRate(0.12).rate);
  assert.ok(ctx.santaSnowRate(1).vyScale > ctx.santaSnowRate(0).vyScale, "higher settings fall faster");
  assert.deepEqual({ ...ctx.santaSnowRate("nonsense") }, { ...ctx.santaSnowRate(0.12) });

  // Accumulation: a tenth of the cloud rate at the flurry end, a fifth at
  // the top, linear in between.
  assert.equal(ctx.santaSnowRate(0).depositScale, 0.1);
  assert.equal(ctx.santaSnowRate(1).depositScale, 0.2);
  assert.ok(Math.abs(ctx.santaSnowRate(0.5).depositScale - 0.15) < 1e-9);
  assert.ok(Math.abs(ctx.santaSnowRate(0.12).depositScale - 0.112) < 1e-9);

  // Drag math: up raises the level; a full track of drag sweeps the range.
  assert.equal(ctx.santaSnowLevelFromDrag(0.12, -60, 120), 0.62);
  assert.equal(ctx.santaSnowLevelFromDrag(0.12, 60, 120), 0);
  assert.equal(ctx.santaSnowLevelFromDrag(0.5, -120, 120), 1);
  // Absolute slider position: top of the track is full intensity.
  assert.equal(ctx.santaSnowLevelFromPoint(100, 100, 120), 1);
  assert.equal(ctx.santaSnowLevelFromPoint(220, 100, 120), 0);
  assert.equal(ctx.santaSnowLevelFromPoint(160, 100, 120), 0.5);
  assert.equal(ctx.santaSnowLevelFromPoint(40, 100, 120), 1, "above the track clamps to full");
  assert.equal(ctx.santaSnowLevelFromPoint(300, 100, 120), 0, "below the track clamps to zero");

  // Constant snow starts falling from above: a fresh emitter seeds only
  // a tiny top band so the first flakes show within a second, and the
  // column fills gradually as they descend — never an instant
  // full-screen pre-population.
  const snowSrc = read("content/snow.js");
  assert.match(snowSrc, /function seedConstantTop\(/, "constant snow seeds a top band on enable");
  assert.match(snowSrc, /if \(fresh\) seedConstantTop\(/, "top-band seed runs when the constant emitter starts");
  assert.match(snowSrc, /makeFlake\(constantEm, rand\(0, W\), rand\(-12, 40\)\)/, "seeded flakes stay in the top band");
  assert.doesNotMatch(snowSrc, /prepopulateConstant/, "no full-column pre-population remains");
  assert.doesNotMatch(snowSrc, /makeFlake\(constantEm, rand\(0, W\), rand\(0, H\)\)/, "seeded flakes never span the full viewport height");

  // The constant-snow control is a snowflake icon at the top-right
  // corner, clear of the page scrollbar (the right-edge bar fought it).
  const stageSrc = read("content/stage.js");
  const settingsSrc = read("settings.js");
  assert.match(stageSrc, /\.snowctl \{[^}]*position: fixed; left: 0; top: 0; width: 46px/, "snowflake wrap is JS-positioned (draggable, remembered)");
  assert.match(stageSrc, /\.snowctl\.up \{ flex-direction: column-reverse/, "panel opens upward near the bottom");
  assert.match(stageSrc, /\.snowctl-icon \{[^}]*cursor: grab; touch-action: none/, "flake drags by pointer, touch included");
  assert.doesNotMatch(stageSrc, /snowctlTwinkle/, "ornament flake never blinks/pulses (John, Dec 10)");
  assert.match(stageSrc, /\.snowctl\.orn \.snowctl-icon svg \{ opacity: 1;/, "ornament flake is fully opaque");
  assert.match(stageSrc, /\.snowctl\.orn \.snowctl-icon svg g \{ stroke: #0284c7;/, "ornament flake uses solid deeper icy blue");
  assert.match(stageSrc, /\.snowctl\.orn \.snowctl-icon svg circle \{ fill: #ffffff;/, "ornament flake keeps a white core");
  assert.match(stageSrc, /\.snowctl\.near \.snowctl-icon/, "near-tree drop preview glows");
  assert.match(stageSrc, /\.snowctl-icon svg \{ width: 24px; height: 24px/, "snowflake icon is ~24px");
  assert.match(stageSrc, /\.snowctl:hover \.snowctl-icon[^{]*\{[^}]*drop-shadow\(0 0 8px rgba\(56,189,248/, "hover gives the flake an icy glow");
  assert.match(stageSrc, /\.snowctl:hover \.snowctl-icon svg[^{]*\{ opacity: \.78/, "hover turns the flake translucent");
  assert.match(stageSrc, /\.snowctl-panel \{[^}]*display: none/, "slider panel hidden until opened");
  assert.match(stageSrc, /\.snowctl\.open \.snowctl-panel \{ display: flex/, "clicking the flake opens the panel");
  assert.match(stageSrc, /\.snowctl-track \{[^}]*height: 120px/, "panel slider track is 120px");
  assert.match(stageSrc, /\.snowctl-thumb \{[^}]*width: 20px; height: 20px/, "panel thumb is a clear grabbable knob");
  assert.match(stageSrc, /\.snowctl\.ghost \{ opacity: \.16/, "control ghosts over a focused textbox like the decorations");
  assert.match(stageSrc, /\.snowctl\.ghost \.snowctl-icon[^{]*\{ pointer-events: none/, "ghosted control never blocks the textbox");

  // Icon behavior: present only while snow is on; click opens, moving
  // away collapses after a grace delay, drag/click adjusts live,
  // double-click turns snow off, keyboard opens and adjusts.
  assert.match(snowSrc, /const SnowControl =/, "snowflake control replaces the bar");
  assert.match(snowSrc, /stroke="#38bdf8"/, "snowflake is icy blue");
  assert.match(snowSrc, /className: "snowctl-icon"/, "snowflake icon button built");
  assert.match(snowSrc, /addEventListener\("mouseleave", \(\) => \{ if \(open\) scheduleClose\(\); \}, \{ signal \}\)/, "moving away collapses the panel");
  assert.match(snowSrc, /const CLOSE_MS = 400/, "collapse waits a ~400ms grace so it doesn't flicker");
  assert.match(snowSrc, /applyLevel\(levelAt\(e\.clientY\)\); \/\/ click on the track jumps to the pointer/, "track click/drag adjusts live");
  assert.match(snowSrc, /addEventListener\("dblclick"/, "double-click turns snow off");
  assert.match(snowSrc, /e\.detail === 0/, "keyboard Enter/Space toggles the panel at once");
  assert.match(snowSrc, /ArrowUp.*0\.05|0\.05.*ArrowUp/s, "arrow keys adjust while open");
  assert.match(snowSrc, /santaFocusedEditable\(\)/, "control checks for a focused textbox");
  assert.match(snowSrc, /classList\.toggle\("ghost"/, "control ghosts over a focused textbox");
  assert.doesNotMatch(snowSrc, /HOLD_MS/, "no press-and-hold gate on adjusting");

  // Movable flake + tree-ornament easter egg: drag past a threshold
  // moves (click suppressed), the spot persists, dropping near the
  // tree hangs the flake as an ornament, and a vanished tree snaps it
  // back to the right side.
  assert.match(snowSrc, /const DRAG_PX = 5/, "click vs drag threshold");
  assert.match(snowSrc, /suppressClick = true/, "a drag suppresses the click");
  assert.match(snowSrc, /santaSnowFlakeTreeSnap\(move\.cx, move\.cy, treeRect\(\), SNAP_R\)/, "drop near the tree snaps to the cone");
  assert.match(snowSrc, /save\(\{ santaSnowFlakeOrn: orn \}\)/, "ornament spot persists");
  assert.match(snowSrc, /save\(\{ santaSnowFlakeOrn: null, santaSnowFlakeY: posY \}\)/, "free placement persists Y and clears the ornament");
  assert.match(snowSrc, /function treeChanged\(\)/, "tree mount/removal re-places the flake");
  assert.match(snowSrc, /const SNAP_BACK_MS = 450/, "snap-back waits out a tree remount");
  assert.match(snowSrc, /return \{ sync, treeChanged, dismantleStarted \}/, "Advent can notify the control");
  assert.match(settingsSrc, /santaSnowFlakeY: 12/, "flake Y default");
  assert.match(settingsSrc, /santaSnowFlakeOrn: null/, "flake ornament default");
  assert.match(settingsSrc, /function santaSnowFlakeClampY\(/, "flake Y clamp helper");
  assert.match(settingsSrc, /function santaSnowFlakeTreeSnap\(/, "tree snap helper");
  assert.match(settingsSrc, /merged\.santaSnowFlakeOrn = santaSnowFlakeOrnValid\(merged\.santaSnowFlakeOrn\)/, "saved ornament validated on merge");
  const adventSrc2 = read("content/advent.js");
  assert.match(adventSrc2, /treeRect: \(\) => \(treeWrap\?\.isConnected/, "Advent exposes the tree rect");
  assert.match(adventSrc2, /SnowControl\.treeChanged\?\.\(\)/, "Advent notifies the flake on tree changes");

  // Drag-to-tree visibility (John, Dec 10): dragging the flake (or a
  // cane) to the tree must never ghost the tree, gifts or ornaments.
  // The flake drag holds Advent's fade off via dragHold for the whole
  // drag; the cane drop lands before its hold releases; and the flake
  // sits in the ornament layer (z 42, above the tree's 30) so a hung
  // flake renders in front of the foliage like the other ornaments.
  assert.match(stageSrc, /\.snowctl \{[^}]*z-index: 42/, "flake sits in the ornament layer, in front of the tree");
  assert.match(stageSrc, /\.advent-tree \{[^}]*z-index: 30/, "tree layer stays below the ornament layer");
  assert.match(adventSrc2, /dragHold: \(v\) => setDragging\(Boolean\(v\)\)/, "Advent exposes the external-drag fade hold");
  assert.match(adventSrc2, /const fade = !dragging && !sceneHolds\.size && \(hoverFade \|\| textboxFade\(\)\)/, "the hold suppresses hover and textbox fades alike");
  assert.match(snowSrc, /dragHold\?\.\(true\)/, "flake drag start holds the tree fade off");
  assert.match(snowSrc, /dragHold\?\.\(false\)/, "flake drag end releases the hold");
  const effectsSrc = read("content/effects.js");
  assert.match(effectsSrc, /Advent\.caneDrop\?\.\(r\.left \+ r\.width \/ 2, r\.top \+ 4\);\n    \/\/ Release the tree's fade hold only after the drop lands/, "cane drop lands before the fade hold releases");

  // No right-edge bar remnants anywhere, and the bar-position setting
  // is retired from defaults, merge, and storage writes.
  for (const [name, src] of [["snow.js", snowSrc], ["stage.js", stageSrc], ["settings.js", settingsSrc]]) {
    assert.doesNotMatch(src, /\.snowbar|SnowBar\.|snowbar-grip|santaSnowBarYFromDrag/, `no slider-bar remnants in ${name}`);
  }
  assert.doesNotMatch(settingsSrc, /santaSnowBarY: 0\.5/, "bar position default retired");
  assert.match(settingsSrc, /delete merged\.santaSnowBarY/, "stale bar position dropped on merge");
  assert.doesNotMatch(snowSrc, /save\(\{ santaSnowBarY/, "bar position is never written again");
  const mainSrc2 = read("content/main.js");
  assert.match(mainSrc2, /SnowControl\.sync\(on\)/, "main syncs the snowflake control");
  assert.match(mainSrc2, /\.snowctl"\)/, "transient stop preserves the snowflake control");

  // Constant snow mixes small flakes (drawn ~2-4px, slower, more drift)
  // into the same spawn rate for depth, and renders softly translucent
  // (alpha ~0.15-0.40 (60-85% transparent, skewed transparent)) so it stays gentle over page text; cloud snow
  // keeps its fuller opacity.
  assert.match(snowSrc, /const small = Boolean\(em\.constant\) && Math\.random\(\) < 0\.4/, "constant snow mixes in small flakes");
  assert.match(snowSrc, /r: small \? rand\(0\.45, 0\.85\)/, "small flakes draw at roughly 2-4px");
  assert.match(snowSrc, /a: em\.constant \? \(Math\.random\(\) < 1 \/ 3 \? rand\(0\.8, 1\) : 0\.15 \+ 0\.25 \* Math\.pow\(Math\.random\(\), 1\.7\)\) : rand\(0\.8, 1\)/, "constant flakes are softly translucent; cloud flakes unchanged");
  assert.match(snowSrc, /constantEm\.constant = true/, "the constant emitter is flagged for the small/translucent mix");

  // Settled snow is fully opaque: the ground pile gradient uses solid
  // colors, never the falling flakes' translucency.
  assert.match(snowSrc, /g\.addColorStop\(0, "#ffffff"\)/, "pile top is opaque white");
  assert.match(snowSrc, /g\.addColorStop\(1, "#e2eaf5"\)/, "pile base is opaque");
  assert.doesNotMatch(snowSrc, /rgba\(255,255,255,\.95\)|rgba\(226,234,245,\.92\)/, "no translucent pile gradient remains");

  // Constant snow is decoupled from the appearance system: its sync must
  // not wait on the appearance clock, mayShow, or the ownership grant.
  const mainSrc = read("content/main.js");
  const syncBody = mainSrc.match(/function syncConstantSnow\(\) \{[\s\S]*?\n\}/)?.[0] || "";
  assert.ok(syncBody.length > 0, "syncConstantSnow exists");
  assert.doesNotMatch(syncBody, /canAnimateHere|mayShow|appearanceDue/, "constant snow does not wait on appearances or ownership");
  assert.match(mainSrc, /load\(\(\) => \{[^}]*syncConstantSnow\(\)/, "constant snow syncs on page load");

  // Textbox protection helpers: editable detection and rect overlap.
  assert.equal(ctx.santaIsEditableEl({ tagName: "INPUT", type: "text" }), true);
  assert.equal(ctx.santaIsEditableEl({ tagName: "INPUT", type: "search" }), true);
  assert.equal(ctx.santaIsEditableEl({ tagName: "INPUT", type: "checkbox" }), false);
  assert.equal(ctx.santaIsEditableEl({ tagName: "INPUT", type: "submit" }), false);
  assert.equal(ctx.santaIsEditableEl({ tagName: "TEXTAREA" }), true);
  assert.equal(ctx.santaIsEditableEl({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(ctx.santaIsEditableEl({ tagName: "DIV", getAttribute: (k) => (k === "role" ? "textbox" : null) }), true);
  assert.equal(ctx.santaIsEditableEl({ tagName: "DIV" }), false);
  assert.equal(ctx.santaIsEditableEl(null), false);
  const treeRect = { left: 1000, right: 1280, top: 400, bottom: 800 };
  assert.equal(ctx.santaRectsIntersect({ left: 900, right: 1250, top: 700, bottom: 760 }, treeRect), true, "chat input under the tree overlaps");
  assert.equal(ctx.santaRectsIntersect({ left: 100, right: 500, top: 700, bottom: 760 }, treeRect), false);
  assert.equal(ctx.santaRectsIntersect({ left: 900, right: 1000, top: 700, bottom: 760 }, treeRect), false, "touching edges do not overlap");
  assert.equal(ctx.santaRectsIntersect(null, treeRect), false);
  const shadowHost = { tagName: "DIV", shadowRoot: { activeElement: { tagName: "TEXTAREA" } } };
  assert.equal(ctx.santaFocusedEditable({ activeElement: shadowHost }).tagName, "TEXTAREA", "focus follows into shadow roots");
  assert.equal(ctx.santaFocusedEditable({ activeElement: { tagName: "BUTTON" } }), null);

  assert.equal(ctx.santaDaysUntilChristmas(new Date(2026, 11, 25)), 0);
  assert.equal(ctx.santaDaysUntilChristmas(new Date(2026, 11, 24)), 1);

  // Full reindeer team: eight Dec 18-23, Rudolph leads as the ninth on
  // Dec 24, classic sleigh outside the window.
  assert.equal(ctx.santaSleighTeam(new Date(2026, 11, 17)), "normal");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 11, 18)), "team");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 11, 20)), "team");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 11, 23)), "team");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 11, 24)), "rudolph");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 11, 25)), "normal");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 10, 24)), "normal");
  assert.equal(ctx.santaSleighTeam(new Date(2026, 0, 24)), "normal");
  assert.equal(ctx.santaDaysUntilChristmas(new Date(2026, 11, 26)), 364);
});

test("reindeer gallop: team legs run in sync", () => {
  const stage = read("content/stage.js");
  const acts = read("content/acts.js");

  // In sync across the team: no per-deer phase offset anywhere — no --ph
  // custom property, no animation-delay on the deer rig, no phase math in
  // buildTeamSleigh. Front/hind opposition within each deer is kept via
  // the opposing teamGallop keyframes, and the bob shares the same clock.
  assert.ok(!stage.includes("--ph"), "no per-deer phase custom property");
  assert.ok(!acts.includes("--ph"), "buildTeamSleigh sets no phase offset");
  assert.ok(!/\.rig-deer\.gallop[^{]*\{[^}]*animation-delay/.test(stage), "deer gallop has no phase delay");
  assert.match(stage, /\.rig-deer\.gallop \{ animation: teamBob 0\.46s/);
  assert.match(stage, /\.rig-deer\.gallop \.leg-back\s+\{ animation: teamGallopHind 0\.46s/);
  assert.match(stage, /\.rig-deer\.gallop \.leg-front \{ animation: teamGallopFront 0\.46s/);
  assert.match(stage, /@keyframes teamGallopFront \{\s*0%, 100% \{ transform: rotate\(0deg\); \}\s*50%\s+\{ transform: translate\(-2%, -3%\) rotate\(34deg\); \}/, "front pair tucks back");
  assert.match(stage, /@keyframes teamGallopHind \{\s*0%, 100% \{ transform: rotate\(0deg\); \}\s*50%\s+\{ transform: translate\(2%, -2%\) rotate\(-32deg\); \}/, "hind pair swings forward, opposing the front");
});

test("team sleigh draws one trace per row, with a lead connection for Rudolph", () => {
  const acts = read("content/acts.js");
  const build = acts.slice(acts.indexOf("function addSleighAnimation"), acts.indexOf("async function actSleigh"));
  const makeNode = (tag, props, parent) => {
    const node = {
      tag, ...props, children: [], style: { cssText: props?.style || "" },
      appendChild(child) { this.children.push(child); },
      setAttribute(name, value) { this[name] = value; },
      addEventListener() {},
    };
    parent?.appendChild(node);
    return node;
  };
  const ctx = vm.createContext({
    el: makeNode, createRiggedSprite: (src, _width, rig, _motion, parent) => makeNode(rig, { src }, parent),
    document: { createElementNS: (_ns, tag) => makeNode(tag) },
    SANTA_TEAM_SLEIGH: "still", SANTA_TEAM_DEER: "deer", SANTA_TEAM_RUDOLPH: "rudolph",
    url: file => file,
  });
  vm.runInContext(build, ctx);
  for (const variant of ["team", "rudolph"]) {
    const body = ctx.buildTeamSleigh(makeNode("actor"), variant, 620);
    const [wave, reins, ...deer] = body.children;
    assert.equal(deer.length, variant === "rudolph" ? 9 : 8);
    assert.equal(wave.tag, "picture");
    assert.equal(wave.children[0].srcset, "images/santa-team-sleigh-wave.webp");
    assert.equal(wave.children[0].media, "(prefers-reduced-motion: no-preference)");
    assert.equal(wave.children[1].src, "still");
    assert.equal(reins.children.length, 2);
    const [far, near] = reins.children.map(trace => trace.d);
    assert.match(far, /^M24\.6 30\.7 C/);
    assert.match(near, /^M24\.6 30\.7 C/);
    assert.equal((far.match(/Q/g) || []).length, 3);
    assert.equal((near.match(/Q/g) || []).length, variant === "rudolph" ? 4 : 3);
    if (variant === "rudolph") {
      const [x, y] = near.split(" ").slice(-2).map(Number);
      assert.equal(x, 93.75);
      assert.ok(Math.abs(y - 32.425) < 0.001);
    }
  }
});

test("each flying sleigh pose uses a packaged animation and keeps its original still artwork", () => {
  const acts = read("content/acts.js");
  const start = acts.indexOf("const SLEIGH_POSES =");
  const poses = vm.runInNewContext(`${acts.slice(start, acts.indexOf("let lastPose", start))}\nSLEIGH_POSES`);
  const flight = JSON.parse(JSON.stringify(poses.filter(pose => !pose.ground)));
  assert.deepEqual(flight.map(({ img }) => img), [
    "images/sleigh.webp", "images/sleigh-lounge.webp", "images/sleigh-handstand.webp", "images/sleigh-elf.webp",
  ]);
  assert.equal(poses.find(pose => pose.ground).img, "images/sleigh-swap.webp");
  const manifest = JSON.parse(read("manifest.json"));
  const resources = manifest.web_accessible_resources.flatMap(group => group.resources);
  for (const { img, animation } of [...flight, { animation: "images/santa-team-sleigh-wave.webp" }]) {
    if (img) assert.ok(resources.includes(img));
    assert.ok(resources.includes(animation));
    const webp = fs.readFileSync(path.join(ROOT, animation));
    assert.equal(webp.toString("ascii", 8, 16), "WEBPVP8X");
    assert.ok(webp[20] & 0x02);
  }
  assert.match(acts, /addSleighAnimation\(actor, url\(pose\.img\), pose\.animation, "sleigh-gallop"/);
});

test("sleigh trail emitter rides the runners", () => {
  const acts = read("content/acts.js");
  const snow = read("content/snow.js");

  // Trail: powder spawns at the analytic runner anchor (flight
  // keyframes + tilt rotation, never the live rect — the rect's
  // bounding-box bottom sinks below the runners as descent tilt
  // grows), inherits the sleigh's full velocity vector, and spawns
  // distance-scaled so the stream stays continuous at descent speed.
  assert.match(acts, /const flightAt = \(\) => \{/, "analytic flight anchor exists");
  assert.match(acts, /Snow\.trail\(a\.x, a\.y - 2, a\.vx, a\.vy/, "trail spawns at the analytic runner anchor with full velocity");
  assert.match(acts, /distAcc \/ 12/, "spawn count scales with travel distance");
  assert.ok(!acts.includes("runnerX(r)"), "sleigh trails no longer anchor on the live rect");
  assert.ok(!acts.includes("Snow.kick(bx"), "sleigh no longer uses the detaching kick puffs");
  assert.match(snow, /function trail\(x, y, vx = 0, vy = 0, n = 4, dir = 1\)/, "trail emitter takes the full velocity vector");
  assert.match(snow, /vx: vx - dir \* rand\(15, 55\)/, "trail inherits sleigh horizontal velocity plus backward spray");
  assert.match(snow, /holdVy: vy/, "young puffs hold the spawn vy");
  assert.match(snow, /life: rand\(0\.55, 0\.9\)/, "trail puffs are short-lived");
});

test("rudolph nose glow: pulsing halo layered on the lead deer rig", () => {
  const stage = read("content/stage.js");
  const acts = read("content/acts.js");

  assert.match(acts, /className: "rudolph-glow"/, "glow element is added to Rudolph's rig");
  assert.match(stage, /\.rudolph-glow \{[^}]*left: 92%; top: 40%/, "glow centered on the sprite nose");
  assert.match(stage, /\.rudolph-glow \{[^}]*radial-gradient/, "glow is a soft radial halo");
  assert.match(stage, /animation: rudolphPulse 1\.2s/, "glow pulses on a 1.2s cycle");
  assert.match(stage, /\.rudolph-glow \{[^}]*z-index: 5/, "glow layers above the deer sprite");
});

test("background.js badge states, snooze alarm, and santa-may-show gating", async () => {
  let badgeText = "";
  let badgeColor = "";
  let createdAlarm = null;
  let clearedAlarm = false;
  let windowState = { id: 1, focused: true, state: "normal" };
  const sessionStore = {};
  let syncData = { santaEnabled: true, santaSnoozeUntil: 0 };

  const ctx = {
    importScripts: (p) => vm.runInContext(read(p), ctx),
    chrome: {
      action: {
        setBadgeText: ({ text }) => { badgeText = text; },
        setBadgeBackgroundColor: ({ color }) => { badgeColor = color; },
      },
      alarms: {
        clear: () => { clearedAlarm = true; },
        create: (name, opts) => { createdAlarm = { name, opts }; },
        onAlarm: { addListener: (fn) => { ctx._onAlarm = fn; } },
      },
      storage: {
        sync: { get: (defaults, cb) => cb({ ...defaults, ...syncData }) },
        session: {
          async get(k) { return { [k]: sessionStore[k] }; },
          async set(obj) { Object.assign(sessionStore, obj); },
        },
        onChanged: { addListener: (fn) => { ctx._onStorageChanged = fn; } },
      },
      runtime: {
        onInstalled: { addListener: () => {} },
        onStartup: { addListener: () => {} },
        onMessage: { addListener: (fn) => { ctx._onMsg = fn; } },
      },
      tabs: { get: async (id) => ({ id, active: true, windowId: 1 }) },
      windows: {
        getLastFocused: async () => ({ id: 1, ...windowState }),
        getAll: async () => [windowState],
      },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("background.js"), ctx);

  ctx.refreshBadge();
  assert.equal(badgeText, "ON");
  assert.equal(badgeColor, "#16a34a");
  assert.equal(clearedAlarm, true);

  syncData = { santaEnabled: true, santaSnoozeUntil: Date.now() + 60000 };
  ctx.refreshBadge();
  assert.equal(badgeText, "ZZZ");
  assert.equal(createdAlarm.name, "santa-snooze-end");

  syncData = { santaEnabled: false, santaSnoozeUntil: 0 };
  ctx.refreshBadge();
  assert.equal(badgeText, "OFF");
  assert.equal(badgeColor, "#dc2626");

  const ask = (sender, gapMs = 60000) =>
    new Promise((res) => ctx._onMsg({ type: "santa-may-show", gapMs }, sender, res));

  assert.equal((await ask({ tab: { active: true, windowId: 1 }, frameId: 0 })).ok, true);
  assert.equal((await ask({ tab: { active: true, windowId: 1 }, frameId: 0 })).ok, false);
  assert.equal((await ask({ tab: { active: false, windowId: 1 }, frameId: 0 }, 0)).ok, false);
  assert.equal((await ask({ tab: { active: true, windowId: 1 }, frameId: 2 }, 0)).ok, false);

  windowState = { id: 1, focused: false, state: "normal" };
  assert.equal((await ask({ tab: { active: true, windowId: 1 }, frameId: 0 }, 0)).ok, false);

  windowState = { id: 1, focused: true, state: "minimized" };
  assert.equal((await ask({ tab: { active: true, windowId: 1 }, frameId: 0 }, 0)).ok, false);
});

test("popup.js inert state, pause/snooze controls, and settings persistence", async () => {
  const elements = new Map();
  function makeEl(id, extra = {}) {
    const classes = new Set();
    const listeners = {};
    const el = {
      id,
      value: "",
      textContent: "",
      checked: false,
      disabled: false,
      hidden: false,
      inert: false,
      href: "",
      title: "",
      dataset: {},
      parentElement: { classList: { toggle: () => {} } },
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      setAttribute() {},
      dispatch: (ev) => (listeners[ev] || []).forEach((fn) => fn({ target: el, preventDefault() {} })),
      ...extra,
    };
    elements.set(`#${id}`, el);
    return el;
  }

  const enabled = makeEl("enabled");
  const freq = makeEl("freq");
  const freqText = makeEl("freqText");
  const body = makeEl("body");
  const sound = makeEl("sound");
  const countdown = makeEl("countdown");
  const pauseSiteBtn = makeEl("pauseSiteBtn");
  const snoozeBtn = makeEl("snoozeBtn");
  const pauseNote = makeEl("pauseNote");
  const caneStat = makeEl("caneStat");
  const constantSnow = makeEl("constantSnow");
  const snowHint = makeEl("snowHint");
  const lightOpts = makeEl("lightOpts");
  const lightStyle = makeEl("lightStyle");
  const lightMode = makeEl("lightMode");
  const tryMsg = makeEl("tryMsg");
  const pageBanner = makeEl("pageBanner");
  const pageBannerText = makeEl("pageBannerText");
  const reloadTabBtn = makeEl("reloadTabBtn");
  const tipLink = makeEl("tipLink");
  const brandLink = makeEl("brandLink");
  const reviewLink = makeEl("reviewLink");
  const createdTabs = [];

  const actBoxes = ["peek", "walk", "sleigh"].map((act) => makeEl(`act-${act}`, { dataset: { act } }));
  const decorBoxes = ["lights", "trees", "ornaments"].map((decor) => makeEl(`decor-${decor}`, { dataset: { decor } }));
  const sizeButtons = ["1", "2", "3"].map((size) => makeEl(`size-${size}`, { dataset: { size } }));

  const stored = {};
  const ctx = {
    document: {
      querySelector: (s) => elements.get(s),
      querySelectorAll: (s) => {
        if (s === "[data-size]") return sizeButtons;
        if (s === "[data-act]") return actBoxes;
        if (s === "[data-decor]") return decorBoxes;
        if (s === "[data-try]") return [];
        return [];
      },
    },
    window: { close: () => {} },
    URL,
    chrome: {
      tabs: {
        query: async () => [{ id: 1, url: "https://example.com/page" }],
        create: async (opts) => { createdTabs.push(opts); },
        sendMessage: (_id, _msg, cb) => cb({ ok: true }),
        reload: async () => {},
      },
      storage: {
        sync: {
          get: (defaults, cb) => cb({ ...defaults, santaEnabled: false, santaCanesCaught: 3 }),
          set: (obj) => Object.assign(stored, obj),
        },
        onChanged: { addListener: () => {} },
      },
      runtime: {},
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);
  await runPopup(ctx);

  await new Promise((r) => setTimeout(r, 10));

  // body.inert must disable #body without disabling #enabled
  assert.equal(enabled.checked, false);
  assert.equal(body.inert, true);
  assert.equal(body.classList.contains("off"), true);
  assert.equal(enabled.disabled, false);
  assert.equal(caneStat.hidden, false);
  assert.match(caneStat.textContent, /3 candy canes/);

  // Re-enabling clears body.inert
  enabled.checked = true;
  enabled.dispatch("change");
  assert.equal(stored.santaEnabled, true);
  assert.equal(body.inert, false);
  assert.equal(body.classList.contains("off"), false);

  // Constant snow: toggle defaults off; turning it on saves and shows the bar hint.
  assert.equal(constantSnow.checked, false);
  assert.equal(snowHint.hidden, true);
  constantSnow.checked = true;
  constantSnow.dispatch("change");
  assert.equal(stored.santaConstantSnow, true);
  assert.equal(snowHint.hidden, false);

  // Per-site pause & snooze
  pauseSiteBtn.dispatch("click");
  assert.deepEqual(Array.from(stored.santaPausedSites), ["example.com"]);
  snoozeBtn.dispatch("click");
  assert.ok(stored.santaSnoozeUntil > Date.now());
  reviewLink.dispatch("click");
  reviewLink.dispatch("click");
  assert.equal(createdTabs.length,1,"Rapid popup review clicks open exactly one tab");
  assert.equal(createdTabs[0].active,true);
  assert.equal(createdTabs[0].url,"https://chromewebstore.google.com/detail/gakhblepkjfbehjcmddijolcmhhjdaoh/reviews");
  // Reachable page (ping answered): no banner shown.
  assert.equal(pageBanner.hidden, true);
});

test("popup.js page banner: stale tab offers reload, browser page explains up front", async () => {
  async function popupWith({ url, pingOk }) {
    const elements = new Map();
    const makeEl = (id, extra = {}) => {
      const classes = new Set(); const listeners = {};
      const el = { id, value: "", textContent: "", checked: false, disabled: false, hidden: false, inert: false, href: "", title: "", dataset: {},
        parentElement: { classList: { toggle: () => {} } },
        classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : f ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
        addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); }, setAttribute() {}, dispatch: (ev) => (listeners[ev] || []).forEach((fn) => fn({ target: el, preventDefault() {} })), ...extra };
      elements.set(`#${id}`, el); return el;
    };
    for (const id of ["enabled", "freq", "freqText", "body", "sound", "countdown", "pauseSiteBtn", "snoozeBtn", "pauseNote", "caneStat", "constantSnow", "snowHint", "lightOpts", "lightStyle", "lightMode", "tryMsg", "tipLink", "brandLink", "reviewLink", "pageBanner", "pageBannerText", "reloadTabBtn"]) makeEl(id);
    const tryBtn = makeEl("try-walk", { dataset: { try: "walk" } });
    const reloaded = [];
    const runtime = {};
    const ctx = {
      document: { querySelector: (sel) => elements.get(sel), querySelectorAll: (sel) => (sel === "[data-try]" ? [tryBtn] : []) },
      window: { close: () => {} }, URL, setTimeout,
      chrome: {
        tabs: {
          query: async () => [{ id: 7, url }],
          create: async () => {},
          sendMessage: (_id, _msg, cb) => { runtime.lastError = pingOk ? undefined : { message: "Receiving end does not exist" }; cb(pingOk ? { ok: true } : undefined); },
          reload: async (id) => { reloaded.push(id); },
        },
        storage: { sync: { get: (_d, cb) => cb({ santaEnabled: true }), set: () => {} }, onChanged: { addListener: () => {} } },
        runtime,
      },
    };
    vm.createContext(ctx);
    vm.runInContext(read("settings.js"), ctx);
    await runPopup(ctx);
    await new Promise((r) => setTimeout(r, 30));
    return { elements, tryBtn, reloaded, runtime };
  }

  // Stale tab (http page, ping unanswered): banner up front, reload offered, Try disabled.
  // The popup pings for a few seconds first (Santa may still be arriving), so wait it out.
  const stale = await popupWith({ url: "https://example.com/page", pingOk: false });
  await new Promise((r) => setTimeout(r, 3200));
  assert.equal(stale.elements.get("#pageBanner").hidden, false);
  assert.match(stale.elements.get("#pageBannerText").textContent, /isn't on this tab yet/);
  assert.equal(stale.elements.get("#reloadTabBtn").hidden, false);
  assert.equal(stale.tryBtn.disabled, true);
  stale.elements.get("#reloadTabBtn").dispatch("click");
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(stale.reloaded, [7]);

  // Browser page (chrome://newtab): can't-run wording immediately, no reload offer.
  const blocked = await popupWith({ url: "chrome://newtab/", pingOk: false });
  assert.equal(blocked.elements.get("#pageBanner").hidden, false);
  assert.match(blocked.elements.get("#pageBannerText").textContent, /can't run on this page/);
  assert.equal(blocked.elements.get("#reloadTabBtn").hidden, true);
  assert.equal(blocked.tryBtn.disabled, true);
});

test("popup.js gift drop-off button: forces today's delivery, and replays it after delivery", async () => {
  const fakeNow = new Date(2026, 11, 7, 10).getTime();
  const FakeDate = controlledDate(() => fakeNow);
  async function popupWith({ adventState = null, adventOn = true, giftReply = { ok: true }, nowMs = fakeNow } = {}) {
    const PopupDate = controlledDate(() => nowMs);
    const elements = new Map();
    const makeEl = (id, extra = {}) => {
      const classes = new Set(); const listeners = {};
      const el = { id, value: "", textContent: "", checked: false, disabled: false, hidden: false, inert: false, href: "", title: "", dataset: {},
        parentElement: { classList: { toggle: () => {} } },
        classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : f ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
        addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); }, setAttribute() {}, dispatch: (ev) => (listeners[ev] || []).forEach((fn) => fn({ target: el, preventDefault() {} })), ...extra };
      elements.set(`#${id}`, el); return el;
    };
    for (const id of ["enabled", "freq", "freqText", "body", "sound", "countdown", "pauseSiteBtn", "snoozeBtn", "pauseNote", "caneStat", "constantSnow", "snowHint", "lightOpts", "lightStyle", "lightMode", "tryMsg", "tipLink", "brandLink", "reviewLink", "pageBanner", "pageBannerText", "reloadTabBtn"]) makeEl(id);
    const giftBtn = makeEl("giftDropBtn", { dataset: { try: "gift" }, closest: () => null });
    const sent = [];
    let closed = false;
    const ctx = {
      Date: PopupDate,
      document: { querySelector: (sel) => elements.get(sel), querySelectorAll: (sel) => (sel === "[data-try]" ? [giftBtn] : []) },
      window: { close: () => { closed = true; } }, URL, setTimeout,
      chrome: {
        tabs: {
          query: async () => [{ id: 7, url: "https://example.com/page" }],
          create: async () => {},
          sendMessage: (_id, msg, cb) => { sent.push(msg); cb(msg.type === "santa-ping" ? { ok: true } : giftReply); },
          reload: async () => {},
        },
        storage: {
          sync: { get: (_d, cb) => cb({ santaEnabled: true, santaActs: { advent: adventOn } }), set: () => {} },
          local: { get: (_d, cb) => cb({ santaAdvent: adventState }) },
          onChanged: { addListener: () => {} },
        },
        runtime: {},
      },
    };
    vm.createContext(ctx);
    vm.runInContext(read("settings.js"), ctx);
    await runPopup(ctx);
    await new Promise((r) => setTimeout(r, 30));
    return { elements, giftBtn, sent, closed: () => closed };
  }

  // Not yet delivered today: enabled, and clicking forces the real drop-off.
  const ready = await popupWith();
  assert.equal(ready.giftBtn.disabled, false);
  assert.equal(ready.giftBtn.textContent, "Gift drop-off");
  ready.giftBtn.dispatch("click");
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(ready.sent.filter((m) => m.type === "santa-summon").map((m) => m.act), ["gift"]);
  assert.equal(ready.closed(), true, "Santa is on his way: the popup closes");

  // Already delivered today: still live — Santa brings it out again for
  // anyone who was away for the first delivery.
  const done = await popupWith({ adventState: { v: 1, year: 2026, opened: {}, hung: {}, pos: {}, shown: { 7: fakeNow }, waved: 0 } });
  assert.equal(done.giftBtn.disabled, false, "replay stays available after delivery");
  assert.equal(done.giftBtn.textContent, "Gift drop-off");
  assert.match(done.giftBtn.title, /See today's delivery again/);
  done.giftBtn.dispatch("click");
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(done.sent.filter((m) => m.type === "santa-summon").map((m) => m.act), ["gift"], "replay forces a fresh delivery");
  assert.equal(done.closed(), true);

  // Opened and hung today: still replayable (the ornament comes down).
  const hung = await popupWith({ adventState: { v: 1, year: 2026, opened: { 7: fakeNow }, hung: { 7: 0 }, pos: {}, shown: { 7: fakeNow }, waved: 0 } });
  assert.equal(hung.giftBtn.disabled, false);
  assert.match(hung.giftBtn.title, /See today's delivery again/);

  // Season closed (tree dismantled): disabled with the way back named.
  const closedSeason = await popupWith({ adventState: { v: 1, year: 2026, opened: {}, hung: {}, pos: {}, shown: { 7: fakeNow }, waved: 0, closed: fakeNow } });
  assert.equal(closedSeason.giftBtn.disabled, true);
  assert.match(closedSeason.giftBtn.title, /tree is down for the season/);

  // January catch-up: the latest unopened gift replays; all open disables.
  const jan = new Date(2027, 0, 3, 10).getTime();
  const janState = (opened) => ({ v: 1, year: 2026, opened, hung: {}, pos: {}, shown: {}, waved: 1 });
  const janReplay = await popupWith({ nowMs: jan, adventState: janState({ 1: 1, 2: 1, 3: 1 }) });
  assert.equal(janReplay.giftBtn.disabled, false, "January replays the latest waiting gift");
  assert.match(janReplay.giftBtn.title, /Dec 24 delivery again/);
  const allOpened = {};
  for (let d = 1; d <= 24; d++) allOpened[d] = 1;
  const janDone = await popupWith({ nowMs: jan, adventState: janState(allOpened) });
  assert.equal(janDone.giftBtn.disabled, true);
  assert.match(janDone.giftBtn.title, /Every gift is already open/);

  // Advent switched off: disabled with the reason on the button.
  const off = await popupWith({ adventOn: false });
  assert.equal(off.giftBtn.disabled, true);
  assert.match(off.giftBtn.title, /Turn on the Advent calendar/);

  // The tab can't run the delivery right now (state raced): the popup
  // explains instead of closing.
  const raced = await popupWith({ giftReply: { ok: false, gift: "busy", message: "Santa is already on his way with today's gift." } });
  raced.giftBtn.dispatch("click");
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(raced.closed(), false);
  assert.match(raced.elements.get("#tryMsg").textContent, /already on his way/);
});

test("content scripts lifecycle: stopAll during blower, hover translucency, cloud single-click, and cane-pop decor stability", async () => {
  const animations = [];
  const docListeners = {};
  const winListeners = {};
  let syncSettings = {};
  let onStorageChanged = null;
  let onRuntimeMsg = null;

  class FakeClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    _sync() { this.set = new Set((this.el.className || "").split(/\s+/).filter(Boolean)); }
    add(...cls) { cls.forEach((c) => this.set.add(c)); this.el.className = [...this.set].join(" "); }
    remove(...cls) { cls.forEach((c) => this.set.delete(c)); this.el.className = [...this.set].join(" "); }
    contains(c) { return this.set.has(c); }
    toggle(c, force) {
      const on = force === undefined ? !this.set.has(c) : Boolean(force);
      if (on) this.set.add(c); else this.set.delete(c);
      this.el.className = [...this.set].join(" ");
      return on;
    }
  }

  function makeNode(tag) {
    const listeners = {};
    const node = {
      tagName: tag.toUpperCase(),
      children: [],
      parentNode: null,
      style: { cssText: "" },
      _className: "",
      get className() { return this._className; },
      set className(v) { this._className = v; this.classList._sync(); },
      get isConnected() {
        let cur = this;
        while (cur) {
          if (cur === doc.body || cur === doc.documentElement) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
        return child;
      },
      append(...nodes) { nodes.forEach((n) => this.appendChild(n)); },
      prepend(...nodes) {
        nodes.forEach((n) => { n.parentNode = this; });
        this.children.unshift(...nodes);
      },
      remove() {
        if (!this.parentNode) return;
        this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
        this.parentNode = null;
      },
      attachShadow() {
        const sr = makeNode("shadow-root");
        sr.parentNode = this;
        Object.defineProperty(sr, "isConnected", { get: () => this.isConnected });
        this.shadowRoot = sr;
        return sr;
      },
      setAttribute() {},
      addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
      dispatch(ev, eventObj = {}) {
        (listeners[ev] || []).forEach((fn) =>
          fn({ stopPropagation() {}, preventDefault() {}, ...eventObj })
        );
      },
      getBoundingClientRect() {
        return { left: 10, top: 650, right: 110, bottom: 800, width: 100, height: 150 };
      },
      getAnimations() { return []; },
      getContext() {
        return {
          setTransform() {}, clearRect() {}, createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
          beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {},
          save() {}, restore() {}, arc() {}, rotate() {}, drawImage() {},
        };
      },
      animate(_frames, _opts) {
        const anim = {
          playState: "running",
          currentTime: 0,
          onfinish: null,
          oncancel: null,
          pause() { this.playState = "paused"; },
          play() { this.playState = "running"; },
          updatePlaybackRate() {},
          cancel() {
            this.playState = "idle";
            this.oncancel?.();
          },
          finish() {
            this.playState = "finished";
            this.onfinish?.();
          },
        };
        animations.push(anim);
        return anim;
      },
    };
    node.classList = new FakeClassList(node);
    return node;
  }

  const doc = {
    visibilityState: "visible",
    fullscreenElement: null,
    documentElement: makeNode("html"),
    body: makeNode("body"),
    createElement: (t) => makeNode(t),
    createElementNS: (_ns, t) => makeNode(t),
    hasFocus: () => true,
    elementFromPoint: () => null,
    addEventListener: (ev, fn) => { (docListeners[ev] ||= []).push(fn); },
  };
  doc.body.parentNode = doc.documentElement;
  doc.documentElement.isConnected = true;

  const win = {
    innerWidth: 1000,
    innerHeight: 800,
    devicePixelRatio: 1,
    location: { hostname: "example.com" },
    matchMedia: () => ({ matches: false }),
    addEventListener: (ev, fn) => { (winListeners[ev] ||= []).push(fn); },
  };
  Object.assign(win, { document: doc, window: win });

  const season = new Date(2026, 11, 10, 12).getTime();
  const ctx = {
    ...win,
    Date: controlledDate(() => season),
    document: doc,
    window: win,
    performance,
    AbortController,
    Float32Array,
    structuredClone,
    setTimeout: (...a) => { const t = setTimeout(...a); t.unref?.(); return t; },
    clearTimeout,
    setInterval: (...a) => { const t = setInterval(...a); t.unref?.(); return t; },
    clearInterval,
    requestAnimationFrame: (fn) => { const t = setTimeout(() => fn(performance.now()), 16); t.unref?.(); return t; },
    cancelAnimationFrame: (id) => clearTimeout(id),
    chrome: {
      runtime: {
        id: "test-extension", getURL: (p) => `chrome-extension://id/${p}`,
        sendMessage: (m, cb) => cb({ ok: true, active: true, revision: 1, due: Date.now()+180000 }),
        onMessage: { addListener: (fn) => { onRuntimeMsg = fn; } },
      },
      storage: {
        sync: {
          get: (defaults, cb) => cb({ ...defaults, ...syncSettings }),
          set: () => {},
        },
        onChanged: { addListener: (fn) => { onStorageChanged = fn; } },
      },
    },
  };

  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);
  for (const f of CONTENT_FILES) vm.runInContext(read(f), ctx, { filename: f });

  // Enable trees to verify hover translucency + decor stability on santaCanesCaught
  syncSettings = { santaEnabled: true, santaDecor: { lights: true, trees: true, ornaments: true } };
  onStorageChanged({ santaDecor: { newValue: syncSettings.santaDecor } }, "sync");

  const host = doc.body.children.find((c) => c.tagName === "SANTA-POP-IN");
  assert.ok(host, "Stage host should be mounted");
  const layer = host.shadowRoot.children[1];
  const initialDecor = layer.children.find((c) => c.className === "decor");
  assert.ok(initialDecor, "Decor should be rendered");

  // Popping a candy cane must NOT tear down and rebuild .decor
  onStorageChanged({ santaCanesCaught: { newValue: 5 } }, "sync");
  const sameDecor = layer.children.find((c) => c.className === "decor");
  assert.equal(sameDecor, initialDecor);

  // Exercise the same production gust callback used by the natural scheduler.
  assert.equal(vm.runInContext("Decor.gust()", ctx), true, "Gust runs when the trees are on");
  await new Promise((r) => setTimeout(r, 1100)); // let the powder lift off both pines

  // Trigger blower via santa-summon (seeds snow + starts blower), then verify snow hover & stopAll
  onRuntimeMsg({ type: "santa-summon", act: "blower" }, {}, () => {});
  const snowCanvas = layer.children.find((c) => c.tagName === "CANVAS");
  assert.ok(snowCanvas, "Snow canvas should be created");

  // Mouse over bottom snow pile -> .back added
  docListeners.mousemove.forEach((fn) => fn({ clientX: 50, clientY: 795 }));
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(snowCanvas.classList.contains("back"), true);
  // Mouse away -> .back removed
  docListeners.mouseleave.forEach((fn) => fn({}));
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(snowCanvas.classList.contains("back"), false);

  // Disable Santa mid-blower -> host removed cleanly
  syncSettings = { santaEnabled: false };
  onStorageChanged({ santaEnabled: { newValue: false } }, "sync");
  assert.equal(doc.body.children.some((c) => c.tagName === "SANTA-POP-IN"), false);

  // Re-enable and summon cloud, then single-click to dissipate
  syncSettings = { santaEnabled: true, santaDecor: { lights: false, trees: false } };
  onStorageChanged({ santaEnabled: { newValue: true } }, "sync");
  onRuntimeMsg({ type: "santa-summon", act: "cloud" }, {}, () => {});
  const host2 = doc.body.children.find((c) => c.tagName === "SANTA-POP-IN");
  const layer2 = host2.shadowRoot.children[1];
  const cloudActor = layer2.children.find((c) => c.classList.contains("click"));
  assert.ok(cloudActor, "Cloud actor should be mounted");

  cloudActor.dispatch("click");
  await new Promise((r) => setTimeout(r, 400));
  // Finish the fade-out animation (last pushed animation) -> finishes trip & removes cloud
  const fadeAnim = animations[animations.length - 1];
  fadeAnim.finish();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(cloudActor.isConnected, false, "Cloud should be removed after single-click dissipation");

  // A blizzard (4 quick clicks) brings out a click-through companion cloud behind
  // the main one; one more click sends them all off together.
  await new Promise((r) => setTimeout(r, 20));
  onRuntimeMsg({ type: "santa-summon", act: "cloud" }, {}, () => {});
  const stormCloud = layer2.children.find((c) => c.classList.contains("click") && c !== cloudActor);
  assert.ok(stormCloud, "Second cloud should be mounted");
  const companionsOf = () => stormCloud.children.filter((c) => c.className === "companion");
  for (let i = 0; i < 2; i++) stormCloud.dispatch("click");
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(companionsOf().length, 0, "A light flurry has no companion clouds");
  for (let i = 0; i < 2; i++) stormCloud.dispatch("click");
  await new Promise((r) => setTimeout(r, 400));
  const comps = companionsOf();
  assert.equal(comps.length, 1, "Blizzard: the first companion emerges, the second waits its turn");
  const css = String(comps[0].style.cssText ?? comps[0].style);
  assert.match(css, /pointer-events:none/);
  assert.match(css, /z-index:-1/);
  stormCloud.dispatch("click");
  await new Promise((r) => setTimeout(r, 400));
  animations[animations.length - 1].finish();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(stormCloud.isConnected, false, "Storm cloud and its companions leave together");
});

test("content/core.js Sound.loopFor idempotent stop and crossScreen() helper", async () => {
  let rafCalls = 0;
  let pausedCount = 0;
  class FakeAudio {
    constructor(src) { this.src = src; this.volume = 1; this.loop = false; }
    cloneNode() { return new FakeAudio(this.src); }
    play() { return Promise.resolve(); }
    pause() { pausedCount++; }
  }
  let now = 1000;
  const ctx = {
    Audio: FakeAudio,
    window: { innerWidth: 1000, location: { hostname: "example.com" } },
    performance: { now: () => now },
    requestAnimationFrame: (fn) => { rafCalls++; now += 500; const t = setTimeout(() => fn(now), 0); t.unref?.(); return t; },
    chrome: { runtime: { getURL: (p) => `chrome-extension://id/${p}` } },
  };
  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);
  vm.runInContext(read("content/core.js"), ctx);
  vm.runInContext(read("content/stage.js"), ctx);

  vm.runInContext("settings.santaSound = true;", ctx);
  const { Sound, crossScreen } = vm.runInContext("({ Sound, crossScreen })", ctx);
  const ac = new AbortController();
  const stop = Sound.walk(ac.signal);
  stop();
  stop(); // second call must be a no-op (only 1 rAF fade chain)
  ac.abort();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(rafCalls, 1);
  assert.equal(pausedCount, 1);

  let animArgs = null;
  const fakeActor = {
    animate(frames, opts) { animArgs = { frames, opts }; return { playState: "running" }; },
  };
  const { duration } = crossScreen(fakeActor, false, 120, { speed: 100, pad: 10, overrun: 30 });
  assert.equal(duration, ((1010 - (-160)) / 100) * 1000);
  assert.match(animArgs.frames[0].transform, /scaleX\(-1\)/);
});

test("popup.html accordion groups: controls land in their groups, tree controls renamed", () => {
  const html = read("popup.html");
  const groupSlice = (name) => {
    const start = html.indexOf(`data-group="${name}"`);
    assert.ok(start >= 0, `group ${name} exists`);
    const boundary = html.indexOf('class="group" data-group="', start);
    const next = boundary === -1 ? html.indexOf("</template>", start) : boundary;
    return html.slice(start, next === -1 ? html.length : next);
  };
  const order = ["acts", "advent", "snow", "decor", "advanced"].map((g) => html.indexOf(`data-group="${g}"`));
  assert.deepEqual([...order].sort((a, b) => a - b), order, "groups appear in order: Santa acts, Advent, Snow, Decorations, Advanced");

  const acts = groupSlice("acts");
  for (const act of ["peek", "walk", "sleigh", "sign", "drop", "canes", "dance", "quotes", "blower", "elves"]) {
    assert.ok(acts.includes(`data-act="${act}"`), `${act} toggle in Santa acts`);
  }
  for (const t of ["peek", "walk", "sleigh", "sign", "drop", "cane", "blower"]) {
    assert.ok(acts.includes(`data-try="${t}"`), `${t} Try button kept with its act`);
  }
  assert.ok(acts.includes('id="freq"') && acts.includes('id="sound"') && acts.includes("data-size"), "frequency, size and sounds close out Santa acts");
  assert.ok(!acts.includes('data-act="advent"') && !acts.includes('data-act="cloud"'), "Advent and snow toggles moved out of Santa acts");

  const advent = groupSlice("advent");
  assert.ok(advent.includes("<span>Advent tree</span>"), "group renamed to Advent tree");
  assert.ok(advent.includes('data-act="advent"') && advent.includes("<b>Tree (Dec 1–25)</b>"), "Tree toggle in Advent tree group");
  assert.ok(!advent.includes('data-act="fingers"') && !advent.includes('data-try="fingers"'), "no finger countdown control: it is part of the side peek");
  assert.ok(!html.includes('data-act="fingers"'), "finger countdown has no separate preference");
  const main = read("content/main.js");
  assert.ok(main.includes('fingersOk: santaActEnabled(settings, "fingers")'), "finger countdown claim is gated on the peek toggle");
  assert.ok(main.includes('santaActEnabled(settings, "fingers") && santaFingerCount() ? "fingers"'), "finger fallback act is gated on the peek toggle");
  assert.ok(!main.includes("santaActs.fingers"), "nothing gates on the retired fingers toggle");
  assert.ok(advent.includes('id="giftDropBtn"'), "Gift drop-off lives in the Advent group");
  // Standalone actions are full rows aligned with checkbox rows
  // (John, Dec 10) — not floating pills.
  for (const id of ["giftDropBtn", "dismantleBtn", "resetTreeBtn"]) {
    assert.ok(html.includes(`class="action-row" id="${id}"`), `${id} is an aligned action row`);
  }
  const popupCss = read("popup.css");
  assert.match(popupCss, /\.action-row \{[^}]*padding: 2\.5px 2px 2\.5px 22px;/, "action rows share the checkbox label inset");
  assert.match(popupCss, /\.action-row::after \{ content: "›";/, "action rows carry a chevron affordance");
  assert.ok(!html.includes("gift-row"), "the old pill-row wrapper is gone");
  assert.ok(advent.includes('id="dismantleBtn">Take down tree<'), "Take down tree in the Advent group");
  assert.ok(advent.includes('id="resetTreeBtn">Refresh tree<'), "Refresh tree in the Advent group");
  assert.ok(advent.includes('id="treeMsg"'), "tree status line kept with the tree controls");
  assert.ok(!advent.includes("group-note"), "no explanatory note under the tree controls");
  assert.ok(advent.indexOf('id="giftDropBtn"') < advent.indexOf('id="dismantleBtn"'), "tree controls come after Gift drop-off");

  const snow = groupSlice("snow");
  assert.ok(snow.includes('data-act="cloud"') && snow.includes('data-try="cloud"'), "snow cloud and its Try in Snow group");
  assert.ok(snow.includes('id="constantSnow"') && snow.includes('id="snowHint"'), "constant snow and its hint in Snow group");
  assert.ok(snow.includes('data-act="cardSnow"'), "snow-on-boxes toggle in Snow group");

  const decor = groupSlice("decor");
  for (const d of ["lights", "garland", "trees", "ornaments"]) {
    assert.ok(decor.includes(`data-decor="${d}"`), `${d} in Decorations`);
  }
  assert.ok(decor.includes('id="lightStyle"') && decor.includes('id="lightMode"'), "light options in Decorations");

  const advanced = groupSlice("advanced");
  assert.match(html, /<template id="advancedTemplate">\s*<div class="group" data-group="advanced">/, "Advanced begins in an inert template");
  assert.ok(advanced.includes('data-try="fingers">Preview finger countdown<'), "finger countdown preview in Advanced");
  assert.ok(advanced.includes('id="fingersPreviewCount"'), "preview count select in Advanced");
  assert.ok(advanced.includes('data-try="sleigh-team">Preview full sleigh<'), "full sleigh preview in Advanced");
  assert.ok(advanced.includes('data-try="sleigh-rudolph">Preview Rudolph (Dec 24)<'), "Rudolph preview in Advanced");
  assert.ok(!advanced.includes('id="dismantleBtn"') && !advanced.includes('id="resetTreeBtn"'), "tree controls moved out of Advanced");

  assert.ok(!html.includes("Dismantle tree") && !html.includes(">Reset tree<"), "old tree-control labels are gone");
  assert.ok(html.indexOf('id="pauseSiteBtn"') < order[0], "pause/snooze stay above the accordions");
  assert.ok(html.indexOf('id="jingleLink"') > order[4], "Jingle Jinx footer link stays at the bottom");
  assert.equal((html.match(/aria-expanded=/g) || []).length, 5, "every group head carries aria-expanded");
  assert.ok(!/class="group open"/.test(html), "no group starts open — all groups collapsed by default");
  assert.equal((html.match(/aria-expanded="false"/g) || []).length, 5, "every group head starts collapsed");
  assert.match(read("popup.js"), /const groupState = \{\};/, "popup default state opens no group");
});

test("development-only detection requires Chrome to report an unpacked install", async () => {
  const check = (management) => {
    const ctx = vm.createContext({ chrome: { management } });
    vm.runInContext(read("settings.js"), ctx);
    return ctx.santaIsDevelopment();
  };
  assert.equal(await check({ getSelf: async () => ({ installType: "development" }) }), true);
  for (const installType of ["normal", "admin", "sideload", "other", "unknown", undefined]) {
    assert.equal(await check({ getSelf: async () => ({ installType }) }), false, String(installType));
  }
  assert.equal(await check({ getSelf: async () => { throw new Error("API unavailable"); } }), false);
  assert.equal(await check(undefined), false);
  const manifest = JSON.parse(read("manifest.json"));
  assert.ok(!manifest.permissions.includes("management"));
  assert.ok(!manifest.optional_permissions?.includes("management"));
});

test("popup.js accordion groups: toggle, aria state, and remembered open/closed state", async () => {
  const elements = new Map();
  function makeEl(id, extra = {}) {
    const classes = new Set();
    const listeners = {};
    const el = {
      id,
      value: "",
      textContent: "",
      checked: false,
      disabled: false,
      hidden: false,
      inert: false,
      href: "",
      title: "",
      dataset: {},
      attrs: {},
      parentElement: { classList: { toggle: () => {} } },
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      setAttribute(name, value) { el.attrs[name] = value; },
      dispatch: (ev) => (listeners[ev] || []).forEach((fn) => fn({ target: el, preventDefault() {} })),
      querySelector: () => null,
      ...extra,
    };
    if (id) elements.set(`#${id}`, el);
    return el;
  }
  for (const id of ["enabled", "freq", "freqText", "body", "sound", "countdown", "pauseSiteBtn", "snoozeBtn", "pauseNote", "caneStat", "constantSnow", "snowHint", "lightOpts", "lightStyle", "lightMode", "tryMsg", "pageBanner", "pageBannerText", "reloadTabBtn", "tipLink", "brandLink", "reviewLink", "jingleLink"]) makeEl(id);

  function makeGroup(name) {
    const head = makeEl("");
    const groupBody = makeEl("");
    const group = makeEl("", {
      dataset: { group: name },
      querySelector: (s) => (s === ".group-head" ? head : s === ".group-body" ? groupBody : null),
    });
    return { group, head, groupBody };
  }
  const groups = { acts: makeGroup("acts"), snow: makeGroup("snow") };

  const localStore = { santaPopupGroups: { acts: false, snow: true } };
  const ctx = {
    document: {
      querySelector: (s) => elements.get(s),
      querySelectorAll: (s) => (s === "[data-group]" ? [groups.acts.group, groups.snow.group] : []),
    },
    window: { close: () => {} },
    URL,
    chrome: {
      tabs: {
        query: async () => [{ id: 1, url: "https://example.com/page" }],
        sendMessage: (_id, _msg, cb) => cb({ ok: true }),
      },
      storage: {
        sync: { get: (defaults, cb) => cb({ ...defaults }), set: () => {} },
        local: {
          get: (defaults, cb) => cb({ ...defaults, ...localStore }),
          set: (obj) => Object.assign(localStore, obj),
        },
        onChanged: { addListener: () => {} },
      },
      runtime: {},
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);
  await runPopup(ctx);
  await new Promise((r) => setTimeout(r, 10));

  // Saved state wins over the defaults: acts closed, snow open.
  assert.equal(groups.acts.group.classList.contains("open"), false);
  assert.equal(groups.acts.head.attrs["aria-expanded"], "false");
  assert.equal(groups.acts.groupBody.inert, true, "closed group body leaves the tab order");
  assert.equal(groups.snow.group.classList.contains("open"), true);
  assert.equal(groups.snow.head.attrs["aria-expanded"], "true");
  assert.equal(groups.snow.groupBody.inert, false);

  // Toggling flips the group and remembers the new state.
  groups.acts.head.dispatch("click");
  assert.equal(groups.acts.group.classList.contains("open"), true);
  assert.equal(groups.acts.head.attrs["aria-expanded"], "true");
  assert.equal(groups.acts.groupBody.inert, false);
  assert.equal(localStore.santaPopupGroups.acts, true, "open state persisted");
  assert.equal(localStore.santaPopupGroups.snow, true, "other groups' state preserved");
  groups.snow.head.dispatch("click");
  assert.equal(localStore.santaPopupGroups.snow, false, "closed state persisted");

  // Fresh install (no saved state): every group starts collapsed.
  const freshGroups = { acts: makeGroup("acts"), snow: makeGroup("snow") };
  const freshCtx = {
    document: {
      querySelector: (s) => elements.get(s),
      querySelectorAll: (s) => (s === "[data-group]" ? [freshGroups.acts.group, freshGroups.snow.group] : []),
    },
    window: { close: () => {} },
    URL,
    chrome: {
      tabs: {
        query: async () => [{ id: 1, url: "https://example.com/page" }],
        sendMessage: (_id, _msg, cb) => cb({ ok: true }),
      },
      storage: {
        sync: { get: (defaults, cb) => cb({ ...defaults }), set: () => {} },
        local: { get: (defaults, cb) => cb({ ...defaults }), set: () => {} },
        onChanged: { addListener: () => {} },
      },
      runtime: {},
    },
  };
  vm.createContext(freshCtx);
  vm.runInContext(read("settings.js"), freshCtx);
  await runPopup(freshCtx);
  await new Promise((r) => setTimeout(r, 10));
  for (const fresh of [freshGroups.acts, freshGroups.snow]) {
    assert.equal(fresh.group.classList.contains("open"), false, "fresh install: group starts collapsed");
    assert.equal(fresh.head.attrs["aria-expanded"], "false");
    assert.equal(fresh.groupBody.inert, true, "fresh install: closed group body leaves the tab order");
  }

  // Tree controls carry the warmer labels, including the armed confirm.
  const popupSrc = read("popup.js");
  assert.match(popupSrc, /resetTreeBtn\.textContent = "Refresh tree"/);
  assert.match(popupSrc, /"Refresh\? Ornaments clear — click again"/);
  assert.ok(!popupSrc.includes('"Reset tree"'), "no stale Reset tree label in popup.js");
});

test("funnel: uninstall URL carries only anonymous params with correct age buckets", () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);
  const now = Date.UTC(2026, 11, 10, 12, 0, 0);
  const day = 864e5;
  assert.equal(ctx.santaInstallAgeBucket(now, now), "0-1d");
  assert.equal(ctx.santaInstallAgeBucket(now - 1 * day, now), "0-1d");
  assert.equal(ctx.santaInstallAgeBucket(now - 2 * day, now), "2-7d");
  assert.equal(ctx.santaInstallAgeBucket(now - 7 * day, now), "2-7d");
  assert.equal(ctx.santaInstallAgeBucket(now - 8 * day, now), "8-30d");
  assert.equal(ctx.santaInstallAgeBucket(now - 30 * day, now), "8-30d");
  assert.equal(ctx.santaInstallAgeBucket(now - 31 * day, now), "31d+");
  assert.equal(ctx.santaInstallAgeBucket(1, now), "31d+", "pre-tracking installs count as long-standing");
  assert.equal(ctx.santaInstallAgeBucket(0, now), "31d+");
  const url = new URL(ctx.santaUninstallUrl("1.7.0", now - 3 * day, "en-US", now));
  assert.equal(url.origin + url.pathname, "https://jem6.com/uninstall");
  assert.deepEqual([...url.searchParams.keys()].sort(), ["d", "ext", "l", "v"]);
  assert.equal(url.searchParams.get("ext"), "santa-pop-in");
  assert.equal(url.searchParams.get("v"), "1.7.0");
  assert.equal(url.searchParams.get("d"), "2-7d");
  assert.equal(url.searchParams.get("l"), "en-us");
});

test("install, update and startup register the survey with the original install timestamp", () => {
  const urls = [];
  let installed, startup;
  let now = Date.UTC(2026, 11, 11);
  const local = {};
  const day = 864e5;
  const ctx = vm.createContext({
    Date: class extends Date { static now() { return now; } },
    importScripts(file) { vm.runInContext(read(file), ctx); },
    chrome: {
      i18n: { getUILanguage: () => "en-US" },
      runtime: {
        getManifest: () => ({ version: "9.8.7" }),
        onInstalled: { addListener(fn) { installed = fn; } },
        onStartup: { addListener(fn) { startup = fn; } },
        onMessage: { addListener() {} },
        async setUninstallURL(url) { urls.push(url); },
      },
      storage: {
        sync: { get() {} },
        local: {
          get(defaults, reply) { reply({ ...defaults, ...local }); },
          async set(values) { Object.assign(local, values); },
        },
        onChanged: { addListener() {} },
      },
    },
  });
  vm.runInContext(read("background.js"), ctx);
  installed({ reason: "install" });
  const installedAt = local.santaInstalledAt;
  assert.equal(installedAt, now);
  now += 3 * day;
  installed({ reason: "update" });
  assert.equal(local.santaInstalledAt, installedAt);
  now += 29 * day;
  startup();
  assert.equal(local.santaInstalledAt, installedAt);
  assert.deepEqual(urls.map(url => Object.fromEntries(new URL(url).searchParams)), [
    { ext: "santa-pop-in", v: "9.8.7", d: "0-1d", l: "en-us" },
    { ext: "santa-pop-in", v: "9.8.7", d: "2-7d", l: "en-us" },
    { ext: "santa-pop-in", v: "9.8.7", d: "31d+", l: "en-us" },
  ]);
  ctx.chrome.runtime.setUninstallURL = () => Promise.reject(new Error("unavailable"));
  assert.doesNotThrow(startup);
  assert.doesNotMatch(read("background.js"), /SANTA_WELCOME_URL|extensions\/santa-pop-in\/welcome/);
});

test("funnel: popup footer carries the jem6 brand link", () => {
  const html = read("popup.html");
  assert.match(html, /id="brandLink"/, "brand link element present");
  assert.match(html, /Built by <b>jem6<\/b>/, "brand link text present");
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read("settings.js"), ctx);
  assert.equal(vm.runInContext("SANTA_BRAND_URL", ctx), "https://jem6.com/extensions/santa-pop-in");
  assert.match(read("popup.js"), /\$\("#brandLink"\)\.href = SANTA_BRAND_URL/, "brand link href wired");
});
