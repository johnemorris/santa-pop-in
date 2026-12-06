# Chrome Web Store owner handoff — 1.6.5

Prepared December 6, 2026. This document is ready for review; **nothing was uploaded, submitted, pushed or deployed**. Muse is independently publishing the previously prepared privacy amendments. Verify that publication before submitting the ZIP. The v1.6.5 active-tab correction adds session-only scheduling/ownership and pending-delivery metadata; give Muse the updated session-storage bullet in PRIVACY-PUBLICATION.md before submission. It adds no permissions or developer collection.

**Submission hold:** v1.6.5 has unresolved final window/focus acceptance checks. See [ACTIVE-TAB-LIFECYCLE.md](ACTIVE-TAB-LIFECYCLE.md). This listing remains a draft until those checks and disclosure publication are cleared.

## Listing fields

Keep the name **Santa Pop-In: Christmas Santa Animation**. The name remains descriptive without keyword lists. Use the candidate's 132-character summary:

> A tiny Santa animation for Chrome: Santa pops in, snow falls, Christmas countdown, lights & garland. Free, no accounts, no tracking.

Replace the public long description with this complete draft:

Santa Pop-In brings a tiny animated Santa and a Christmas scene to your browser. Decorations stay visible while you use browser controls or switch applications. Transient animations follow the active eligible tab in the focused Chrome window. He peeks in, strolls across the bottom of the window, flies past in his sleigh, holds a Christmas countdown sign and drops candy canes you can click to glitter-pop.

During December, an Advent tree keeps your presents and ornaments together. Santa delivers a present each day from December 1–24, and missed days wait under the tree. Open today's present for a joke and an ornament, drag ornaments onto the tree, and keep decorating through December. The December 24 star belongs at the top and lights the tree. When more than five presents are waiting, a one-time magic sign offers to open them together. Santa has a Christmas greeting on December 25.

A passing cloud brings snow in five shapes, including broad plate stars and soft clumps. Click the main cloud once to dismiss it, or click several times for a heavier storm. At blizzard intensity, smaller companion clouds emerge a few seconds apart, with darker, bluer shading and their own snowfall. Narrow windows use fewer companions. One click on the main cloud sends the whole bank away. Snow can settle on page cards, and elves sweep it away with an occasional cartwheel, flip or hop. Santa's leaf blower clears the snow at the bottom. His sleigh visits include lounging, a handstand, an elf passenger and a playful role swap with the reindeer.

Optional decorations include window lights in four palettes with twinkle, chase or steady modes, garland, wreaths and snowy pines. With the corner pines enabled, an occasional silent wind gust gently sways their branches and lifts loose powder. Gusts follow the frequency setting, remain at least four minutes apart, and respect reduced-motion preferences. The separate Advent tree keeps its ornaments in place. Soft sounds are optional and off by default.

You choose the frequency and size, turn acts and decorations on or off, hide Advent while keeping its progress, pause Santa on a site or snooze him for an hour. Automatic moving appearances pause in hidden tabs, outside the focused window and during fullscreen content, and respect reduced-motion preferences. Decorative parts let page clicks through; presents, signs, candy canes and snow have their own small interaction areas.

Santa may offer a one-time review invitation and, during December, a one-time introduction to Jingle Jinx, another jem6 extension. Both can be dismissed and open Chrome Web Store pages only if you choose their buttons. There is also a permanent review link and an optional Ko-fi tip link in the popup. No review, tip or other extension is required to use Santa.

Free, with no accounts, analytics or developer tracking. Settings can use Chrome-managed sync; Advent and one-time prompt state stay in the browser profile. Read the privacy policy for details.

Made by jem6: https://jem6.com/extensions/santa-pop-in

## What's new

Decorations now stay in place while you use Chrome controls, and animations follow the active eligible tab. Interrupted daily gift deliveries remain eligible until Santa sets the present down. Celebrate December with an Advent tree, daily presents, jokes and ornaments you can arrange. Catch up on missed gifts, place the Christmas Eve star to light the tree, and keep your progress across tabs and restarts. Enjoy richer blizzards with staggered companion clouds, five snowflake shapes and blue-grey cloud shading. Optional corner pines catch rare, silent wind gusts. Smoother elf walks, the optional one-time Jingle Jinx introduction and the validated review-link, cancellation, settings and cleanup improvements are retained.

## Privacy Practices and permissions

No developer dashboard session was available or inspected. Owner actions:

1. Set the privacy-policy URL to `https://jem6.com/extensions/santa-pop-in#privacy` after publishing the updated policy. Complete the dashboard's Limited Use certification truthfully. Recheck each current declaration; do not equate Chrome-managed preference synchronization with data sent to a developer server.
2. Single purpose: **Provide optional festive Santa appearances, snow, decorations and a December Advent calendar while users browse ordinary webpages, with controls to limit or disable the experience.** The related optional Jingle Jinx introduction must be disclosed in the listing; it does not install anything automatically.
3. `storage`: **Remember user settings, paused hostnames, snooze expiry and candy-cane count using Chrome sync; keep Advent, installation and one-time reminder state locally; coordinate appearance spacing within the browser session.**
4. `activeTab`: **On toolbar invocation, identify the current tab's hostname for the Pause site control and send user-requested preview messages to that tab.**
5. `alarms`: **Restore the snooze badge after its expiry even when the popup is closed.**
6. Host access via `<all_urls>` content-script matches: **Render user-enabled festive effects automatically on ordinary webpages and inspect element geometry/styles so snow sits on visible card surfaces. Apply the user's hostname pause preference. No browsing content is sent to a developer server.** There is no new `tabs`, `scripting`, `notifications`, remote-code or analytics permission.
7. Data-use declarations must reflect that no user data is collected/transmitted to the developer. Local paused hostnames and local DOM access are still real processing and are explained in the policy. Do not select unrelated data-collection categories merely because content scripts can access a page; follow the current field definitions and actual behavior.
8. Confirm support contact johnniestang@gmail.com or the established contact desk, category Just for Fun and English language. Confirm current trader/account declarations yourself; this audit did not change them.

## Screenshots and artwork

Keep accurate existing Santa/elf images, add a final Advent screenshot and consider a new companion-cloud blizzard screenshot. New acceptance evidence is in `dist/blizzard-audit/`; historical 1.6.3 evidence remains in `dist/audit-v1.6.3/`. Evidence PNGs in `dist/audit/` show the actual extension at 1280×800; review the chosen screenshot for cropping and readability before upload. The automated-popup screenshot uses the real popup HTML in a tab, so use an owner toolbar capture if the store screenshot needs the toolbar frame. Keep the existing correctly sized 440×280 promotional artwork only if it accurately represents the release. `images/icon128.png` is 128×128. The misleadingly named `images/icon512.png` is 128×128 and is not a 512-pixel store asset.

Store requirements and policy references, accessed December 6, 2026: [Listing requirements](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements), [Supplying images](https://developer.chrome.com/docs/webstore/images), [Privacy](https://developer.chrome.com/docs/webstore/program-policies/privacy), [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use), [Ads](https://developer.chrome.com/docs/webstore/program-policies/ads).

After the privacy publication, complete the owner acceptance checklist in the final audit. Upload/submit only after the owner's separate release authorization.
