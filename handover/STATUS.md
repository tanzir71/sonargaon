# Tana Poren development log

## 1 · One lane, two years

The loom opens onto Panam Lane in 1905 and 2026. The baked map, houses, water, terrain, thread and chart follow the walker. Keyboard and touch work. Ground is painted in a worker in 128 m squares with a 24-square cache. The camera preloads nearby squares within a two-square radius according to the viewport. Visual helpers and map readers retain the supplied JavaScript alongside the strict TypeScript simulation and timeline.

Next up are the hand cart, traffic, menders, dusk and local saves.

## 2 · Push the hand cart through traffic and keep the thread intact

Added a title, seeds and characters, cart inertia, loose loads, street traffic, menders, winding and knotting, dusk, stranding, pause, and rotating local saves. For this build Space collects a practice load and stirs the menders. People use rigid instancing with a walking bounce. Next are paid jobs and the account.

## 3 · Earn wages in local coins and pay the house dues

The seeded board, four job types, day and food meters, tea at the loom, six purses, account, chart, end of run, best runs, share card, export and import are live. Interaction extends to 12 m at buildings because their collision radius can exceed the reference target. The loom has the first tea stall. Next are deeds, papers and the changing town.

## 4 · Buy land and compare the town across six years

Added plot signs, borders, sale and build cards, previews, survey papers, rent, motifs, the book, 2071, and a sliding then-and-now view. The ride uses a six-second woven reveal with up to four ripple cards instead of per-lot growth. Other years load on selection. Next is the family ledger.

## 5 · Bring witnesses and reclaim family plots at auction

The ledger now offers reclamations, overnight stops, witnesses, oaths, a gavel timer and rival bids. Munshi lines appear as dismissible notices while play continues. The auction crowd stands in a ring. Next are trade, chests and the Meghna.

## 6 · Trade goods, bury chests and protect land beside the Meghna

All seven kinds of work are open. The market has eight goods, falling offers and stir. Chests age across stops, and the shipping landing, bank erosion and embankments use the supplied map. A sale now records its year to preserve prior ownership. There is a small market at the loom so the first spool can reach trade. Next are transport, parts and weather.

## 7 · Fit loom parts, hire rides and cross the highway in changing seasons

The 2071 workshop upgrades four parts. The six rides use their own handling, fares and capacity. Seasonal light, fog, rain, mud and job twists affect journeys. Highway vehicles follow the local road direction with proximity alerts. The traffic model approximates lane keeping. Next are sound, accessibility, phone layout, offline play and detail levels.

## 8 · Add a loom score, offline play, controls and accessibility settings

Added sound, credits, clear type, reduced motion, key bindings, gamepad input, phone layouts, a subfolder-scoped offline cache and near/far scenery. Suno showed no remaining credits and disabled creation. Seven original Web Audio arrangements crossfade over the same shuttle pulse. The river layer reuses slowed soft impacts. See credits for licences. Next is the formal test and balance pass.

## 9 · Test the six stops, balance early runs and check offline play

The ride forward now swaps individual buildings in lot rank order over six seconds. The current year can also be changed from the comparison caption. Reclaim jobs appear in the bold slot, mosques stay landmarks, and players see the funding requirement before accepting a cross-year order. The final ledger entry retires the menders. New-run warnings, import checks, a fix for Work on plot cards and an offline cache fix are included.

### Results

- The seeded simulations checked 39,315 offers and played 11,379 jobs. Two 220-job runs matched with and without save breaks. The median loss came at throw 18 when idle and 36 with wages alone. The first plot came at throw four for the median careful player.
- All 12 simulation tests passed, including 20 interrupted cuts, the vehicle warning interval, knotting, delivery, separate purses, later sales, chests and damaged backups.
- Eighteen five-minute walks sampled six quarters in 1586, 1905 and 2026. The estimated share of enterable ground averaged 84.9% and ranged from 70.1% to 95.5%.
- The Chrome land test bought Panam 1, previewed and built a school, checked the card and book against the timeline, and compared years. With storage blocked it played ten throws, including a full ride, a skipped ride and a missed payment.
- Playwright ran a minute in Chrome and shorter checks in Edge, Firefox and WebKit, each at desktop and phone sizes. Tests checked the brand link on the visited screens, a job in progress, movement, pause, offline reload, thread, score and resumed job.
- The Panam scene on desktop Chrome opened the split in one frame at both sizes. The first view used about 2.4 MB of response bodies with background offline caching excluded. The full static folder is about 7.7 MB.

| Viewport | Street calls / triangles | Split calls / triangles |
| --- | ---: | ---: |
| 844 × 390 | 61 / 84,602 | 115 / 104,058 |
| 1440 × 810 | 53 / 68,972 | 168 / 254,254 |

### Remaining checks

Both views ran at 60 fps in this scene on a Windows desktop. Phone sizes use simulated touch. Physical Android and iPhone performance, Safari on Apple devices and the feel of a hardware gamepad still need checking. Other years stream in when selected. The score is generated locally with Web Audio because Suno generation was unavailable. The simplified crowd movement, approximate traffic steering, expanded building interaction radius and small market at the loom remain as described above. See the [README](../README.md) for controls and reproducible test commands.
