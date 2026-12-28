// Real unpacked MV3 extension, real Chrome APIs, isolated temporary profile.
// Set PLAYWRIGHT_MODULE and CHROME_EXECUTABLE when using an existing toolchain.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { execFileSync } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const ROOT = path.resolve(__dirname, "..");
const AUDIT_DIR = path.resolve(process.env.SANTA_AUDIT_DIR || path.join(ROOT, "dist/audit"));
const EXTENSION_ROOT = path.resolve(process.env.EXTENSION_PATH || ROOT);
const fixture = `<!doctype html><html lang="en"><title>Santa release fixture</title>
<style>body{margin:30px;font:16px system-ui;background:#edf4ff;color:#123}#feed{max-width:900px}.card{padding:8px;border:1px solid #aab;margin:8px}input{font:inherit}</style>
<h1>Santa release fixture</h1><button id="host-button" onclick="this.textContent='Clicked'">Host action</button>
<label>Host input <input id="host-input"></label><button id="full" onclick="document.documentElement.requestFullscreen()">Fullscreen</button>
<div id="feed"></div><script>if(location.pathname==='/complex'){for(let i=0;i<600;i++){let e=document.createElement('div');e.className='card';e.textContent='Dynamic card '+i;feed.append(e)}setInterval(()=>{feed.firstChild.textContent='Updated '+Date.now()},100)}</script></html>`;

const WINDOW_LIFECYCLE_CASE = "lifecycle: real Chrome windows and minimize/restore suspend transients without a webpage click";
const matchesCase = (name) => !process.env.SANTA_BROWSER_CASE || new RegExp(process.env.SANTA_BROWSER_CASE).test(name);

async function verifyBrowser(t, { nativeWindows = false } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "santa-browser-"));
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    if (req.url === "/strict") res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; media-src 'none'; require-trusted-types-for 'script'");
    res.end(fixture);
  });
  let context;
  const errors = [];
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    context = await chromium.launchPersistentContext(profile, {
      headless: !nativeWindows && process.env.HEADED !== "1", executablePath: process.env.CHROME_EXECUTABLE || undefined,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: [`--disable-extensions-except=${EXTENSION_ROOT}`, `--load-extension=${EXTENSION_ROOT}`],
      viewport: { width: 1280, height: 800 },
    });
    context.on("page", (page) => page.on("pageerror", (e) => errors.push(e.message)));
    let worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker", { timeout: 15000 });
    await worker.evaluate(()=>{self.auditWindowFocus=[];chrome.windows.onFocusChanged.addListener(id=>{self.auditWindowFocus.push({id,at:Date.now()});if(self.auditWindowFocus.length>30)self.auditWindowFocus.shift();});});
    const extensionId = new URL(worker.url()).host;
    console.log(`Chrome ${context.browser().version()}, extension ${extensionId}`);
    // --load-extension loads initially with developer mode off, but Chrome
    // disables it on reload unless developer mode is enabled in this profile.
    const manager = await context.newPage();
    await manager.goto("chrome://extensions");
    await manager.locator("extensions-toolbar #devMode").evaluate((toggle) => {
      if (!toggle.checked) toggle.click();
    });
    await manager.close();
    let page;
    const settings = (values) => worker.evaluate((v) => chrome.storage.sync.set(v), values);
    const summon = (act, options = {}) => worker.evaluate(async ({ act, options }) => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return chrome.tabs.sendMessage(tab.id, { type: "santa-summon", act, ...options });
    }, { act, options });
    let cdp, isolatedId;
    async function connectWorld(target = page) {
      await cdp?.detach();
      cdp = await context.newCDPSession(target);
      const worlds = [];
      cdp.on("Runtime.executionContextCreated", ({ context }) => worlds.push(context));
      await cdp.send("Runtime.enable");
      for (let i = 0; i < 30; i++) {
        for (const world of worlds.filter((w) => w.auxData?.isDefault === false)) {
          const r = await cdp.send("Runtime.evaluate", { expression: "typeof chrome !== 'undefined' && chrome.runtime?.id", contextId: world.id, returnByValue: true });
          if (r.result.value === extensionId) { isolatedId = world.id; return; }
        }
        await target.waitForTimeout(100);
      }
      throw new Error("Manifest content script isolated world was not injected");
    }
    async function world(expression) {
      const r = await cdp.send("Runtime.evaluate", { expression, contextId: isolatedId, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    }
    const clean = () => world("stopAll()");
    async function waitForCondition(probe, description) {
      const until = Date.now() + 5000;
      do {
        if (await probe()) return;
        await page.waitForTimeout(50);
      } while (Date.now() < until);
      assert.equal(await probe(), true, description);
    }
    const waitForWorld = (expression) => waitForCondition(() => world(expression), expression);
    // Read Snow's private counters with a temporary debugger breakpoint. No
    // diagnostics API or test switch is added to the production extension.
    async function snowSnapshot(clear = false) {
      const lines=fs.readFileSync(path.join(EXTENSION_ROOT,'content/snow.js'),'utf8').split('\n');
      const tick=lines.findIndex(l=>l.includes('function tick(now)'));
      const line=clear?lines.findIndex(l=>l.includes('Ledges.clear();')):lines.findIndex((l,i)=>i>tick&&l.includes('const dt ='));
      await cdp.send('Debugger.enable');
      let breakpoint, timer;
      const shot=new Promise((resolve,reject)=>{
        timer=setTimeout(()=>reject(Error('Snow debugger snapshot timed out')),5000);
        cdp.once('Debugger.paused',async e=>{
          let result, error;
          try {
            const r=await cdp.send('Debugger.evaluateOnCallFrame',{callFrameId:e.callFrames[0].callFrameId,expression:'({flakes:flakes.length,puffs:puffs.length,emitters:emitters.length,raf:!!raf,kinds:[...new Set(flakes.map(f=>f.kind))],rates:emitters.map(e=>e.rate),constant:flakes.filter(f=>f.constant&&!f.evap).length,cloud:flakes.filter(f=>!f.constant&&!f.evap).length})',returnByValue:true});
            if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
            result=r.result.value;
          }catch(e){error=e;}finally{
            clearTimeout(timer);
            if(breakpoint)await cdp.send('Debugger.removeBreakpoint',{breakpointId:breakpoint.breakpointId});
            await cdp.send('Debugger.resume');
            if(error)reject(error);else resolve(result);
          }
        });
      });
      breakpoint=await cdp.send('Debugger.setBreakpointByUrl',{lineNumber:line,url:`chrome-extension://${extensionId}/content/snow.js`});
      const trigger=clear?world('stopAll()'):null;
      try {const stats=await shot;await trigger;return stats;}finally{clearTimeout(timer);await cdp.send('Debugger.disable');}
    }
    async function startStorm(clicks=4) {
      await clean();
      assert.equal((await summon('cloud')).ok, true);
      await page.locator('.actor.cloudy').waitFor({ state: 'attached' });
      await world(`(() => {const actor=root.querySelector('.actor.cloudy');const a=actor.getAnimations()[0];a.currentTime=a.effect.getTiming().duration/2;for(let i=0;i<${clicks};i++)actor.click();})()`);
      await page.waitForTimeout(450);
    }

    const check = (name, fn) => {
      if (nativeWindows !== (name === WINDOW_LIFECYCLE_CASE) || !matchesCase(name)) return;
      return runCase(name, fn);
    };
    const runCase = (name, fn) => t.test(name, async () => {
      const openPages = new Set(context.pages());
      page = await context.newPage();
      page.setDefaultTimeout(10000);
      try {
        await worker.evaluate(async () => {
          globalThis.Date = globalThis.santaNativeDate || Date;
          await chrome.storage.sync.clear();
          await chrome.storage.local.set({ santaAdvent: null, santaReview: { done: true }, santaJingle: { done: true } });
          await chrome.storage.session.remove(["santaLastShown", "santaDelivery", "santaAppearanceClock"]);
          const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          if (tab) await chrome.windows.update(tab.windowId, { focused: true });
        });
        await page.goto(base);
        await page.bringToFront();
        await connectWorld();
        await world("new Promise(resolve=>chrome.runtime.sendMessage({type:'santa-lifecycle'},resolve))");
        await fn();
      }
      catch(error) {
        console.log('LIFECYCLE_FAILURE_CONTEXT',name,await worker.evaluate(async()=>({windows:await chrome.windows.getAll(),focus:self.auditWindowFocus})).catch(()=>null),await world('({owner:ownsActivity,visibility:document.visibilityState,active:isActiveHere(),current:!!current,timer:!!timerId})').catch(()=>null));
        throw error;
      }
      finally {
        await Promise.all(context.pages().filter((p) => !openPages.has(p)).map((p) => p.close()));
        cdp = null;
      }
    });

    await check("all eight popup summon acts, images, rig movement and approved clicks", async () => {
      await clock(new Date(2026, 11, 20, 12).getTime());
      for (const act of ["peek", "walk", "sleigh", "cloud", "sign", "drop", "cane", "blower"]) {
        await clean();
        assert.equal((await summon(act)).ok, true, act);
        await page.locator("santa-pop-in").waitFor();
        await page.waitForTimeout(300);
        assert.ok(await world("layer.children.length > 0"), act);
        assert.ok(await world("[...root.querySelectorAll('img')].every(i=>i.complete && i.naturalWidth>0)"), `${act} images decode`);
        if (["walk", "sleigh", "blower"].includes(act)) {
          const selector = ".rig-part.leg-front";
          if (act !== "sleigh" || await page.locator(selector).count() > 0) {
            const transforms = () => page.locator(selector).evaluateAll((legs) => legs.map((leg) => getComputedStyle(leg).transform));
            const first = await transforms();
            await page.waitForTimeout(130);
            const second = await transforms();
            assert.ok(first.length > 0 && first.length === second.length && first.every((value, i) => value !== second[i]), `${act} rig animates`);
          }
          if (act === "sleigh") {
            const actor = page.locator(".actor.click");
            await actor.dispatchEvent("click");
            await page.locator(".speech").waitFor({ state: "attached" });
            assert.equal(await actor.evaluate((node) => node.getAnimations()[0].playState), "paused");
          } else {
            const hit = page.locator(".santa-hit-area");
            const actor = page.locator(act === "walk" ? ".rig-walk" : ".rig-blower");
            await world(`root.querySelector(".santa-hit-area").closest(".actor").getAnimations()[0].currentTime = 3000`);
            await hit.dispatchEvent("click");
            await actor.waitFor({ state: "detached" });
          }
        }
      }
      await page.screenshot({ path: path.join(AUDIT_DIR, 'blower.png') });
      await clean();
    });

    await check("candy cane pops and persistent counter; single and multiple cloud clicks", async () => {
      await summon("cane");
      const before = await worker.evaluate(async () => (await chrome.storage.sync.get({ santaCanesCaught: 0 })).santaCanesCaught);
      await page.locator(".cane-actor").dispatchEvent("click");
      for(let i=0;i<30;i++) {if((await worker.evaluate(async()=> (await chrome.storage.sync.get("santaCanesCaught")).santaCanesCaught))===before+1)break;await page.waitForTimeout(50);}
      const after = await worker.evaluate(async () => (await chrome.storage.sync.get("santaCanesCaught")).santaCanesCaught);
      assert.equal(after, before + 1);
      assert.equal(await page.locator(".glitter").count(), 30);
      await clean();
      await summon("cloud");
      await page.locator(".actor.click").dispatchEvent("click");
      await page.waitForTimeout(950);
      assert.equal(await page.locator(".actor.click").count(), 0);
      await clean();
      await summon("cloud");
      await page.locator(".actor.click").dispatchEvent("click");
      await page.locator(".actor.click").dispatchEvent("click");
      await page.waitForTimeout(600);
      assert.equal(await page.locator(".actor.click").count(), 1);
      // One click after a storm still dismisses the cloud (1.5.6)
      await page.locator(".actor.click").dispatchEvent("click");
      await page.waitForTimeout(950);
      assert.equal(await page.locator(".actor.click").count(), 0);
      await page.screenshot({ path: path.join(AUDIT_DIR, 'cloud.png') });
      await clean();
    });

    await check("all light palettes and modes keep bulbs on the window edges; trees hover; host input", async () => {
      await clock(new Date(2026, 11, 10, 12).getTime());
      for (const lightStyle of ["classic", "warm", "icy", "candy"]) {
        for (const lightMode of ["twinkle", "chase", "steady"]) {
          await settings({ santaDecor: { lights: true, trees: true, ornaments: true, lightStyle, lightMode } });
          await page.waitForTimeout(70);
          const boxes = await page.locator(".bulb").evaluateAll((els) => els.map((el) => { const b=el.getBoundingClientRect(); return {x:b.x,y:b.y}; }));
          assert.ok(boxes.length > 50);
          assert.ok(boxes.every((b) => b.x < 25 || b.x > 1240 || b.y < 25 || b.y > 760), `${lightStyle}/${lightMode}`);
        }
      }
      await page.mouse.move(10, 775);
      await page.waitForTimeout(100);
      assert.equal(await page.locator(".tree-wrap.l").evaluate((e) => e.classList.contains("back")), true);
      assert.equal(await page.locator(".tree-far.l").evaluate((e) => e.classList.contains("back")), true);
      assert.equal(await page.locator(".drift.l").evaluate((e) => e.classList.contains("back")), true);
      await page.locator("#host-button").click();
      assert.equal(await page.locator("#host-button").innerText(), "Clicked");
      await page.locator("#host-input").fill("Keyboard works");
      assert.equal(await page.locator("#host-input").inputValue(), "Keyboard works");
      await page.screenshot({ path: path.join(AUDIT_DIR, 'decor.png') });
    });

    await check("snow pile hover and melting with the blower disabled", async () => {
      await summon("blower");
      await world("blowerCtl?.abort()");
      await page.waitForTimeout(350);
      assert.equal(await world("Snow.hasPile()"), true);
      await page.mouse.move(15, 790);
      await page.waitForTimeout(100);
      assert.equal(await page.locator("canvas.snow").evaluate((e) => e.classList.contains("back")), true);
      await settings({ santaActs: { blower: false } });
      await page.waitForTimeout(100);
      await page.locator(".pilehit").first().click();
      for (let i = 0; i < 50 && await world("Snow.hasPile()"); i++) await page.waitForTimeout(100);
      assert.equal(await world("Snow.hasPile()"), false);
      await settings({ santaActs: { blower: true } });
      await clean();
    });

    await check("real popup settings, accessible size selection, sound files and disable cleanup", async () => {
      const popup = await context.newPage();
      popup.setDefaultTimeout(10000);
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
      assert.equal(await popup.title(), "Santa Pop-In settings");
      await popup.locator('[data-group="acts"] .group-head').click();
      await popup.locator('[data-size="3"]').click();
      assert.equal(await popup.locator('[data-size="3"]').getAttribute("aria-pressed"), "true");
      await popup.locator("#sound").check();
      assert.equal(await popup.evaluate(async()=> (await document.fonts.load('italic 700 20px "Santa Numerals"')).length),1,'Bundled numeral font decodes');
      await popup.screenshot({ path: path.join(AUDIT_DIR, 'popup.png'), fullPage: true });
      const sounds = await popup.evaluate(async () => {
        const files = chrome.runtime.getManifest().web_accessible_resources.flatMap((v) => v.resources).filter((p) => p.endsWith(".ogg"));
        return Promise.all(files.map(async (file) => {
          const audio = new Audio(chrome.runtime.getURL(file));
          await new Promise((resolve, reject) => { audio.onloadedmetadata = resolve; audio.onerror = reject; });
          return { file, duration: audio.duration };
        }));
      });
      assert.deepEqual(sounds.map(({ file }) => file).sort(), [
        "sounds/blower.ogg", "sounds/cane-pop.ogg", "sounds/chuckle.ogg", "sounds/cloud.ogg",
        "sounds/dance.ogg", "sounds/sign.ogg", "sounds/sleigh-bells.ogg", "sounds/walk-bells.ogg",
      ]);
      assert.ok(sounds.every((s) => s.duration > 0 && Number.isFinite(s.duration)));
      await page.bringToFront();
      await summon("walk");
      await page.waitForTimeout(100);
      await settings({ santaEnabled: false });
      await page.waitForTimeout(150);
      assert.equal(await page.locator("santa-pop-in").count(), 0);
      await settings({ santaEnabled: true, santaSound: false, santaSize: 2 });
      await popup.close();
      await page.bringToFront();
    });

    await check("site pause, snooze expiry and badge alarm", async () => {
      await settings({ santaPausedSites: ["127.0.0.1"] });
      await page.waitForTimeout(100);
      assert.equal((await summon("walk")).paused, true);
      assert.equal(await page.locator("santa-pop-in").count(), 0);
      await settings({ santaPausedSites: [], santaSnoozeUntil: Date.now() + 800 });
      await page.waitForTimeout(100);
      assert.equal((await summon("walk")).paused, true);
      const alarm = await worker.evaluate(() => chrome.alarms.get("santa-snooze-end"));
      assert.ok(alarm?.scheduledTime > Date.now());
      assert.equal(await worker.evaluate(() => chrome.action.getBadgeText({})), "ZZZ");
      await page.waitForTimeout(1100);
      assert.equal(await worker.evaluate(() => chrome.action.getBadgeText({})), "ON");
      assert.equal((await summon("walk")).ok, true);
      await clean();
      await settings({ santaSnoozeUntil: 0 });
    });

    await check("active animations disappear in fullscreen and hidden tabs, and focus gating denies background tab", async () => {
      await summon("sleigh");
      await page.locator("#full").click();
      await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => !!document.fullscreenElement), true);
      assert.equal(await page.locator("santa-pop-in").count(), 0);
      await page.evaluate(() => document.exitFullscreen());
      await page.waitForTimeout(100);
      // Playwright otherwise reports document.hasFocus() in background tabs.
      await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
      await summon("blower");
      const other = await context.newPage();
      await other.goto(base + "/complex");
      const otherCdp = await context.newCDPSession(other);
      await otherCdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
      await other.bringToFront();
      await page.waitForTimeout(550);
      assert.equal(await page.locator("santa-pop-in .actor").count(), 0, "Hidden tab has no active actors");
      assert.equal(await world("new Promise(resolve=>chrome.runtime.sendMessage({type:'santa-may-show',gapMs:0},resolve))").then((r) => r.ok), false);
      await other.close();
      await page.bringToFront();
      await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
      const anotherWindow = await worker.evaluate((url) => chrome.windows.create({ url, focused: true }), base);
      console.log("WINDOW_FOCUS_PRECONDITION",await worker.evaluate(async()=>({windows:await chrome.windows.getAll(),last:await chrome.windows.getLastFocused()})));
      try {
        assert.equal(await world("new Promise(resolve=>chrome.runtime.sendMessage({type:'santa-may-show',gapMs:0},resolve))").then((r) => r.ok), false,
          "An active tab in an unfocused window must be denied");
      } finally {
        await worker.evaluate((id) => chrome.windows.remove(id), anotherWindow.id);
        await page.bringToFront();
      }
    });

    await check("dynamic complex page, scroll, navigation and reload keep one stage and settings", async () => {
      await settings({ santaDecor: { lights: true, lightStyle: "candy" } });
      await page.goto(base + "/complex");
      await connectWorld();
      await page.bringToFront();
      await page.waitForTimeout(150);
      assert.equal(await page.locator("santa-pop-in").count(), 1);
      await summon("walk");
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => window.scrollY > 0));
      await page.screenshot({ path: path.join(AUDIT_DIR, 'complex.png') });
      await page.reload();
      await connectWorld();
      await page.waitForTimeout(150);
      assert.equal(await page.locator("santa-pop-in").count(), 1);
      assert.equal(await world("settings.santaDecor.lightStyle"), "candy");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await worker.evaluate(() => chrome.storage.session.remove("santaLastShown"));
      await world("void fire()");
      await page.waitForTimeout(100);
      assert.equal(await page.locator(".actor").count(), 0);
      await page.emulateMedia({ reducedMotion: "no-preference" });
    });

    await check("strict host CSP and Trusted Types do not prevent any visual act", async () => {
      await page.goto(base + "/strict");
      await connectWorld();
      await page.bringToFront();
      for (const act of ["peek", "walk", "sleigh", "cloud", "sign", "drop", "cane", "blower"]) {
        await clean();
        await summon(act);
        await page.waitForTimeout(100);
        assert.ok(await page.locator(".actor, .cane-actor").count(), `${act} works on a CSP-restricted host`);
      }
      await clean();
    });

    await check("repeated rapid enable/disable cycles release actor, cane, snow and blower state", async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      await cdp.send("Performance.enable");
      const before = await cdp.send("Performance.getMetrics");
      for (let batch = 0; batch < 3; batch++) {
        await world("for(let i=0;i<20;i++){void run('sleigh');stopAll();onPileClick(null);stopAll();dropCane(100,100);stopAll()}");
        await page.waitForTimeout(100);
      }
      assert.deepEqual(await world("({canes:activeCanes.size,active:!!current,stage:!!host,blowing,pile:Snow.hasPile()})"),
        { canes: 0, active: false, stage: false, blowing: false, pile: false });
      await cdp.send("HeapProfiler.collectGarbage");
      assert.equal(await world("(() => {dropCane(100,100);const a=[...activeCanes][0].el.getAnimations()[0];stopAll();return a.playState;})()"),"idle","Cleanup cancels detached cane animation");
      const after = await cdp.send("Performance.getMetrics");
      const metric = (m, name) => m.metrics.find((v) => v.name === name)?.value;
      console.log("60 lifecycle cycles, JS heap bytes before/after GC:", metric(before, "JSHeapUsedSize"), metric(after, "JSHeapUsedSize"));
      const taskBefore = metric(after, "TaskDuration");
      await page.waitForTimeout(1000);
      const idle = await cdp.send("Performance.getMetrics");
      console.log("Idle task duration in one second:", metric(idle, "TaskDuration") - taskBefore);
    });

    await check("review sign and popup review link open one tab and preserve host tab", async () => {
      await page.goto(base + "/complex");
      await connectWorld();
      await page.bringToFront();
      await page.locator("#host-input").fill("Keep my form text");
      await page.evaluate(() => { window.releaseState = { route: "draft/42", unsaved: [1, 2, 3] }; window.scrollTo(0, 1400); });
      const original = await page.evaluate(() => ({ scroll: scrollY, state: window.releaseState, history: history.length }));
      let navigations = 0;
      const onNavigation = (frame) => { if (frame === page.mainFrame()) navigations++; };
      page.on("framenavigated", onNavigation);
      const urlBefore = page.url();
      await worker.evaluate(async () => {
        await chrome.storage.local.set({ santaReview: { after: Date.now() - 1000, done: false } });
        await chrome.storage.session.set({ santaLastShown: 0 });
      });
      await world("void fire()");
      await page.locator(".review-btn.yes").waitFor({ timeout: 5000 });
      await page.waitForTimeout(1250);
      for (const button of await page.locator('.review-btn').all()) {
        assert.equal(await button.evaluate(e=>{const r=e.getBoundingClientRect();return e.getRootNode().elementFromPoint(r.right-5,r.top+r.height/2)===e;}),true,'Advent never covers either review button');
      }
      await page.screenshot({ path: path.join(AUDIT_DIR, 'review-sign.png') });
      // Verify keyboard focusability of review buttons
      await page.locator(".review-btn.yes").focus();
      assert.equal(await world("root.activeElement?.classList.contains('yes')"), true);
      // Double-click Leave a review -> must open exactly 1 new foreground tab
      const openedPages = [];
      const onPage = (p) => openedPages.push(p);
      context.on("page", onPage);
      const beforeTabIds = await worker.evaluate(async()=> (await chrome.tabs.query({})).map(t=>t.id));
      await page.locator(".review-btn.yes").click();
      await page.locator(".review-btn.yes").dispatchEvent("click").catch(() => {});
      await page.waitForTimeout(500);
      context.off("page", onPage);
      assert.equal(openedPages.length, 1, "Double-click opens exactly one review tab");
      assert.match(openedPages[0].url(), /chromewebstore\.google\.com\/detail\/.*gakhblepkjfbehjcmddijolcmhhjdaoh\/reviews/);
      assert.equal(beforeTabIds.includes((await worker.evaluate(() => chrome.tabs.query({ active: true, lastFocusedWindow: true })))[0].id), false, "New review tab is foreground");
      await openedPages[0].close();
      await page.bringToFront();
      assert.equal(page.url(), urlBefore);
      assert.equal(await page.locator("#host-input").inputValue(), "Keep my form text");
      assert.equal((await worker.evaluate(() => chrome.storage.local.get("santaReview"))).santaReview.done, true);
      await page.waitForTimeout(2100);
      assert.equal(await page.locator(".review-btn").count(), 0, "Review sign cleaned up");

      // Second appearance must NOT re-trigger review
      await worker.evaluate(() => chrome.storage.session.set({ santaLastShown: 0 }));
      await world("mayShow()");
      assert.equal(await world("reviewNext"), false);

      // Popup permanent review link opens one foreground tab and leaves host tab intact
      const popup = await context.newPage();
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
      const popupOpened = [];
      const onPopupPage = (p) => popupOpened.push(p);
      context.on("page", onPopupPage);
      const beforePopupIds = await worker.evaluate(async()=> (await chrome.tabs.query({})).map(t=>t.id));
      await popup.locator("#reviewLink").click();
      await popup.locator("#reviewLink").dispatchEvent("click");
      await popup.waitForTimeout(400);
      context.off("page", onPopupPage);
      assert.equal(popupOpened.length, 1, "Popup review link opens one tab");
      assert.match(popupOpened[0].url(), /chromewebstore\.google\.com\/detail\/.*gakhblepkjfbehjcmddijolcmhhjdaoh\/reviews/);
      assert.equal(beforePopupIds.includes((await worker.evaluate(() => chrome.tabs.query({ active: true, lastFocusedWindow: true })))[0].id), false, "New popup review tab is foreground");
      await popupOpened[0].close();
      await popup.close();
      await page.bringToFront();
      assert.equal(page.url(), urlBefore);
      assert.equal(await page.locator("#host-input").inputValue(), "Keep my form text");
      assert.deepEqual(await page.evaluate(() => ({ scroll: scrollY, state: window.releaseState, history: history.length })), original);
      assert.equal(navigations, 0, "Original tab never navigated or reloaded");
      page.off("framenavigated", onNavigation);
      await clean();
    });

    await check("side-by-side cards form one surface in Ledges", async () => {
      await page.evaluate(() => {
        const row = document.createElement("div");
        row.id = "sbs-row";
        row.style.cssText = "display:flex;gap:12px;margin:160px 0;";
        for (const label of ["A", "B"]) {
          const c = document.createElement("div");
          c.className = "card";
          c.style.cssText = "width:180px;height:80px;background:#fff;border-radius:8px;";
          c.textContent = label;
          row.append(c);
        }
        document.body.prepend(row);
        window.scrollTo(0,0);
      });
      await page.waitForTimeout(900); // allow the first discovery scan on a new tab
      await world(`(() => {
        Ledges.frame(true);
        const r = document.querySelector("#sbs-row .card").getBoundingClientRect();
        for (let i = 0; i < 12; i++) Ledges.catchFlake({ x: r.left + r.width / 2, y: r.top + 1, r: 2.5, sy: 0 }, r.top - 2);
      })()`);
      assert.equal(await world("Ledges.any()"), true);
      await world("Ledges.sweepAll();");
      await page.waitForTimeout(350);
      // Side-by-side cards are swept by ONE elf (not two separate elves)
      assert.equal(await page.locator(".elfbox").count(), 1, "One elf sweeps side-by-side cards");
      await clean();
      await page.evaluate(() => document.getElementById("sbs-row")?.remove());
    });

    await check("all sleigh poses decode, avoid immediate repetition, and cancel", async () => {
      const observed = new Set();
      for (let i = 0; i < 5; i++) {
        await clean();
        const src = await world(`(() => { const old = Math.random; Math.random = () => ${(0.1)/5} + ${i}/5; lastPose = -1; void run('sleigh'); Math.random = old; return SLEIGH_POSES[lastPose].img; })()`);
        observed.add(src);
        await page.waitForTimeout(120);
        assert.ok(await world("[...root.querySelectorAll('img')].every(i=>i.complete && i.naturalWidth>0)"));
        const animation = await world("SLEIGH_POSES[lastPose].animation || null");
        if (animation) {
          const active = await page.locator(".sleigh-gallop img").evaluate(async (img) => { await img.decode(); return img.currentSrc; });
          assert.equal(new URL(active).pathname, `/${animation}`);
        }
      }
      assert.equal(observed.size, 5);
      assert.equal(await world("Array.from({length:30},()=>pickSleighPose().img).every((p,i,a)=>!i||p!==a[i-1])"), true);
      for (const [act, deer, rudolph] of [["sleigh-team", 8, 0], ["sleigh-rudolph", 9, 1]]) {
        await clean();
        assert.equal((await summon(act)).ok, true);
        const team = page.locator(".team-sleigh");
        await team.waitFor({ state: "attached" });
        assert.equal(await team.locator(".rig-deer").count(), deer);
        assert.equal(await team.locator(".rudolph-glow").count(), rudolph);
        assert.match(await team.locator(".sleigh-wave img").evaluate(async (img) => { await img.decode(); return img.currentSrc; }), /santa-team-sleigh-wave\.webp$/);
      }
      await clean();
    });

    await check("Advanced install gating and public previews", async () => {
      const popupUrl = `chrome-extension://${extensionId}/popup.html`;
      const developer = await context.newPage();
      developer.setDefaultTimeout(5000);
      await developer.goto(popupUrl);
      assert.deepEqual(await developer.evaluate(async () => ({
        installType: (await chrome.management.getSelf()).installType,
        usesManagementPermission: chrome.runtime.getManifest().permissions.includes("management"),
      })), { installType: "development", usesManagementPermission: false });
      assert.equal(await developer.locator("#extensionVersion").textContent(), `v${JSON.parse(fs.readFileSync(path.join(EXTENSION_ROOT, "manifest.json"))).version}`);
      const devGroup = developer.locator('[data-group="advanced"]');
      await devGroup.locator(".group-head").click();
      await devGroup.locator('[data-group="advanced-sleigh"] summary').click();
      await devGroup.locator("#fingersPreviewCount").waitFor();
      for (const act of ["fingers", "sleigh-team", "sleigh-rudolph", "snowmobile", "grazing-rudolph"]) {
        assert.equal(await devGroup.locator(`[data-try="${act}"]`).count(), 1, act);
      }
      await developer.close();
      await page.bringToFront();
      await clock(new Date(2028, 6, 15, 12).getTime());
      await settings({ santaSeasonalOverride: true, santaActs: { cocoa: false } });
      assert.equal((await summon("cocoa")).ok, true, "an unpacked preview bypasses date and activity preference");
      await page.locator(".seasonal-santa").waitFor();
      assert.equal(await world('canRunAutomaticAct("snowmobile")'), true, "development override bypasses date");
      assert.equal(await world('canRunAutomaticAct("cocoa")'), false, "override respects preference");
      await clean();

      for (const outcome of ["normal", "unknown", "failure"]) {
        const popup = await context.newPage();
        popup.setDefaultTimeout(5000);
        await popup.addInitScript((result) => {
          chrome.management.getSelf = () => new Promise((resolve, reject) => {
            window.completeInstallDetection = () => {
              if (result === "failure") reject(new Error("Injected getSelf failure"));
              else resolve({ installType: result });
            };
          });
        }, outcome);
        await popup.goto(popupUrl);
        const advanced = popup.locator('[data-group="advanced"]');
        assert.equal(await advanced.count(), 0, `${outcome}: pending detection`);
        await popup.evaluate(() => window.completeInstallDetection());
        await popup.locator('#seasonalActivities [data-act="snowmobile"]').waitFor({ state: "attached" });
        assert.equal(await advanced.count(), 0, `${outcome}: completed detection`);
        const actsHead = popup.locator('[data-group="acts"] .group-head');
        if (await actsHead.getAttribute("aria-expanded") !== "true") await actsHead.click();
        await popup.locator('[data-try="walk"]').waitFor();
        await popup.close();
      }

      await page.bringToFront();
      await worker.evaluate(() => {
        self.nativeGetSelf = chrome.management.getSelf;
        chrome.management.getSelf = async () => ({ installType: "normal" });
      });
      try {
        for (const act of ["snowmobile", "cocoa", "fingers", "sleigh-rudolph", "grazing-group", "advent-preview", "review"]) {
          const result = await summon(act);
          assert.equal(result.ok, false, act);
          assert.match(result.message, /unpacked development/, act);
        }
        assert.equal((await summon("dismantle", { preview: true })).ok, false);
        assert.equal(await world('canRunAutomaticAct("snowmobile")'), false, "production ignores stored override");
        assert.equal((await summon("walk")).ok, true, "production keeps public year-round Try");
        await page.locator(".rig-part.leg-front").first().waitFor();
        await clean();
      } finally {
        await worker.evaluate(() => { chrome.management.getSelf = self.nativeGetSelf; });
      }
    });

    async function clock(at) {
      const change = (at) => {
        globalThis.santaNativeDate ||= Date;
        if (at === null) globalThis.Date = globalThis.santaNativeDate;
        else globalThis.Date = class extends globalThis.santaNativeDate {
          constructor(...args) { super(...(args.length ? args : [at])); }
          static now() { return at; }
        };
      };
      await worker.evaluate(change, at);
      await world(`(${change.toString()})(${JSON.stringify(at)})`);
      await worker.evaluate(async()=>{const {santaFreq}=mergeSantaSettings(await chrome.storage.sync.get('santaFreq'));await chrome.storage.session.set({santaAppearanceClock:{freq:santaFreq,due:Date.now()+600000}});});
      await world("new Promise(resolve=>chrome.runtime.sendMessage({type:'santa-lifecycle'},resolve))");
    }

    await check("Annual calendar transitions, persistent visuals and queued appearances", async () => {
      const at = (month, day) => clock(new Date(2028, month - 1, day, 12).getTime());
      const refreshDate = () => world("syncCalendarDate()");
      const saved = { santaFreq: 5, santaConstantSnow: true, santaDecor: { lights: true }, santaActs: { walk: false, snowmobile: true } };
      await settings(saved);
      await at(11, 24);
      await refreshDate();
      assert.equal(await page.locator(".decor").count(), 0);
      await at(11, 25);
      await refreshDate();
      await page.locator(".decor").waitFor();
      assert.equal(await world('canRunAutomaticAct("walk")'), false);
      assert.equal(await page.locator(".snowctl").count(), 0);
      await at(12, 1);
      await refreshDate();
      await page.locator(".advent-tree").waitFor();
      await page.locator(".snowctl").waitFor();
      assert.equal(await world('canRunAutomaticAct("snowmobile")'), true);

      await at(12, 25);
      await refreshDate();
      const token = await world(`(() => {
        globalThis.queuedStage = Stage.claim("side");
        run("sleigh", { automatic: true });
        return Stage.queued();
      })()`);
      assert.equal(token, 1);
      await at(12, 26);
      await refreshDate();
      await page.locator(".decor").waitFor({ state: "detached" });
      const queued = await world(`(() => {
        let started = false;
        const original = ACTS.sleigh;
        ACTS.sleigh = () => { started = true; };
        Stage.release(queuedStage);
        ACTS.sleigh = original;
        return { started, queued: Stage.queued() };
      })()`);
      assert.deepEqual(queued, { started: false, queued: 0 });

      await at(2, 29);
      await refreshDate();
      assert.equal(await world('canRunAutomaticAct("snowmobile") && canRunAutomaticAct("cocoa")'), true);
      await at(3, 1);
      await refreshDate();
      await page.locator(".snowctl").waitFor({ state: "detached" });
      assert.equal(await world('canRunAutomaticAct("snowmobile") || canRunAutomaticAct("cocoa")'), false);
      assert.deepEqual(await worker.evaluate((keys) => chrome.storage.sync.get(keys), Object.keys(saved)), saved);

      const popup = await context.newPage();
      const popupTime = new Date(2028, 11, 24, 23, 59, 59, 500);
      await popup.clock.install({ time: new Date(popupTime.getTime() - 60000) });
      await popup.clock.pauseAt(popupTime);
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
      assert.equal(await popup.locator("#countdown").textContent(), "Christmas Eve!");
      await popup.clock.fastForward(1000);
      assert.equal(await popup.locator("#countdown").textContent(), "Merry Christmas!");
      await popup.close();
      await page.bringToFront();
    });

    await check("Advent delivery: all daily gifts rest on open palms through the stride and land without a snap", async () => {
      await settings({ santaEnabled: true, santaActs: { advent: true, elves: false } });
      await worker.evaluate(() => chrome.storage.local.set({ santaAdvent: { v: 1, year: 2026, signShown: 1 } }));
      for (const size of [1, 2, 3]) {
        // A short viewport exercises the minimum gift size, even on large Santa.
        await page.setViewportSize({ width: size === 3 ? 390 : 1280, height: size === 3 ? 500 : 800 });
        await settings({ santaSize: size });
        for (let day = 1; day <= 24; day++) {
          await clean();
          await clock(new Date(2026, 11, day, 12).getTime());
          if (day === 8) await world('globalThis.groundTestHeightAt=Snow.heightAt;Snow.heightAt=()=>80');
          assert.equal((await summon('advent')).ok, true);
          await page.locator('.rig-carry .carried-present').waitFor();
          if (day === 8) {
            await world('Snow.heightAt=globalThis.groundTestHeightAt;delete globalThis.groundTestHeightAt');
            const soleGap=await world(`(async()=>{
              const rig=root.querySelector('.rig-carry'),img=rig.querySelector('.rig-sizer');
              await img.decode();
              const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
              const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
              const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
              let last=0;
              for(let y=Math.floor(canvas.height*.7);y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>128)last=y;
              rig.classList.remove('waddle');
              const r=rig.getBoundingClientRect(),gap=innerHeight-(r.top+(last+1)/canvas.height*r.height);
              rig.classList.add('waddle');
              return gap;
            })()`);
            assert.ok(Math.abs(soleGap)<2,`size ${size}: painted boot soles meet the ground despite deep snow (${soleGap}px)`);
          }
          await world(`(async () => {
            const rig = root.querySelector('.rig-carry');
            await Promise.all([...rig.querySelectorAll('img')].map(i => i.decode()));
            for (const a of root.querySelector('.actor').getAnimations()) { a.pause(); a.currentTime = a.effect.getTiming().duration * .4; }
            for (const a of rig.getAnimations({subtree:true})) { a.pause(); a.currentTime = 0; }
          })()`);
          const contact = await world(`(() => {
            const rig = root.querySelector('.rig-carry'), svg = rig.querySelector('.carried-present svg');
            const inverse = svg.querySelector(':scope > g').getScreenCTM().inverse();
            const bounds = svg.querySelector('.body').getBBox();
            return [[.645, .545], [.77, .538]].map(([x,y]) => {
              const probe = document.createElement('i');
              probe.style.cssText = 'position:absolute;left:' + x*100 + '%;top:' + y*100 + '%;width:0;height:0';
              rig.append(probe);
              const r = probe.getBoundingClientRect(), p = new DOMPoint(r.left,r.top).matrixTransform(inverse);
              probe.remove();
              return {x:p.x,y:p.y,left:bounds.x,right:bounds.x+bounds.width};
            });
          })()`);
          for (const palm of contact) {
            assert.ok(palm.x >= palm.left - 2 && palm.x <= palm.right + 2, `size ${size}, day ${day}: box spans both palms`);
            assert.ok(Math.abs(palm.y) < 4, `size ${size}, day ${day}: box bottom touches palm (${palm.y})`);
          }
          if (size === 2 && day === 8) {
            await page.screenshot({ path: path.join(AUDIT_DIR, 'carry-delivery.png') });
            const drift = await world(`(() => {
              const rig = root.querySelector('.rig-carry'), svg = rig.querySelector('.carried-present svg');
              const a = rig.getAnimations().find(a => a.animationName === 'waddle');
              return [0,180,360,540].map(t => {
                a.currentTime = t;
                const p = new DOMPoint(0,0).matrixTransform(svg.querySelector(':scope > g').getScreenCTM());
                return {x:p.x,y:p.y};
              });
            })()`);
            assert.ok(Math.max(...drift.map(p=>p.y)) - Math.min(...drift.map(p=>p.y)) > 3, 'box moves with the hands during the waddle');
          }
        }
      }
      // Finish the entry, then pause the existing set-down just before handoff.
      await world("root.querySelector('.actor').getAnimations().forEach(a=>a.finish())");
      await page.waitForTimeout(80);
      await world(`root.querySelector('.carried-present').getAnimations().forEach(a=>{a.pause();a.currentTime=a.effect.getTiming().duration-0.01;})`);
      const before = await page.locator('.carried-present > svg').boundingBox();
      await world("root.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.finish())");
      await page.locator('.advent-present [aria-label="Open the Dec 24 present (the star)"]').waitFor();
      const after = await page.locator('.advent-present [aria-label="Open the Dec 24 present (the star)"]').boundingBox();
      for (const key of ['x','y','width','height']) assert.ok(Math.abs(before[key]-after[key]) < 1, `set-down preserves ${key}`);
      assert.equal(await world(`Number(root.querySelector('.actor').style.zIndex)>Number(getComputedStyle(root.querySelector('.advent-pile')).zIndex)`),true,'Santa walks in front of the older gifts');
      assert.equal(await world(`Number(getComputedStyle(root.querySelector('.advent-today')).zIndex)>Number(root.querySelector('.actor').style.zIndex)`),true,'Santa stays behind the newly placed gift without a layer swap');
      await page.waitForTimeout(650);
      assert.equal(await page.locator('.rig-carry.delivery-farewell').count(), 1);
      const lowered = await page.locator('.delivery-arm.near').evaluate(e=>getComputedStyle(e).transform);
      const wave1 = await page.locator('.delivery-arm.far').evaluate(e=>getComputedStyle(e).transform);
      await page.waitForTimeout(260);
      const wave2 = await page.locator('.delivery-arm.far').evaluate(e=>getComputedStyle(e).transform);
      assert.notEqual(lowered,'none','one arm has lowered');
      assert.notEqual(wave1,wave2,'the other arm waves');
      await page.screenshot({path:path.join(AUDIT_DIR,'delivery-farewell.png')});
      await clean();
      await clock(null);
      await page.setViewportSize({ width: 1280, height: 800 });
      await settings({ santaSize: 2, santaActs: { advent: true, elves: true } });
    });

    await check("Advent pile: today remains in front, all 24 gifts have clickable visible areas, opening keeps occupied spaces fixed", async () => {
      await clean();
      await settings({santaEnabled:true,santaActs:{advent:true,elves:false}});
      const shown=Object.fromEntries(Array.from({length:24},(_,i)=>[i+1,1]));
      await clock(new Date(2026,11,24,12).getTime());
      await clean();
      await worker.evaluate(async shown=>{
        await appearanceQueue;
        await chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown,signShown:1},santaReview:{done:true},santaJingle:{done:true}});
      },shown);
      await world('Advent.restore()');
      await page.locator('[aria-label="Open the Dec 24 present (the star)"]').waitFor();
      for(const viewport of [{width:1280,height:800},{width:390,height:500},{width:390,height:1000},{width:280,height:400}]) {
        await page.setViewportSize(viewport);
        await page.waitForTimeout(320);
        assert.equal(await page.locator('.advent-present').count(),24,'no gifts are hidden by a display cap');
        const groundGaps=await world(`[...root.querySelectorAll('.advent-present .body')].map(body=>{
          const b=body.getBBox(),m=body.getScreenCTM();
          const ends=[b.x,b.x+b.width].map(x=>new DOMPoint(x,b.y+b.height).matrixTransform(m).y);
          return innerHeight-Math.max(...ends);
        })`);
        assert.ok(groundGaps.every(g=>g>=-2 && g<6),'every tilted package touches the ground instead of sitting on another package');
        const visible=await world(`(() => [...root.querySelectorAll('.advent-present')].map(node=>{
          let hits=0,total=0,faceHits=0,faceTotal=0;
          for(const part of [node.querySelector('.body'),node.querySelector('.lid')]) {
            const b=part.getBBox(),m=part.getScreenCTM();
            for(let x=1;x<20;x++) for(let y=1;y<20;y++) {
              const p=new DOMPoint(b.x+b.width*x/20,b.y+b.height*y/20).matrixTransform(m);
              const hit=root.elementFromPoint(p.x,p.y)?.closest('.advent-present')===node;
              total++;if(hit)hits++;
              if(part.classList.contains('body')) {faceTotal++;if(hit)faceHits++;}
            }
          }
          return {label:node.firstElementChild.getAttribute('aria-label'),hits,total,faceHits,faceTotal};
        }))()`);
        await page.screenshot({path:path.join(AUDIT_DIR,`gift-spaces-${viewport.width}x${viewport.height}.png`)});
        if(visible.some(g=>g.hits<8)) console.log('GIFT_VISIBILITY',JSON.stringify(visible),await world('Advent.treeBox()'));
        for(const gift of visible) assert.ok(gift.hits>=8,`${viewport.width}x${viewport.height}: ${gift.label} stays visible and clickable (${gift.hits})`);
        const today=visible.find(g=>g.label.includes('Dec 24 '));
        assert.ok(today.faceHits/today.faceTotal>.8,'today has a clear visible face in front of other gifts');
      }
      await page.setViewportSize({width:1280,height:800});
      await page.waitForTimeout(320);
      const positions=()=>world(`Object.fromEntries([...root.querySelectorAll('.advent-present')].map(n=>[n.firstElementChild.getAttribute('aria-label'),[n.style.left,n.style.bottom,n.style.zIndex]]))`);
      const before=await positions();
      await worker.evaluate(async()=>{
        const {santaAdvent}=await chrome.storage.local.get('santaAdvent');
        await chrome.storage.local.set({santaAdvent:{...santaAdvent,opened:{...santaAdvent.opened,23:1}}});
      });
      await page.waitForTimeout(100);
      const after=await positions();
      assert.equal(Object.keys(after).length,23,'opening removes exactly one gift');
      for(const [label,pos] of Object.entries(after)) assert.deepEqual(pos,before[label],`${label} stays in its own space`);
      await clean();await clock(null);await settings({santaActs:{advent:true,elves:true}});
    });

    await check("Advent delivery: reserved destination survives real storage updates and farewell continues on the walk out", async () => {
      await clean();await clock(new Date(2026,11,8,12).getTime());
      await settings({santaSize:2,santaActs:{advent:true,elves:false}});
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,opened:{1:1,2:1},shown:{3:1,4:1,5:1,6:1,7:1},pile:{3:{c:1},5:{h:1},6:{h:0},7:{h:3}},signShown:1},santaReview:{done:true},santaJingle:{done:true}}));
      await world('Advent.restore()');
      assert.equal((await summon('gift')).ok,true);
      await page.locator('.carried-present').waitFor();
      // Allow the reservation's asynchronous pile write and its storage callback.
      await page.waitForTimeout(150);
      await world("root.querySelector('.actor').getAnimations().forEach(a=>a.finish())");
      await page.waitForTimeout(80);
      await world("root.querySelector('.carried-present').getAnimations().forEach(a=>{a.pause();a.currentTime=a.effect.getTiming().duration-.01})");
      const before=await page.locator('.carried-present > svg').boundingBox();
      await world("root.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.finish())");
      await page.locator('.advent-present [aria-label="Open the Dec 8 present"]').waitFor();
      await page.waitForTimeout(150);
      const after=await page.locator('.advent-present [aria-label="Open the Dec 8 present"]').boundingBox();
      for(const key of ['x','y','width','height'])assert.ok(Math.abs(before[key]-after[key])<1,`real delivery does not snap ${key}`);
      await page.waitForTimeout(1350);
      assert.equal(await page.locator('.rig-carry.delivery-farewell.waddle').count(),1,'farewell stays active as he walks right');
      const wave=await page.locator('.delivery-arm.far').evaluate(e=>e.getAnimations().find(a=>a.animationName==='deliveryWave')?.playState);
      assert.equal(wave,'running');
      const x=await page.locator('.actor').evaluate(e=>e.getBoundingClientRect().left);
      await page.waitForTimeout(250);
      assert.ok(await page.locator('.actor').evaluate(e=>e.getBoundingClientRect().left)>x,'Santa exits toward the right');
      await page.screenshot({path:path.join(AUDIT_DIR,'restored-eighth-gift-exit.png')});
      await clean();await clock(null);await settings({santaActs:{advent:true,elves:true}});
    });

    await check("Advent pickup: the elf walks on the ground instead of at the package height", async () => {
      await clean();await clock(new Date(2026,11,8,12).getTime());
      await settings({santaActs:{advent:true,elves:true}});
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{8:1},signShown:1},santaReview:{done:true},santaJingle:{done:true}}));
      await world('Advent.restore()');
      await page.locator('.advent-present [aria-label="Open the Dec 3 present"]').focus();
      await page.keyboard.press('Enter');
      const ornament=page.locator('.advent-orn[role="button"]');
      await ornament.waitFor();await ornament.focus();await page.keyboard.press('Enter');
      const elf=page.locator('.elfbox.advent-carrier');await elf.waitFor();
      const gap=await elf.evaluate(e=>innerHeight-e.getBoundingClientRect().bottom);
      assert.ok(Math.abs(gap+2)<1,'pickup elf uses the same bottom ground plane as the sign elf');
      await page.screenshot({path:path.join(AUDIT_DIR,'grounded-pickup-elf.png')});
      await clean();await clock(null);
    });

    await check("Advent hover: tree, snow bank and unopened gifts fade together and gifts remain clickable", async () => {
      await clean();await page.goto(base);await connectWorld();await clock(new Date(2026,11,8,12).getTime());
      await settings({santaEnabled:true,santaActs:{advent:true,elves:false}});
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{8:1},signShown:1},santaReview:{done:true},santaJingle:{done:true}}));
      await world('Advent.restore()');
      const gift=page.locator('.advent-present [aria-label="Open the Dec 8 present"]');await gift.waitFor();
      const treePoint=await world(`(()=>{const r=root.querySelector('.advent-tree').getBoundingClientRect();return {x:r.left+r.width*.49,y:r.top+r.height*.35}})()`);
      await page.mouse.move(treePoint.x,treePoint.y);await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'0.16');
      assert.equal(await page.locator('.advent-present:not(.opened)').evaluateAll(es=>es.every(e=>Math.abs(Number(getComputedStyle(e).opacity)-.16)<.01)),true,'all unopened gifts share the tree fade');
      assert.equal(await page.locator('.advent-bank').evaluate(e=>e.parentElement.classList.contains('faded')),true,'the snow bank inherits the tree fade');
      await page.mouse.move(10,10);await page.waitForTimeout(350);
      assert.equal(await gift.evaluate(e=>getComputedStyle(e.parentElement).opacity),'1','leaving restores gift opacity');
      const bankPoint=await world(`(()=>{const r=root.querySelector('.advent-bank').getBoundingClientRect();return {x:Math.min(innerWidth-4,r.left+r.width*.9),y:Math.min(innerHeight-2,r.bottom-8)}})()`);
      await page.mouse.move(bankPoint.x,bankPoint.y);await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree.faded').count(),1,'hovering the bank fades the scene too');
      await gift.locator('.body').hover({force:true});await page.waitForTimeout(350);
      assert.ok(Number(await gift.evaluate(e=>getComputedStyle(e.parentElement).opacity))<.2,'a hovered gift becomes translucent');
      await gift.locator('.body').click({force:true});
      await page.locator('.advent-orn[role="button"]').waitFor();
      await page.waitForTimeout(950);
      assert.equal(await gift.evaluate(e=>getComputedStyle(e.parentElement).opacity),'1','an opened gift is readable at full opacity');
      const ornament=page.locator('.advent-orn[role="button"]');await ornament.hover({force:true});await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'1','the active ornament keeps the scene readable');
      await clean();await clock(null);
    });

    await check("Advent opening visibility: hover resumes only after both elf departure and five seconds from ornament drop", async () => {
      const start=async elves=>{
        await clean();await page.goto(base);await connectWorld();await clock(new Date(2026,11,8,12).getTime());
        await settings({santaEnabled:true,santaActs:{advent:true,elves}});
        await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{8:1},signShown:1},santaReview:{done:true},santaJingle:{done:true}}));
        await world('Advent.restore()');
        const gift=page.locator('.advent-present [aria-label="Open the Dec 3 present"]');await gift.waitFor();
        await page.mouse.move(10,10);
        await gift.focus();await page.keyboard.press('Enter');
        const ornament=page.locator('.advent-orn[role="button"]');await ornament.waitFor();
        return ornament;
      };
      const hoverTree=async()=>{
        const p=await world(`(()=>{const r=root.querySelector('.advent-tree').getBoundingClientRect();return {x:r.left+r.width*.49,y:r.top+r.height*.35}})()`);
        await page.mouse.move(p.x,p.y);await page.waitForTimeout(350);
      };
      const solid=async()=>{
        assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'1');
        assert.equal(await page.locator('.advent-present:not(.opened)').evaluateAll(es=>es.every(e=>getComputedStyle(e).opacity==='1')),true,'all other gifts stay fully visible');
        assert.equal(await page.locator('.advent-bank').evaluate(e=>getComputedStyle(e.parentElement).opacity),'1','snow bank stays visible');
      };
      let ornament=await start(true);
      await hoverTree();await solid();
      await page.waitForTimeout(5100);await solid(); // waiting to drop never starts the countdown
      await ornament.focus();await page.keyboard.press('Enter');
      const elf=page.locator('.elfbox.advent-carrier');await elf.waitFor();
      await elf.evaluate(e=>e.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.pause()));
      await hoverTree();await page.waitForTimeout(5100);await solid(); // elf is the later condition
      for(let i=0;i<6;i++) {
        await world("root.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.finish())");
        await page.waitForTimeout(110);
      }
      await elf.waitFor({state:'detached'});await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'0.16','hover returns after the slow elf leaves');
      ornament=await start(false);
      await ornament.focus();await page.keyboard.press('Enter');
      await hoverTree();await page.waitForTimeout(1300);await solid(); // box gone, but five seconds not yet up
      await page.waitForTimeout(3900);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'0.16','hover returns after five seconds when the box leaves first');
      await clean();await clock(null);
    });

    await check("Advent opening hover latch: scene stays visible until the pointer completely leaves, then normal hover resumes", async () => {
      await clean();await page.goto(base);await connectWorld();await clock(new Date(2026,11,8,12).getTime());
      await settings({santaEnabled:true,santaActs:{advent:true,elves:false}});
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{8:1},signShown:1},santaReview:{done:true},santaJingle:{done:true}}));
      await world('Advent.restore()');
      const gift=page.locator('.advent-present [aria-label="Open the Dec 3 present"]');await gift.waitFor();
      await gift.locator('.body').click({force:true});
      const ornament=page.locator('.advent-orn[role="button"]');await ornament.waitFor();
      await ornament.focus();await page.keyboard.press('Enter');
      const point=await world(`(()=>{const r=root.querySelector('.advent-tree').getBoundingClientRect();return {x:r.left+r.width*.49,y:r.top+r.height*.35}})()`);
      await page.mouse.move(point.x,point.y,{steps:5});
      await page.waitForTimeout(5600);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'1','scene stays solid after both timing conditions finish while the pointer remains inside');
      await page.mouse.move(point.x-5,point.y+20);await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'1','moving within the Advent area does not release the latch');
      assert.equal(await page.locator('.advent-present:not(.opened)').evaluateAll(es=>es.every(e=>getComputedStyle(e).opacity==='1')),true);
      await page.mouse.move(10,10);await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'1','leaving restores ordinary non-hover visibility');
      await page.mouse.move(point.x,point.y);await page.waitForTimeout(350);
      assert.equal(await page.locator('.advent-tree').evaluate(e=>getComputedStyle(e).opacity),'0.16','returning immediately uses normal hover rules');
      assert.equal(await page.locator('.advent-present:not(.opened)').evaluateAll(es=>es.every(e=>Math.abs(Number(getComputedStyle(e).opacity)-.16)<.01)),true);
      await clean();await clock(null);
    });

    await check("Advent opens a real present by keyboard, stores ornament, toggles and restores", async () => {
      await page.goto(base);
      await connectWorld();
      await page.bringToFront();
      await clock(new Date(2026, 11, 15, 12).getTime());
      await worker.evaluate(() => chrome.storage.local.set({ santaAdvent: null }));
      await settings({ santaDecor: { trees: false, lights: false }, santaActs: { advent: true, elves: false } });
      await world("Advent.restore()");
      await page.locator('.advent-present [aria-label="Open the Dec 10 present"]').waitFor();
      const stable = await page.locator('.advent-present [aria-label="Open the Dec 11 present"]').boundingBox();
      await page.locator('.advent-present [aria-label="Open the Dec 10 present"]').focus();
      await page.keyboard.press("Enter");
      const ornament = page.locator('.advent-orn[role="button"]');
      await ornament.waitFor();
      await ornament.focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1400);
      assert.equal(await page.locator('.advent-card').count(), 0, "Missed present has no joke card");
      assert.equal(await page.locator('.adv-o[data-day="10"]').count(), 1);
      assert.deepEqual(await page.locator('.advent-present [aria-label="Open the Dec 11 present"]').boundingBox(), stable, "Opening another box preserves its position");
      const stored = (await worker.evaluate(() => chrome.storage.local.get('santaAdvent'))).santaAdvent;
      assert.ok(stored.opened[10] && stored.pos[10]);
      await settings({ santaActs: { advent: false, elves: false } });
      await page.waitForTimeout(100);
      assert.equal(await page.locator('.advent-tree, .advent-present, .advent-orn').count(), 0);
      await settings({ santaActs: { advent: true, elves: false } });
      await page.locator('.adv-o[data-day="10"]').waitFor();
      await page.screenshot({ path: path.join(AUDIT_DIR, 'advent.png') });
      await clock(null);
      await clean();
    });

    await check("Advent sign and joke: click dismissal, moving-sign cancellation and hover-only translucency", async () => {
      const reset=async elves=>{
        await clean();
        await settings({santaEnabled:true,santaActs:{advent:true,elves}});
        await page.goto(base);await connectWorld();await clock(new Date(2026,11,8,12).getTime());
        await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{8:1}},santaReview:{done:true},santaJingle:{done:true}}));
        await page.locator('.advent-sign').waitFor({timeout:6000});
      };
      await reset(true);
      await world(`root.querySelector('.advent-sign').getAnimations().forEach(a=>{a.pause();a.currentTime=a.effect.getTiming().duration*.9})`);
      await page.locator('.advent-sign').click({force:true,position:{x:40,y:25}});
      await page.waitForTimeout(80);
      assert.equal(await page.locator('.advent-sign,.elfbox.sign-carrier').count(),0,'clicking the entering board immediately removes it and its elf');
      await page.waitForTimeout(400);
      assert.equal(await page.locator('.advent-sign').count(),0,'cancelled entrance cannot resurrect the sign');
      await reset(false);
      await page.locator('.advent-sign:not(.moving)').waitFor();
      assert.equal(await page.locator('.as-btn').textContent(),'Open All');
      const gift=page.locator('.advent-present [aria-label="Open the Dec 8 present"]');
      const giftRect=await gift.boundingBox();
      await gift.focus();await page.keyboard.press('Enter');
      const card=page.locator('.advent-card');await card.waitFor();
      await page.waitForTimeout(650);
      assert.ok((await card.boundingBox()).y+(await card.boundingBox()).height<giftRect.y,'joke sits above the gift');
      assert.ok(Number(await card.evaluate(e=>getComputedStyle(e).zIndex))>Number(await page.locator('.advent-sign').evaluate(e=>getComputedStyle(e).zIndex)),'joke is in front of the sign');
      await page.screenshot({path:path.join(AUDIT_DIR,'joke-above-sign.png')});
      await card.click();assert.equal(await card.count(),0,'click dismisses just the joke');
      const ornament=page.locator('.advent-orn[role="button"]');assert.equal(await ornament.count(),1);
      await ornament.focus();await page.keyboard.press('Enter');
      await settings({santaActs:{advent:true,elves:true}});
      const board=page.locator('.advent-sign'),r=await board.boundingBox();
      await page.mouse.move(r.x+r.width/2,r.y+r.height*.2);await page.waitForTimeout(300);
      assert.equal(await board.evaluate(e=>e.classList.contains('faded')),true,'resting hover still fades the board');
      await page.locator('.as-no').click();
      await page.mouse.move(10,10);await page.waitForTimeout(300);
      assert.equal(await board.evaluate(e=>e.classList.contains('faded')),false,'moving away after No thanks restores opacity');
      assert.equal(await board.locator('svg').evaluate(e=>getComputedStyle(e).opacity),'1');
      await board.click({force:true,position:{x:40,y:25}});await page.waitForTimeout(80);
      assert.equal(await page.locator('.advent-sign,.elfbox.sign-carrier').count(),0,'clicking the departing board cancels it immediately');
      for(const choice of ['.as-no','.as-btn']) {
        await reset(true);
        await world("root.querySelector('.elfbox.sign-carrier').getAnimations().forEach(a=>a.finish())");
        await page.waitForTimeout(60);
        await world("root.querySelector('.advent-sign').getAnimations().forEach(a=>a.finish())");
        await page.locator('.advent-sign:not(.moving)').waitFor();
        await page.waitForTimeout(200);
        await world("globalThis.departingSignElf=root.querySelector('.elfbox.sign-carrier');departingSignElf.dataset.auditDeparting='true';departingSignElf.getAnimations().filter(a=>a.playState==='running').forEach(a=>a.pause())");
        assert.equal(await page.locator('.elfbox.sign-carrier').count(),1,'delivering elf is still walking back');
        await page.locator(choice).click();await page.waitForTimeout(100);
        assert.equal(await page.locator('.elfbox.sign-carrier').count(),1,`${choice}: the delivering elf keeps the stage until it leaves`);
        assert.equal(await world('Stage.queued()'),1,`${choice}: collecting the sign is queued`);
        await world("departingSignElf.getAnimations().filter(a=>Number.isFinite(a.effect.getTiming().iterations)).forEach(a=>a.finish())");
        await page.locator('.elfbox.sign-carrier:not([data-audit-departing])').waitFor({ state: 'attached' });
        assert.equal(await world("!departingSignElf.isConnected && Boolean(root.querySelector('.elfbox.sign-carrier'))"),true,'a new elf collects the sign after the stage clears');
        await page.locator('.advent-sign').click({force:true,position:{x:40,y:25}});
        await page.waitForTimeout(80);
        assert.equal(await page.locator('.advent-sign,.elfbox.sign-carrier').count(),0,'dismissal cleans up both elves and the sign');
      }
      await clean();await clock(null);
    });

    await check("Advent bulk-open star and lights; cancellation cannot resurrect the overlay", async () => {
      await settings({santaActs:{advent:true,elves:false}});
      await clock(new Date(2026, 11, 24, 12).getTime());
      const reset = async () => {
        await clean();
        await worker.evaluate(() => chrome.storage.local.set({ santaAdvent: { v:1, year:2026, shown:{24:1} } }));
        await world('Advent.restore()');
        await page.locator('.as-btn').waitFor({ timeout: 6000 });
      };
      await reset();
      await page.locator('.as-btn').click();
      await page.waitForTimeout(350);
      await settings({ santaEnabled: false });
      await page.waitForTimeout(2500);
      assert.equal(await page.locator('santa-pop-in').count(), 0, 'No late glitter, flights, elf or overlay after disable');
      await settings({ santaEnabled: true });
      await reset();
      await page.locator('.as-btn').click();
      await page.waitForTimeout(5500);
      const s = (await worker.evaluate(() => chrome.storage.local.get('santaAdvent'))).santaAdvent;
      assert.equal(Object.keys(s.opened).length, 24);
      assert.equal(await page.locator('.adv-star').count(), 1);
      assert.ok(await page.locator('.adv-bulb').count() > 20);
      assert.equal(await page.locator('.advent-present, .advent-orn').count(), 0);
      await page.screenshot({ path: path.join(AUDIT_DIR, 'advent-star.png') });
      await clock(null);
      await clean();
    });

    await check("review dismissal, timeout, intro cancellation and reduced motion never navigate", async () => {
      const opened = [];
      const note = (p) => opened.push(p);
      context.on('page', note);
      await world("void run('review')");
      await page.locator('.review-btn.yes').waitFor();
      await page.waitForTimeout(1250);
      await page.locator('.review-btn:not(.yes)').focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(2000);
      assert.equal(await page.locator('.review-btn').count(), 0);
      await world("void run('review')");
      await page.waitForTimeout(50);
      await clean();
      await page.waitForTimeout(100);
      assert.equal(await world('current === null'), true, 'Intro abort settles promptly');
      await world("void run('review')");
      await page.locator('.review-btn.yes').waitFor();
      await page.waitForTimeout(28500);
      assert.equal(await page.locator('.review-btn').count(), 0, 'Automatic 25s timeout cleans up');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await worker.evaluate(async () => { await chrome.storage.local.set({ santaReview:{after:1,done:false} }); await chrome.storage.session.set({santaLastShown:0}); });
      await world('void fire()');
      await page.waitForTimeout(150);
      assert.equal(await page.locator('.review-btn').count(), 0);
      assert.equal((await worker.evaluate(() => chrome.storage.local.get('santaReview'))).santaReview.done, false);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      context.off('page', note);
      assert.equal(opened.length, 0);
      await clean();
    });

    await check("responsive, zoom, dialog, editable content, nested scroll and transformed cards", async () => {
      await page.goto(base + '/complex');
      await connectWorld();
      await page.bringToFront();
      await page.evaluate(() => {
        const box = document.createElement('div');
        box.innerHTML = '<header style="position:sticky;top:0">Sticky header</header><dialog><form method="dialog"><input id="modal-input"><button>Close</button></form></dialog><div contenteditable id="editor">Editable content</div><div id="nested" style="height:90px;overflow:auto"><div style="height:900px">Inner scroll</div></div><video controls></video>';
        document.body.prepend(box);
        document.querySelector('dialog').showModal();
      });
      await page.locator('#modal-input').fill('Untouched modal form');
      await page.getByRole('button', {name:'Close', exact:true}).click();
      await page.locator('#editor').fill('Typing and selection still work');
      assert.equal(await page.locator('#editor').innerText(), 'Typing and selection still work');
      await page.locator('#nested').evaluate(e=>e.scrollTop=200);
      assert.equal(await page.locator('#nested').evaluate(e=>e.scrollTop), 200);
      for (const size of [{width:420,height:600},{width:1600,height:1000}]) {
        await page.setViewportSize(size);
        await summon('walk');
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true);
        await clean();
      }
      await page.setViewportSize({width:1280,height:800});
      const tabId = await worker.evaluate(async()=> (await chrome.tabs.query({active:true,currentWindow:true}))[0].id);
      for (const zoom of [0.8,1.25,1]) {
        await worker.evaluate(({id,zoom})=>chrome.tabs.setZoom(id,zoom), {id:tabId,zoom});
        await summon('sign');
        await page.waitForTimeout(100);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true);
        await clean();
      }
      await page.evaluate(()=>{ const e=document.createElement('div');e.id='transform-card';e.style.cssText='position:absolute;top:260px;left:240px;width:220px;height:100px;background:white;border:1px solid #000';document.body.append(e);window.scrollTo(0,0); });
      await page.waitForTimeout(1000);
      await world('Ledges.frame(true)');
      await world(`(() => { const r=document.querySelector('#transform-card').getBoundingClientRect(); for(let i=0;i<24;i++) Ledges.catchFlake({x:r.left+r.width/2,y:r.top+1,r:2.5,sy:0},r.top-2); Snow.wake(); })()`);
      assert.equal(await world('Ledges.any()'), true);
      const snowBefore = await page.locator('.ledgehit').first().boundingBox();
      await page.locator('#transform-card').evaluate(()=>{const s=document.createElement('style');s.textContent='#transform-card{transition:transform .18s}#transform-card:hover{transform:translateY(-6px) scale(1.08)}';document.head.append(s);});
      await page.locator('#transform-card').hover();
      await page.waitForTimeout(250);
      const snowAfter = await page.locator('.ledgehit').first().boundingBox();
      assert.ok(Math.abs(snowAfter.width-snowBefore.width)<1, 'Scale does not stretch card snow');
      assert.ok(Math.abs(snowAfter.y-snowBefore.y+6)<1, 'Settled card snow follows a real CSS hover lift without manual frame calls');
      await clean();
    });

    await check("bounded active/idle performance and background Advent storage updates", async () => {
      await settings({santaActs:{advent:true},santaDecor:{lights:true}});
      await page.goto(base);
      await connectWorld();
      await page.bringToFront();
      await cdp.send('Performance.enable');
      await cdp.send('HeapProfiler.collectGarbage');
      const snap = async()=> ({metrics:(await cdp.send('Performance.getMetrics')).metrics, dom:await cdp.send('Memory.getDOMCounters')});
      const before = await snap();
      await summon('cloud');
      await world('for(let i=0;i<6;i++) root.querySelector(".actor.click").click()');
      await page.waitForTimeout(2000);
      const active = await snap();
      await clean();
      await cdp.send('HeapProfiler.collectGarbage');
      const after = await snap();
      const val=(s,n)=>s.metrics.find(m=>m.name===n)?.value;
      await page.waitForTimeout(1000);
      const idle=await snap();
      console.log('PERFORMANCE',JSON.stringify({activeTaskSeconds:val(active,'TaskDuration')-val(before,'TaskDuration'),idleTaskSeconds:val(idle,'TaskDuration')-val(after,'TaskDuration'),heapBefore:val(before,'JSHeapUsedSize'),heapAfter:val(after,'JSHeapUsedSize'),domBefore:before.dom,domAfter:after.dom}));
      await world('resume()');await page.locator('.advent-tree').waitFor();
      const other=await context.newPage(); await other.goto(base); await other.bringToFront();
      await page.waitForTimeout(500);
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,opened:{1:1},hung:{1:0},pos:{1:[0.49,0.35]}}}));
      await page.waitForTimeout(200);
      assert.equal(await page.locator('santa-pop-in').count(),1,'Persistent decorations remain mounted in a hidden tab');
      assert.equal(await world('!!current || !!timerId'),false,'Hidden tab has no transient act or appearance timer');
      await other.close(); await page.bringToFront(); await clean();
    });

    await check("all three elf tricks run on real card snow and cancel without late overlays", async () => {
      const line=fs.readFileSync(path.join(EXTENSION_ROOT,'content/ledges.js'),'utf8').split('\n').findIndex(l=>l.includes('const kind = kinds['))+1;
      await settings({santaActs:{advent:false,elves:true}});
      for(const [index,kind] of ['cartwheel','flip','hop'].entries()) {
        await page.goto(base);await connectWorld();await page.bringToFront();
        await page.evaluate(()=>{const e=document.createElement('div');e.id='trick-card';e.style.cssText='position:absolute;left:80px;top:240px;width:650px;height:120px;background:white;border:1px solid #123';document.body.append(e);});
        await page.waitForTimeout(1000);
        await world(`(() => { globalThis.santaRandom = Math.random; Math.random = () => new Error().stack.includes('ledges.js:${line}:') ? ${(index+0.1)/3} : 0; Ledges.frame(true); const r=document.querySelector('#trick-card').getBoundingClientRect(); for(let i=0;i<20;i++) Ledges.catchFlake({x:r.left+r.width/2,y:r.top+1,r:2.5,sy:0},r.top-120); Ledges.sweepAll(); })()`);
        await page.locator('.trick-'+kind).waitFor({timeout:16000});
        await page.waitForTimeout(250);
        assert.equal(await page.locator('.elf-broom').count(),1,'Broom is set down before the trick');
        await page.screenshot({path:path.join(AUDIT_DIR,'elf-'+kind+'.png')});
        await world('Math.random = globalThis.santaRandom');
        await settings({santaEnabled:false});
        await page.waitForTimeout(1600);
        assert.equal(await page.locator('santa-pop-in').count(),0,kind+' abort cannot recreate snow, glitter or stage');
        assert.equal(await world('Ledges.busy()'),false);
        await settings({santaEnabled:true});
      }
    });

    await check("Jingle Jinx is claimed once, attributed, dismissible and guards duplicate navigation", async () => {
      await page.goto(base);await connectWorld();await page.bringToFront();
      await clock(new Date(2026, 11, 10, 12).getTime());
      await settings({santaActs:{advent:false}});
      await worker.evaluate(async()=>{await chrome.storage.local.set({santaReview:{after:1,done:true},santaJingle:{after:1,done:false}});await chrome.storage.session.set({santaLastShown:0});});
      await world('void fire()');
      const yes=page.getByRole('button',{name:'Meet Jingle Jinx',exact:true});
      await yes.waitFor();await page.waitForTimeout(1250);
      assert.ok((await page.locator('.sign-board').textContent()).includes('Santa Pop-In'));
      const opened=[];const note=p=>opened.push(p);context.on('page',note);
      await yes.click();await yes.dispatchEvent('click').catch(()=>{});await page.waitForTimeout(500);context.off('page',note);
      assert.equal(opened.length,1);assert.match(opened[0].url(),/leebbhclncnnphdampckcfmhpkhdekkp/);
      await opened[0].close();await page.bringToFront();
      assert.equal((await worker.evaluate(()=>chrome.storage.local.get('santaJingle'))).santaJingle.done,true);
      await worker.evaluate(()=>chrome.storage.session.set({santaLastShown:0}));await world('mayShow()');assert.equal(await world('jingleNext'),false);
      await clean();
    });

    await check("blizzard progression, five rendered flake shapes, shading, deposition and Advent coexistence", async () => {
      await page.setViewportSize({width:1280,height:600});
      await page.goto(base);await connectWorld();await page.bringToFront();
      await settings({santaActs:{advent:true,blower:false,elves:true},santaDecor:{trees:true,lights:false}});
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,opened:{1:1},hung:{1:0},pos:{1:[0.49,0.35]},shown:{6:1},signShown:1}}));
      await world('Advent.restore()');
      const progress=(await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent;
      await page.evaluate(()=>{const c=document.createElement('div');c.id='storm-card';c.style.cssText='position:absolute;left:600px;top:270px;width:180px;height:100px;background:white;border:1px solid #123';document.body.append(c);});
      await summon('cloud');
      await world('(()=>{const a=root.querySelector(".actor.click").getAnimations()[0];a.currentTime=a.effect.getTiming().duration/2;})()');
      await page.waitForTimeout(1100);
      let s=await snowSnapshot();assert.equal(s.emitters,1);assert.ok(s.flakes>0);assert.equal(await page.locator('.companion').count(),0);
      const sprites=await world('flakeSprites().map(c=>({png:c.toDataURL(),pixels:[...c.getContext("2d").getImageData(0,0,64,64).data].filter((_,i)=>i%4===3).filter(a=>a>0).length}))');
      assert.equal(sprites.length,5);assert.equal(new Set(sprites.map(s=>s.png)).size,5);assert.ok(sprites.every(s=>s.pixels>100));
      sprites.forEach((s,i)=>fs.writeFileSync(path.join(AUDIT_DIR,`snowflake-${i}.png`),Buffer.from(s.png.split(',')[1],'base64')));
      await world('for(let i=0;i<2;i++)root.querySelector(".actor.click").click()');await page.waitForTimeout(450);assert.equal(await page.locator('.companion').count(),0);
      await world('for(let i=0;i<2;i++)root.querySelector(".actor.click").click()');await page.waitForTimeout(450);assert.equal(await page.locator('.companion').count(),1);
      await page.waitForTimeout(7200);assert.equal(await page.locator('.companion').count(),2);
      s=await snowSnapshot();assert.equal(s.emitters,3);assert.ok(s.flakes>0&&s.flakes<=4400);assert.deepEqual([...s.kinds].sort(),[0,1,2,3,4]);
      const bright=v=>Number(v.match(/brightness\(([\d.]+)\)/)[1]);
      const tones=await world('[...root.querySelector(".actor.click").children].map(e=>getComputedStyle(e.classList.contains("companion")?e.firstElementChild:e).filter)');
      assert.ok(bright(tones[0])<bright(tones[1])&&bright(tones[1])<bright(tones[2]));
      const comps=await page.locator('.companion').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,events:getComputedStyle(e).pointerEvents};}));
      assert.ok(comps.every(c=>c.left>=0&&c.right<=1280&&c.events==='none'));
      assert.notEqual(comps[0].top,comps[1].top);
      await page.waitForTimeout(4200);
      assert.equal(await world('Snow.hasPile()'),true,'Blizzard deposits ground snow');assert.equal(await world('Ledges.any()'),true,'Blizzard deposits card snow');
      assert.equal(await page.locator('.adv-o[data-day="1"]').count(),1);
      const after=(await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent;assert.deepEqual(after.opened,progress.opened);assert.deepEqual(after.pos,progress.pos);
      await page.screenshot({path:path.join(AUDIT_DIR,'blizzard-advent.png')});
      const cloudBox=await page.locator('.actor.click').boundingBox();await page.mouse.click(cloudBox.x+cloudBox.width/2,cloudBox.y+cloudBox.height/2);await page.waitForTimeout(1450);assert.equal(await page.locator('.companion').count(),0);
      await page.waitForTimeout(1500);assert.ok(await page.locator('.elfbox').count()>0,'Elves sweep after the storm');
      await clean();await page.setViewportSize({width:1280,height:800});
    });

    await check("blizzard responsive clouds, Chrome zoom and reduced-motion gust protection", async () => {
      await page.goto(base);await connectWorld();await page.bringToFront();
      await clock(new Date(2026, 11, 10, 12).getTime());
      await settings({santaActs:{advent:true,blower:false},santaDecor:{trees:true}});
      await world('Decor.render()');assert.equal(await world('Decor.gust(1)'),true);await page.waitForTimeout(700);
      assert.notEqual(await page.locator('.tree-wrap.l .tree-img').evaluate(e=>getComputedStyle(e).transform),'none','The upwind pine visibly sways');
      assert.ok((await snowSnapshot()).puffs>0,'Wind lifts actual powder particles');await page.screenshot({path:path.join(AUDIT_DIR,'pine-gust.png')});
      for(const [width,count] of [[500,1],[360,0]]) {
        await page.setViewportSize({width,height:600});await startStorm();await page.waitForTimeout(3500);
        assert.equal(await page.locator('.companion').count(),count);
        const boxes=await page.locator('.companion').evaluateAll(es=>es.map(e=>({left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right})));
        assert.ok(boxes.every(b=>b.left>=0&&b.right<=width));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      }
      await page.setViewportSize({width:1280,height:800});await startStorm();
      const id=(await worker.evaluate(()=>chrome.tabs.query({active:true,currentWindow:true})))[0].id;
      await worker.evaluate(id=>chrome.tabs.setZoom(id,1.25),id);await page.waitForTimeout(400);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await worker.evaluate(id=>chrome.tabs.setZoom(id,1),id);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.actor.cloudy').waitFor({ state: 'detached' });
      assert.equal(await world('reducedMotion.matches'), true);
      await startStorm();await world('Decor.render()');await page.waitForTimeout(3500);
      assert.equal(await page.locator('.companion').count(),0);assert.equal(await world('Decor.gust(1)'),false);
      await page.emulateMedia({reducedMotion:'no-preference'});await clean();
    });

    await check("blizzard and gust cancellation under disable, pause, snooze, fullscreen, hidden and navigation", async () => {
      await page.goto(base);await connectWorld();await page.bringToFront();
      await settings({santaEnabled:true,santaPausedSites:[],santaSnoozeUntil:0,santaActs:{advent:true,blower:false},santaDecor:{trees:true}});
      for(const mode of ['disable','pause','snooze','fullscreen','hidden']) {
        await world('resume()');await startStorm();await world('Decor.render();Decor.gust(1)');
        if(mode==='disable')await settings({santaEnabled:false});
        if(mode==='pause')await settings({santaPausedSites:['127.0.0.1']});
        if(mode==='snooze')await settings({santaSnoozeUntil:Date.now()+15000});
        if(mode==='fullscreen')await page.locator('#full').click();
        let other;if(mode==='hidden'){await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});other=await context.newPage();await other.goto(base);const oc=await context.newCDPSession(other);await oc.send('Emulation.setFocusEmulationEnabled',{enabled:false});await other.bringToFront();}
        await page.waitForTimeout(mode==='disable'?3800:1200);
        if(mode==='hidden') {assert.equal(await page.locator('.advent-tree').count(),1,'Hidden tab keeps its persistent Advent tree');assert.equal(await page.locator('.companion,.actor').count(),0,'Hidden tab cancels transient clouds and actors');}
        else assert.equal(await page.locator('santa-pop-in').count(),0,mode+' leaves no delayed overlay or companions');
        if(other){await other.close();await page.bringToFront();await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});}
        if(mode==='fullscreen')await page.evaluate(()=>document.exitFullscreen());
        await settings({santaEnabled:true,santaPausedSites:[],santaSnoozeUntil:0});await page.bringToFront();
      }
      await startStorm();await page.goto(base+'/complex');await connectWorld();await page.bringToFront();await page.waitForTimeout(3500);
      assert.equal(await page.locator('.companion').count(),0,'Navigation destroys storm and delayed companions');await clean();
    });

    await check("blizzard handoff to review and Jingle keeps dismissal clear of Advent and gusts", async () => {
      await page.goto(base);await connectWorld();await page.bringToFront();
      await settings({santaActs:{advent:true,blower:false},santaDecor:{trees:true}});
      for(const sign of ['review','jingle']) {
        await startStorm();await world('Decor.render();Decor.gust(1)');await world(`void run('${sign}')`);
        await page.locator('.companion').nth(1).waitFor({ state: 'attached' });
        assert.equal(await page.locator('.companion').count(),2,'An ambient storm continues during the sign');
        const no=page.locator('.review-btn:not(.yes)');assert.equal(await no.evaluate(e=>{const r=e.getBoundingClientRect();return e.getRootNode().elementFromPoint(r.right-5,r.top+r.height/2)===e;}),true);
        await no.click();await page.waitForTimeout(1950);assert.equal(await page.locator('.review-btn').count(),0);
      }
      await clean();
    });

    await check("repeated blizzard cycles release emitters, particles, gust timers, DOM and listeners", async () => {
      await page.goto(base);await connectWorld();await page.bringToFront();
      await settings({santaActs:{advent:false,blower:false},santaDecor:{trees:true}});
      const samples=[];
      for(let batch=0;batch<3;batch++) {
        for(let i=0;i<8;i++){await startStorm(7);await world('Decor.render();Decor.gust(1)');await clean();}
        const counts=await snowSnapshot(true);assert.equal(counts.flakes,0);assert.equal(counts.puffs,0);assert.equal(counts.emitters,0);assert.equal(counts.raf,false);
        await page.waitForTimeout(100);await cdp.send('HeapProfiler.collectGarbage');samples.push(await cdp.send('Memory.getDOMCounters'));
      }
      await page.waitForTimeout(3600);assert.equal(await page.locator('santa-pop-in').count(),0);
      assert.ok(samples[2].nodes<=samples[0].nodes+50,JSON.stringify(samples));assert.ok(samples[2].jsEventListeners<=samples[0].jsEventListeners+5,JSON.stringify(samples));
      fs.writeFileSync(path.join(AUDIT_DIR,'storm-cleanup.json'),JSON.stringify(samples,null,2));console.log('STORM_CLEANUP',JSON.stringify(samples));
      await settings({santaActs:{advent:true,blower:true}});
    });


    await check("lifecycle: repeated eligible, restricted and paused tab transitions retain rendered decorations and one owner", async () => {
      await page.goto(base);await connectWorld();
      // Control each isolated world, including the background tab, before
      // comparing persistent nodes across ownership changes.
      const season = new Date(2026, 11, 10, 12).getTime();
      await clock(season);
      await settings({santaEnabled:true,santaSnoozeUntil:0,santaPausedSites:[],santaActs:{advent:true,elves:true},santaDecor:{lights:true,garland:true,trees:true}});
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{6:1},opened:{1:1},hung:{1:0},pos:{1:[.49,.35]},signShown:1}}));
      await page.bringToFront();await page.locator('.advent-tree').waitFor();
      await page.evaluate(()=>{const r=document.querySelector('santa-pop-in').shadowRoot;window.lifecycleRefs=[r.querySelector('.decor'),r.querySelector('.advent-tree'),r.querySelector('.advent-present')];});
      await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
      const other=await context.newPage();await other.goto(base+'/second');
      await connectWorld(other);await clock(season);
      const oc=cdp;await oc.send('Emulation.setFocusEmulationEnabled',{enabled:false});
      await connectWorld(page);
      await page.waitForTimeout(500);await page.bringToFront();await page.waitForTimeout(250);
      await page.evaluate(()=>{const r=document.querySelector('santa-pop-in').shadowRoot;window.lifecycleRefs=[r.querySelector('.decor'),r.querySelector('.advent-tree'),r.querySelector('.advent-present')];});
      const counts=[];
      const due=(await worker.evaluate(()=>chrome.storage.session.get('santaAppearanceClock'))).santaAppearanceClock.due;
      for(let batch=0;batch<3;batch++) {
        for(let i=0;i<8;i++) {
          await other.bringToFront();await other.locator('.advent-tree').waitFor();
          await page.waitForTimeout(60);
          assert.equal(await world('!!current || !!timerId'),false);
          await page.bringToFront();await page.waitForTimeout(60);
          assert.equal(await page.locator('.advent-tree').isVisible(),true);
          assert.equal(await page.locator('.decor').isVisible(),true);
          assert.equal(await page.locator('.adv-o[data-day="1"]').count(),1);
          assert.equal(await page.evaluate(()=>{const r=document.querySelector('santa-pop-in').shadowRoot;return window.lifecycleRefs.every((n,i)=>n===r.querySelector(['.decor','.advent-tree','.advent-present'][i]));}),true,'Persistent DOM identity survives tab transitions');
        }
        await cdp.send('HeapProfiler.collectGarbage');counts.push(await cdp.send('Memory.getDOMCounters'));
      }
      assert.equal((await worker.evaluate(()=>chrome.storage.session.get('santaAppearanceClock'))).santaAppearanceClock.due,due,'Switching does not restart the shared deadline');
      assert.equal(counts[2].nodes,counts[1].nodes);assert.equal(counts[2].jsEventListeners,counts[1].jsEventListeners);
      fs.writeFileSync(path.join(AUDIT_DIR,'lifecycle-cleanup.json'),JSON.stringify(counts,null,2));console.log('LIFECYCLE_CLEANUP',JSON.stringify(counts));
      await other.goto('chrome://version');await other.bringToFront();await page.waitForTimeout(150);
      assert.equal(await world('!!current || !!timerId'),false);assert.equal(await other.locator('santa-pop-in').count(),0);
      await page.bringToFront();await page.waitForTimeout(150);assert.equal(await page.locator('.advent-tree').isVisible(),true);
      await settings({santaPausedSites:['localhost']});await other.goto(base.replace('127.0.0.1','localhost')+'/paused');await other.bringToFront();await page.waitForTimeout(150);
      assert.equal(await other.locator('santa-pop-in').count(),0);assert.equal(await world('!!current || !!timerId'),false);
      await settings({santaEnabled:false});await page.waitForTimeout(100);assert.equal(await page.locator('santa-pop-in').count(),0,'Disable clears persistent DOM in background tabs');
      await settings({santaEnabled:true,santaPausedSites:[]});await other.close();await page.bringToFront();await page.locator('.advent-tree').waitFor();
      await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await clock(null);
    });

    await check("lifecycle: background Advent updates defer the magic sign until ownership returns", async () => {
      await clock(new Date(2026,11,6,12).getTime());
      await settings({santaActs:{advent:true,elves:false,blower:true}});
      const restricted=await context.newPage();await restricted.goto('chrome://version');await restricted.bringToFront();
      await page.waitForTimeout(150);
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,shown:{6:1}}}));
      await page.waitForTimeout(1900);
      assert.equal((await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent.signShown||0,0,'Background state updates cannot claim the one-time sign');
      await world('Snow.seed();onPileClick(100)');assert.equal(await world('!!blowerCtl'),false,'Retained ground snow cannot start a background blower');
      await restricted.close();await page.bringToFront();await page.locator('.as-btn').waitFor({timeout:6000});
      assert.equal(await page.locator('.as-btn').isVisible(),true,'The magic sign appears automatically on ownership return');
      await clock(null);await settings({santaActs:{elves:true}});
    });

    await check(WINDOW_LIFECYCLE_CASE, async () => {
      await clock(new Date(2026, 11, 10, 12).getTime());
      await world('resume()');await page.locator('.advent-tree').waitFor();
      assert.equal((await summon('walk')).ok, true);
      await page.locator('.rig-walk').waitFor({ state: 'attached' });
      const original=await worker.evaluate(async()=> (await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0].windowId);
      const deadline = () => worker.evaluate(async () => (await chrome.storage.session.get("santaAppearanceClock")).santaAppearanceClock.due);
      const created=await worker.evaluate(url=>chrome.windows.create({url,focused:true}),base+'/window');
      await waitForWorld('!ownsActivity && !current && !timerId');
      assert.equal(await page.locator('.advent-tree').count(),1);
      await worker.evaluate(async ({ original, other }) => {
        await chrome.windows.update(other, { state: 'minimized' });
        await chrome.windows.update(original, { focused: true });
      }, { original, other: created.id });
      await page.bringToFront();
      await waitForWorld('canAnimateHere() && !!timerId');
      assert.equal(await page.locator('.advent-tree').isVisible(),true);
      // Measure the minimize/restore deadline after the manual appearance
      // and window handoff have finished their normal scheduling.
      const due = await deadline();
      await worker.evaluate(id=>chrome.windows.update(id,{state:'minimized'}),original);
      await waitForCondition(async () => (
        await worker.evaluate(id => chrome.windows.get(id), original)
      ).state === "minimized", "Chrome reports the original window minimized");
      await waitForWorld('!ownsActivity && !current && !timerId');
      assert.equal(await page.locator('.advent-tree').count(),1);
      await worker.evaluate(id=>chrome.windows.update(id,{state:'normal',focused:true}),original);
      await waitForWorld('canAnimateHere() && !!timerId');
      assert.equal(await page.locator('.advent-tree').isVisible(),true);
      assert.equal(await deadline(), due, 'Restoring the owner preserves the worker deadline');
      await worker.evaluate(id=>chrome.windows.remove(id),created.id);
      await page.screenshot({path:path.join(AUDIT_DIR,'lifecycle-window-restored.png')});
    });

    await check("lifecycle: tab switches cancel walk, blizzard and temporary signs while preserving Advent", async () => {
      for(const act of ['walk','cloud','review']) {
        await page.bringToFront();await page.waitForTimeout(100);
        if(act==='cloud')await startStorm();else await world(`void run('${act}')`);
        await page.waitForTimeout(180);
        const other=await context.newPage();await other.goto(base+'/outgoing');await other.bringToFront();await page.waitForTimeout(200);
        assert.equal(await world('!!current || !!timerId'),false,act);
        assert.equal(await page.locator('.actor,.companion,.review-sign').count(),0,act);
        await other.close();await page.bringToFront();await page.waitForTimeout(150);
        assert.equal(await page.locator('.advent-tree').isVisible(),true,act+' return needs no host click');
      }
    });

    await check("lifecycle: interrupted real Advent delivery retries and commits only after rendered placement", async () => {
      await clock(new Date(2026,11,6,12).getTime());
      await worker.evaluate(()=>chrome.storage.local.set({santaAdvent:{v:1,year:2026,signShown:1},santaReview:{done:true},santaJingle:{done:true}}));
      await worker.evaluate(()=>chrome.storage.session.set({santaLastShown:0,santaDelivery:null}));
      await world('void fire()');await page.locator('.actor').waitFor();
      assert.equal((await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent.shown?.[6],undefined);
      const other=await context.newPage();await other.goto(base+'/delivery');await other.bringToFront();await page.waitForTimeout(200);
      assert.equal((await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent.shown?.[6],undefined,'Cancellation before placement does not consume today');
      await other.close();await page.bringToFront();await page.waitForTimeout(150);
      await worker.evaluate(()=>chrome.storage.session.set({santaLastShown:0}));
      await world('void fire()');await page.locator('.actor').waitFor();
      await worker.evaluate(()=>{appearanceQueue=appearanceQueue.then(()=>new Promise(resolve=>{self.releaseDeliveryCommit=resolve;}));});
      for(let i=0;i<12;i++) {await world("root.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.finish())");await page.waitForTimeout(80);}
      assert.equal(await page.locator('[aria-label="Open the Dec 6 present"]').isVisible(),true,'Gift is rendered before its persistent delivery acknowledgement');
      assert.equal((await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent.shown?.[6],undefined,'Delayed commit does not pre-stamp a gift');
      await worker.evaluate(()=>self.releaseDeliveryCommit());
      for(let i=0;i<30;i++){if((await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent.shown?.[6])break;await page.waitForTimeout(100);}
      const s=(await worker.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent;
      assert.ok(s.shown[6]);assert.equal(s.opened?.[6],undefined);
      assert.equal(await page.locator('[aria-label="Open the Dec 6 present"]').isVisible(),true);
      await page.screenshot({path:path.join(AUDIT_DIR,'lifecycle-delivery.png')});
      await clean();await clock(null);await world('resume()');
    });

    await check("gift replay keeps the opened ornament and retries on another tab after cancellation", async () => {
      const day = 10;
      const date = new Date(2026, 11, day, 12).getTime();
      await clock(date);
      const existing = { v: 1, year: 2026, shown: { [day]: 1 }, opened: { [day]: 2 },
        hung: { [day]: 0 }, pos: { [day]: [.49, .35] }, signShown: 1 };
      await worker.evaluate((santaAdvent) => chrome.storage.local.set({ santaAdvent }), existing);
      const ornament = page.locator(`.adv-o[data-day="${day}"]`);
      await ornament.waitFor();
      assert.equal((await summon("peek")).ok, true);
      assert.equal((await summon("gift")).ok, true);
      assert.equal(await world("Stage.queued()"), 1);
      assert.equal(await ornament.count(), 1, "a queued replay preserves the ornament on screen");
      const another = await context.newPage();
      await another.goto(base + "/replay");
      await another.bringToFront();
      await connectWorld(another);
      await clock(date);
      await another.locator(`.adv-o[data-day="${day}"]`).waitFor();
      assert.equal((await summon("gift")).ok, true, "the new tab can replay immediately");
      await another.locator(".rig-carry").waitFor();
      assert.equal(await another.locator(`.adv-o[data-day="${day}"]`).count(), 0, "a running replay withdraws the ornament on that tab");
      assert.equal(await world("Number(root.querySelector('.rig-carry').closest('.actor').style.zIndex) > Number(getComputedStyle(root.querySelector('.advent-tree')).zIndex)"), true);
      await another.close();
      cdp = null;
      await page.bringToFront();
      await connectWorld();
      await ornament.waitFor();
      const saved = (await worker.evaluate(() => chrome.storage.local.get("santaAdvent"))).santaAdvent;
      for (const key of ["shown", "opened", "hung", "pos"]) assert.deepEqual(saved[key], existing[key]);
      assert.equal((await summon("gift")).ok, true, "the original tab can retry after returning");
      await page.locator(".rig-carry").waitFor();
      for (let i = 0; i < 5; i++) {
        await world("root.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.finish())");
        await page.waitForTimeout(50);
      }
      await page.locator(`[aria-label="Open the Dec ${day} present"]`).waitFor();
      const committed = (await worker.evaluate(() => chrome.storage.local.get("santaAdvent"))).santaAdvent;
      assert.equal(committed.shown[day], date);
      for (const key of ["opened", "hung", "pos"]) assert.equal(committed[key][day], undefined);
    });

    await check("constant snow keyboard controls and cloud particles coexist without hidden-tab work", async () => {
      await settings({ santaConstantSnow: true });
      const flake = page.getByRole("button", { name: "Constant snow intensity controls" });
      const slider = page.getByRole("slider", { name: "Constant snow intensity" });
      await flake.press("Enter");
      assert.equal(await slider.evaluate((e) => e === e.getRootNode().activeElement), true);
      await slider.press("End");
      assert.equal(await slider.getAttribute("aria-valuenow"), "100");
      await slider.press("ArrowDown");
      assert.equal(await slider.getAttribute("aria-valuenow"), "95");
      await slider.press("Escape");
      assert.equal(await flake.getAttribute("aria-expanded"), "false");
      await page.waitForTimeout(450); // key repeats are persisted as one write
      assert.equal((await worker.evaluate(() => chrome.storage.sync.get("santaSnowLevel"))).santaSnowLevel, .95);
      assert.equal((await summon("cloud")).ok, true);
      await world("(() => { const a = root.querySelector('.actor.click').getAnimations()[0]; a.currentTime = a.effect.getTiming().duration / 2; })()");
      await page.waitForTimeout(500);
      assert.equal((await snowSnapshot()).emitters, 2);
      await settings({ santaConstantSnow: false });
      await flake.waitFor({ state: "detached" });
      const cloudOnly = await snowSnapshot();
      assert.equal(cloudOnly.emitters, 1);
      assert.ok(cloudOnly.cloud > 0);
      assert.equal(cloudOnly.constant, 0);
      await settings({ santaConstantSnow: true });
      await flake.waitFor();
      await page.locator(".actor.click").dispatchEvent("click");
      await page.locator(".actor.click").waitFor({ state: "detached" });
      const constantOnly = await snowSnapshot();
      assert.equal(constantOnly.emitters, 1);
      assert.ok(constantOnly.constant > 0);
      assert.equal(constantOnly.cloud, 0);
      await cdp.send("Performance.enable");
      const duration = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value;
      const visibleStart = await duration();
      await page.waitForTimeout(4000);
      console.log("VISIBLE_CONSTANT_SNOW_TASK_SECONDS_4S", (await duration()) - visibleStart);
      await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
      const other = await context.newPage();
      await other.goto(base + "/hidden-snow");
      const otherSession = await context.newCDPSession(other);
      await otherSession.send("Emulation.setFocusEmulationEnabled", { enabled: false });
      await other.bringToFront();
      await flake.waitFor({ state: "detached" });
      assert.equal(await world("selectedTab"), false, "Chrome reports the page's tab as inactive");
      const before = await duration();
      await other.waitForTimeout(1000);
      const hiddenSeconds = (await duration()) - before;
      console.log("HIDDEN_CONSTANT_SNOW_TASK_SECONDS", hiddenSeconds);
      assert.ok(hiddenSeconds < .1, `hidden tab task time was ${hiddenSeconds}s in one second`);
      await other.close();
      await page.bringToFront();
      await flake.waitFor();
    });

    await check("a textbox under the finger countdown cannot strand a queued Try It Now", async () => {
      assert.equal((await summon("fingers", { count: 5 })).ok, true);
      await page.locator(".actor.fingers").waitFor();
      const zone = await world("fingerZoneRect()");
      await page.locator("#host-input").evaluate((e, r) => {
        e.style.cssText = `position: fixed; top: ${r.top + 10}px; left: ${Math.max(0, r.left) + 10}px;`;
        e.focus();
      }, zone);
      assert.equal(await world("fingerZoneBlocked()"), true);
      assert.equal((await summon("walk")).ok, true);
      assert.equal(await world("Stage.queued()"), 1);
      await page.locator(".rig-walk").waitFor({ timeout: 13000 });
      assert.equal(await page.locator(".actor.fingers").count(), 0);
      assert.equal(await page.locator("#host-input").evaluate((e) => e === document.activeElement), true);
    });

    await check("stopped MV3 worker restarts and recovers the shared appearance deadline", async () => {
      const popup = await context.newPage();
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
      const session = await context.newCDPSession(popup);
      const versions = [];
      session.on("ServiceWorker.workerVersionUpdated", ({ versions: updates }) => versions.push(...updates));
      await session.send("ServiceWorker.enable");
      await popup.waitForTimeout(200);
      const version = versions.find((v) => v.scriptURL === worker.url());
      assert.ok(version);
      await page.bringToFront();
      const before = await worker.evaluate(() => chrome.storage.session.get("santaAppearanceClock"));
      versions.length = 0;
      await session.send("ServiceWorker.stopWorker", { versionId: version.versionId });
      await page.waitForTimeout(300);
      assert.ok(versions.some((v) => v.runningStatus === "stopped"));
      const state = await world("new Promise(resolve=>chrome.runtime.sendMessage({type:'santa-lifecycle'},resolve))");
      await popup.waitForTimeout(300);
      assert.ok(state?.ok && state.active);
      assert.equal(state.due, before.santaAppearanceClock.due);
      assert.ok(versions.some((v) => v.runningStatus === "running"));
    });

    await check("a due appearance runs from the worker deadline, with no unsolicited external requests", async () => {
      const external = [];
      const trackRequest = (request) => {
        if (/^https?:/.test(request.url()) && !request.url().startsWith(base + "/")) external.push(request.url());
      };
      context.on("request", trackRequest);
      try {
        const acts = await worker.evaluate(() => Object.keys(SANTA_DEFAULTS.santaActs));
        const disabledActs = Object.fromEntries(acts.map((key) => [key, false]));
        const lifecycle = () => world("new Promise(resolve => chrome.runtime.sendMessage({type:'santa-lifecycle'}, resolve))");
        const schedule = async (act, freq) => {
          await settings({ santaFreq: freq, santaActs: { ...disabledActs, [act]: true } });
          await waitForWorld(`settings.santaFreq === ${freq} && settings.santaActs[${JSON.stringify(act)}]`);
          await lifecycle();
          const due = await worker.evaluate(async () => {
            // Drain ownership changes triggered by storage before seeding
            // the short deadline, just as a completed worker write would.
            await lifecycleQueue;
            const { santaFreq } = mergeSantaSettings(await chrome.storage.sync.get("santaFreq"));
            const due = Date.now() + 350;
            await chrome.storage.session.set({ santaLastShown: 0, santaAppearanceClock: { freq: santaFreq, due } });
            return due;
          });
          assert.equal((await lifecycle()).due, due);
        };
        const defaultClock = await worker.evaluate(async () => {
          const before = Date.now();
          const { freq, due } = await appearanceClock(true);
          return { freq, inRange: due >= before + 8 * 60000 && due < Date.now() + 10 * 60000 };
        });
        assert.equal(defaultClock.freq, 6);
        assert.equal(defaultClock.inRange, true, "default deadline is randomized within 8–10 minutes");
        await clock(new Date(2026, 11, 10, 12).getTime());
        await settings({ santaConstantSnow: true });
        await page.locator(".snowctl-icon").waitFor();
        await schedule("walk", 6);
        await page.locator(".rig-walk").waitFor();
        await clean();
        await clock(new Date(2026, 11, 24, 12).getTime());
        await schedule("sleigh", 3);
        await page.locator(".team-sleigh .rudolph-glow").waitFor({ state: "attached" });
        await clean();
        await worker.evaluate(() => chrome.storage.local.set({ santaFingers: null }));
        await schedule("peek", 5);
        await page.locator(".actor.fingers").waitFor({ state: "attached" });
        assert.deepEqual(external, []);
      } finally {
        context.off("request", trackRequest);
      }
    });

    await check("ordinary public websites and rendered live privacy policy", async () => {
      for (const url of ['https://example.com','https://en.wikipedia.org/wiki/Christmas']) {
        try {
          await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
          await page.bringToFront(); await connectWorld();
          await summon('walk'); await page.waitForTimeout(150);
          assert.ok(await page.locator('santa-pop-in .actor').count());
          await clean();
          console.log('REAL_SITE_PASS',url);
        } catch(e) { console.log('REAL_SITE_BLOCKED',url,e.message); }
      }
      const policy=await context.newPage();
      await policy.goto('https://jem6.com/extensions/santa-pop-in#privacy',{waitUntil:'domcontentloaded',timeout:20000});
      await policy.locator('#privacy').waitFor();
      fs.writeFileSync(path.join(AUDIT_DIR,'live-primary-privacy.txt'),await policy.locator('#privacy').innerText());
      await policy.locator('#privacy').screenshot({path:path.join(AUDIT_DIR,'live-primary-privacy.png')});
      await policy.close();
      await page.goto(base); await connectWorld(); await page.bringToFront();
    });

    await check("extension reload clears running snow without a focus event and preserves settings", async () => {
      await settings({santaCanesCaught:1});
      await startStorm();await world("Decor.render();Decor.gust(1)");
      await settings({santaConstantSnow:true});
      await page.locator(".snowctl-icon").waitFor();
      const nextWorker = context.waitForEvent("serviceworker", { timeout: 15000 });
      nextWorker.catch(() => {});
      // Reload destroys the execution context; its evaluate promise need not settle.
      void worker.evaluate(() => chrome.runtime.reload()).catch(() => {});
      await page.locator("santa-pop-in").waitFor({ state: "detached" });
      // Chrome re-registers manifest content scripts asynchronously after an
      // extension reload; reloading the page before that finishes leaves it
      // without a content script. Reuse the upgrade scenario's readiness
      // synchronization: wake the lazy MV3 worker from an extension page and
      // wait for its serviceworker event, which only fires once the reloaded
      // extension (content scripts included) is registered again.
      const wake = await context.newPage();
      // Extension pages stay blocked until re-registration completes, so
      // poll the observable condition (popup page loads) instead of sleeping.
      const wakeUntil = Date.now() + 15000;
      for (;;) {
        try { await wake.goto(`chrome-extension://${extensionId}/popup.html`); break; }
        catch (error) {
          if (Date.now() > wakeUntil) throw error;
          await wake.waitForTimeout(100);
        }
      }
      await wake.evaluate(() => chrome.runtime.sendMessage({ type: "audit-wake" })).catch(() => {});
      worker = await nextWorker;
      await wake.close();
      await page.reload();
      await connectWorld();
      await world("void mayShow()");
      assert.equal((await worker.evaluate(() => chrome.storage.sync.get("santaCanesCaught"))).santaCanesCaught, 1);
      await page.waitForTimeout(150);
      assert.equal(await page.locator("santa-pop-in").count(), 1);
      await clean();
    });
    assert.deepEqual(errors, [], "No browser page errors");
  } finally {
    await context?.close();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

test("unpacked extension release browser verification", { timeout: 420000 }, (t) => verifyBrowser(t));
// Headless Chrome on macOS can report two focused windows and omit native
// minimize/restore focus events. Exercise that lifecycle with a real window.
if (matchesCase(WINDOW_LIFECYCLE_CASE)) {
  test("native Chrome window lifecycle verification", { timeout: 40000 }, (t) => verifyBrowser(t, { nativeWindows: true }));
}

test("real production v1.5.6 to release ZIP upgrade preserves settings and completed review", { timeout: 40000 }, async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "santa-upgrade-"));
  const extension = path.join(temp, "extension");
  const restartServer=http.createServer((_q,res)=>res.end(fixture));
  fs.mkdirSync(extension);
  let context;
  try {
    if (process.env.PRODUCTION_ZIP) execFileSync("unzip", ["-oq", process.env.PRODUCTION_ZIP, "-d", extension]);
    else {
      const archive = execFileSync("git", ["archive", "1f26e1d6104973fcff58eb3a950e720bcc94e612"], { cwd: ROOT, timeout: 10000, maxBuffer: 64 * 1024 * 1024 });
      execFileSync("tar", ["-x", "-C", extension], { input: archive, timeout: 10000 });
    }
    context = await chromium.launchPersistentContext(path.join(temp, "profile"), {
      headless: process.env.HEADED !== "1", executablePath: process.env.CHROME_EXECUTABLE || undefined,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    });
    const oldWorker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker", { timeout: 10000 });
    assert.equal(await oldWorker.evaluate(() => chrome.runtime.getManifest().version), "1.5.6");
    const saved = { santaEnabled: true, santaFreq: 5, santaSize: 1, santaSound: false,
      santaPausedSites: ["kept.example"], santaSnoozeUntil: 0, santaCanesCaught: 42,
      santaActs: { peek: false, walk: true }, santaDecor: { trees: true, lights: true, blink: false } };
    await oldWorker.evaluate((data) => chrome.storage.sync.set(data), saved);
    const reviewed = { after: 1, done: true, shownAt: 123456 };
    await oldWorker.evaluate((r) => chrome.storage.local.set({ santaReview: r }), reviewed);
    const id = new URL(oldWorker.url()).host;
    const manager = await context.newPage();
    await manager.goto("chrome://extensions");
    await manager.locator("extensions-toolbar #devMode").evaluate((el) => { if (!el.checked) el.click(); });
    const version = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"))).version;
    if (process.env.EXTENSION_PATH) fs.cpSync(EXTENSION_ROOT, extension, { recursive: true });
    else execFileSync("unzip", ["-oq", path.join(ROOT, "dist", `santa-pop-in-${version}.zip`), "-d", extension], { timeout: 10000 });
    const nextWorker = context.waitForEvent("serviceworker", { timeout: 10000 });
    nextWorker.catch(() => {});
    void oldWorker.evaluate(() => chrome.runtime.reload()).catch(() => {});
    await manager.waitForTimeout(300);
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    await popup.evaluate(() => chrome.runtime.sendMessage({ type: "audit-wake" })).catch(() => {});
    const worker = await nextWorker;
    assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().version), version);
    assert.deepEqual((await worker.evaluate(() => chrome.storage.local.get("santaReview"))).santaReview, reviewed);
    const actual = await worker.evaluate(() => chrome.storage.sync.get());
    for (const key of Object.keys(saved)) assert.deepEqual(actual[key], saved[key], `Preserved ${key}`);
    await popup.locator('[data-group="acts"] .group-head').click();
    await popup.locator('[data-size="1"][aria-pressed="true"]').waitFor({ timeout: 5000 });
    assert.equal(await popup.locator("#lightMode").inputValue(), "steady");
    assert.equal(await popup.locator('[data-size="1"]').getAttribute("aria-pressed"), "true");
    assert.equal(await popup.getByRole("checkbox", { name: "Peeks in from the side", exact: true }).isChecked(), false);
    assert.equal(await popup.getByLabel("Side peek and finger countdown", { exact: true }).isChecked(), false);
    const restoredDay = Math.min(24, new Date().getDate());
    const adventState={v:1,year:2026,shown:{[restoredDay]:123456},opened:{1:123456},hung:{1:0},pos:{1:[.49,.35]},signShown:1};
    await worker.evaluate(state=>chrome.storage.local.set({santaAdvent:state}),adventState);
    await context.close();
    context = await chromium.launchPersistentContext(path.join(temp, "profile"), {
      headless: process.env.HEADED !== "1", executablePath: process.env.CHROME_EXECUTABLE || undefined,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    });
    const restarted = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker',{timeout:10000});
    assert.deepEqual((await restarted.evaluate(()=>chrome.storage.local.get('santaReview'))).santaReview,reviewed,'Completed review survives full browser restart');
    assert.equal((await restarted.evaluate(()=>chrome.storage.sync.get('santaCanesCaught'))).santaCanesCaught,42);
    assert.deepEqual((await restarted.evaluate(()=>chrome.storage.local.get('santaAdvent'))).santaAdvent,adventState,'Delivery, unopened/opened progress and ornament position survive browser restart');
    await new Promise(resolve=>restartServer.listen(0,'127.0.0.1',resolve));
    const restored=await context.newPage();await restored.goto(`http://127.0.0.1:${restartServer.address().port}`);await restored.bringToFront();
    await restarted.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});await chrome.windows.update(tab.windowId,{focused:true});});
    await restored.locator('.advent-tree').waitFor();
    assert.equal(await restored.locator('.advent-tree').isVisible(),true,'Restarted scene mounts without a webpage click');
    assert.equal(await restored.locator('.adv-o[data-day="1"]').count(),1);
    assert.equal(await restored.locator(`[aria-label^="Open the Dec ${restoredDay} present"]`).isVisible(),true);
  } finally {
    await context?.close();
    if(restartServer.listening)await new Promise(resolve=>restartServer.close(resolve));
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
