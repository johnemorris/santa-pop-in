# SANTA-20261203-ANTI-03 — Final Production Readiness, Review Solicitation, Privacy and Chrome Web Store Compliance Audit

**Audit Date:** December 3, 2026  
**Audited Candidate:** v1.5.7 (started from v1.5.6 `1f26e1d6104973fcff58eb3a950e720bcc94e612`)  
**Live Chrome Web Store Production:** v1.5.0 (`v1.5.0` tag at `f3c6c3a`)  
**Readiness Score:** **92 / 100**  
**Final Verdict:** **CONDITIONAL GO** — Engineering, MV3 compliance, automated tests (`20/20`), and live Chrome acceptance tests (`15/15`) all pass on `dist/santa-pop-in-1.5.7.zip`. Release to Chrome Web Store is conditioned on (1) updating the public privacy policies to note `chrome.storage.local` (`santaReview`) and the Chrome Web Store review link, and (2) updating the Chrome Web Store Developer Dashboard listing/privacy fields.

---

## 1. Executive Summary
Santa Pop-In evolved from production **v1.5.0** (`f3c6c3a`) through **v1.5.6** (`1f26e1d`) with corner depth/hover improvements, card snow and elf trick refinements, Chrome Web Store SEO metadata, and a one-time review solicitation. During this audit, two P1/P2 defects were discovered and fixed (duplicate review tab on repeated clicks in `actReview()`, and `claimReview()` accepting malformed `santaReview` objects with non-numeric `after`), bumping the verified release candidate to **v1.5.7**.

---

## 2. Production and Candidate Versions
- **Production (Chrome Web Store):** `1.5.0` (`gakhblepkjfbehjcmddijolcmhhjdaoh`, preserved at tag `v1.5.0` `f3c6c3a`).
- **Audit Starting Baseline:** `1.5.6` (`1f26e1d6104973fcff58eb3a950e720bcc94e612`).
- **Final Release Candidate:** `1.5.7` (consistent in `manifest.json` and `package.json`).

---

## 3. Consolidated Changelog (v1.5.0 → v1.5.7)
- **New Functionality:**
  - **v1.5.6:** One-time animated review sign (`actReview()`) 5 days after install or 2 days after update; permanent `"Like Santa? Leave a review ⭐"` footer link in `popup.html`; `Ledges` side-by-side card joining (`runOf()`, `joined()`).
  - **v1.5.2–1.5.5:** Multi-elf card sweeping (up to 3 distinct elves: boy, girl, red-suit) and corner/slope-limited card snow.
- **Animation Improvements:**
  - **v1.5.1:** Far corner pines and snow drifts fade with the front tree on hover; swept snow powder lingers `2.6–3.6s` (420 particle cap).
  - **v1.5.6:** `elfTrick()` sets the broom down and performs `cartwheel`, `flip`, or `hop` above the card edge; slower, smoother elf sweep pace.
- **Bug Fixes:**
  - **v1.5.3–1.5.5:** Bare card corners (`CORNER_MIN = 14px`, `CORNER_MAX = 40px`), no thin outline on bare cards, snow stops `25px` under the cloud, `steadyRect()`/`xform()` keeps card snow stable during CSS hover scale/lift.
  - **v1.5.6:** Single-clicking the snow cloud dismisses it even after a storm (`n === 1`).
  - **v1.5.7 (Audit Fixes):** Prevented duplicate review tabs on rapid/repeated clicks in `actReview()`; hardened `claimReview()` against malformed `santaReview` objects (`typeof r.after !== "number" || !Number.isFinite(r.after)`).
- **Privacy & Storage:** Added profile-local `santaReview` (`{ after, done, shownAt }`) in `chrome.storage.local`.
- **Chrome Web Store Listing & SEO:** Updated `name` to `"Santa Pop-In: Christmas Santa Animation"` and `description` in `manifest.json`.
- **Testing:** Expanded `test/regressions.test.js` (20/20 unit tests) and `test/browser.test.js` (15/15 live Chrome tests).

---

## 4. Repository and Git Status
- **Repository:** `https://github.com/johnemorris/santa-pop-in.git` (`/Users/mojo/repos/Extensions/santa-walker`)
- **Audit Branch:** `anti/final-release-audit` merged locally into `main`.
- **Production Recovery Tag:** `v1.5.0` at `f3c6c3a` preserved.
- **Remote Branches:** Untouched (`origin/main`, `origin/feat/store-seo`, `origin/fix/1.5.1`, `origin/feat/1.5.0`, `origin/holiday-upgrade`, `origin/refactor/split-content`, `origin/sync/macbook-backup`).

---

## 5. Findings Classified P0–P3
| Severity | Finding | Status |
|---|---|---|
| **P0** | None found | — |
| **P1** | `actReview()` allowed repeated clicks on `Leave a review` during the 1.8s exit sequence, opening duplicate Chrome Web Store tabs | **Fixed in v1.5.7** (`if (answered) return;`, `disabled = true`, `pointerEvents = "none"`) |
| **P1** | Published privacy policies (`jem6.com/extensions/santa-pop-in#privacy` and `johnemorris.github.io/santa-pop-in-privacy/`) predate `chrome.storage.local` (`santaReview`) and the CWS review link | **Open external gate** (amendment text provided in Section 10; not published per assignment rules) |
| **P2** | `claimReview()` evaluated `now < undefined` as `false` for malformed `{}` `santaReview` objects | **Fixed in v1.5.7** (numeric finite `r.after` check) |
| **P2** | `test/browser.test.js` failed on non-rigged `SLEIGH_POSES` (`v1.5.0+`) and lacked live tests for `actReview`, `#reviewLink`, and side-by-side `Ledges` | **Fixed in v1.5.7** |
| **P3** | Fail-closed `claimReview()` marks `done: true` before `actReview()` starts; focus/fullscreen loss skips the ask rather than retrying | **Accepted** (prevents duplicate/intrusive prompts) |

---

## 6. Review Solicitation Policy Assessment
Sources consulted on December 3, 2026:
- Chrome Web Store Developer Program Policies — Spam and Abuse / Ratings, Reviews, and Installs (`https://developer.chrome.com/docs/webstore/program-policies/policies`)
- Chrome Web Store User Data Policy (`https://developer.chrome.com/docs/webstore/program-policies/user-data-faq`)

Assessment:
- **Ratings manipulation / gating:** Compliant. The extension does not incentivize, gate, or require a 5-star or positive review (`No thanks` and auto-dismissal work identically, and Santa continues normally). Decorative `★ ★ ★ ★ ★` text on the SVG sign does not gate behavior, though it is worth noting as a mild visual nudge.
- **Intrusiveness & spam:** Compliant. Appears at most once per installation/update (5 days after install / 2 days after update), only in the focused window, auto-dismisses after 25s, does not trap focus, and clearly belongs to Santa Pop-In.
- **User-initiated navigation:** Compliant. `SANTA_REVIEW_URL` (`https://chromewebstore.google.com/detail/santa-pop-in/gakhblepkjfbehjcmddijolcmhhjdaoh/reviews`) opens in a new foreground tab with `noopener` only upon explicit click; the original tab is never navigated or closed.

---

## 7. Review Lifecycle and Interaction Results
- **Fresh install / update:** `onInstalled` sets `santaReview` once (5 days on `install`, 2 days on `update`); subsequent updates do not reset an existing `santaReview`.
- **Fail-closed claiming:** `claimReview(now)` runs serialized in `appearanceQueue`; concurrent `santa-may-show` requests award `review: true` at most once. If focus/fullscreen interrupts before `actReview()`, `done: true` remains set (fail-closed, accepted).
- **Navigation & tab preservation:** Verified in live Chrome (`test/browser.test.js`): double-clicking `Leave a review` opens **1** tab, `#reviewLink` in `popup.html` opens **1** tab, and the host tab's URL and form input remain intact.

---

## 8. Complete Privacy and Storage Assessment
| Key | Storage | Type | Purpose | Synced? | External TX? |
|---|---|---|---|---|---|
| `santaEnabled`, `santaFreq`, `santaSize`, `santaSound`, `santaActs`, `santaDecor` | `storage.sync` | Boolean / Number / Object | User preferences | Chrome Sync (user profile) | Never to developer |
| `santaPausedSites` | `storage.sync` | `string[]` | Hostnames paused via popup | Chrome Sync | Never to developer |
| `santaSnoozeUntil` | `storage.sync` | Number (ms) | 1-hour snooze expiry | Chrome Sync | Never to developer |
| `santaCanesCaught` | `storage.sync` | Number | Popped candy cane counter | Chrome Sync | Never to developer |
| `santaReview` | `storage.local` | `{ after, done, shownAt }` | One-time review prompt timing/state | **No (profile-local)** | Never to developer |
| `santaLastShown` | `storage.session` | Number (ms) | Cross-window spacing | **No (session-only)** | Never to developer |

- **Permissions:** `storage`, `activeTab` (hostname for "Pause site" on popup click), `alarms` (1-hour snooze badge restore), `<all_urls>` content script (animations on ordinary pages). No remote code, analytics, or tracking.

---

## 9. Published Privacy Policy Verification
- `https://jem6.com/extensions/santa-pop-in#privacy`: HTTP 200 live, `#privacy` anchor present, accurately describes `storage.sync`, `storage.session`, `storage`/`activeTab`/`alarms`/`<all_urls>`, Ko-fi/JEM6 links, and contact info.
- `https://johnemorris.github.io/santa-pop-in-privacy/`: HTTP 200 live, links to `jem6.com/extensions/santa-pop-in#privacy`.
- **Gap:** Neither page yet mentions `chrome.storage.local` (`santaReview` one-time review prompt state) or the Chrome Web Store review link under external links.

---

## 10. Required Privacy Policy Amendments (For Separate Approval)
Add one bullet to the storage list and update the external-links sentence on both `jem6-studio/src/pages/SantaPopInPage.tsx` and `johnemorris/santa-pop-in-privacy/index.md`:
- **Storage bullet:** `One-time review prompt state (Chrome local storage): stores whether and when the one-time review sign has been shown in this browser profile so it is never repeated.`
- **External links sentence:** `External links in the popup or one-time review sign (the optional Ko-fi tip jar, the Chrome Web Store review page, and the jem6 homepage link) open in a new tab only when you click them.`

---

## 11. Chrome Web Store Dashboard Changes Required
- Update **Version** to `1.5.7` (upload `dist/santa-pop-in-1.5.7.zip`).
- Verify **Name** (`Santa Pop-In: Christmas Santa Animation`) and **Description** match `manifest.json`.
- Update **What's New** release notes and screenshots if showcasing elf tricks / card snow / review sign.
- Confirm **Privacy Practices** declares no data collection/transmission, links to `https://jem6.com/extensions/santa-pop-in#privacy`, and lists `storage`, `activeTab`, `alarms`, and `<all_urls>` justifications.

---

## 12. Automated Test Results
- `npm run lint`: **Passed** (`settings.js`, `content/*.js`, `background.js`, `popup.js`, `scripts/*.js`, `test/*.js`).
- `npm test`: **20/20 passed** (`test/extension.test.js` + `test/regressions.test.js`), including new behavioral tests for `claimReview()` (install/update/concurrent/malformed) and `actReview()` (duplicate-click guard).

---

## 13. Live Browser Acceptance Results
Executed `test/browser.test.js` in **headed Chrome 158.0.8127.18** against an extracted copy of `dist/santa-pop-in-1.5.7.zip`:
- **15/15 subtests passed** (`0` failed):
  - All 8 summon acts, image decoding, rig animations, and click-dance speech bubbles.
  - Candy cane pops + persistent counter; single/multi-click cloud and post-storm dismissal.
  - All 4 light palettes × 3 modes, far pine + drift hover fading, host clicks/input.
  - Snow pile hover fading and blower-disabled melting.
  - Real `popup.html` settings, `aria-pressed` size buttons, `.ogg` sound decoding, disable cleanup.
  - Per-site pause, snooze expiry, `ZZZ` → `ON` alarm transition.
  - Fullscreen, hidden tab, and background-window focus gating.
  - 600-card dynamic page, scroll, navigation, strict CSP + Trusted Types.
  - 60 rapid enable/disable cycles cleanup.
  - **Review sign & popup `#reviewLink`:** 1 tab opened on double-click, host tab/input preserved, `done: true`, no repeat prompt.
  - **Side-by-side cards (`Ledges`):** 1 elf sweeps joined surface.
  - Extension reload (`chrome.runtime.reload()`) + v1.4.0 → v1.5.7 upgrade preservation.

---

## 14. Performance and Stability Findings
- **60 rapid lifecycle cycles:** Heap after forced GC moved from `2,522,736` to `2,584,060` bytes (+61 KB); 1-second idle task duration `~20.3 ms`; zero leaked actors, canes, stages, or snow piles.
- **420-particle snow cap & `2.6–3.6s` powder lifetime:** Bounded array with `dt` clamping (`Math.min(0.05, ...)`), `requestAnimationFrame` stops (`raf = null`) when idle.

---

## 15. Release Package Details
- **Path:** `dist/santa-pop-in-1.5.7.zip`
- **Version:** `1.5.7`
- **File Count:** `46` files
- **Size:** `689,292` bytes
- **SHA-256:** `a047b117531b997481d51d0a6f13912cb9ab5b7811f55baef2eccc668a25b5d4`
- **Contents:** MV3 manifest, `background.js`, `settings.js`, `content/*.js`, `popup.*`, `styles.css`, icons (16/48/128), 20 `.webp`/`.svg` images, 7 `.ogg` sounds + `CREDITS.md`. No dev/test/admin/preview files.

---

## 16. Corrections Implemented
1. **`content/acts.js`:** Added `if (answered) return;`, `yes.disabled = no.disabled = true`, and `btns.style.pointerEvents = "none"` in `actReview()` to prevent duplicate review tabs on rapid clicks.
2. **`background.js`:** Hardened `claimReview()` with `typeof r.after !== "number" || !Number.isFinite(r.after)` so malformed `santaReview` objects fail closed.
3. **`manifest.json` & `package.json`:** Incremented version `1.5.6` → `1.5.7`.
4. **`test/regressions.test.js` & `test/browser.test.js`:** Fixed `sleigh` multi-pose rig check and added unit + live Chrome tests for `claimReview`, `actReview`, `#reviewLink`, cloud post-storm dismissal, far pine/drift hover, and side-by-side `Ledges`.

---

## 17. Remaining Risks and Limitations
- **External privacy policy text:** Needs the small `santaReview` / review-link amendment on `jem6.com` and `johnemorris.github.io/santa-pop-in-privacy/` before store submission.
- **Physical toolbar click & audio listening:** Programmatic `popup.html` testing does not grant `activeTab` from a physical toolbar icon click; audible volume levels should be spot-checked on speakers.

---

## 18. Owner Manual Acceptance Checklist
1. Approve and deploy the 2-line privacy policy amendment to `jem6.com/extensions/santa-pop-in#privacy` and `santa-pop-in-privacy`.
2. Load `dist/santa-pop-in-1.5.7.zip` unpacked in Chrome, click the physical toolbar icon to verify "Pause site", and listen to "Soft sounds".
3. Upload `dist/santa-pop-in-1.5.7.zip` to the Chrome Web Store Developer Dashboard and update listing metadata.

---

## 19. Final Release Recommendation
**CONDITIONAL GO (92 / 100)** — All code, MV3, security, automated (`20/20`), and live Chrome (`15/15`) checks pass on `dist/santa-pop-in-1.5.7.zip`. Publish the privacy policy amendment and complete the 2-minute physical toolbar/audio spot-check before submitting to the Chrome Web Store.
