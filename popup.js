document.querySelector("#extensionVersion").textContent = `v${chrome.runtime.getManifest().version}`;
const development = await santaIsDevelopment();

const $ = (s) => document.querySelector(s);
const enabled = $("#enabled");
const freq = $("#freq");
const freqText = $("#freqText");
const body = $("#body");
const sound = $("#sound");
const countdownEl = $("#countdown");
const pauseSiteBtn = $("#pauseSiteBtn");
const snoozeBtn = $("#snoozeBtn");
const pauseNote = $("#pauseNote");
const caneStat = $("#caneStat");
const lightOpts = $("#lightOpts");
const lightStyle = $("#lightStyle");
const lightMode = $("#lightMode");
const constantSnow = $("#constantSnow");
const snowHint = $("#snowHint");
if (development) {
  const template = $("#advancedTemplate");
  template.replaceWith(template.content);
}
const seasonalOverride = $("#seasonalOverride");

const advancedGroups = [
  ["advanced-walking", "Walking previews", [
    ["walk", "Toy-bag Santa"],
    ["casual", "Casual Santa"],
    ["golf", "Golf Santa"],
    ["vacation", "Vacation Santa"],
    ["farewell", "Farewell Santa"],
    ["new-year-before", "New Year Santa"],
    ["new-year-celebration", "New Year Celebration Santa"],
  ].flatMap(([id, name]) => [
    [null, `${name} (left to right)`, `${id}-right`],
    [null, `${name} (right to left)`, `${id}-left`],
  ])],
  ["advanced-christmas", "Christmas activities", [
    ["peek", "Side peek and finger countdown", "peek"], ["walk", "Christmas stroll", "walk"],
    ["sleigh", "Reindeer sleigh ride", "sleigh"], ["sign", "Christmas countdown sign", "sign"],
    ["drop", "Candy-cane hang", "drop"], ["advent", "Advent tree and deliveries"],
    [null, "Advent delivery preview", "advent-preview"], [null, "Christmas Day wave", "christmas-wave"],
  ]],
  ["advanced-off-season", "Off-season Santa activities", ["cocoa", "golf", "vacation", "casual", "humor", "farewell"]
    .map((id) => [id, SANTA_SEASONAL_ACTS[id], id])],
  ["advanced-winter", "Winter activities", [["snowmobile", SANTA_SEASONAL_ACTS.snowmobile, "snowmobile"]]],
  ["advanced-reindeer", "Reindeer activities", [
    ["grazing", SANTA_SEASONAL_ACTS.grazing, "grazing"], [null, "Grazing group", "grazing-group"],
    [null, "Grazing Rudolph", "grazing-rudolph"],
  ]],
  ["advanced-new-year", "New Year's activities", [
    ["newYear", SANTA_SEASONAL_ACTS.newYear],
    [null, "Before New Year", "new-year-before"], [null, "After New Year", "new-year-after"],
    [null, "Confetti and streamers walk", "new-year-celebration"],
    ["partyDeer", SANTA_SEASONAL_ACTS.partyDeer, "party-deer"],
  ]],
  ["advanced-effects", "Decorations and effects", [
    ["cloud", "Snow cloud", "cloud"], ["santaConstantSnow", "Constant snow"],
    ["cardSnow", "Snow on boxes"], ["elves", "Snow swept clean"], ["blower", "Leaf blower", "blower"],
    ["canes", "Candy canes", "cane"], ["dance", "Click to dance"], ["quotes", "Festive speech bubbles"],
    ["newYearConfetti", "New Year's confetti"],
    ["decor:lights", "Christmas lights"], ["decor:garland", "Garland and wreaths"],
    ["decor:trees", "Snowy pines"], ["decor:ornaments", "Pine ornaments"],
  ]],
];
for (const [id, label] of Object.entries(SANTA_SEASONAL_ACTS)) {
  const row = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.dataset.act = id;
  row.append(box, ` ${label}`);
  $("#seasonalActivities").append(row);
}

for (const [key, title, activities] of development ? advancedGroups : []) {
  const group = document.createElement("details");
  group.className = "advanced-activities acts";
  group.dataset.group = key;
  const heading = document.createElement("summary");
  heading.textContent = title;
  group.append(heading);
  for (const [preference, name, preview] of activities) {
    const row = document.createElement("div");
    row.className = "act-row";
    const label = document.createElement(preference ? "label" : "span");
    if (preference) {
      const box = document.createElement("input");
      box.type = "checkbox";
      if (preference === "santaConstantSnow") box.dataset.constantSnow = "";
      else if (preference.startsWith("decor:")) box.dataset.decor = preference.slice(6);
      else box.dataset.act = preference;
      label.append(box);
    }
    label.append(name);
    row.append(label);
    if (preview) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "try-mini";
      button.dataset.try = preview;
      button.textContent = "Try";
      button.setAttribute("aria-label", `Try — ${name}`);
      row.append(button);
    }
    group.append(row);
  }
  $("#advancedActivities").append(group);
}

const sizeButtons = [...document.querySelectorAll("[data-size]")];
const actBoxes = [...document.querySelectorAll("[data-act]")];
const decorBoxes = [...document.querySelectorAll("[data-decor]")];
const constantSnowBoxes = [constantSnow, ...document.querySelectorAll("[data-constant-snow]")];

// Popup layout is a per-device preference, independent of activity settings.
const groupEls = [...document.querySelectorAll("[data-group]")];
const groupState = {};
chrome.storage.local.get({ santaPopupGroups: {} }, (data) => {
  if (!chrome.runtime.lastError) Object.assign(groupState, data?.santaPopupGroups);
  const remember = (key, open) => {
    groupState[key] = open;
    chrome.storage.local.set({ santaPopupGroups: groupState }, () => {
      void chrome.runtime.lastError;
    });
  };
  for (const group of groupEls) {
    const key = group.dataset.group;
    if (group.localName === "details") {
      group.open = groupState[key] === true;
      group.querySelector("summary").addEventListener("click", (event) => {
        event.preventDefault();
        group.open = !group.open;
        remember(key, group.open);
      });
      continue;
    }
    const head = group.querySelector(".group-head");
    const content = group.querySelector(".group-body");
    const render = () => {
      const open = groupState[key] === true;
      group.classList.toggle("open", open);
      head.setAttribute("aria-expanded", String(open));
      content.inert = !open;
    };
    render();
    head.addEventListener("click", () => {
      remember(key, groupState[key] !== true);
      render();
    });
  }
});

let acts = { ...SANTA_DEFAULTS.santaActs };
let decor = { ...SANTA_DEFAULTS.santaDecor };
let pausedSites = [];
let snoozeUntil = 0;
let activeHost = "";

function saveSettings(values) {
  chrome.storage.sync.set(values, () => {
    if (chrome.runtime.lastError) {
      $("#tryMsg").textContent = "Settings could not be saved. Please try again.";
    }
  });
}

function syncSnowOpts() {
  constantSnowBoxes.forEach((box) => { box.checked = constantSnow.checked; });
  snowHint.hidden = !constantSnow.checked;
}

function selectSize(size) {
  sizeButtons.forEach((btn) => {
    const selected = Number(btn.dataset.size) === size;
    btn.classList.toggle("active", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
}

let calendarWake;
function renderCalendar() {
  const now = new Date();
  const text = santaCountdownText(now);
  countdownEl.textContent = text;
  countdownEl.classList.toggle("holiday", Boolean(text) && santaDaysUntilChristmas(now) <= 1);
  renderGiftButton();
  renderTreeControls();
  clearTimeout(calendarWake);
  calendarWake = setTimeout(renderCalendar, santaNextLocalDay(now) - now);
}

function renderPauseState() {
  const now = Date.now();
  const snoozed = snoozeUntil > now;
  const sitePaused = Boolean(activeHost) && pausedSites.includes(activeHost);

  if (!activeHost) {
    pauseSiteBtn.disabled = true;
    pauseSiteBtn.textContent = "Pause site";
    pauseSiteBtn.classList.remove("active");
  } else {
    pauseSiteBtn.disabled = false;
    pauseSiteBtn.textContent = sitePaused ? `Resume site` : `Pause site`;
    pauseSiteBtn.title = sitePaused ? `Resume Santa on ${activeHost}` : `Pause Santa on ${activeHost}`;
    pauseSiteBtn.classList.toggle("active", sitePaused);
  }

  if (snoozed) {
    const mins = Math.max(1, Math.ceil((snoozeUntil - now) / 60000));
    snoozeBtn.textContent = `Wake (${mins}m)`;
    snoozeBtn.title = "Cancel snooze and wake Santa";
    snoozeBtn.classList.add("active");
  } else {
    snoozeBtn.textContent = "Snooze 1h";
    snoozeBtn.title = "Pause Santa everywhere for 1 hour";
    snoozeBtn.classList.remove("active");
  }

  if (snoozed) {
    const mins = Math.max(1, Math.ceil((snoozeUntil - now) / 60000));
    pauseNote.textContent = `Santa is snoozing for ${mins} more min. Click Wake to resume early.`;
    pauseNote.hidden = false;
  } else if (sitePaused) {
    pauseNote.textContent = `Paused on ${activeHost}. Click Resume site to bring Santa back.`;
    pauseNote.hidden = false;
  } else {
    pauseNote.hidden = true;
  }
}

function renderCanes(count) {
  const n = Number(count) || 0;
  if (n > 0) {
    caneStat.textContent = `🍬 ${n} candy ${n === 1 ? "cane" : "canes"} glitter-popped`;
    caneStat.hidden = false;
  } else {
    caneStat.hidden = true;
  }
}

function syncSubDecor() {
  const lightsOn = Boolean(decor.lights);
  lightOpts.classList.toggle("dim", !lightsOn);
  lightStyle.disabled = !lightsOn;
  lightMode.disabled = !lightsOn;

  for (const orn of decorBoxes.filter((b) => b.dataset.decor === "ornaments")) {
    const treesOn = Boolean(decor.trees);
    orn.disabled = !treesOn;
    orn.parentElement.classList.toggle("dim", !treesOn);
  }
}

function paint(data) {
  const merged = mergeSantaSettings(data);
  enabled.checked = Boolean(merged.santaEnabled);
  body.classList.toggle("off", !merged.santaEnabled);
  body.inert = !merged.santaEnabled;
  freq.value = SANTA_FREQ_ORDER.indexOf(merged.santaFreq);
  freqText.textContent = SANTA_FREQ_TEXT[merged.santaFreq] || "";
  sound.checked = Boolean(merged.santaSound);
  if (seasonalOverride) seasonalOverride.checked = merged.santaSeasonalOverride;

  const sz = Number(merged.santaSize) || 2;
  selectSize(sz);

  acts = merged.santaActs;
  actBoxes.forEach((b) => (b.checked = Boolean(acts[b.dataset.act])));
  constantSnow.checked = Boolean(merged.santaConstantSnow);
  syncSnowOpts();

  decor = merged.santaDecor;
  if (!decor.lightMode) decor.lightMode = decor.blink === false ? "steady" : "twinkle";
  decorBoxes.forEach((b) => (b.checked = Boolean(decor[b.dataset.decor])));
  lightStyle.value = decor.lightStyle || "classic";
  lightMode.value = decor.lightMode || "twinkle";
  syncSubDecor();

  pausedSites = merged.santaPausedSites;
  snoozeUntil = Number(merged.santaSnoozeUntil) || 0;
  renderPauseState();
  renderCanes(merged.santaCanesCaught);
  setTryEnabled(pageReachable);
}

// Detect current tab hostname for per-site pause, and whether Santa can
// run on this page at all. The banner shows up front — before anyone
// clicks a Try button and wonders why nothing happened.
const pageBanner = $("#pageBanner");
const pageBannerText = $("#pageBannerText");
const reloadTabBtn = $("#reloadTabBtn");
const tryButtons = [...document.querySelectorAll("[data-try]")];
const giftDropBtn = $("#giftDropBtn");
let activeTabId = null;
let pageReachable = true;
let rawAdvent = null;

// The gift drop-off button forces the real delivery (it is not a preview).
// A gift that already went out can be delivered again — the user may have
// been away for it — so the button stays live: Santa takes the old gift
// back (or the ornament/star down) and carries it out fresh. After
// Christmas it replays the latest gift still waiting unopened. On Dec 25
// the day's event is Santa's wave instead.
function renderGiftButton() {
  if (!giftDropBtn) return;
  const now = new Date();
  const day = santaAdventDay(now);
  const christmas = santaAdventChristmas(now);
  const s = santaAdventState(rawAdvent, now);
  let label = "Gift drop-off";
  let title = "Have Santa drop off today's gift now";
  let disabled = false;
  if (!pageReachable) {
    disabled = true;
    title = "Santa can't run on this page";
  } else if (!acts.advent) {
    disabled = true;
    title = "Turn on the Advent calendar first";
  } else if (s?.closed) {
    disabled = true;
    title = "The tree is down for the season — Reset tree brings it back";
  } else if (christmas) {
    if (s?.waved) {
      label = "Wave done";
      disabled = true;
      title = "Santa already waved today";
    } else {
      label = "Christmas wave";
      title = "Bring Santa out for his Christmas wave now";
    }
  } else if (day) {
    if (s?.opened?.[day] || s?.shown?.[day]) {
      title = "See today's delivery again — Santa brings the gift out fresh";
    }
  } else if (santaAdventSeason(now)) {
    const replayDay = santaAdventReplayDay(s, now);
    if (replayDay) {
      title = `See the Dec ${replayDay} delivery again — Santa brings that gift out fresh`;
    } else {
      disabled = true;
      title = "Every gift is already open";
    }
  } else {
    disabled = true;
    title = "Advent gifts run Dec 1–24";
  }
  giftDropBtn.textContent = label;
  giftDropBtn.disabled = disabled;
  giftDropBtn.title = title;
  giftDropBtn.setAttribute("aria-label", title ? `${label}: ${title}` : label);
}

// The Advent tree controls: Take down tree (the real show,
// season closes) and Refresh tree (season starts over, behind a
// two-click confirm — it clears hung ornaments). Both follow the
// tree's actual state.
const dismantleBtn = $("#dismantleBtn");
const resetTreeBtn = $("#resetTreeBtn");
let resetArmedUntil = 0;
function renderTreeControls() {
  if (!dismantleBtn || !resetTreeBtn) return;
  const now = new Date();
  const season = santaAdventSeason(now);
  const s = santaAdventState(rawAdvent, now);
  const standing = Boolean(s) && santaAdventTreeStanding(s, now);
  let dTitle = "Take the tree down now — the elves strip it and Santa snaps it away";
  let dDisabled = false;
  if (!pageReachable) { dDisabled = true; dTitle = "Santa can't run on this page"; }
  else if (!acts.advent) { dDisabled = true; dTitle = "Turn on the Advent calendar first"; }
  else if (!season) { dDisabled = true; dTitle = "Advent runs Dec 1–Jan 7"; }
  else if (s?.closed) { dDisabled = true; dTitle = "The tree is already down for the season"; }
  else if (!standing) { dDisabled = true; dTitle = "There's no tree up to take down"; }
  dismantleBtn.disabled = dDisabled;
  dismantleBtn.title = dTitle;
  let rTitle = "Start the season over: ornaments cleared, past days' gifts waiting under the tree";
  let rDisabled = false;
  if (!pageReachable) { rDisabled = true; rTitle = "Santa can't run on this page"; }
  else if (!acts.advent) { rDisabled = true; rTitle = "Turn on the Advent calendar first"; }
  else if (!season) { rDisabled = true; rTitle = "Advent runs Dec 1–Jan 7"; }
  resetTreeBtn.disabled = rDisabled;
  resetTreeBtn.title = rTitle;
  if (rDisabled || Date.now() > resetArmedUntil) {
    resetArmedUntil = 0;
    resetTreeBtn.textContent = "Refresh tree";
    resetTreeBtn.classList.remove("armed");
  }
}
async function sendTreeAct(act) {
  const msg = $("#treeMsg");
  msg.textContent = "";
  let tab;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch {
    msg.textContent = "Santa can't access this tab. Please try again.";
    return;
  }
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { type: "santa-summon", act }, (resp) => {
    if (chrome.runtime.lastError) {
      msg.textContent = "Santa can't visit this page. Try a regular website (reload it if it was open before the update).";
      checkPageReachability(tab);
    } else if (resp && resp.paused) {
      msg.textContent = "Santa is paused or snoozing right now. Resume first!";
      renderTreeControls();
    } else if (resp?.reset) {
      msg.textContent = resp.message || "Tree refreshed.";
      resetArmedUntil = 0;
      renderTreeControls();
      renderGiftButton();
    } else if (resp?.message) {
      msg.textContent = resp.message;
      renderTreeControls();
    } else {
      window.close(); // dismantle: close so the show is visible
    }
  });
}
dismantleBtn?.addEventListener("click", () => {
  dismantleBtn.disabled = true;
  dismantleBtn.textContent = "Santa's coming…";
  sendTreeAct("dismantle");
});
resetTreeBtn?.addEventListener("click", () => {
  if (Date.now() > resetArmedUntil) {
    resetArmedUntil = Date.now() + 4000;
    resetTreeBtn.textContent = "Refresh? Ornaments clear — click again";
    resetTreeBtn.classList.add("armed");
    $("#treeMsg").textContent = "Refresh starts the season over: hung ornaments are cleared and past days' gifts wait unopened under the tree.";
    setTimeout(renderTreeControls, 4100);
    return;
  }
  resetArmedUntil = 0;
  resetTreeBtn.textContent = "Refresh tree";
  resetTreeBtn.classList.remove("armed");
  resetTreeBtn.disabled = true;
  sendTreeAct("reset-tree");
});

function setTryEnabled(on) {
  pageReachable = on;
  tryButtons.forEach((b) => {
    if (b === giftDropBtn) return;
    b.disabled = !on;
    b.title = on ? "" : "Santa can't run on this page";
  });
  renderGiftButton();
  renderTreeControls();
}
function showPageBanner(text, { reload = false } = {}) {
  if (!pageBanner) return;
  pageBannerText.textContent = text;
  reloadTabBtn.hidden = !reload;
  reloadTabBtn.disabled = false;
  pageBanner.hidden = false;
  setTryEnabled(false);
}
function hidePageBanner() {
  if (pageBanner) pageBanner.hidden = true;
  setTryEnabled(true);
}
function pingSanta(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type: "santa-ping" }, (resp) => {
      resolve(!chrome.runtime.lastError && Boolean(resp?.ok));
    });
  });
}
async function checkPageReachability(tab) {
  const url = tab?.url || "";
  const storePage = /chromewebstore\.google\.com|chrome\.google\.com\/webstore/i.test(url);
  if ((url && !/^https?:/i.test(url)) || storePage) {
    showPageBanner("🎅 Santa can't run on this page — Chrome keeps extensions out of browser pages like this one. Open any regular website and he'll pop right in.");
    return;
  }
  // Santa may still be arriving (slow page, content script injecting):
  // give him a few seconds of pings before declaring the tab stale.
  for (let i = 0; i < 6; i++) {
    if (await pingSanta(tab.id)) {
      hidePageBanner();
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  // No answer: either the tab predates the update (reload fixes it) or the
  // URL is one Chrome hides from us. Offer the reload; if Santa still
  // doesn't answer afterwards, the reload handler switches to the
  // can't-run-here wording.
  showPageBanner("🎅 Santa isn't on this tab yet. Reload the tab and he'll appear.", { reload: true });
}

// If the tab finishes loading while the popup is open, ask again — a
// banner shown mid-load must not stick after Santa arrives.
chrome.tabs.onUpdated?.addListener((tabId, info) => {
  if (tabId === activeTabId && info.status === "complete") {
    chrome.tabs.get(tabId).then((tab) => checkPageReachability(tab)).catch(() => {});
  }
});

chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  activeTabId = tab?.id ?? null;
  try {
    if (tab?.url && /^https?:/i.test(tab.url)) {
      activeHost = new URL(tab.url).hostname.toLowerCase();
    }
  } catch {
    activeHost = "";
  }
  renderPauseState();
  if (tab?.id) checkPageReachability(tab);
}).catch(() => {});

reloadTabBtn?.addEventListener("click", async () => {
  if (!activeTabId) return;
  reloadTabBtn.disabled = true;
  reloadTabBtn.textContent = "Reloading…";
  try {
    await chrome.tabs.reload(activeTabId);
  } catch {
    reloadTabBtn.disabled = false;
    reloadTabBtn.textContent = "Reload this tab";
    return;
  }
  for (let i = 0; i < 14; i++) {
    await new Promise((r) => setTimeout(r, 700));
    if (await pingSanta(activeTabId)) {
      hidePageBanner();
      $("#tryMsg").textContent = "Santa's back on this page — try a button!";
      return;
    }
  }
  showPageBanner("🎅 Santa can't run on this page — Chrome keeps extensions out of browser pages like this one. Open any regular website and he'll pop right in.");
});

chrome.storage.sync.get(null, (data) => {
  if (chrome.runtime.lastError) {
    $("#tryMsg").textContent = "Settings could not be loaded. Please reopen the popup.";
    return;
  }
  paint(data);
});

chrome.storage.local?.get({ [SANTA_ADVENT_KEY]: null }, (data) => {
  if (!chrome.runtime.lastError) rawAdvent = data?.[SANTA_ADVENT_KEY] || null;
  renderGiftButton();
  renderTreeControls();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    if (changes[SANTA_ADVENT_KEY]) {
      rawAdvent = changes[SANTA_ADVENT_KEY].newValue || null;
      renderGiftButton();
      renderTreeControls();
    }
    return;
  }
  if (area !== "sync") return;
  if (seasonalOverride && changes.santaSeasonalOverride) {
    seasonalOverride.checked = changes.santaSeasonalOverride.newValue === true;
  }
  if (changes.santaCanesCaught) renderCanes(changes.santaCanesCaught.newValue);
  if (changes.santaSnoozeUntil) {
    snoozeUntil = Number(changes.santaSnoozeUntil.newValue) || 0;
    renderPauseState();
  }
  if (changes.santaPausedSites) {
    pausedSites = Array.isArray(changes.santaPausedSites.newValue) ? [...changes.santaPausedSites.newValue] : [];
    renderPauseState();
  }
});

enabled.addEventListener("change", () => {
  saveSettings({ santaEnabled: enabled.checked });
  body.classList.toggle("off", !enabled.checked);
  body.inert = !enabled.checked;
});

pauseSiteBtn.addEventListener("click", () => {
  if (!activeHost) return;
  if (pausedSites.includes(activeHost)) {
    pausedSites = pausedSites.filter((h) => h !== activeHost);
  } else {
    pausedSites = [...pausedSites, activeHost];
  }
  saveSettings({ santaPausedSites: pausedSites });
  renderPauseState();
});

snoozeBtn.addEventListener("click", () => {
  snoozeUntil = snoozeUntil > Date.now() ? 0 : Date.now() + 60 * 60 * 1000;
  saveSettings({ santaSnoozeUntil: snoozeUntil });
  renderPauseState();
});

freq.addEventListener("input", () => {
  freqText.textContent = SANTA_FREQ_TEXT[SANTA_FREQ_ORDER[freq.value]] || "";
});
freq.addEventListener("change", () => {
  saveSettings({ santaFreq: SANTA_FREQ_ORDER[freq.value] });
});

sizeButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    const val = Number(btn.dataset.size);
    selectSize(val);
    saveSettings({ santaSize: val });
  })
);

sound.addEventListener("change", () => {
  saveSettings({ santaSound: sound.checked });
});

actBoxes.forEach((b) =>
  b.addEventListener("change", () => {
    acts[b.dataset.act] = b.checked;
    actBoxes.forEach((box) => { box.checked = Boolean(acts[box.dataset.act]); });
    saveSettings({ santaActs: acts });
    renderGiftButton();
    renderTreeControls();
  })
);

constantSnowBoxes.forEach((box) => box.addEventListener("change", () => {
  constantSnow.checked = box.checked;
  saveSettings({ santaConstantSnow: box.checked });
  syncSnowOpts();
}));

seasonalOverride?.addEventListener("change", () => {
  saveSettings({ santaSeasonalOverride: seasonalOverride.checked });
});

decorBoxes.forEach((b) =>
  b.addEventListener("change", () => {
    decor[b.dataset.decor] = b.checked;
    decorBoxes.forEach((box) => { box.checked = Boolean(decor[box.dataset.decor]); });
    saveSettings({ santaDecor: decor });
    syncSubDecor();
  })
);

lightStyle.addEventListener("change", () => {
  decor.lightStyle = lightStyle.value;
  saveSettings({ santaDecor: decor });
});

lightMode.addEventListener("change", () => {
  decor.lightMode = lightMode.value;
  decor.blink = lightMode.value !== "steady";
  saveSettings({ santaDecor: decor });
});

tryButtons.forEach((btn) =>
  btn.addEventListener("click", async () => {
    const msg = $("#tryMsg");
    msg.textContent = "";
    let tab;
    try {
      [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    } catch {
      msg.textContent = "Santa can't access this tab. Please try again.";
      return;
    }
    if (!tab?.id) return;
    if (btn === giftDropBtn) {
      btn.disabled = true;
      btn.textContent = "Santa's coming…";
    }
    const payload = { type: "santa-summon", act: btn.dataset.try };
    if (btn.closest('[data-group="advanced-walking"]') ||
        (btn.closest("#advancedActivities") && Object.hasOwn(SANTA_SEASONAL_ACTS, payload.act))) {
      const previewState = await chrome.tabs.sendMessage(tab.id, {
        type: "santa-ping", previewAct: payload.act,
      }).catch(() => null);
      if (!previewState?.previewReady) {
        showPageBanner("Reload this tab to use the current Santa activity previews.", { reload: true });
        return;
      }
    }
    if (payload.act === "fingers") payload.count = Number($("#fingersPreviewCount").value);
    chrome.tabs.sendMessage(tab.id, payload, (resp) => {
      if (chrome.runtime.lastError) {
        msg.textContent = "Santa can't visit this page. Try a regular website (reload it if it was open before the update).";
        checkPageReachability(tab);
      } else if (resp && resp.paused) {
        msg.textContent = "Santa is paused or snoozing right now. Resume first to try!";
        renderGiftButton();
      } else if (resp?.message) {
        msg.textContent = resp.message;
        renderGiftButton();
      } else if (resp?.ok) {
        window.close();
      } else {
        msg.textContent = "Santa did not start. Reload this tab and try again.";
      }
    });
  })
);

$("#copyDiagnostics").addEventListener("click", async () => {
  const status = $("#diagnosticsMsg");
  status.hidden = false;
  try {
    const data = mergeSantaSettings(await chrome.storage.sync.get(null));
    const diagnostics = {
      version: chrome.runtime.getManifest().version,
      enabled: data.santaEnabled,
      seasonalOverride: data.santaSeasonalOverride,
      snoozed: data.santaSnoozeUntil > Date.now(),
      sitePaused: Boolean(activeHost) && data.santaPausedSites.includes(activeHost),
      pageReachable,
      activities: data.santaActs,
      decorations: data.santaDecor,
      constantSnow: data.santaConstantSnow,
    };
    await navigator.clipboard.writeText(JSON.stringify(diagnostics, null, 2));
    status.textContent = "Diagnostics copied.";
  } catch {
    status.textContent = "Diagnostics could not be copied.";
  }
});

renderCalendar();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) renderCalendar();
});

if (SANTA_TIP_URL) {
  $("#tipLink").href = SANTA_TIP_URL;
  $("#tipLink").hidden = false;
}
$("#brandLink").href = SANTA_BRAND_URL;
// Permanent Jingle Jinx reference: anyone who saw the name on screen (the
// one-time sign, a coworker's screen) can find him from the controls.
const jingleLink = $("#jingleLink");
if (jingleLink) jingleLink.href = "https://chromewebstore.google.com/detail/leebbhclncnnphdampckcfmhpkhdekkp";
const reviewLink = $("#reviewLink");
if (reviewLink) {
  reviewLink.href = SANTA_REVIEW_URL;
  let opening = false;
  reviewLink.addEventListener("click", (e) => {
    e.preventDefault();
    if (opening) return;
    opening = true;
    chrome.tabs.create({ url: SANTA_REVIEW_URL, active: true }).catch(() => {
      opening = false;
      $("#tryMsg").textContent = "The review page could not be opened. Please try again.";
    });
  });
}
