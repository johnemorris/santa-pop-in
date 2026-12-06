# Santa Pop-In privacy amendments — publication required before submission

Prepared December 6, 2026 for candidate 1.6.3. **Not published by this audit.**

Live verification: both public URLs returned HTTP 200. The primary React-rendered `#privacy` section already discloses review reminder state; it omits Advent, the install marker and Jingle Jinx. The legacy page points to the primary policy but still contains a contradictory older full policy. Both policies also suggest an ordinary Chrome extension-settings storage-clear control that users may not have.

## Primary page: replace the complete Privacy section with this text

### Privacy

Santa Pop-In has no accounts, developer servers, analytics or tracking. Its features run in your browser. The developer does not collect, receive, sell or transfer your browsing activity, page content or personal data.

Chrome stores the following extension data in your browser profile:

- **Preferences — Chrome sync storage:** whether Santa is enabled, appearance frequency, character size, sound preferences, enabled acts and decoration choices.
- **Paused website hostnames — Chrome sync storage:** only the hostnames of sites where you select Pause site.
- **Snooze and candy canes — Chrome sync storage:** the time a snooze ends and your count of popped candy canes.
- **Active-tab scheduling and pending delivery — Chrome session storage:** temporary appearance timing and frequency, a numeric active-tab identifier, and a short-lived Advent delivery reservation (day, season, tab identifier, token and expiry). These coordinate activity between tabs and prevent an interrupted delivery from being recorded as complete. They stay within the browser session and are cleared when it ends or the extension is reloaded, updated or disabled.
- **One-time review reminder — Chrome local storage:** the eligibility date, whether the reminder has been claimed, and its claim time. Eligibility starts five days after a fresh installation, or two days after an update for an existing installation without this state. Later updates do not restart an existing reminder. A claimed reminder is not repeated, even if it was interrupted before display.
- **One-time Jingle Jinx introduction — Chrome local storage:** its eligibility date, whether the introduction has been claimed, and its claim time. It becomes eligible three days after installation or an update that first introduces this state. It may appear once during December and is not reset by subsequent updates.
- **Advent calendar — Chrome local storage:** the current season, delivered and opened presents, ornament placements, the positions of waiting gifts, the one-time magic-sign claim and the Christmas greeting state. This lets the tree and presents continue across tabs and browser restarts. The extension discards the previous season when it next performs its seasonal cleanup or replaces that season's state. Turning Advent off hides it while preserving this data.
- **Installation marker — Chrome local storage:** a timestamp for a new installation, or a marker indicating that an older installation predates this feature.

Chrome sync storage can synchronize through your signed-in Chrome profile when Chrome Sync is enabled. That synchronization is managed by Chrome; it is not collection by jem6. Local and session state is not synchronized by Santa Pop-In. The developer has no remote access to these storage areas.

### Permissions and website access

**storage** saves the preferences and state described above. **activeTab** lets the popup read the active page's URL when you invoke the toolbar action, solely to identify the hostname for Pause site. **alarms** restores the toolbar badge when a snooze ends.

Website access allows Santa, snow and decorations to appear on ordinary pages without requiring a toolbar click on every page. For card snow, the extension inspects visible element positions and visual styles. It reads the current hostname to apply your pause preference. It does not read form values for its features, collect page text, or send page content to the developer. Chrome restricts access to browser settings, the Chrome Web Store and other protected pages. There is no automatic banking, health or other sensitive-site exclusion list; you can pause any accessible site in the popup or restrict site access in Chrome.

### External links and user control

The popup contains optional links to the Santa Pop-In Chrome Web Store reviews page, the Ko-fi tip jar and the jem6 product page. The one-time review sign opens the same official review page only when you choose Leave a review. No thanks, Escape while a sign control is focused, and its automatic timeout dismiss the sign without opening a page. There is no reward or feature unlock for leaving a review.

Santa may also show a one-time introduction to Jingle Jinx, another jem6 extension, during December. Meet Jingle Jinx opens its official Chrome Web Store page only when you choose it. No thanks or the timeout dismisses it without opening a page. These optional links open a new tab and do not replace the page you were browsing. The destination websites operate under their own privacy policies; Santa Pop-In does not send your extension settings, counters or page contents to them.

You can disable Santa, pause a site, wake him from a snooze, or hide Advent using the popup. Unpausing a site removes it from the paused-site list. Disabling a feature hides it but normally retains its preferences and progress. Clearing ordinary browsing history does not clear extension storage. To remove Santa Pop-In and its extension storage from this Chrome installation, uninstall it through Chrome's Manage extensions page. Chrome Sync and other signed-in devices are managed separately through your Chrome account settings. Clearing extension state or reinstalling can make one-time reminders eligible again.

Santa Pop-In uses the data above only to provide its disclosed festive features and follows the Chrome Web Store User Data Policy, including its Limited Use requirements. It does not use this data for personalized advertising or profiling.

Questions? Contact the developer through [jem6's contact desk](https://jem6.com/#contact) or email johnniestang@gmail.com.

## Legacy page: complete replacement

# Privacy Policy — Santa Pop-In

The current Santa Pop-In privacy policy, including browser storage, website access, Advent calendar progress, optional review and Jingle Jinx links, and data removal instructions, is maintained at:

[Santa Pop-In privacy policy](https://jem6.com/extensions/santa-pop-in#privacy)

Santa Pop-In has no developer analytics or tracking. Chrome manages extension preferences and progress in your browser profile, with Chrome-managed synchronization for sync preferences when enabled. Please use the current policy above for the full explanation.

Contact: [jem6 contact desk](https://jem6.com/#contact), or johnniestang@gmail.com.

## Repository and deployment handoff

The earlier ANTI-03 report identifies `jem6-studio/src/pages/SantaPopInPage.tsx` and `johnemorris/santa-pop-in-privacy/index.md` as the publication sources. The live bundle confirms a React Santa Pop-In page; this audit did not open or modify either external repository or verify its current checkout/deploy pipeline. Confirm those paths in their own repositories before editing.

After separate owner authorization, update the primary section in the website repository, run that repository's build/preview checks, deploy through its established production workflow, update the legacy page via its existing GitHub Pages process, and recheck both rendered live URLs. Confirm the CWS dashboard points to the primary policy. No extension permission changes are needed for these amendments.
