# SANTA-20261206-CODEX-02 — Blizzard Feature Integration and Final Release Candidate

**Historical v1.6.4 checkpoint:** the current candidate is v1.6.5. See [ACTIVE-TAB-LIFECYCLE.md](ACTIVE-TAB-LIFECYCLE.md) for the owner-reported focus correction, current package and disclosure handoff. The evidence below remains the original Blizzard acceptance record.

December 6, 2026. Canonical repository: `/Users/mojo/repos/Extensions/santa-walker`. Remote: `https://github.com/johnemorris/santa-pop-in.git`.

## Verdict and candidate

**Integration PASS; NO-GO for Chrome Web Store submission pending the existing external release gates. Readiness: 90/100.** Candidate **1.6.4** is ready for final owner acceptance and contains the intended Blizzard features plus the validated 1.6.3 implementation. No confirmed P0/P1 runtime defect remains. Muse's privacy publication, current store listing/dashboard declarations and owner stable-Chrome toolbar/audio acceptance still need completion/verification. Nothing was pushed, deployed, uploaded or submitted.

This was a targeted integration and regression pass. The prior comprehensive audit was not repeated. [FINAL-RELEASE-AUDIT.md](FINAL-RELEASE-AUDIT.md) identifies this new candidate while preserving the historical 1.6.3 findings and evidence.

- Packaged-source commit: **4a0aa5f57ce49c965c7b5f11a3f2b6b3b9ed2cd3**.
- Final report/integration HEAD: the local Git commit containing this report; subsequent test/documentation commits do not change package bytes.
- ZIP: `/Users/mojo/repos/Extensions/santa-walker/dist/santa-pop-in-1.6.4.zip`.
- Files: **49**. Size: **757,255 bytes**.
- SHA-256: `344dc9795f4af73872e4da91f29382f5273a0663c64f3cc9fe99376117658c51`.

## Baseline, Git strategy and original commits

The initial checkout was clean local main at `d6ed63fcbf7f61234f18f522dca777105dab81b3`, manifest/package 1.6.3. Its packaged source was `8f8d69a0d0df4bf87ee80971d16e34972dccd9e1`. Git common directory and the sole registered worktree belonged to the canonical repository. Remote references were fetched. The existing audit branch was preserved, and tag `codex-validated-v1.6.3` now retains that exact report checkpoint.

The previous ZIP is unchanged: `dist/santa-pop-in-1.6.3.zip`, 752,228 bytes, SHA-256 `049984ef9600742add60a8b2f1eb2d2c3487cf755b75cf3198b00a7d91120bf8`. Prior logs, package validation, performance JSON and screenshots were copied to `dist/audit-v1.6.3/` before new acceptance runs. Source/report history remains available through `codex/final-release-20261206` and the checkpoint tag.

Created normal branch `codex/blizzard-integration`; no worktree or development clone was created. Used a reviewed two-parent merge of `origin/feat/blizzard` into the newer main, rather than replacing files with older branch snapshots. The merge records these three original commits as ancestry:

| Commit | Intended change |
|---|---|
| `c7f69fdc9722ce378ee1dcb79d757c860820e13f` | Staggered companion clouds at Blizzard intensity, plate-star/clump flakes, global fair flake capacity. |
| `2d58ee002b176bbd0631cfa924fcc3bcb96eb7d8` | Rare silent pine gust, powder and sway, frequency-based timing and internal preview action. |
| `943697570e8de8e5f42f95926e470d7ab0ac5094` | Darker/bluer storm shading, lighter companion tones and staggered heights. |

The only textual conflict was both branches appending tests in `test/regressions.test.js`. Both sets were retained. Runtime files merged automatically, then their complete diffs were reviewed. Final local main was safely fast-forwarded to the validated integration branch; both branches are retained. Original Blizzard, previous audit, backup branches and production tag `v1.5.0` were preserved. No stashes or unrelated edits were present; no unique history was deleted and no force-push occurred.

## Integrated behavior

- The main cloud begins with light snowfall. A burst of four clicks, or two bursts of two, reaches storm level four and summons companions. Intensity rises to level seven; main-cloud rate ranges up to 140 flakes/second.
- At activation, viewports at least 640 CSS pixels wide allow two companions; 420–639 allow one; smaller viewports allow none. Companions emerge over 3.6 seconds, the second starting 3.2 seconds after the first. They sit at 76% scale on opposite sides, with vertical offsets and a click-through surface.
- Companion snowfall ramps in as each emerges, up to 60% of the main cloud's rate. Maximum requested aggregate rate is 308/second. The **global 700-flake cap** remains shared across all clouds; round-robin spawn order prevents one emitter permanently monopolizing capacity. This bounds particles, not all rendering/DOM cost.
- Five locally rendered flake shapes replace the three-shape-only selection: three crystals, a broad plate star and a soft clump. Light snow still favors crystals; Blizzard conditions increase the plate/clump share. Sprites are cached in five 64×64 canvases, with no new image/network assets.
- Every higher storm level darkens and shifts the bank's shading. The two companions retain distinct lighter tones and different heights. A single click on the moving main cloud recalls/dissolves the entire bank; pending companion creation is cancelled and emitters stop together.
- With optional corner pines enabled, rare silent gusts gently sway the near and far trees and lift loose powder. Natural gusts follow the existing frequency slider at roughly three appearance intervals, never less than four minutes apart. The independent Advent tree, gifts and ornament positions are unchanged.
- Wind powder is transient, capped at 420 pending puffs on insertion, with stagger and 2.4–3.6-second lifetimes. It uses existing snow rendering and respects active-site, focus, visibility, fullscreen and reduced-motion gates.
- The branch's unexposed gust-preview message handler was omitted: no popup control used it, and the production package must not gain a test-only trigger or direction override. Natural gust behavior is complete. Tests exercise the same production scheduler callback through isolated-world tooling; no debug controls, date overrides, diagnostics exports or permissions were added.

## Integration corrections and preservation

| Finding | Correction / verification |
|---|---|
| Gust powder delays and detached tree animations were not owned by scene cleanup. | Track pending bursts and sway animations; cancel both on Decor.clear. Old detached pines cannot spray into a later scene. |
| Repeated gust activation could stack animation tracks on the same trees. | An in-progress gust rejects repeated activation until its owned work completes or is cleared. |
| A frequency change retained a previously calculated gust due date. | Recalculate when frequency changes, while preserving the wait through ordinary focus/tab transitions. |
| Delayed second companion lacked direct abort/reduced-motion checks. | Creation checks abort, dismissal, connection and reduced-motion state at execution time; abort removes the frame listener and pending timer. |
| Turning on reduced motion during a gust/companion emergence could leave new scheduled motion. | Cancel pending gust bursts and sway tracks; recall existing companions and cancel the stagger timer. Existing user-started main snow behavior remains consistent with 1.6.3. |
| A dead cloud-tone variable remained after the branch's shading revision. | Removed unused assignment; preserved the original tone function and visual parameters. |

Byte comparisons against 1.6.3 confirmed **unchanged** background worker, shared settings/validation, Advent module, card/elf module and hover tracking, effects/cane cancellation, stage CSS, popup navigation/settings/markup/styles and numeral font. The complete review/Jingle sign functions and blower implementation are byte-identical. The manifest is unchanged except version. Thus the one-time review lifecycle, duplicate-click guards, original-tab preservation, z-index 44 dismissal controls, local progress, magic sign/star, elf tricks, global controls and visibility protections were not replaced by pre-Advent branch code. The full browser suite independently exercised them again.

## Automated and Chrome validation

- `npm run lint`: all JavaScript syntax checks pass.
- `npm test`: **47 passed; zero failed/skipped**. This includes all prior 43, both original Blizzard tests, and two added behavioral tests for shared particle capacity/fair emission/settling and gust scheduling/cancellation.
- `npm run test:browser`: **29 passed; zero failed/skipped**, about three minutes. This includes all prior 24 results plus five targeted Blizzard cases. Counts include parent results, not individual assertions.
- Actual browser: **headed Chrome for Testing 156.0.8078.47**, isolated temporary profiles. The actual extracted final ZIP was loaded; the owner's regular profile was not changed. The known branded stable Chrome automation restriction was not reinvestigated.
- Upgrade used the previously downloaded, verified Google-hosted **1.5.6 production runtime**, then the final candidate ZIP at the same unpacked path/profile. Settings, candy counter and completed review state survived upgrade and full browser restart.
- No unexpected `pageerror` events were reported. Example.com, Wikipedia, the existing strict-CSP/Trusted-Types fixture, editable/modal/nested-scroll/zoom fixtures, all elf tricks and original review-link tests still pass.

### Blizzard-specific acceptance

| Check | Observed packaged-extension result |
|---|---|
| Normal snow and progression | One initial emitter; double-click flurry has no companion; a second double burst creates the first companion, then the second after its stagger. |
| New shapes | Five distinct actual Canvas PNG renderings, each with painted pixels; all five kinds present in sampled storm particles. |
| Shading and positioning | Main darker than first companion, first darker than second; distinct heights, all tested companions within the viewport and pointer-events none. |
| Accumulation and dismissal | Real ground and card accumulation; one physical coordinate click on the moving cloud dismisses all companions; elves then sweep card snow. |
| Pine gust | Actual tree transform changes, loose powder particles present, silent/click-through rendering; screenshot captured. |
| Responsive / zoom | One companion at 500px, none at 360px; 125%/100% Chrome zoom and no page horizontal overflow. Main cloud positions are bounded using current viewport dimensions. |
| Reduced motion | No companions or gust under reduce; pending optional motion is guarded/cancelled. |
| Disable, pause, snooze, fullscreen, hidden | Storm and gust work leaves no stage/companion overlay after cancellation; disabled case waits beyond the second-companion delay to detect late resurrection. |
| Navigation and reload | Navigation removes storm work. Existing extension-reload test now starts a storm/gust before reload; invalidated content cleans up and the new page has one stage. |
| Advent / review / Jingle | Ornament state survives storm unchanged; Advent tree and presents remain functional. Handoff to either sign cancels companions and leaves No thanks unobstructed by Advent or gust effects. |
| Repeated storms | 24 actual storm starts and clears; sampled Snow state after each batch has zero flakes, puffs and emitters, and no snow rAF. Full-run DOM/listener counts plateau at **65 nodes / 27 listeners** over all three batches in the established fixture. |

Snapshots use temporary CDP debugger breakpoints to read private Snow closure state. No counters/testing API was shipped. Two early targeted-run failures were harness issues: a continuously moving cloud cannot pass Playwright's stationary-element click wait, and background visibility tests must disable Playwright focus emulation. They were corrected using a physical coordinate click and the existing focus-test approach. No product assertion was weakened. The final complete run had no skips.

Evidence is under `dist/blizzard-audit/`: `browser-release.log`, `unit-tests.log`, `storm-cleanup.json`, `blizzard-advent.png`, `pine-gust.png`, five `snowflake-*.png` images and retained regression screenshots. Actual screenshots were visually inspected.

## Performance comparison against 1.6.3

Used the preserved 1.6.3 ZIP and the actual extracted 1.6.4 ZIP, in separate temporary profiles with the same Chrome build, 1280×800 viewport and controlled local fixture. Sounds, Advent and decorations are disabled for shared normal/storm phases. Idle is sampled over 1.5 seconds; normal and fully emerged level-seven storms use two-second rAF/TaskDuration windows. Storm warm-up allows the 3.2-second stagger and 3.6-second emergence. A candidate-only pine-gust phase measures the additional decoration effect. Fifteen repeated maximum-level storm starts/clears per version provide three cleanup batches.

| Measurement | Validated 1.6.3 | Integrated 1.6.4 |
|---|---:|---:|
| Idle main-thread task time / 1.5s | 9.655 ms | 6.541 ms |
| Normal snow task time / 2s | 158.467 ms | 152.456 ms |
| Full storm task time / 2s | 310.971 ms | 264.215 ms |
| Storm rAF median / p95 | 13.4 / 13.7 ms | 13.3 / 13.6 ms |
| Storm frames / intervals over 50 ms | 151 / 0 | 151 / 0 |
| Storm flakes / emitters / companions | 700 / 1 / 0 | 700 / 3 / 2 |
| Idle JS heap | 1,008,448 bytes | 1,369,504 bytes |
| Storm JS heap | 1,526,364 bytes | 1,930,236 bytes |
| Active storm DOM nodes / listeners | 52 / 28 | 114 / 30 |
| DOM nodes after 5 / 10 / 15 clears | 16 / 16 / 16 | 18 / 18 / 18 |
| Listeners after 5 / 10 / 15 clears | 24 / 24 / 24 | 25 / 25 / 25 |
| Settled heap after repeat cycles | 1,438,000 bytes | 1,818,828 bytes |
| Task time after cleanup / 1.5s | 4.305 ms | 4.703 ms |
| Pine gust task time / 2s | Feature absent | 142.505 ms |
| Gust puffs / emitters | Feature absent | 64 / 0 |

Both versions finish with zero particles/emitters, no snow rAF and no active stage/act/canes/blower/pile. The candidate retains two additional cached sprite canvases and one page-lifetime reduced-motion listener; those fixed differences do not grow per storm. Candidate heap is higher and was not hidden; module/JIT/cache warm-up contributes, and the final settling sample does not demonstrate a leak. Single-run timing differences do not establish a speed improvement. The initial benchmark was corrected to avoid holding a test animation reference and to center repeated storms so they represent visible user interactions. The published table uses the corrected measurements.

The rendering measurements preceded removal of the unused preview-message handler; all measured Snow, cloud and gust implementation bytes are unchanged, and the final ZIP received a complete regression rerun afterward.

Raw data/method: `dist/blizzard-audit/performance-comparison.json`, `performance-comparison.cjs` and `performance-run.log`. Counter reads happen outside the cadence/task-time window. Temporary debugger inspection can influence JIT state in both versions; numbers are representative bounded checks, not a statistical performance certification. Main-thread task time is not whole-process CPU, heap is not GPU/native decoder memory, and rAF cadence is not a compositor guarantee. No multi-hour endurance test was repeated.

Active Blizzard work may cost more because it has up to three positioned clouds, richer sprites and additional emitter bookkeeping. Acceptance requires bounded counts and cleanup, not identical active CPU. The repeated-cycle tests and post-cleanup measurements show no persistent storm resource growth. The global flake cap and finite puff lifetimes remain intact.

## Privacy and store implications

Verified from the integration diff: **no new storage keys, stored settings/counters, Chrome permissions, host access, remote URLs, network requests, developer servers, analytics or collection**. The only frequency input is the existing preference; all new cloud/gust/particle state is transient content-script memory. The new geometry reads concern extension-owned pine elements. Existing page-card access is unchanged. No additional privacy wording is required for Muse's amendment package, and `PRIVACY-PUBLICATION.md` was left unchanged.

No external website repository or deployment was modified. The old browser suite's read-only rendered-policy smoke still showed the earlier primary policy at its capture time, so this report does **not** declare Muse's publication completed. Confirm publication through Muse's separate assignment before store submission; do not duplicate or overwrite that work.

[STORE-SUBMISSION.md](STORE-SUBMISSION.md) now targets 1.6.4 and includes companion clouds, the five flake shapes, blue-grey shading, main-cloud dismissal and rare pine gusts in its long description and What's New. Permissions justifications remain valid. Owner should select an accurate new Blizzard screenshot alongside Advent and existing Santa/elf imagery. No Chrome Web Store dashboard fields were changed.

## Other branches briefly reconciled

| Category | Branches / finding |
|---|---|
| Integrated features | Blizzard's three commits are now ancestors through the reviewed merge. Advent, Advent finish, pile stability, tonight, store SEO, v1.5.x fixes, holiday upgrade and content split are already integrated history. |
| Applied bug-fix port | `origin/fix/review-hardening-port` at `70c1244` is patch-equivalent to the prior audit's `57b5154`; `git cherry` marks it applied. No additional stranded correction was found there. |
| Obsolete reviewed implementation | `anti/final-release-audit` / its remote retain historical v1.5.7 fixes, version and report. Their runtime corrections are already carried forward and strengthened in 1.6.3. Preserve their unique historical commits. |
| Backup-only history | `origin/sync/macbook-backup`, `57ebbbb`, changes an obsolete pre-module content.js's fixed walk/peek waits by 10× and includes Finder metadata. Current settings-based scheduling supersedes that implementation. It is not an additional pending feature. |
| Recovery / audit branches | Original Blizzard branch, previous audit branch, new integration branch, v1.6.3 checkpoint and production recovery tag remain intact. |

No unrelated feature branch was integrated and no branch was deleted. Within fetched references, no additional pending unique feature beyond the now-integrated Blizzard work was found. This was a brief history/diff reconciliation, not another comprehensive historical audit.

## Package and repository verification

`npm run zip` uses the existing sorted runtime allowlist and fixed file modes/timestamps. Manifest and package are synchronized to 1.6.4; no lockfile exists. The ZIP contains the root MV3 manifest, worker, ten ordered scripts including Advent, popup assets, artwork, seven sounds/credits and the corrected numeral font/OFL. All manifest/HTML/CSS references resolve. No new asset or runtime dependency was required.

Validated ZIP CRCs, deterministic rebuild checksum, duplicate/path rejection and byte equality to the committed packaged source. There are no tests, developer tools, debug exports, date overrides, secrets, documentation, node_modules, admin files or source-folder wrapper in the 49-file package. The unexposed branch preview-message handler and its test-only direction override are absent; natural gust scheduling remains.

Final tracked working tree is clean on local main, which matches the preserved integration branch. Ignored release/evidence folders and pre-existing `.DS_Store` files remain intentional. The remote was not pushed and remains behind local work. The original 1.6.3 ZIP/checkpoint and `v1.5.0` tag were verified preserved.

## Remaining gates and owner acceptance

1. Confirm Muse's primary/legacy privacy publication and rendered URLs; Blizzard requires no extra privacy amendment. Existing disclosure gates are not waived by passing tests.
2. In an isolated branded stable Chrome profile, Load unpacked the extracted final ZIP. Use the real toolbar popup to check hostname pause/resume, snooze and restricted-page feedback; listen to optional sounds. The existing automation limitation remains.
3. With corner Trees and Advent enabled, try normal snow, four rapid main-cloud clicks, increasing intensity, one-click dismissal and an occasional pine gust. Resize/zoom, navigate, switch tabs/windows and enter fullscreen. Confirm the independent Advent tree, ornament dragging, gifts and magic sign/star retain their expected appearance and state.
4. Check review/Jingle dismissal alongside the scene. Both review entry points must still open one foreground official review tab and preserve the original form/scroll/application state. Automated evidence passes; owner visual/ergonomic approval remains appropriate.
5. Review the updated listing, screenshots, dashboard/privacy declarations and ZIP checksum. Separately authorize any push, upload, submission or publication. None was performed here.

Readiness scoring uses the previous audit's release categories: engineering 24/25, automated/actual-browser functional coverage 25/25, privacy/publication readiness 17/25, packaging/performance/recoverability 24/25 = **90/100**. Increased validation does not clear the outstanding external disclosure/manual gates. The integration itself is complete and validated; the submission verdict remains **NO-GO until those gates are verified**.
