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
const sizeButtons = [...document.querySelectorAll("[data-size]")];
const actBoxes = [...document.querySelectorAll("[data-act]")];
const decorBoxes = [...document.querySelectorAll("[data-decor]")];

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
  snowHint.hidden = !constantSnow.checked;
}

function selectSize(size) {
  sizeButtons.forEach((btn) => {
    const selected = Number(btn.dataset.size) === size;
    btn.classList.toggle("active", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
}

function renderCountdown() {
  const days = santaDaysUntilChristmas();
  countdownEl.textContent = santaCountdownText();
  countdownEl.classList.toggle("holiday", days <= 1);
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

  const orn = decorBoxes.find((b) => b.dataset.decor === "ornaments");
  if (orn) {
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
  freq.value = merged.santaFreq;
  freqText.textContent = SANTA_FREQ_TEXT[merged.santaFreq] || "";
  sound.checked = Boolean(merged.santaSound);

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
  renderGiftButton();
}

renderCountdown();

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

// The gift drop-off button forces today's real delivery (it is not a
// preview): once today's gift is under the tree it stays disabled until
// tomorrow. On Dec 25 the day's event is Santa's wave instead.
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
  } else if (christmas) {
    if (s?.waved) {
      label = "Wave done";
      disabled = true;
      title = "Santa already waved today";
    } else {
      label = "Christmas wave";
      title = "Bring Santa out for his Christmas wave now";
    }
  } else if (!day) {
    disabled = true;
    title = "Advent gifts run Dec 1–24";
  } else if (s?.opened?.[day] || s?.shown?.[day]) {
    label = "Gift delivered";
    disabled = true;
    title = "Today's gift is already under the tree";
  }
  giftDropBtn.textContent = label;
  giftDropBtn.disabled = disabled;
  giftDropBtn.title = title;
  giftDropBtn.setAttribute("aria-label", title ? `${label}: ${title}` : label);
}

function setTryEnabled(on) {
  pageReachable = on;
  tryButtons.forEach((b) => {
    if (b === giftDropBtn) return;
    b.disabled = !on;
    b.title = on ? "" : "Santa can't run on this page";
  });
  renderGiftButton();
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
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    if (changes[SANTA_ADVENT_KEY]) {
      rawAdvent = changes[SANTA_ADVENT_KEY].newValue || null;
      renderGiftButton();
    }
    return;
  }
  if (area !== "sync") return;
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
  freqText.textContent = SANTA_FREQ_TEXT[freq.value] || "";
});
freq.addEventListener("change", () => {
  saveSettings({ santaFreq: Number(freq.value) });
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
    saveSettings({ santaActs: acts });
    renderGiftButton();
  })
);

constantSnow.addEventListener("change", () => {
  saveSettings({ santaConstantSnow: constantSnow.checked });
  syncSnowOpts();
});

decorBoxes.forEach((b) =>
  b.addEventListener("change", () => {
    decor[b.dataset.decor] = b.checked;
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

document.querySelectorAll("[data-try]").forEach((btn) =>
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
    chrome.tabs.sendMessage(tab.id, { type: "santa-summon", act: btn.dataset.try }, (resp) => {
      if (chrome.runtime.lastError) {
        msg.textContent = "Santa can't visit this page. Try a regular website (reload it if it was open before the update).";
        checkPageReachability(tab);
      } else if (resp && resp.paused) {
        msg.textContent = "Santa is paused or snoozing right now. Resume first to try!";
        renderGiftButton();
      } else if (resp?.message) {
        msg.textContent = resp.message;
        renderGiftButton();
      } else {
        window.close();
      }
    });
  })
);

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
