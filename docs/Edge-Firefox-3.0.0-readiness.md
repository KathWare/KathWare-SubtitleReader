# Stable 3.0.0 · Edge package and Firefox readiness (18 Dec 2026)

## Estado actualizado al 28/12/2026

Microsoft confirmó la publicación de 3.0.0 en [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/jhehdhlbbdeohhnkoalbiblnldjkoacd). El seguimiento de presentación está cerrado. Las pruebas físicas con Edge y NVDA y la adaptación para Firefox siguen pendientes. Las notas siguientes conservan el estado técnico previo al envío.

Base: main commit 4a91e94a926024b209a962f218070f50f8a3bb5f. Do not use 3.1.0-beta for store submission.

## Edge

The old root Chrome.zip (111578 bytes) is stale: its central directory contains Extension/manifest.json instead of manifest.json at the ZIP root, and is missing content/adapters/kwsr.ttsSettings.js referenced by current main. Keep it only as historical; do not submit it.

New candidate: dist/kathware-subtitlereader-edge.zip (310937 bytes, Git blob 6399ea2588520dfe8ec91b61b535bff719c257f2). It includes only the 28 files under main/Extension plus LICENSE.md at archive root, with no beta code. Manifest version 3, version 3.0.0, root manifest, all its 28 resource references exist (some repeated); all 29 entries validated against the fetched source bytes and CRC32. ZIP uses standard STORE compression. Source files and extension behavior unchanged. Verify actual download and load unpacked in Edge; test toggle, voice, subtitles, keyboard, popup, and report before Partner Center. Account access and store review are not established. No submission made by this commit.

## Firefox

Main manifest uses background.service_worker and minimum_chrome_version. Firefox needs the appropriate background scripts and Gecko metadata; the beta branch already has scripts/package_extension.py that can operate on the stable tree with --source-dir, so no need to use the beta binaries. The script's data collection claim needs review against the *actual stable code*: popup.js explicitly opens a GitHub issue URL including page origin/path, platform, UA, date, version, report text and optional logs. User-initiated reporting is different from passive telemetry, but do not declare the extension transmits no data without validating the reporting flow, consent, Firefox policy and privacy policy. Also review old GitHub owner URL in popup.js independently of the Edge packaging repair (do not silently change stable source).

Next: build a Firefox-specific candidate from main source after reviewing disclosure/consent, Gecko ID and minimum versions; validate with web-ext lint, temporarily load in desktop Firefox, check background event pages, permissions, shortcut, speech synthesis, captions, keyboard, reporting and real platforms. Test on Android separately if offered. Only then submit stable to AMO. Do not present incomplete Firefox package as approved.

References:
- https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background
- https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings
- https://extensionworkshop.com/documentation/publish/add-on-policies-faq/
- https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension
