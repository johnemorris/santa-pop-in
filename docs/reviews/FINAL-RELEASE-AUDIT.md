# SANTA-20261206-CODEX-01 — Comprehensive Independent Code Audit and Final Production Release Acceptance

**Current candidate: v1.6.5**, correcting active-tab decoration and animation ownership. See [ACTIVE-TAB-LIFECYCLE.md](ACTIVE-TAB-LIFECYCLE.md) for current validation, package identity, additional session-storage disclosure and owner gates; [BLIZZARD-INTEGRATION.md](BLIZZARD-INTEGRATION.md) preserves the v1.6.4 integration evidence. The remaining sections below preserve the historical **v1.6.3** audit; their unmerged-Blizzard and publication-status statements describe that earlier checkpoint. Its source/report remain recoverable at `codex-validated-v1.6.3` / `codex/final-release-20261206`, its ZIP is preserved, and copied acceptance evidence is in `dist/audit-v1.6.3/`.

Audit date: December 6, 2026, America/New_York. Repository: `/Users/mojo/repos/Extensions/santa-walker`. Remote: `https://github.com/johnemorris/santa-pop-in.git`.

## 1. Executive summary

**NO-GO for Chrome Web Store submission at this time. Readiness: 88/100.** The engineering candidate is prepared and tested, but required public privacy amendments and listing disclosures have not been published. The owner also needs to complete stable-Chrome toolbar/audio acceptance. This is a release gate, not an authorization to publish.

The verified published version is **1.5.6**, not the historical 1.5.0 baseline. Its actual Google-hosted CRX matches source commit `1f26e1d6104973fcff58eb3a950e720bcc94e612`. The final candidate is **1.6.3**. Existing owner/Hark work was preserved. The unmerged review-hardening port was carried forward; confirmed cancellation, navigation, settings, stacking and asset-license defects were corrected without removing the review sign or seasonal entertainment.

Validation: syntax checks, **43/43 unit tests**, **24/24 real Chrome browser checks**, production-package upgrade and browser restart, public websites, deterministic runtime-only ZIP validation, and bounded performance comparison. Headed acceptance used installed **Chrome for Testing 156.0.8078.47**, not branded stable Chrome 158.0.8127.108. Branded stable ignored unpacked-loading switches and its CDP loader returned “Method not available.” No security restriction was bypassed and the owner's regular profile was not used.

The primary live policy already includes review reminder state. It still needs Advent, installation-marker and Jingle state/link disclosures. The legacy page points to the primary policy but retains an older conflicting policy. Complete publication-ready text and repository handoff are in [PRIVACY-PUBLICATION.md](PRIVACY-PUBLICATION.md). Dashboard/listing copy is in [STORE-SUBMISSION.md](STORE-SUBMISSION.md). Nothing was pushed, uploaded, submitted or deployed.

## 2. Repository reconciliation and historical evidence

- Starting checkout: clean `main`, `4cd153974a16173c12b282af7525498fe8077713`, equal to `origin/main`; v1.6.1 in package and manifest. Git common directory is this canonical checkout's `.git`. Only this worktree is registered. No repository `AGENTS.md` or README exists; supplied instructions and project source/test/build documentation were read.
- Fetched current remote references. Created recovery tag `codex-checkpoint-20261206` at the starting HEAD and normal branch `codex/final-release-20261206`. No worktree or development clone was created.
- No existing uncommitted source changes or stashes were present. Existing dist artifacts and ignored `.DS_Store` files were preserved.
- Latest coherent development line: main v1.6.1, followed by `origin/fix/review-hardening-port` v1.6.2, `70c124498d81a9ae01ea8fbbacaffda4843581c3`. Its complete diff against main was reviewed and cherry-picked as `57b5154d7a65632b8ec875dc4282d78bf5f39f77`, retaining authorship.
- `origin/feat/blizzard` has three unique commits based on v1.5.6: companion blizzard clouds/new flake shapes, pine wind gusts, and cloud shading. It predates current main and omits the Advent line. Those unmerged features are **not in this release candidate** and were neither deleted nor silently integrated. The candidate's storm is its existing single-cloud intensity/darkening implementation.
- `origin/sync/macbook-backup` also has unique work. It and all local/remote branches remain intact. Historical local `feat/advent-finish`, `feat/store-seo` and `fix/advent-pile-stability` were already ancestors of main; they need not be deleted for this release.
- ANTI-03 **was executed**: `anti/final-release-audit` at `bafe4c6530d85faf334fd00e1fbd4b4333d420eb` contains the named report, code fixes and behavioral tests. Its prior 1.5.7 artifact remains in dist. Its production-version and privacy conclusions are historical, not current evidence. The starting main had not included those fixes. The existing report is recoverable through that branch even though this requested final report replaces its former path.
- ANTI-01, ANTI-02 and a separately titled v1.5.6 release review were not found as tracked reports in available history. No claim is made to have re-read unavailable reports. The named production/review commits, actual runtime differences and surviving ANTI-03 evidence were inspected instead.

## 3. Verified production and candidate identity

The [official Santa Pop-In listing](https://chromewebstore.google.com/detail/gakhblepkjfbehjcmddijolcmhhjdaoh), accessed December 6, 2026, reports version 1.5.6, updated December 4, 2026, the expected title and developer contact. A direct Google update-service download independently reports the same version. Every shipped non-manifest runtime file matches `1f26e1d`; after removing Google's `update_url`, the production manifest matches that source manifest. The ZIP extracted from the CRX is retained as `dist/audit/production-1.5.6.zip` for reproducible upgrade testing.

Production CRX SHA-256: `393fe289558171bd0d012ad8cedeea0565ddd731732fde95a87ebdbe9a2b7074`. The historical `v1.5.0` recovery tag remains at `f3c6c3a`; the 1.5.6 and 1.5.7 dist ZIPs remain available.

Final packaged-source commit: **8f8d69a0d0df4bf87ee80971d16e34972dccd9e1**. Final report/integration commit is the local repository HEAD containing this document; this document references the packaged-source commit to avoid a self-referential commit hash. The later report commit does not change packaged files.

Final ZIP: `/Users/mojo/repos/Extensions/santa-walker/dist/santa-pop-in-1.6.3.zip`.

## 4. Complete production-to-candidate changelog

| Area | Changes after verified production 1.5.6 |
|---|---|
| New seasonal feature | December Advent calendar with one daily delivery Dec 1–24, missed-day backlog, persistent presents and ornaments, and Dec 25 greeting. |
| Santa animation | Santa walks in to deliver the day's gift and leaves; Christmas greeting/wave. Existing peeks, walks, rope drop, countdown and five sleigh poses are retained. |
| Elves and interactions | Elves carry away opened boxes and drag the magic sign. Slower 110 px/s normal / 220 px/s older-gift carrying and 150 px/s sign movement; gait matched to speed and carried-box lift. Sweep/trick cleanup now aborts safely. |
| Advent tree/environment | Separate, almost wholly visible tree at half viewport height, snow bank and hover fading. Drag ornaments onto its visible cone; positions are normalized and restored. The star locks to the top and activates cascading lights. |
| Gifts and user interactions | Varied wrapped boxes with gold numeral outlines; at most five visible, older gifts remain behind. Definite persisted spots preserve positions when another gift is opened. Today's gift has a joke; older gifts skip the joke. A worker-claimed one-time magic sign opens all waiting gifts, with the star last. |
| Snow/weather | Production cloud, seven snowfall intensity steps, ground/card accumulation, powder, corners and transformed-card geometry retained. Cancellation and settled-card handling are audited below. No unmerged companion clouds or pine gusts are included. |
| Popup/settings | Advent control leads the acts list; real Try-it delivery remains. Styled Christmas countdown header uses the bundled numeral subset. Label Snow swept clean replaces the older elf-centric snow label. Invalid saved values now recover to defaults. |
| Scheduling/frequency | Existing visible-time frequency ranges and focused-window admission remain. Worker serializes seasonal actions alongside appearance claims. Hidden/unfocused storage updates no longer remount decorations. |
| Sound | Existing seven optional audio files, off by default, unchanged from production. No new sound/network dependency. |
| Review | Ported numeric eligibility validation and duplicate-click protection; added popup foreground-tab latch, exact official review URL, terminal-state controls, entrance-abort cleanup and focused Escape dismissal. Review/Jingle signs are above Advent interactions so dismissal remains visible. |
| Related extension | December-only, one-time Jingle Jinx introduction, three-day eligibility, explicit user navigation and dismissal; now visibly attributed to Santa Pop-In / jem6. |
| Privacy/storage | Added local Advent state, installation marker and Jingle prompt state. Existing local review, sync preferences/counter/paused hosts and session spacing remain. No developer transmission. |
| Permissions | Unchanged: storage, activeTab, alarms; same all-URLs top-frame declarative content script. No new broad extension API permission. |
| Listing/SEO | Existing descriptive title retained. Summary changes “no ads” to “no accounts” because the new related-extension introduction must be honestly disclosed. Complete natural-language listing and release notes supplied separately. |
| Architecture | New Advent module, pure seasonal state helpers, serialized local state writes, seasonal cleanup, cancellable calendar/elf lifetimes and managed delayed effects. Test-only date-spoofing message removed. |
| Performance/testing/package | Detached candy animations cancelled immediately; bounded hover/transition work as described below. Tests expanded from starting 36 to 43; browser suite from 15 to 24 checks. New module/font/license included through existing deterministic allowlist builder. Font reserved-name metadata corrected without changing glyphs. |

Earlier v1.5.1–1.5.6 features—longer powder, friendlier elf faces, card corners, side-by-side sweep, post-storm cloud dismissal, all five sleigh poses and review invitation—are already in production. They were rechecked as retained functionality, not presented as newly added in this release.

## 5. Feature inventory and acceptance matrix

Evidence codes: **U** = behavioral unit test; **B** = actual packaged extension in Chrome; **S** = source inspection; **O** = owner/manual item remains. The matrix states practical coverage, not certification of every website or possible combination.

| Feature | Controls, activation, dismissal and cleanup | Evidence / observed result and limits |
|---|---|---|
| Santa peek/walk/rope/countdown | Per-act toggle, frequency or popup Try-it; click dance/quotes optional; abort on disable, blur, hidden/fullscreen. | B/U: actual eight summon acts, decoded artwork and walking rig; cancellation removes stage. |
| Five sleigh variants | Classic, lounge, handstand, Santa-pulls-sleigh and elf rider; no immediate repeated pose; candy/drop behavior retained. | B: all five decode and cancel, 30 selections avoid adjacent repeat. S: pocket drop and Christmas behavior. |
| Click dance and speech | Actor click pauses trip; optional dance/quotes/sounds; trip resumes unless aborted. | B/U: rig motion and speech after click; abort ownership checks. |
| Candy cane interaction/counter | Catch/pop, glitter and worker-serialized synced count; blower can sweep canes. | B/U: persistent increment, concurrent increments, 60 cleanup cycles; falling animation explicitly cancelled. |
| Cloud and storm | Single click dismisses; burst clicks increase rate/darken/slow cloud; emitter and burst timer stop on abort. | B/U: ordinary, burst, and single-click dismissal after storm. Companion clouds/gust are absent from candidate. |
| Ground snow/blower | Accumulation, narrow pile hit strips, optional blower; with blower off, click melts snow. | B/U: pile hover, melting, blower abort and replacement ownership. |
| Card snow/corners | cardSnow setting; visible card geometry, radius margin, slope caps and no bare-card outline. | B/S: real accumulation and sweep; S: cap/corner math. Rotated/skewed/complex 3D cards are not guaranteed surfaces. |
| Side-by-side cards | Nearby level tops combine into one surface; one elf crosses the row, no gap spill. | B: joined row uses one elf; S: shared height proxy and no-gap deposit path. |
| Card transformations | Heap retains its width while following supported 2D lift/scale and captured scrolling. | B: real CSS hover lift acceptance; limitations below. |
| Elf sweep/cartwheel/flip/hop | Elves toggle, up to three sweep identities, staggered starts; broom set down before trick. | B: all three actual tricks selected using test-only controlled randomness, screenshots and mid-trick disable cleanup. U/S: gait/pool/geometry. |
| Pines, far trees and drifts | Optional trees/ornaments, mouse proximity fades whole corner; never catch page clicks. | B: front/far/drift fade together, click/input remain usable. |
| Window lights | Four palettes × twinkle/chase/steady; resize follows edges. | B: 12 combinations keep bulbs at window edges. |
| Garland/wreaths/snow base | Optional garland, trees add packed base; proximity fade; remove on stop. | S/B combined decor rendering and cleanup; no separate exhaustive garland-shape screenshot comparison. |
| Advent delivery and backlog | Advent toggle, Dec 1–24; daily worker claim; missed gifts remain, five shown. | U: calendar/claims/backlog; B: real pile opening; no day-long wait used. |
| Today's joke / older gift | Click or keyboard open; today's joke/punchline; older gift goes straight to ornament. | U/S: day distinction and all 24 content entries; B: older gift has no joke card. Today's full joke-reading timing is an owner visual item. |
| Stable gift positions | Persistent definite spots; opening one does not reposition remaining visible gifts. | B: another gift's bounding box unchanged; U: rollover and layout behavior. |
| Ornament placement | Drag onto visible cone; keyboard Enter places at default point; normalized positions persist. | B: keyboard placement and toggle restore; U: snapping, saved positions, locked star. Pointer dragging/repositioning has source/unit coverage and needs owner ergonomic acceptance. |
| Star and Advent lights | Day 24 star only at top, locked; cascade and persistent ornaments. | B: bulk opens all 24, one star, light bulbs present; screenshot inspected. |
| Magic open-all sign | More than five waiting gifts, one worker-serialized claim per season; opens waiting gifts; no external link. | U: concurrent claims grant one; B: actual bulk-open and disable mid-flight leave zero overlay. Interrupted claimed sign may be skipped permanently that season. |
| Advent toggle | Hides tree/presents/ornaments, preserves stored progress; resume restores. | B/U: placement preserved and restored. |
| Jingle introduction | After three days, December, worker approval, not with review or delivery/magic sign; one-time local claim. | B: attribution, one new CWS tab on repeated click, done persisted, next claim false. S: month/eligibility guard. |
| Review sign/footer link | Five-day install / two-day first upgrade eligibility; both explicit-user links; one-time sign, permanent footer link. | B/U: concurrency, malformed/error handling, tab preservation, foreground, repeated clicks, decline/timeout/abort/reduced-motion. See sections 9–11. |
| Global enable/site pause/snooze | Sync state, hostname pause, one-hour wake and badge alarm; dormant page listeners remain available to resume. | B/U: disabled stage absent, pause/snooze denies previews, expiry restores ON. Physical toolbar activeTab grant remains O. |
| Frequency, size, sound | Five timing ranges, three size choices, seven sounds off by default. | B/U: size aria state, settings persistence, audio decode. O: subjective audio level and natural long-interval cadence. |
| Focus, fullscreen and tabs/windows | Approved moving appearance only in focused active window; hide/blur/fullscreen cancels active scene. | B: other tabs/windows denied; fullscreen cleanup; hidden local-storage change cannot remount scene. |

## 6. Architecture and code quality

MV3 uses a statically declared, top-frame, document-idle content script in the default isolated world; there is no dynamic second injector or externally connectable endpoint. Shared scripts load in manifest order. Content owns a single open Shadow DOM stage with scoped CSS, fixed overlay and default pointer-events none. Per-effect hit regions intentionally receive clicks; it would be inaccurate to claim that every extension element is click-through.

The worker serializes appearance/Advent operations and serializes candy increments separately. Persisted local completion survives extension/browser restarts; in-memory queue state is recreated. Session storage coordinates cross-window spacing within a running browser. Claiming before rendering intentionally favors missing an interrupted prompt over prompting repeatedly.

Settings retain legacy blink:false migration and valid saved values. New validation bounds slider enums, boolean settings, numeric timestamps/counters and paused-host lists. Runtime DOM markup comes from local templates and validated numbers/constant art; page text and form values are not inserted into those templates. No fetch/XHR/WebSocket/beacon, remote executable logic, credentials or dependency manifest was found in runtime code. Sound and artwork use extension URLs.

Cleanup now aborts calendar continuations, delayed glints, bulk flights, sign elves and sweeps; old generations cannot decrement replacement sweep ownership. `stopAll()` cancels connected Shadow DOM animations. Cane cleanup cancels its own animation before detaching it. Page-lifetime settings/focus/scroll listeners intentionally persist after disable so the extension can resume. Settled card snow gets a bounded 600 ms geometry refresh on hover/focus/transition events, including final transition/animation events; it has no perpetual idle loop. No speculative module rewrite or new production dependency was introduced.

The code intentionally catches page-specific act failures to preserve scheduling. This reduces visibility of individual rendering failures; controlled tests and console capture supplement source inspection. Scroll/hover geometry is limited to supported visible card layouts, not arbitrary transformed canvas/video content.

## 7. Findings by severity

| Severity | Finding | Resolution / evidence |
|---|---|---|
| P0 | None confirmed. | No developer data exfiltration, remote execution or original-tab destruction found. |
| P1 | Animated review could open repeated tabs before exiting. | Fixed by existing port, retained and independently tested; popup link also latched. |
| P1 — external release blocker | Live policy omits newly stored Advent/install/Jingle data; legacy policy conflicts. | Replacement supplied; **unpublished**. Submission remains NO-GO. |
| P2 | Advent bulk operations and delayed glints could outlive disable/hide and recreate DOM. | Mount lifetime, cancellable waits, guarded callbacks and pending-task cleanup; real mid-flight disable test passes. |
| P2 | Hidden/unfocused storage updates could remount Advent/decor after cleanup. | Visibility/focus gates; actual background-tab storage test passes. |
| P2 | Elf async phases and old completion bookkeeping could outlive their generation. | Abort lifetime and generation-specific decrement; all three mid-trick cleanup checks pass. |
| P2 | Review/Jingle entrance abort could arm a fresh 25-second wait after abort already occurred. | Immediate post-rise abort exit, terminal button state and Escape cleanup; behavioral tests settle without starting that timer. |
| P2 | Malformed review/Jingle eligibility could pass numeric comparisons. | Ported finite numeric check; unit failures/malformed cases fail closed. |
| P2 | No thanks was partly covered by Advent presents. | Signs assigned z-index 44; actual button hit-tests and inspected screenshot verify dismissal is accessible. |
| P2 | Settled card snow stopped following hover transforms after snow rAF became idle. | Real CSS hover reproduced the defect without manual renderer calls. Bounded 600 ms event-driven refresh and final transition events now update geometry; browser regression passes. |
| P2 | Detached candy falls retained nodes/listeners until animation finished during rapid cycling. | Own-animation cancellation before detach; live plateau is 16 nodes / 24 listeners at 20, 40 and 60 cycles. This was temporary retention, not evidence of an infinite production leak. |
| P2 | Invalid stored scalar/toggle values could produce inconsistent UI or timers. | Defaults and known enums normalized; valid preferences preserved; behavioral regression passes. |
| P2 | Modified numeral subset retained an OFL Reserved Font Name. | Internal family/PostScript metadata renamed Santa Numerals; glyph/metric tables unchanged, full OFL retained, browser font decode passes. |
| P2 | “No ads” summary conflicted with new related-extension promotion; sign lacked explicit product attribution. | Honest summary and on-sign Santa Pop-In / jem6 attribution; listing disclosure supplied but owner must publish it. |
| P3 | Test-only Advent date message parameter was packaged. | Removed; tests control time only in isolated test execution contexts. User Try-it remains. |
| P3 | Branded stable automated loading unavailable; old Chrome floor and physical toolbar/audio not fully observed. | Explicit owner checklist; no unconditional GO. |
| P3 | Unmerged companion-cloud/gust feature branch and historical backup branch hold unique work. | Preserved; not part of this candidate. |

## 8. Corrections implemented

Changes are confined to runtime correctness, accessibility/control, truthful metadata, license metadata, regression evidence and release documentation. See the findings table for each fix and test. Existing production assets, all review functionality, Santa personality, gift/ornament art and seasonal interactions remain. Patch version increased from starting 1.6.1 / ported 1.6.2 to **1.6.3**, synchronized in manifest and package; there is no lockfile or hard-coded displayed semver requiring a third update.

## 9. Review solicitation and policy assessment

Primary Google sources accessed December 6, 2026:

- [Spam and Abuse](https://developer.chrome.com/docs/webstore/program-policies/spam-and-abuse): disallows illegitimate or incentivized ratings/reviews/install manipulation.
- [Quality guidelines](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines): narrow, understandable purpose and complementary, unobtrusive browsing experience.
- [Listing requirements](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements): truthful, current listing/privacy information and no keyword spam.
- [Privacy Policies](https://developer.chrome.com/docs/webstore/program-policies/privacy) and [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use): accurate disclosure, purpose limitation and limits on sharing/use.
- [MV3 requirements](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements): packaged, discernible executable logic.
- [Ads](https://developer.chrome.com/docs/webstore/program-policies/ads): promotion attribution/disclosure, removal/control and noninterference.

**Explicit requirements** are those policy obligations. The reviewed sources do not explicitly prohibit a dismissible, non-incentivized, one-time on-page review invitation to the extension's official CWS listing. **Assessment/inference:** the retained sign fits the festive purpose and has neutral review wording, no rating gate, no reward and no feature loss for declining. Five decorative stars are a mild positive visual cue, not a filter selecting only happy users. Their presence is not treated as proof of a violation or a guarantee of Google approval.

The Jingle introduction promotes a separate extension, so listing disclosure and visible attribution are appropriate under the Ads guidance even without third-party ad infrastructure. The candidate has attribution and dismissal; complete listing copy discloses it. Google makes the final policy determination. No automatic navigation or install occurs.

## 10. Review lifecycle results

| Scenario | Result / evidence |
|---|---|
| Fresh install | U: local eligibility after five days. Actual isolated extension installation is exercised by every browser suite. |
| Upgrade from actual production | B: actual downloaded 1.5.6 runtime upgraded to final ZIP at same unpacked path/profile; saved settings/counter and completed review object preserved. |
| Subsequent updates | U and source: an existing local review object is not reset. |
| Concurrent tabs/windows | U: serialized eligible claims award one review; B: active/focused admission denies background windows/tabs. |
| Full browser restart | B: upgraded profile closes/reopens; completed review and counter retained. |
| Extension reload | B: local/sync settings retained; invalidated old script cleans up, reloaded page has one stage. |
| Isolated worker restart | U: reconstructed worker sees durable completion. B: Chrome ServiceWorker.stopWorker produced stopping/stopped/starting/running transitions; a real runtime message restarted the worker and completed review state remained unchanged. No unsupported inference from extension reload is used. |
| Hidden/fullscreen/blur/disabled/paused/snoozed | B/U: act cleanup and admission gates; done remains claimed if interruption occurs after reservation. |
| Missing/malformed storage | U: missing or nonfinite/non-numeric eligibility fails closed; completed state remains terminal. |
| Storage read/write failure | U: no review granted unless done write succeeds. Seed/cleanup promises now swallow expected storage rejection. |
| No thanks and automatic timeout | B: keyboard decline and real 25-second timeout remove sign and open zero pages. |
| Rapid activation | B/U: one animated tab and one popup tab on repeated click attempts; terminal state prevents later handler navigation. |
| Reduced motion | B: automatic fire does not consume/show eligible review while reduce is active; static decoration CSS also reduces effects. |
| Navigation/tab closure | S/B lifecycle: scene goes with document; durable claim was written beforehand and will not retry. Closing a tab mid-review was not separately automated. |
| Uninstall/reinstall or clearing state | S / Chrome storage semantics: installation-local state can be removed, so reminders can become eligible again. Actual uninstall/reinstall was not run. |
| Separate profiles/Chrome Sync | Isolated profiles used throughout; local review state is intentionally profile-local. Cross-account live sync was not tested; it is Chrome-managed. |

One-time means once per retained installation/profile state under normal usage, including upgrades/restarts. A user intentionally deleting state can reset it. It is not a cross-device account-wide claim. Claim time is the `shownAt` field's meaning; it is not a guarantee that a user actually saw the full sign.

## 11. New-tab navigation, page preservation and accessibility

Both entry points use exactly `https://chromewebstore.google.com/detail/gakhblepkjfbehjcmddijolcmhhjdaoh/reviews`. Google redirects to its current descriptive slug with the same extension ID and `/reviews`. The animated button uses user-gesture `window.open(..., '_blank', 'noopener')`; the popup uses `chrome.tabs.create({active:true})` after explicit click. No extra permission was needed.

On a controlled 600-card scrolling page, the test set a form value, scroll position 1400, application object `{route:'draft/42',unsaved:[1,2,3]}` and history length. Both link paths opened one new active tab, verified by newly created tab IDs rather than permission-redacted URLs. Returning preserved original URL, form value, scroll, state and history; original main-frame navigation count stayed zero. No page reload/replace/close path exists. No thanks, timeout and entrance abort created zero tabs.

Buttons are native keyboard-accessible controls with visible focus styles, readable labels and white/red contrast. Enter activation was tested; there is no automatic focus grab or trap. Escape works while a sign control is focused. The sign is transient and cannot obscure its own dismissal behind Advent after the stacking correction. Screenshot `dist/audit/review-sign.png` was visually inspected. Full screen-reader announcement and physical assistive-device testing remain manual; screen-reader certification is not claimed.

## 12. Privacy, security, permissions and storage inventory

| Data / key | Purpose | Area, persistence and synchronization | Retention/removal |
|---|---|---|---|
| santaEnabled, santaFreq, santaSize, santaSound | Preferences | sync; Chrome-managed synchronization if enabled | Until replaced/cleared/uninstalled in this installation. |
| santaActs, santaDecor | Act/decoration preferences, including Advent | sync; same behavior | Feature off retains preference and separate local progress. |
| santaPausedSites | User-selected paused hostnames, not browsing history | sync; Chrome-managed | Unpause removes selected hostname; clear/uninstall removes local extension state. |
| santaSnoozeUntil | Snooze expiry | sync timestamp | Updated by Wake/new snooze; expiry need not erase the old numeric value. |
| santaCanesCaught | Candy counter | sync numeric | Persistent until cleared/uninstalled; no automatic expiry. |
| santaLastShown | Cross-window appearance spacing | session, not synced | Browser-session end, extension reload/update/disable clears session area. |
| santaReview | Eligibility, done and claim time | local, not synced | Retained across updates/restarts; removed with extension local state. |
| santaJingle | One-time introduction eligibility/completion | local, not synced | Retained across seasons/updates/restarts; removed with extension local state. |
| santaInstalledAt | New install timestamp or legacy sentinel 1 | local, not synced | Set once, retained with installation. |
| santaAdvent | v/year, opened/hung/pos/shown/waved/signShown/pile/unopened | local, not synced | Current seasonal state; startup/install cleanup removes stale year or out-of-December state; next seasonal write can replace it. Not necessarily erased at midnight if Chrome/worker is not running. |
| Visible element geometry/styles and hostname | Place effects and apply pause rule | transient content-script memory | Document/scene lifetime; not stored as content/history. |
| Image/audio URLs | Bundled art and optional sounds | extension assets, transient decoder/cache state | No remote asset fetch. |

**For every data category above:** no developer-operated storage endpoint, developer access, sale or external transmission was found. Sync categories may travel through Chrome's account synchronization. Local and session categories are not explicitly synced by this extension. Disclosures and retention text must reflect these distinctions.

Permissions remain storage (all three state areas), activeTab (toolbar hostname / preview target), alarms (snooze badge). `<all_urls>` is a declarative content-script match, with no new host_permissions key. Top-frame execution avoids duplicate iframe scenes; Chrome itself restricts privileged/store pages. There is no built-in bank/health exclusion list. Sensitive sites should be paused/restricted by the user; no synthetic rule list was invented.

Messaging uses extension-internal channels. Worker mutations require a top-level tab sender; seasonal days/positions are constrained by pure helpers. No website window-message bridge was found. Runtime HTML/SVG strings contain local constants and constrained numeric values. No unsafe dependence on page-supplied HTML, remote scripts, secrets, eval or npm runtime dependencies was found. Optional CWS/Ko-fi/jem6 navigation is disclosed separately from data collection.

## 13. Live privacy verification

Both [primary](https://jem6.com/extensions/santa-pop-in#privacy) and [legacy](https://johnemorris.github.io/santa-pop-in-privacy/) URLs returned HTTP 200 on December 6, 2026. The primary is a React application: its initial HTML shell is insufficient evidence. The live JavaScript was read and the rendered `#privacy` section was captured with real Chrome to `dist/audit/live-primary-privacy.txt` and `.png`.

The primary accurately distinguishes Chrome sync/local/session and discloses the one-time review state and review link. It omits Advent, installation marker and Jingle state/link. Its contact-desk link works as a site contact route; the public store and legacy page list johnniestang@gmail.com. Contact delivery was not tested. The legacy page links to primary but repeats an older full policy lacking even review-local state.

Both policies' generic “clear extension storage in Chrome's extension settings” instruction needs a user-available removal path. Ordinary browsing-history clearing is not equivalent to extension storage clearing. [Chrome's Storage API documentation](https://developer.chrome.com/docs/extensions/reference/api/storage), accessed December 6, 2026, describes the areas and persistence; the replacement text uses Manage extensions/uninstall for removal and explains Chrome Sync separately.

## 14. Required unpublished amendments

[PRIVACY-PUBLICATION.md](PRIVACY-PUBLICATION.md) contains a complete replacement primary Privacy section, complete legacy forwarding page and deployment handoff. It covers all new local state, precise review timing, Jingle navigation, geometry/host access, retention, Chrome synchronization, no developer collection and removal instructions.

Historical source paths are `jem6-studio/src/pages/SantaPopInPage.tsx` and `johnemorris/santa-pop-in-privacy/index.md`; verify their current paths and established build/deploy process in those separate repositories after owner authorization. No external website repository was modified. **Publication and rendered re-verification are required before submission.**

## 15. Chrome Web Store submission readiness

[STORE-SUBMISSION.md](STORE-SUBMISSION.md) supplies the full long description, 132-character summary, What's New, permission justifications, single-purpose statement, privacy dashboard guidance, screenshot and contact checks. New Advent functionality and Jingle promotion need listing disclosure. Keep the current title, natural language and accurate no-tracking statement; remove the blanket no-ads claim when describing this promotion.

Manifest is MV3; all executable logic is packaged and the purpose remains festive browsing entertainment. No developer dashboard session was inspected. Current screenshots/promotional uploads, privacy certifications and account/trader settings therefore need owner confirmation. Existing package icons are correctly sized. At least one relevant screenshot and icon are required by Google's image guidance; new 1280×800 evidence screenshots are available for owner selection. Asset-license details and limitations are in [ASSET-PROVENANCE.md](../ASSET-PROVENANCE.md).

## 16. Automated checks

- `npm run lint`: passes Node syntax checks for all runtime, script and test JavaScript. This is a syntax check, not an ESLint/static-analysis claim.
- `npm test`: **43 passed, zero failed/skipped**. Starting checkout had 36, not the historical 18. Two existing port regressions and five additional behavioral cases expand coverage. Existing assertions were adjusted for real AbortController/DOM event behavior; the obsolete fake-date-source assertion was removed with the production date hook.
- `npm run test:browser`: **24 passed, zero failed/skipped** in the complete final acceptance invocation, including the parent result. These counts are not numbers of individual assertions.
- `git diff --check`, ZIP CRC test, manifest/package/reference validation and deterministic rebuild pass. No lockfile/runtime dependency install was required.

Behavioral additions exercise corrupt settings, storage failures, update clock and restart persistence, intro-abort settlement, cane animation cancellation, popup duplicate navigation, concurrent magic-sign claiming and the browser scenarios detailed in the matrix. Some older Advent unit tests assert generated art/source structure; they are not misrepresented as browser acceptance.

## 17. Actual Chrome acceptance and reproducibility

Final acceptance command, run from this canonical repository with approved localhost/browser permissions:

```sh
PLAYWRIGHT_MODULE=/Users/mojo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright \
CHROME_EXECUTABLE='/Users/mojo/.cache/puppeteer/chrome/mac_arm-156.0.8078.47/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' \
PRODUCTION_ZIP="$PWD/dist/audit/production-1.5.6.zip" \
EXTENSION_PATH="$PWD/dist/audit/final-extracted" HEADED=1 npm run test:browser
```

The extracted release ZIP—not an altered runtime harness—was loaded into a temporary profile. Tests directly exercised the real service worker, content isolated world, popup HTML, Chrome storage, messages, tabs/windows and external CWS navigation. Controlled dates/randomness exist only in test execution contexts, not in the package. Natural 25-second review timeout was actually waited. Example.com and Wikipedia Christmas article both passed actual extension injection/animation/cleanup. Controlled fixtures covered 600 changing cards, host clicks/input, editable content, modal form, nested scrolling, video controls/fullscreen, strict CSP/Trusted Types, 420×600 / 1600×1000 viewports, Chrome zoom 80%/125%/100%, hidden tabs and multiple windows.

No pageerror events were reported by the suite. All seven audio files decoded; subjective listening, screen reader behavior and toolbar activeTab invocation are not proven by that. Stable branded Chrome loading limitations are recorded honestly, not replaced by mocked tests. A separate direct ServiceWorker.stopWorker check captured the real stopped/starting/running transitions and preserved completed review state; its reproducible script and log are in dist/audit/worker-restart-check.cjs and worker-restart.log. Evidence: `dist/audit/browser-release.log`, `unit-tests.log`, screenshot PNGs, production artifact and package-validation JSON. These are ignored audit evidence, excluded from the runtime ZIP.

## 18. Bounded performance and resource measurements

Comparable controlled one-card fixture, same headed Chrome for Testing 156, 1280×800, sounds/decor/Advent disabled in both versions. Idle measured over 1.5 seconds; six-click storm/rAF timing over two seconds. Three batches of 20 rapid sleigh/cane start/stop cycles with 150 ms settling and forced GC. Method and raw data are in `dist/audit/performance-comparison.cjs` and `.json`.

| Measurement | Production 1.5.6 | Candidate 1.6.3 |
|---|---:|---:|
| Idle main-thread task time / 1.5s | 5.072 ms | 3.690 ms |
| Active task time / ~2s | 121.421 ms | 137.427 ms |
| rAF frames | 151 | 151 |
| rAF median / p95 | 13.3 / 14.0 ms | 13.4 / 14.1 ms |
| rAF intervals over 50 ms | 0 | 0 |
| Idle JS heap | 900,364 bytes | 997,188 bytes |
| Heap after 20 / 40 / 60 cycles | 1,297,584 / 1,301,344 / 1,311,108 | 1,391,448 / 1,391,760 / 1,397,984 |
| DOM nodes after each batch | 276 / 536 / 796 | 16 / 16 / 16 |
| Listeners after each batch | 53 / 93 / 133 | 24 / 24 / 24 |

Candidate nodes/listeners plateau immediately after cancelling detached cane animations; production temporarily retains those animations until their 1.5-second duration ends. This is not a claim that the production counts grow forever. Candidate heap adds only 6,536 bytes from the first to third warm batch; final active cane/act/stage/blower/pile ownership is empty. Higher candidate idle heap is reported rather than hidden; JIT/cache effects and larger module size affect this single-run comparison.

The broader acceptance suite also reports a 60-cycle heap change from 2,565,268 to 2,614,040 bytes on the final package. These short tests support bounded cleanup, not a multi-hour memory guarantee. Main-thread TaskDuration is not whole-process CPU, and rAF cadence is not a compositor/video smoothness certification. GPU/canvas/native decoder memory and the owner's typical tab load were not measured. No expensive endurance benchmark was run.

Source bounds: falling flakes capped at 700; ordinary swept-powder insertion capped at 420 pending puffs; blower spray also has finite lifetimes. Delta time is clamped; snow rAF stops without emitters/flakes/puffs/blower/sweeps. Idle scenes have no continuous snow loop. Multiple background pages do not continue active appearances after cleanup.

## 19. Final packaging verification

- Version: **1.6.3**, manifest and package synchronized; MV3; minimum Chrome **102** retained. Exact Chrome 102 execution was not available.
- ZIP: `/Users/mojo/repos/Extensions/santa-walker/dist/santa-pop-in-1.6.3.zip`.
- Files: **49**. Size: **752,228 bytes**.
- SHA-256: `049984ef9600742add60a8b2f1eb2d2c3487cf755b75cf3198b00a7d91120bf8`.
- Builder: `npm run zip`, existing sorted allowlist, fixed UTC metadata and file modes. Repeat build produces the same checksum.
- Root manifest, worker, ordered content modules, popup HTML/CSS/JS, styles, declared icons, art, seven sounds/credits and font/OFL all present. Manifest, popup HTML and CSS asset references resolve.
- No source-folder wrapper, tests, admin files, docs, tooling dependencies, secrets, .DS_Store or obsolete preview harnesses. No test-only date override. The actual extracted ZIP passed browser acceptance.
- Existing production recovery tag and old dist artifacts preserved. Do not upload any `dist/audit/` extracted folder or evidence log instead of the named ZIP.

## 20. Git integration and final hygiene

Validated changes are committed on `codex/final-release-20261206`. **Local main was fast-forwarded from 4cd1539 to the completed audit branch after validation; the tracked working tree is clean, and main and the audit branch point to the same final commit**. The audit branch and starting checkpoint are retained. No force-push, remote branch deletion, push, release publication or CWS submission occurred.

No owner/Hark edit was overwritten; initial source was clean and the unmerged port was preserved as a normal cherry-pick. Final source/status checks exclude only intentional ignored artifacts: `dist/`, `.DS_Store` and `admin/.DS_Store`. Dist contains prior/final ZIPs, extracted test artifacts and evidence; these remain available and do not require source commits. No stashes exist. Unique unmerged blizzard/backup history is preserved for the owner; obsolete integrated local branches were left untouched.

## 21. Remaining risks and unexecuted checks

Submission is blocked by unpublished privacy corrections and required current listing disclosures. Stable Chrome's physical toolbar/site grant and sound listening remain owner items. The full suite used a real popup page, not the physical toolbar bubble. Direct worker stopping/restarting, extension reload and browser restart were verified; natural idle suspension timing was not waited for. Uninstall/reinstall, cross-account Chrome Sync, exact Chrome 102, assistive devices and multi-hour browsing were not directly exercised.

Complex 3D/rotated/skewed card surfaces and unusual custom top-layer/transform scenarios cannot be universally guaranteed; supported card geometry is bounded and documented. Interactive gifts/signs/snow can occupy small page regions; user controls and dismissal are essential. There is no automatic sensitive-site classifier. Original raster asset licenses were not re-cleared from upstream beyond existing provenance/credits and verified equality to production. Google retains final review discretion.

## 22. Owner manual acceptance checklist

1. Authorize and publish [the primary and legacy privacy amendments](PRIVACY-PUBLICATION.md); verify the rendered public URLs and contact information. This is a blocker, not optional polish.
2. In an isolated **stable Chrome** profile, enable Developer mode and use Load unpacked on the extracted final ZIP. Open the real toolbar popup; confirm hostname pause/resume, restricted-page feedback and controls while global off.
3. Listen to soft sounds at a comfortable level; confirm off immediately silences them. Check Advent's today's joke, drag/reposition an ornament, resize/zoom and return from fullscreen. Confirm both review buttons stay readable with presents visible.
4. Open a form-bearing scrolled page and explicitly activate each review entry point; confirm one foreground CWS review tab, original state retained and decline opens nothing. Observe reduced-motion behavior and a screen reader if relevant.
5. Complete [dashboard/listing changes](STORE-SUBMISSION.md), choose accurate final screenshots, verify privacy declarations and support/trader details. Review the unrelated unmerged blizzard/gust branch separately if those features are intended for a later release.
6. Confirm the ZIP checksum in section 19; then separately authorize upload/submission/publication. This audit did not do any of those actions.

## 23. Final release recommendation and score

**NO-GO for submission, 88/100.** Scoring: engineering/architecture 24/25; automated and actual-browser functional coverage 24/25; privacy/compliance publication readiness 17/25; packaging/performance/recoverability 23/25. The missing points reflect unpublished disclosures, unavailable branded-stable automation/physical toolbar/audio, limited endurance/assistive/minimum-version evidence, and upstream asset provenance limits. Passing tests and a valid ZIP do not override the external privacy blocker.

No confirmed P0 or P1 runtime defect remains in this candidate. The P1 external privacy gate remains open and prevents a release recommendation. After the specific publication and owner acceptance actions are completed and verified, the candidate can be reconsidered for GO without adding speculative features.

### User-facing release notes

Celebrate December with an Advent tree, daily presents, jokes and ornaments you can arrange. Catch up on missed gifts, add the Christmas Eve star to light the tree, and keep your progress across tabs and restarts. Enjoy smoother elf walks and an optional one-time introduction to Jingle Jinx. This update improves review-link behavior, animation cancellation, settings recovery and cleanup when Santa is paused or disabled.
