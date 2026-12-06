# SANTA-20261206-CODEX-03 — Active-Tab Decorations and Animation Lifecycle Correction

December 6, 2026. Canonical repository: `/Users/mojo/repos/Extensions/santa-walker`.

## Verdict and release identity

**Implementation complete; final acceptance NO-GO. Readiness: 85/100.** Version **1.6.5** corrects the confirmed keyboard-focus teardown defect, separates persistent visuals from transient ownership, and hardens interrupted Advent delivery. Unit validation passes. The final complete browser run is **not clean**, and genuine address-bar/application-switch acceptance remains unverified. Do not submit this candidate until the focus/window checks and publication/listing gates are cleared.

- Baseline: clean local main `650f13a01528143c283a87982fdde24a12e5b596`, version 1.6.4; packaged source `4a0aa5f57ce49c965c7b5f11a3f2b6b3b9ed2cd3`.
- Packaged source: **8fabfe502663bef7fa6aa6eed2f69febbb41e9ef**. Final documentation HEAD is the commit containing this report; documentation does not change ZIP bytes.
- Package: `/Users/mojo/repos/Extensions/santa-walker/dist/santa-pop-in-1.6.5.zip`; **49 files; 759,130 bytes**.
- SHA-256: `f9310b6c99e1926d3cfbd1fa8d81dc85e32d0c117a415447265c9135f6f31038`.
- Preserved 1.6.4: 757,255 bytes; SHA-256 `344dc9795f4af73872e4da91f29382f5273a0663c64f3cc9fe99376117658c51`. Checkpoint tag `codex-validated-v1.6.4` retains its report HEAD. Prior audit/integration branches, production tag and artifacts remain intact. No worktree was created or changed. Another registered tool-owned worktree already existed at initial inspection and was left untouched.

## Confirmed root cause

In 1.6.4, `content/main.js` waited 400 ms after `window.blur`, then called `stopAll()` whenever `document.hasFocus()` was false. `stopAll()` aborted acts **and** cleared Snow, hid Advent, removed Decor and detached the whole stage. Both `Decor.render()` and Advent's `activeHere()` also required document keyboard focus. Clicking an omnibox/browser control or switching applications therefore removed persistent decorations. Returning to a browser window without focusing its document did not reliably produce the document `focus` event needed to rebuild them. A tab's visibility and its document's keyboard focus were incorrectly being used as the same lifecycle signal.

The worker already serialized appearance claims and checked focused windows, but content pages had independent countdowns and document-focus recovery. The worker trusted a request's original `sender.tab.active` snapshot after queueing instead of rereading the live tab. The issue was confirmed from the actual baseline paths before implementation; it was not a Blizzard drawing defect.

## Lifecycle before and after

| Concern | 1.6.4 | 1.6.5 |
|---|---|---|
| Persistent decoration eligibility | Enabled/site/snooze/fullscreen plus visibility and keyboard focus | Enabled/site/snooze/fullscreen; independent of document keyboard focus |
| Transient ownership | Per-document focus/visibility, with worker approval at appearance time | Worker observes Chrome tab activation, attachment/removal and window focus/state; only the foreground active tab may animate |
| Ownership loss | Destroy whole stage | Abort acts, companion clouds, gusts, signs, sounds and elves; stop particle loop; keep persistent DOM |
| Routine recovery | Document focus event rebuilds decorations | Chrome event sends ownership snapshot; resumes automatically without a webpage click |
| Appearance timing | Separate remaining countdown in each page | One session deadline shared across tabs and worker restarts; foreground page alone arms an appearance timeout |
| Decoration rendering | Decor rebuilt on every render/resume | Configuration/viewport key reuses the existing Decor element; Advent tree and presents remain mounted |
| Background decoration motion | Stage removed | Persistent CSS animation paused by the stage's suspended class; no moving snow or gust timer |
| Ground/card snow | All removed with stage | Settled ground bank retained; card snow/elf work cleared because page geometry and sweep ownership are page-specific |

The shared deadline uses wall-clock time. Changing tabs or leaving Chrome does not reset it. If it becomes overdue while no eligible foreground page is available, the next eligible owner attempts an appearance; the existing global `santaLastShown` minimum gap still serializes/reserves approvals. Frequency changes recalculate the deadline. Finishing an act or a denied normal scheduling attempt chooses the next interval, as before. No partially completed animation is transferred between pages.

`document.hasFocus()` is no longer a production lifecycle gate. Document focus is only a fallback opportunity to request a fresh browser snapshot or clean up an invalidated extension script. Hidden tabs still cancel transient work immediately, even before the worker notification arrives. Fullscreen, explicit disable, pause, snooze, navigation and invalidation retain full teardown where required. Global settings changes reach background content scripts too, so disabling clears their persistent decorations.

The architecture uses existing MV3 APIs and permissions. Chrome's [Tabs API documentation](https://developer.chrome.com/docs/extensions/reference/api/tabs) distinguishes tab management/events from permission to read sensitive tab properties; this implementation uses numeric IDs/active state, not tab titles or browsing-history collection. [Window focus events](https://developer.chrome.com/docs/extensions/reference/api/windows#event-onFocusChanged) distinguish losing all Chrome focus from merely focusing browser controls. Events request bounded snapshots; there is no production polling or new recurring alarm.

## Advent interruption correction

Previously `claimAdvent()` persisted `shown[day]` when approving the appearance, before Santa walked in. An interrupted walk could consume the day's delivery even though the present had not been set down.

The worker now creates a **two-minute session reservation**, identified by tab/day/season/token. It commits the existing persistent `shown` state only after the content act reaches visible placement and acknowledges that exact reservation. Cancellation releases it; a lost page/worker message cannot permanently block delivery because the lease expires and an incoming owner can replace another tab's lease. A stale acknowledgement cannot consume a replacement job. Already-opened days remain protected. An interrupted unplaced gift remains eligible for a later normal appearance; it is not opened or silently marked delivered. Missed-day backlog behavior is unchanged. After successful placement, an interrupted exit leaves the unopened present safely under the tree.

Retained ground-snow interaction also checks foreground ownership before starting the blower. Background Advent updates cannot schedule or consume the magic sign; activation offers it automatically.

Review and Jingle claim functions and their one-time semantics are unchanged. The existing Christmas Day wave claim semantics are also retained. Advent scene suspension aborts temporary reveal/drag/sign work and re-renders any stored ornament affected by interruption without removing the tree. All prior Advent, Blizzard, review navigation, card snow, elf, sound, reduced-motion and user-control tests were retained.

## Service worker console command

On an eligible ordinary webpage with Santa and Advent enabled, paste this into **the extension service worker console**. It uses the existing `santa-summon` preview mechanism. The window activation handles an undocked DevTools console without requiring a webpage click:

```js
await (async () => {
  const win = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  if (!tab) throw new Error("Open an eligible webpage first.");
  await chrome.windows.update(win.id, { focused: true });
  return chrome.tabs.sendMessage(tab.id, { type: "santa-summon", act: "advent" });
})();
```

**This is a visual preview**, not a genuine daily claim. In December 1–24 Santa walks out with today's preview present; December 25 previews the greeting. Outside those dates the existing preview has its established fallback. It does not mark the day delivered/opened, reset Advent, change the date, or clear progress. The existing pile-layout bookkeeping may update waiting-gift positions; do not open the preview gift if the goal is only to observe the delivery animation. `{ok:false, paused:true}` means the tab/settings/fullscreen eligibility rejected it; restricted pages cannot receive the content message. The command was exercised in the isolated packaged-extension fixture: Santa was rendered, the existing tree/decor identities were retained, and `shown` remained empty.

**Genuine daily delivery:** enable Advent and at least one moving appearance, select an eligible tab, and allow the normal interval to elapse. For a shorter manual wait, set the existing frequency slider to its maximum (about 40–90 seconds per interval; the global gap/one-time reminders still apply). Today must not already be delivered or opened. Observe Santa set it down, then confirm the unopened gift remains. If today was already delivered, use the preview rather than resetting stored progress. There is no existing safe service-worker console command that forces a genuine daily delivery while also exercising the normal page scheduler. No production testing backdoor, date override, diagnostic export or state-reset command was added.

## Automated tests and packaged browser acceptance

- JavaScript syntax checks: PASS.
- Complete unit suite: **49 passed, zero failed/skipped**. All previous coverage is retained or updated for the intentional focus semantics. New coverage verifies keyboard-focus independence, stale live-tab denial, ordered ownership revocation, one shared deadline, settled-ground preservation and interrupted/reserved/committed delivery behavior.
- Complete browser suite: **28 passed, 6 failed, zero skipped** (the failures include the parent result: five individual cases failed). Actual **Chrome for Testing 156.0.8078.47 in controlled headless mode**, isolated temporary profiles, loading the extracted final ZIP. Existing real production 1.5.6 upgrade, extension reload, full browser restart and regression fixtures are retained. The restart check additionally verifies unchanged Advent state and actual rendered tree, ornament and unopened present without a webpage click.
- New transition case samples **3,250 nodes / 51 listeners** after each of three batches (24 tab round trips), with identical Decor/tree/present elements and no active work in the outgoing tab. Counts are fixture-specific and remain flat, not a cross-fixture target.
- Final suite checks actual visible elements, dimensions, stored ornament rendering and retained DOM identity. Temporary CDP inspection/test clocks remain in the harness, never the package.

| Required scenario | Evidence / limit |
|---|---|
| Two eligible tabs repeatedly | Real Chrome tab activation; 24 round trips; visible trees/lights/ornaments and stable persistent element identity |
| Eligible/restricted and eligible/paused | Real `chrome://version` and a paused localhost hostname; outgoing activity stops, incoming eligible scene restores |
| Address bar/browser controls without navigation | Unit test proves keyboard-focus loss does not invalidate approval; **genuine native control interaction remains owner verification** |
| Navigation using address bar | Actual page navigation/reinjection passes via browser automation; **native address-bar entry remains owner verification** |
| Switch applications and return without page click | Worker focus-loss simulation plus real cross-window recovery pass; **physical application-switch/return remains owner verification**, not claimed equivalent |
| Multiple Chrome windows | Earlier headed checks passed; the final headless unfocused-window denial and return-recovery assertions fail. **Unresolved final acceptance checks** |
| Minimize/restore | Earlier headed API checks passed, but the final headless window case fails before completing minimize/restore. Native Dock/keyboard and full recovery verification remain outstanding |
| Switch during walk, blizzard, temporary sign | Earlier headed checks passed; final full-run failure after window setup is followed by focused attempt 2 below |
| Switch during daily delivery | Earlier focused rendered checks passed, including a delayed worker commit. Final full run has a missing actor after window setup; focused attempt 2 below retests this independently |
| Background Advent updates / retained ground | A restricted foreground tab cannot cause background gift updates to claim the magic sign or ground snow to start a blower; the sign appears automatically on return |
| Disable with background decorations | Storage disable removes background stage; enabling and activation restores it |
| Snooze, website pause/resume, fullscreen | Existing complete suite plus storm cancellation cases pass with updated persistent-vs-transient assertions |
| Extension reload/browser restart | Production upgrade and full browser restart pass, including Advent state/rendering. Content-script reload failed after window setup in the full run and is covered by focused attempt 2 |
| Reduced motion | Real media preference tests retained; companion/gust protections and no automatic appearance timer under reduced motion |
| Resource repetition | DOM/listener plateau, no active Snow emitters/particles/rAF after cancellation; shared deadline unchanged by switches |

Native UI tooling selected a separate Chrome-for-Testing process instead of reliably binding the isolated fixture, then stalled/expired while selecting an application. The attempt was stopped; no security/OS permissions were granted to bypass it, and the owner's regular browser profile was not modified. This is a concrete coverage limitation. No synthetic DOM focus event is being represented as genuine browser/application evidence. The prior branded stable Chrome automation restriction was not reinvestigated.

Diagnostic runs exposed an obsolete test assumption that hidden tabs must have no persistent stage, and a fixture that deliberately called full teardown before asserting retention. The harness now explicitly mounts the scene and checks persistent visibility plus absent transient activity. Fixed-date tests were also kept consistent with newly created tabs to avoid artificial expired deadlines. Headed diagnostic runs had intermittent failures in snooze recovery, a forced elf trick and companion counts; a focused headed rerun passed those assertions. Added window-focus diagnostics subsequently captured repeated real Chrome focus ID `-1` transitions and ownership cancellation while the page remained visible. The final complete suite therefore uses controlled headless Chrome to avoid external OS focus interruptions. These are browser API/renderer tests, not physical OS focus acceptance. Earlier headed tab/window/delivery checks and comparative measurements are retained separately; they do not make the failed final run clean. Final acceptance still requires the native owner checklist. The last complete run failed: (1) unfocused-window approval denial, (2) window-return recovery, then (3) storm/sign handoff, (4) daily delivery, and (5) extension reload with missing actors after the window setup. Focused attempt 1 reproduced the first two failures and recorded **both headless windows reporting `focused:true` simultaneously**, although `getLastFocused()` selected the second window. This inconsistent headless API state helps explain the result, but it is not proof of correct native behavior. Focused attempt 2 checks the three later failures in a fresh session without that multi-window setup; its result is recorded below. No production correction was made merely to satisfy headless focus flags.

**Focused attempt 2: all three affected cases passed** (tab switches during walk/storm/sign, interrupted delivery with rendered placement before acknowledgement, and extension reload). The runner reported 5 passed including parent/upgrade and 29 intentionally unselected checks. Attempt 1 still failed both window assertions. Thus the later missing-actor failures are cleared in isolation, but there is **no clean complete final browser run** and the two window/focus acceptance checks remain unresolved. No further retries were performed.

At the owner's scope restriction, no further complete suite, native UI experiment, performance run or speculative runtime work was initiated. The two focused attempts are the final retries. The implementation is preserved for bounded owner verification, not declared unconditionally ready.

Evidence: `dist/lifecycle-audit/browser-release.log`, `unit-tests.log`, `lifecycle-cleanup.json`, `lifecycle-window-restored.png`, `lifecycle-delivery.png`, `native-preview-command.png`, `native-observations.json` and `headed-focus-interruptions.log`, `focused-window-attempt-1.log` and `focused-lifecycle-attempt-2.log`.

## Targeted performance comparison against 1.6.4

Same headed Chrome build, 1280×800 fixture, isolated profiles and enabled lights/garland/pines/Advent. Reused the completed comparison in accordance with the owner’s scope restriction. Subsequent changes only harden delivery placement ordering, background ground-click gating and magic-sign scheduling; the benchmark used no delivery or ground clicks and already-claimed magic signs, so the measured idle/cloud/cleanup paths are unchanged. No additional performance run was initiated. The original results are also retained in `performance-comparison-headed.json`. Two-second foreground/background idle windows, a real storm followed by tab activation, and 24 tab round trips per version. Private Snow counters were read with a temporary CDP breakpoint before cleanup mutated state; no production instrumentation was added. Idle worker message counts use a test-only listener in the isolated service worker.

| Measurement | 1.6.4 | 1.6.5 |
|---|---:|---:|
| Foreground idle task time / 2s | 19.276 ms | 17.200 ms |
| Foreground idle JS heap | 1,522,996 B | 1,552,528 B |
| Foreground nodes / listeners | 3,197 / 36 | 3,197 / 36 |
| Background idle task time / 2s | 7.769 ms | 19.493 ms |
| Background heap | 1,696,036 B | 1,770,784 B |
| Background nodes / listeners | 14 / 25 (scene removed) | 3,203 / 36 (scene retained) |
| Background running animations / appearance timers | 0 / 0 | 0 / 0 |
| Background flakes / puffs / emitters / snow rAF | 0 / 0 / 0 / off | 0 / 0 / 0 / off |
| Idle worker messages in each 2s window | 0 | 0 |
| Nodes after 8 / 16 / 24 round trips | 3,202 / 3,202 / 3,202 | 3,203 / 3,203 / 3,203 |
| Listeners after 8 / 16 / 24 | 36 / 36 / 36 | 36 / 36 / 36 |
| Same Decor element after transitions | No | Yes |
| Settled foreground task time / 2s | 8.437 ms | 9.804 ms |

The background retains the same SVG-heavy scene that was already present in the foreground; those nodes are intentional persistent visuals, not growing storm DOM. The candidate uses roughly 11.7 ms more main-thread work over a two-second background window in this single sample, below 0.6% of one core, while retaining the scene with all animation paused. This does not show a meaningful idle regression or persistent transient work. Single-run timing/heap differences include GC/JIT/measurement noise and are not evidence of a speed improvement. No whole-process/GPU, multi-hour endurance or exhaustive service-worker wakeup trace is claimed. Zero idle messages, event-driven source paths and bounded sampled task time support the absence of polling/recurring wakeups; they do not certify every possible OS wakeup.

Raw method/data: `dist/lifecycle-audit/performance-comparison.cjs`, `performance-comparison.json`, `performance-run.log`.

## Privacy and permission handoff

Manifest permissions, website matching and network behavior are unchanged; the manifest differs only in version. No new network destination, analytics, developer collection, synced setting or dependency was introduced. Existing local Advent shape is unchanged; its delivery stamp is now written later, at placement.

Three additional **session-only operational keys** are used: `santaAppearanceClock` (deadline/frequency), `santaActivityOwner` (numeric tab ID), and `santaDelivery` (tab/day/year/token/expiry reservation, then null). They contain no URLs, page content, forms or browsing-history list and are not sent to the developer. They allow worker suspension without losing scheduling/claim coordination.

**Additional disclosure wording is required for an accurate storage inventory:** the previously approved draft describes session state as only a timestamp. `PRIVACY-PUBLICATION.md` now supplies this exact replacement bullet for Muse/owner:

> **Active-tab scheduling and pending delivery — Chrome session storage:** temporary appearance timing and frequency, a numeric active-tab identifier, and a short-lived Advent delivery reservation (day, season, tab identifier, token and expiry). These coordinate activity between tabs and prevent an interrupted delivery from being recorded as complete. They stay within the browser session and are cleared when it ends or the extension is reloaded, updated or disabled.

No external privacy repository or website was edited, deployed or published. Muse was not messaged automatically. The owner should pass this replacement bullet to Muse's publication work and verify the rendered policy. This update changes the inventory, not the no-tracking/no-developer-collection statement.

## Packaging, Git and remaining owner checks

Canonical deterministic `npm run zip` packaging, version consistency, 49-file runtime allowlist, ZIP CRCs/references, source byte equality and deterministic rebuild verified. No tests, fake dates, diagnostics, development files, secrets or extra permissions are packaged. The v1.6.4 ZIP is checksum-preserved. Runtime/tests and release documentation are committed separately; local main is safely fast-forwarded to `codex/active-tab-lifecycle`, with a clean tracked tree. Prior integration/audit branches and recovery tags remain. Nothing was pushed, uploaded, published or submitted.

Owner checklist before final acceptance:

1. Load the extracted final ZIP in an isolated branded stable Chrome profile. Click omnibox, toolbar and bookmarks controls without navigating; decorations must stay visible. Navigate by typing a URL and verify automatic restoration.
2. Switch to another application and return by Dock/Cmd-Tab **without clicking the webpage**. Repeat with multiple windows and minimize/restore. Trees, presents, placed ornaments and lights must remain; only the active eligible foreground tab may animate.
3. During walk, storm, daily delivery and a temporary sign, switch tabs. Confirm no background movement or duplicate stage. An unplaced daily gift must still be delivered on a later normal appearance. Run the preview command above to inspect the delivery visual without resetting progress.
4. Check toolbar pause/resume, snooze, enable/disable, sounds and reduced motion. Check Advent arrangements after a browser restart. Confirm review/promotional links still preserve the original tab.
5. Give Muse the new session-storage disclosure bullet and verify publication. Review the updated 1.6.5 listing/dashboard declarations and package checksum, then separately authorize any push/upload/submission.

Readiness: engineering 24/25, functional validation 20/25 (unresolved final window/focus checks and native acceptance outstanding), privacy/publication 17/25, packaging/performance/recoverability 24/25 = **85/100**. The preserved candidate is ready for bounded owner investigation/acceptance; final release remains **NO-GO** until the native focus and external publication/listing gates are verified.
