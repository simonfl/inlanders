# St. Lawrence campaign evidence

[Campaign decision and recommended order](CAMPAIGN_REVIEW.md) · January 2, 2027

Castor and Vigie compared the seven browser settlements. The baseline was `4aa49b9` / `89730A95FDAC`. The revised route is playable on `0db4dc2` / `D13C25614BBA`. The native game, public challenges, Creative and earlier prototypes remain separate.

**How to read the results.** Simon’s earlier play identifies what he valued. Independent agent play tests what someone can find and do with ordinary controls. Assisted runs use scripted orders to reach a particular decision and then exercise the visible controls. Simulations compare specific plans, always in game seconds. None of these stands in for Simon playing the new route.

- [Order and the optional Cape](#why-this-order-is-worth-a-test)
- [Repeating the same opening](#where-the-middle-still-repeats)
- [The return voyage](#one-earned-change-in-the-next-village)
- [Planning both cargoes](#what-can-the-second-boat-carry)
- [Travel, recovery and saves](#two-continuous-runs-through-the-recommended-order)
- [Reusable decisions and the rejected upgrade](#what-to-reuse)
- [Family choices and winter difficulty](#do-the-families-need-their-favorite-lots)
- [Baseline review and its limits](#what-we-checked-before-the-changes)

## Why this order is worth a test

Vigie proposed moving the Cape off the critical path and following the rescue with ice hauling. Castor initially favored the old order. The independent UX and visual reviewers preferred to keep the Cape as a teaching step and offer Winter road as a side trip. The designer would also move Pointe aside unless a first shipment shapes a later decision. The playtester favored the old sequence and found Pointe's second ten-bed climb weak. These are competing interpretations of the same game.

The Cape teaches clearing, quarry investment and scale. It also repeats the supper requirements before three more villages ask for ten beds. Its one compatible recorded completion took 1,349 simulation seconds. The most recent compatible Two shores and Long lots completions took 647 and 802. This is a reason to **try** a shorter route, with a very small sample. Restore the Cape as a main chapter if new players reach the parish unable to plan planks, stone or clearing. Move Winter road aside if its different clock and one-off outposts interrupt the campaign more than the rescue refreshes it.

**What skipping the Cape costs.** Vigie verified a charter can be won without stone. Castor checked the space it takes. The parish has seven open land lots. Ten beds need four houses, and the hall needs a fifth lot. The bakery pillar adds two fields, a granary and an oven. That makes nine lots even if the sawmill comes down. Clearing at least two woods is essential for this path. The alternative trade pillar needs six stone to build its wharf. A new player must therefore learn clearing, quarrying or both. Make that bargain legible at the parish. The Cape gives extra practice.

**Keep the Cape optional for now.** On `a4cbe5a` / `FA7533FB9D70` a fresh onboarding reviewer received only the starting village's basic skills. Using visible phone controls, they picked trade over baking to save land, discovered the automatic mill, opened the quarry and invited three pairs after thaw. Two exports and a warm winter earned the charter on the first attempt in Year 3 spring. They caught and retried two unconfirmed orders. The visible control labels helped them locate lots. This tests whether the parish can teach itself, leaving map icon recognition and human enjoyment open.

**A plan should look different from an order.** Two independent players left a field, pier or clearing preview expecting work to start. Meanwhile the quarry started immediately. Across the three coastal settlements, an arrow now opens a preview even before the village has the supplies. Compare what a wharf would cost at either cove or what the bridge would save before making a trade. At Pointe we watched the pier's Build button become available as a cutter returned. Only confirming spent the five logs. Gathering by hand still takes one tap. Whether the distinction prevents missed orders in human play is open.

**Why the two shorter winters come last.** On the road, walking ties up six hands and a sled ties up two. Both plans can win without opening the unused trail. One scripted rescue took 200 seconds on foot and another 188 by sled. At the bend, the single sled connects two scarce things, enough cedar for heat and enough stone for a permanent crossing. Founders have time for three 28-second stone trips in 105 seconds of heavy ice. Waterfront Voyageurs need two 20-second trips. The last chapter asks the player to plan that difference in spring. It is a test of foresight. It may still feel too easy as a finale.

## Where the middle still repeats

The clearest warning comes from **when the sixth neighbor moves in**. In the latest compatible completion at each of the three coastal villages before this revision, that happened within 16 seconds of the same first thaw. All three started four people with two beds, 8 food and 6 logs. Two houses and an invitation lead to six settled. The river closes to invitations during winter. The new order alone cannot fix a shared opening.

| Village | Six beds ready | Seconds available to invite | Six housed | Ten housed | Finish | Ice fishing orders with a safe forecast |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| The long lots | 279 | 5 | 404 | 441 | 802 | 15 of 15 |
| Pointe-aux-Roches | 281 | 4 | 404 | 578 | 584 | None placed |
| Sault-au-Moulin | 331 | 16 | 416 | 569 | 569 | 4 of 7 |

**The river explains most of that delay.** Two shores teaches players to invite at thaw. The parish accepts families in the first spring, but in this run the sixth bed was ready one second before freeze. Pointe and Sault finished theirs during winter. Counting only seconds when either kind of welcome was possible brings the apparent 125-second delay in the parish down to five. Another parish recording had 101 such seconds. The traces cannot say why. To change the rhythm, compare when players can afford a second house and what they give up to build it. At Pointe, do they spend the salvaged planks on a home or on a wharf?

**Does starting stock change the season?** We ran the same early repair plan at Pointe with the old supplies and with the salvage. At one order every 20 seconds, the sixth bed was ready at 264 and the next decision fell exactly on freeze. The first family arrived at 400. With salvage the bed was ready at 204 and the family arrived at 220. In both cases the invitation was available for just 16 seconds before it was used. The new village opened its quarry before winter and sent repairs at thaw. Only one of 17 tested intervals moved the arrival across the first winter. At the other 16, both villages welcomed the family before freeze.

Times are simulation seconds. The [read-only report](../Browser/campaign-review.mjs) checks each recording against the simulation and evaluates winter **before** an ice order. Safe means no hard nights forecast for the rest of that winter. Surplus may still be worth gathering. In the other Long lots completion all 11 ice orders also came with a safe forecast. Before adding automation, check whether players know when they can stop, and whether stockpiling is a deliberate plan.

**Would a smaller crew help Pointe?** In the recorded route, the first provisions were affordable at 128, four people had homes at 215, and the first boat left with repairs at 416. Seven orders separated it from the last boat. Castor tried a four-person gate in memory on the three [scripted island routes](../Browser/headland-checks.mjs). Only the farm route changed. It could now send at 144 instead of 227 and win at 272 instead of 487, skipping winter. Both repair routes still sent their first cargo at 400 or later. Keep the six-person gate for this comparison. The next question is whether the destination can give players a real choice between repairs and food while they're still deciding what to build.

### Can I ignore what makes this place different?

**Yes, for most of the build.** Castor gave all three coasts the same first 15 orders. Cut three groves once each. Build a pier, wood yard, sawmill, house, second pier and second house. Invite a pair. Build two more houses, invite two more pairs and open the quarry. Only the locations changed. The island visit went unused. With two to five more orders specific to each goal, all 51 runs finished. Sault's last three orders were a second sawmill at the falls, a bridge and a raft.

The [comparison](../Browser/coast-review.mjs) tries one order every 4 through 20 simulation seconds, one run per interval per village. Blocked orders wait. Only 23 of 51 runs avoided all hunger and cold. Let the same plan ice fish when the winter forecast predicts a food shortage and that rises to 47 of 51. These are controlled scripts. They show what the game permits. They cannot tell us how often players will repeat this plan or whether they enjoyed it.

| A change to the plan | Result against the repeat opening at the same pace, with ice fishing available |
| --- | --- |
| Parish · build the quarry and wharf at six neighbors | Finished 76–140 seconds sooner. |
| Pointe · send repairs at six before expanding again | Finished 72–256 seconds sooner. No ice fishing needed. |
| Sault · start with a water sawmill and bridge after six | Finished 196–408 seconds sooner. Only 6 of 17 runs avoided every shortage. |

**A reason to keep manual work.** For a bridge before the first house at Sault, paying the island in planks left the village short on heat at all 17 paces. Paying in food kept 14 villages fed and warm. Order two more cuts while the wood yard gets going and the safer choice flips. All 17 plank payments now worked without a shortage, compared with 11 food payments. A player who sees this coming can make a different plan with tools learned in Two shores.

**Design call.** Keep the two offers. Hold off on another stock or workshop. Watch when a returning player changes course. If they always build ten beds before thinking about the destination, test a different first commitment at Pointe. For example, let the island request a cargo before the first expansion, with a reason to reserve one cove for it. A new building bought after the tenth bed would leave the shared opening intact.

## One earned change in the next village

In the revised route the two Pointe relief boats earn one paid exchange per Sault settlement. A skiff from Île aux Pommiers appears below Basin landing. Use it to get bridge stone while keeping both shores for fish, or rely on a quarry or regular barge route. The bridge costs 4 stone and 6 planks. No buildings, people or stock carry over.

| At the landing | What comes back | Cost of that choice |
| --- | --- | --- |
| Send 6 planks | 4 stone and 12 food | Spend a full water sawmill batch. Saw another before building the bridge. |
| Send 22 food | 4 stone and 6 planks | Keep a meal per neighbor. Those are expensive materials compared with a wharf, where 14 food buys 4 stone and 8 planks repeatedly. |
| Keep the cargo | The island offer stays available in open water | Build a wharf on one shore, or haul quarry tools up the long path first. |

**Why these prices.** Vigie proposed two cargos. Castor compared them against the same scripted openings. At 12 food the sawmill village could buy the whole bridge before producing planks, even though planks were its specialty. Both reviewers checked the revised prices. The sawmill route with a plank exchange ordered its bridge at 132 seconds and quarry at 166, reversing their order. Without it the quarry came at 92 and bridge at 268. Both departures were at 491. A gristmill village with a regular sawmill and two fishing piers could now finish in 509 seconds without building a quarry or wharf. The original one-wharf route also won, in 559 seconds. These are example policies, not optimal times or evidence of enjoyment. See [route comparisons](../Browser/rapids-routes.mjs) and [rule checks](../Browser/rapids-checks.mjs).

**What if we use the planks for shelter?** In two scripted starts at Sault the islanders delivered six planks and four stone at second 146. The only different order before thaw was at 152. With a bridge, the four founders still had two beds and needed 16 logs. Nine were ready at freeze. They spent two nights cold. With a house at Lower flat, four beds cut the requirement to eight logs. Five were ready and four on the way. Everyone stayed warm. Both convoys eventually launched at second 896. Two extra cuts before ordering the trade made the early bridge safe too.

To repeat, build a West eddy pier at 0, cut East pine, Birch terrace and North woods at 8, 16 and 24, then order an East quay pier at 32 and a Maple crest yard at 72. Send 22 food at 128. Choose either project at 152 and a water sawmill at 176. Leave the rest of the first winter to the village. The offer now gives both costs while the founders still need beds.

The benefit depends on a completed Pointe save on this device when ordering. After payment the Sault trace owns the trip. Resetting Pointe cannot revoke cargo in transit or allow a duplicate delivery. Canceling before completion refunds the cost. A fresh Sault can earn its own visit. If the convoy has already sailed, **Story & replay** offers a new settlement with a separate confirmation. Visiting the ending keeps the existing village.

**Independent browser play on `eeb3319` / `4DD2E734EC73`.** Starting from a restored Pointe victory, the evaluator found the skiff, fished both coves, canceled a fishing order by mistake and reissued it. Sending 22 food from a stock of 30 would drop the forecast from two safe nights to zero. They backed out, reconsidered and sent it. They watched the boat turn at normal speed, skipped to delivery, bridged before choosing any mill, and used upland logs and a gristmill to reach freeze with 22 food, 18 logs and four safe nights. Starting directly, they instead spent the first six logs on a water sawmill. Vigie separately checked cancellation and refund at normal speed, and Castor verified offline transfer and both assisted wins. Keep the exchange for human evaluation.

**Where that same playtest failed.** The onward button looked like a caption. The evaluator tapped the sailing ship first. They also saw the same sawmill and two-house opening in the parish and at Pointe. Revise the invitation and bring the choice between trade and housing forward. The evaluator did not play the other villages to completion or assess the audio. No human has judged this route yet.

### One revision on the way to the falls

On `30904d9` / `C4604E9BF5B1`, the invitation names the destination on a gold travel button. At Pointe the storm left 4 logs, 4 planks and 3 stone alongside the usual 8 food. A house shelters the other two founders. A wharf at West cove opens trade while giving up the best fishing site. Either spends all four planks. You can still hold them for the quarry. Existing settlements keep their original starts.

Castor compared the same three scripted strategies at five decision intervals (1, 4, 8, 12 and 16 seconds). The first boat left before freeze in 4 of 15 baseline runs and 8 of 15 revised runs. With six starting stone, 12 got out early, but Vigie found a way to send repairs in 148 seconds without quarrying or trading. **Keep three stone.** This covers half a repair cargo. In the revised runs every village still faced winter. The [coast checks](../Browser/headland-checks.mjs) cover the two purchases, the stone requirement, a route using neither quarry nor wharf for two food shipments, and recovery of the original starting stock on replay.

**Is the first purchase obvious?** We tried the same west trade plan twice, changing only the first order. Buying the wharf first sent repairs before freeze at 1- and 4-second decision intervals. The house first did better at 8 and 12 seconds. Both sent at 256 seconds with a 16-second interval. Neither plan cost a hard winter night. Timing matters enough to reverse the result, so avoid teaching either purchase as the right answer. A risk remains that players experience that sensitivity as arbitrary.

At 375 × 630 Castor placed the west wharf, restarted the isolated settlement and placed a sheltered house instead. Both previews showed the cost and both spent exactly four planks. A restored victory led to the new island offer at the falls. Human interest in that trip is still open.

**Returning after a detour.** With the parish and Pointe already complete, finishing the Cape used to send us through both celebrations again. Each offered a choice we had already made. The gold button now goes straight to the falls in that case. If the parish is still in progress, it shows the saved year, season and housing count before resuming. A player finishing Pointe after an earlier Sault victory can still revisit the falls to try the new trade.

### What can the second boat carry?

Pointe’s first forecast used to hide the larger second cargo. Both villages below housed ten and held 24 logs and 14 planks. Both forecast four safe nights after sending building supplies and three after sending provisions.

| First decision | Food | Stone | Finish after provisions first | Finish after supplies first |
| --- | ---: | ---: | ---: | ---: |
| 528s, orders every 8s | 26 | 15 | 536s | 632s |
| 560s, orders every 14s | 27 | 6 | 868s | 672s |

For each interval from 4 to 20 seconds we took the [shared Pointe opening](../Browser/coast-review.mjs) with ice fishing up to the first shipment. We waited until both options were affordable, tried each and sent the next affordable load with no intervening orders. Provisions first finished sooner in 13 pairs. Supplies first won all four starts with only six stone in stock. Each pair used the same starting state. The rows have different timings and stocks.

**One order reversed the result again.** At 560, sending food left nine stone missing. Turning on **Shore up** at 574 let the next crew spend four planks for a larger load. The last boat sailed at 630, ahead of either passive plan. The forecast still showed one hard night. These were scripted comparisons with replay checks.

Shoring reversed three of those four starts. In the fourth, the order came after the next quarry crew had left. Their three stone brought the stock to 12. The larger load arrived at 682, two seconds after freeze. Run `node --experimental-strip-types Browser/coast-review.mjs` and compare the 14s and 18s rows in the final table. The useful question is whether the crew will leave in time.

**In Chrome after scripted setup**, the first confirmation now shows the next crew and both load sizes. With ten housed it shows what would be ready or short after payment, accounting for home reserves. At 560 Castor sent building supplies, then food at 672 with only one safe night predicted. The visit was earned anyway.

At 528 Castor sent provisions, then supplies at 536 and chose **Keep tending**. At freeze the village had 34 of 40 food. One ice fishing order and a returning catch brought that to 41. Everyone ate. **Revisit** still led to the island trade. A compulsory safe forecast would have blocked a player who planned to fish.

### When to take a job back

**Pointe can save every tree.** Put the wharf on the west shelf. Fish in the east, trade food for building materials, build a quarry and trade stone for winter logs. Three scripted runs made the same first 20 decisions, then varied when to automate fishing. All housed ten, sent two repair boats and stayed warm and fed.

| East cove | First relief | Second relief | Fishing orders including ice |
| --- | ---: | ---: | ---: |
| Fish by hand throughout | 468s | 1,020s | 39 |
| Order the pier 34 seconds before freeze | 654s | 1,020s | 17 |
| Order it just after the first boat | 468s | 1,026s | 20 |

With 34 seconds left, one hand catch takes 18 seconds. The pier needs 22 to build and another 16 to load its first catch. The preview now shows when that catch has to wait for spring. These results reflect one decision every six seconds. In phone-sized Chrome we used the actual controls for each fork and replayed the other orders.

**Sault brings back a skill from Two shores.** With a gristmill at the falls, a regular sawmill stops taking automatic orders once stores reach 12 planks. The raft needs 16. In 68 simulations with two fishing piers and a quarry, waiting for the raft stalled every time. One manual batch finished the planks in all 68. We varied the decision interval from four to twenty seconds, with and without a wheat field and the island trade. The convoy now links to the sawmill when that final batch is available. The player can still switch cargoes.

### Two continuous runs through the recommended order

On `925ff00` / `ECA2822EB126`, we played two overlapping halves in separate 402 × 681 Chrome profiles using the regular controls. These are agent observations. Simon has yet to try the revised route.

**The same building changed jobs.** Castor ordered six batches of planks by hand in Two shores and served the shared catch at the hearth hall. In The long lots the mill started sawing on its own, a surprise given its preview. One yard, four houses and three barge trips earned the trade and warm winter pillars without clearing a single lot. A player can skip the cape and still reach the parish feast.

At Pointe the wharf took the salvaged planks and the best fishing cove. It became the only source of planks and the only source of extra stone. The east pier and two wood yards supported a settlement with **no sawmill, field or quarry**. After sending provisions, Castor missed a winter meal by one food even after an ice fishing trip. Fishing at thaw cleared the debt. Sending provisions again in year three would have left only two safe nights, so Castor waited, traded for repair supplies and sent them in year four with all four nights covered. The next travel button led to Sault. Tapping the boat showed both offers and returning to the map showed three settled chapters.

**Winter changes jobs too.** Vigie's run took the water sawmill and quarry route at Sault, launching a raft with eleven seconds until freeze. A sled rescue on The winter road recovered from a food debt and reached home on turn seven. In La Seigneurie, the Voyageurs and Millers entered winter with only 4 of 16 logs. Two stone trips followed by four cedar trips secured the crossing and a warm thaw. Keep the rescue between the falls and the families. It teaches the player to look for work on the ice just before a village depends on it.

**After a hard winter.** The old final chapter lit the “Open Crossing!” goal once the village had repaid its debt, even if the celebration was still unaffordable. In 72 of 360 scripted placements without a cedar trip, waiting another 200 seconds still left the village short. A single cedar trip at thaw let all 72 open the crossing 28 seconds later. Use the bridge you just built. The goal now shows the shortfall and points to the far cedar stand when logs are missing. This changes guidance only. A player can still cut local wood or use an existing yard.

**One connected save check.** Starting at 0/6 in a clean 375 × 630 Chrome profile on build `7525D7471E65`, Castor used the game’s test interface for orders and time, and the visible buttons to travel. Both repair boats earned the return trip. Sault paid in planks. The sled rescue included all three families on the road. After a hard winter at the bend, the last cedar delivery made the goal button open the crossing directly. The map showed 6/6 and offered La Seigneurie again. Finishing the Cape added one side charter. All seven villages matched their individual replay checksums on return.

**Resuming the journey.** The map now gives the next decision on its main button. With both boats sent, a new or active Sault points to the island trade and notes when the ice must thaw. The prompt retires at payment. A charter remembers the actual achievements at the feast even after buildings change. At West loam we saw trade and warmth. At North ridge all three pillars fit the story at 320 × 568. On `0db4dc2`, the assisted run from West loam through both shipments, tending and returning to the falls used one 375 × 630 Chrome profile.

**Offline upgrade check.** In a temporary Chrome profile on a private loopback server, Castor completed Pointe offline on the previous client (`a35d01f`) and took five orders into Sault. After reconnecting on `0ddc0a1`, **Continue** showed the earned visit. Going offline again restored Sault at second 36 with the identical checksum. A separate run used the ordinary `/seasons/` address without test parameters and a disposable receiver for journal uploads. Both villages replayed correctly. Physical iPhone use and live journal delivery were outside this check.

## What to reuse

**Keep** the parts Simon has singled out in play. Repetitive gathering becomes automation. A tree can be land, heat or a permanent windbreak. Trade uses things the village might still need. A household can do a job that would otherwise cost a plot. The previous two La Seigneurie runs support household choice. They predate the revised winter and cannot establish that the latest balance works.

**Keep the return voyage for human play.** The visual reviewer suggested having the islanders sail back. The exchange changed one evaluator’s mill choice. That earns it a trial. If the convoy already sailed, the invitation leads back to the village. Players who kept tending can choose **Revisit convoy → Story & replay** to find the new settlement option. Canceling preserves both villages.

**Defer iron, a forge and a fifth household.** Vigie proposed improving a workplace without taking another lot. Try that first with materials the village already needs. The development lead’s alternative, a family working a nearby site, is worth testing if freeing a worker matters. For the finale, try a more contested waterfront first.

### When are planks worth more than stone?

The Cape introduces quarry shoring on the optional route. In all three coastal settlements, **Shore up** spends four planks when at least eight are available at dispatch. That doubles the load from three stone to six. We [compared the same plans](../Browser/coast-review.mjs) with and without this order after the first use of stone. Each row covers 17 decision intervals, from 4 to 20 simulation seconds.

| When shoring starts | Earlier win | Same time | Later win |
| --- | ---: | ---: | ---: |
| Parish after ordering the wharf at ten residents | 17 | 0 | 0 |
| Parish after ordering the wharf at six | 16 | 1 | 0 |
| Pointe after sending repairs at ten | 13 | 4 | 0 |
| Pointe after sending repairs at six | 0 | 4 | 13 |
| Sault after ordering the bridge at ten | 0 | 4 | 13 |
| Sault after ordering the bridge before housing | 0 | 17 | 0 |

**Pointe is the clearest reversal.** With ten housed and one decision every 16 seconds, we turned on shoring at second 448 in phone-sized Chrome. The second repair boat left at 592 with four safe nights. Without shoring, the last stone arrived eight seconds after freeze. We could switch to provisions and risk two hard nights, or wait for thaw. Sticking to repairs finished at 832. The browser checks used scripted setup and real quarry and cargo controls.

Send the first boat at six neighbors instead, and the village still needs planks for houses. In the same 16-second simulation, shoring delayed the second boat from 576 to 608. A standing order that helped at the wharf can cost a winter elsewhere. Make the next load and its cost easy to see before adding another material.

### An upgrade we rejected

We considered rewarding the winter rescue with iron runners at La Seigneurie. In memory, we charged four planks and two logs for either six seconds off each round trip or extra cargo. Vigie found every scripted non-Voyageur pair could buy the upgrade, and the cargo variant copied the Voyageurs' main advantage. Castor separately tried waiting before dispatch and then taking every available cedar trip. With immediate dispatch, the six ordered pairs without Voyageurs already reached a warm thaw. Faster trips raised their remaining logs from 3–11 to 15–25. The upgrade rescued late starts, too. It made winter more forgiving where Simon had wanted more challenge. **Drop the runners.** Keep practicing sled scheduling across the two chapters, and let the family choice determine the advantage.

### Can a food surplus slow down the bakery?

Yes. Vigie flagged the wait for a warm winter in The long lots. In a replay, ten people had 79 food and only 18 of 24 bread baked. They needed 40 food for winter. The oven would start again only below 44. Left alone, they could earn the charter at thaw with trade and a warm winter.

Castor tried a different ending in the browser. Exporting 14 food twice before freeze made room for one more batch after the first winter meal. The same village celebrated with trade and baking 66 game seconds before thaw. The oven and pier now show why work has stopped across *Two shores*, *Cap aux Pins*, and all three fishing villages, including when a booked roof or bell crew pauses automation. Look for that rule again when loading relief at Pointe and stocking the convoy at Sault.

**Carry the winter plan along the river.** The blind parish reviewer read 8/16 as storage capacity until they gathered 18 food. The six seasonal settlements now mark winter targets with the same snowflake as Sault. The winter road still projects the next cold turn. At La Seigneurie, Jean and Marie start with 10 food and need eight for winter nights. Six ordinary meals, including one at freeze, leave just four for those nights. The plan now explains the predicted shortage on night three. We checked meal costs against actual consumption, including a household arriving on the freeze tick. The village eats exactly as before.

### When is it worth handing off a job?

On The winter road, an ice fisher returns four food in 24 seconds. The shanty frees you from sending them again but takes ten seconds between trips. The difference matters if the sled crew visits the forge and skips the mill. Creek mill feeds the walking party and also sends four food each cold turn to **either** rescue.

Castor replayed the same six opening orders with [the road rules](../Browser/client/src/year/winterRoad.ts). Fish at 0, break the center drift at 4, cut at 8, fish at 24, supply Timber camp at 32 and cut at 36. At 48, fish again or build a shanty. Try one order every four seconds, prioritize fishing below 12 food and supply outposts down to one turn of warmth before hauling.

| Rescue | Fish by hand | Build the shanty |
| --- | --- | --- |
| Walk via Creek mill | Safe in 212s, 22 orders | Safe in 212s, 19 orders |
| Ride via Forge bend | Safe in 212s, 24 orders | 236s, 19 orders, two hard nights and one cold outpost |
| Ride and open Creek mill too | Safe in 212s, 26 orders | Safe in 204s, 24 orders |

Safe means no hard nights or cold outposts and enough for the first cold turn after the convoy. These examples show that opening the optional trail can pay for automation. The result depends on timing. The ice hole and spruce stand now show both work rates before you spend six logs, and the sled barn now states when Auto-sled is holding for Relay post reserves or waiting for a pass crew while an outpost is low.

At La Seigneurie the question becomes **can I spare the sled for cedar first?** Without Voyageurs, one load of cedar and three loads of stone take 112 seconds. Heavy ice lasts only 105. With Voyageurs two loads bring all 12 stone home. Start a cedar run within 21 seconds of freeze inland or 45 seconds at Pine Point and queue stone while the sled travels. You can have both. It still takes planks, workers and a warm winter to finish by the first thaw.

### Do the families need their favorite lots?

**Usually they can manage without them.** Vigie found placements that satisfied both wishes for every pair while leaving the best field and fishing site open. In a separate simulation five of six pairs achieved a warm first thaw with both wishes missed. Even away from the waterfront, Voyageurs bring home six stone per trip. In the 84 seconds founders spend hauling stone, Voyageurs can bring home all the stone and a load of cedar.

Castor [swapped the same two cottage sites](../Browser/seigneury-review.mjs) while keeping the invitation order and the other buildings fixed. Each plan covers 12 invitation orders × 30 placements, including the swaps. A pier provides food. The village builds a sawmill only if neither family saws planks. Of 180 swaps, 112 change how many wishes are met.

| Winter plan | Warm first thaws out of 360 | More wishes turned a loss into a win | More wishes turned a win into a loss |
| --- | ---: | ---: | ---: |
| Haul cedar after the crossing | 236 | 13 | 13 |
| Same, invite the first pair five seconds later | 348 | 0 | 0 |
| Haul cedar and fish once through the ice | 348 | 0 | 0 |
| Fish once and skip cedar | 198 | 42 | 0 |

The clock can outweigh the land. Millers at Mill Flat followed by Carpenters at Pine Point missed the final meal by one food. Inviting the Millers at second 105 instead of 100 put their arrival just after the meal at 120. That saved exactly one food. The player can also fix it by fishing once. The same two sites can have different walking times, so a swap measures the overall decision, including arrival timing.

**Keep the recovery option.** A useful site can save a trip, yet a player who can spare a trip has little reason to care where the cottage goes. The comparison measures four specific plans. It tells us nothing about how satisfying it is to choose a family. If the finale still feels too easy after human play, try making the best waterfront lot double as the best fishing site. Would the player give it up for the Voyageurs?

## What we checked before the changes

- **Recorded play.** Castor checked 78 local journals by replay and checksum on the fixed build. 43 matched, including 14 completions across all six classic chapters. The two La Seigneurie journals used earlier rules. Exclude incompatible replays. These are local recordings, not a count of unique players or a controlled study.
- **Browser.** Castor opened and started all seven through isolated phone-size Chrome, then returned to the map. It promoted Two shores after La Seigneurie. The independent player verified through real controls that Long lots hid the map behind another chooser and that the map still recommended the older parish after opening La Seigneurie. The last village's own card restored it. Opening a chapter changed the pin without earning a completion.
- **Simulation and code.** The designer enumerated placements and ran scenario suites. The development lead traced two early settlements through `game.ts`, the rescue through `winterRoad.ts`, the three larger villages through `longLots.ts` and the family experiment through `seigneury.ts`. The UX reviewer traced saves, backup recovery, menus and endings. Revision counts within one save cannot establish recency across saves. Use local chapter state for navigation and a recorded simulation action for any benefit that affects a run.
- **Presentation and whole game.** The visual reviewer inspected 16 phone captures. Distinct terrain and the illustration of the falls help, yet the first three menus bury it under links. The following three share four hands, six logs, eight food and two beds. Keep visible work and a readable delivery at high speed. Native campaign navigation already offers onward play and tending. Public challenges and Creative serve different goals. Keep free arrangement, avoid carrying over the full building catalogue or unrelated needs. Native play, physical iPhone, new audio listening and human reaction to this route remain unobserved in the baseline pass.
