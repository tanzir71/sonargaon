# Tana Poren · A time travel game set in Sonargaon, Bangladesh

[Play Tana Poren in your browser](https://tanzir71.github.io/sonargaon/)

Nani left you a house on Panam Lane, a loom and a ledger. The ledger says your family once owned half of Sonargaon. The loom can take you back to the day a plot changed hands.

![The houses of Panam Lane in Tana Poren](public/img/bg_title.jpg)

## Your first trip

1. Choose Jui or Ratan. Keep the suggested town seed or enter a friend’s seed to play the same town.
2. Throw to 1905. At the loom, press J for work, then choose a delivery. Stop while the cart loads. The arrow points toward the next stop. Use M to see roads, water and your destination.
3. When the cart stops at the customer’s door, wait for the delivery to finish. Follow the gold thread back to the loom. Hold Q on open ground to wind in loose thread.
4. Visit the market before returning to 2026. Coins stay in their own year. A bolt of muslin bought in 1905 can be sold at home.

The house dues come every sixth throw. They start at 80,000 taka and come from the **2026 purse**. Three missed payments end the run. Save the house by buying land, getting the papers in order at Krishnapura and claiming the rent when you return. You can also win a plot back at auction. The witnesses you bring can hold off the menders.

## Six years on one street

Start with 1905, 2026 and 2071. Pay the dues twice to open 1586, three times for 1978 and five times for 1412. What you plant or build changes later streets. A school near a banyan can weave a jamdani motif. Bury goods on your own land and wait at least 60 years to dig them up as antiques.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move and run | WASD or arrows, Shift | Stick and Run |
| Interact or bid | E | Action button |
| Board witnesses, sleep or knot a cut | Hold E | Hold the action button |
| Take or park the cart | Space | Cart |
| Wind in or swear an oath | Hold Q or press F | Wind or Swear |
| Work | J, then 1, 2 or 3 | Work at the loom |
| Chart and land book | M and B | Map and purse |
| Compare the same year with and without you | Hold Tab, A or D to slide, 1–6 for the year | Hold the year sign |
| Pause | Esc | Tap the year sign |

The game runs in the browser. It saves locally every 20 seconds and when you leave the page. Export a copy from **Past runs & saves** before clearing site data. After the initial download finishes you can return offline.

## About me

I’m [Tanzir Rahman](https://tanziro.com/), a UX and product design engineer. I make browser games about everyday life in Bangladesh. In [Kuakata](https://tanzir71.github.io/kuakata/) you read the tide to get a fishing boat home. In Tana Poren you find your way home by following a single thread through Sonargaon.

## Local development

Use Node.js 22.12 or later. Run `npm ci` and `npm run dev`. The production build runs with `npm run build` and writes a static site to `docs/`. GitHub Pages publishes that folder on main.

[Map data from OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The map uses modern geography. The plots, their histories and their prices are fictional. See [credits and licences](handover/credits.md) and [milestones](handover/STATUS.md).
