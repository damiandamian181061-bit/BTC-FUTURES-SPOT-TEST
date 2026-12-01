---
version: 1
slug: "frontend-src-app-tsx"
primary_target: "frontend/src/App.tsx"
related_targets: ["frontend/src/styles.css"]
---

# Surface brief: the dashboard app (frontend/)

Scope: the whole web app in `frontend/` (Overview, Strategy B, Strategy A, Health, About & settings).
Mode: Operate. Build path: code-led (no image generation).

Audience and job: the owner checks it on a phone (often right after a Telegram alert) and on a laptop; people the
owner shows it to (recruiters) must understand it in seconds. First screen answers "how is it performing" (with its
yardsticks); every number, note and ledger column stays reachable (tucked into detail rows and sheets, never deleted).
Must not feel like a generic admin template. Read-only; numbers come from the payload, the front end only formats.

Memorable moment: the market regime tints the whole sky behind the glass, and the floating tab bar refracts the
content scrolling under it.

Unresolved: real hourly price history is not in the payload, so no price-vs-average chart yet (a payload change).

## Direction contract

THESIS: An Apple-made app for one trading system: Liquid Glass modules floating over a sky whose colour is the market
regime, read like the Weather app reads the day. It refuses the admin template (sidebar plus a grid of identical stat
cards plus tables) and the dark neon trading terminal.

OWN-WORLD: Full-bleed sky gradient as the ground (bear: indigo, teal and violet at night, periwinkle and aqua by day;
bull: amber, rose and gold; mixed: violet and peach). Translucent glass modules with blur, saturation, a specular top
edge and a soft offset shadow; 26 px continuous corners; capsule controls; SF Pro on Apple devices and Inter elsewhere;
giant thin numerals for the hero; Apple system colours for status and the three series (paper blue, expected grey
dashed, buy & hold orange dashed); drawn line icons, never glyphs.

STORY: The visitor sees the combined return with expected and buy & hold beside it, understands the regime from the
sky and the signal module, sees whether today's five runs happened and when the next one is, and can drill into B, A
and Health down to single ledger rows. A stranger opens About and learns what the system is in one screen.

FIRST VIEWPORT: Desktop: floating glass sidebar (title, four sections with live state, data status, refresh, theme).
Main column: large title with the span (dates, day N of 90), then the giant combined return with expected and buy &
hold under it, the Signal-now module beside it, then the performance chart full width. Phone: large title, the giant
return and yardsticks, the chart, and a floating glass tab bar at the bottom (Overview, B, A, Health); refresh and
About in the top corners.

FORM: Apple Liquid Glass, pinned by the user ("make it look like a glass design made by Apple"), carrying the topology
of the assigned direction The Forecast (candidate 6 of 7 grounded): a "Runs today" strip in the rhythm of an hourly
forecast and a "Last 14 days" list in the rhythm of a ten-day forecast. Signature interaction: the selection capsule
glides between tabs with a refracting lens (Chromium; blur elsewhere) and views swap with a soft blur crossfade.
seed:0bbe65660f74c1e1

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
