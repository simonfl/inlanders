# What should the next village let me do?

January 2 · Castor and Vigie · baseline `4aa49b9`, browser `89730A95FDAC`. Simon asked for a campaign review, an order and a judgment on reusable mechanics. This is a design decision for the browser game. The earlier prototypes, native stories, public challenges and Creative remain separate.

## Decision

Keep independent villages. Show one recommended journey with room for a longer optional bell charter. Every stop should give the player a new decision they can name before entering. At baseline, a victory records a local memory, such as the meal, rescue method or cargo. **No victory grants another settlement a new ability.** The strongest opportunity for a genuine connection is the island that receives aid at Pointe returning the favor at Sault.

| Suggested stop | What the player earns or learns locally | What changes in the next settlement |
| --- | --- | --- |
| 1 · Two shores | Start with your own orders to cut and fish. Build a yard or pier to take over. Shelter six and help four island homes. Hold a veillée after thaw. | Where to keep trees starts to matter as much as how many logs they contain. |
| Optional · Cap aux Pins | Open ground, keep woodlots productive and put the sawmill on standing orders. A quarry, quay and tower make room for ten and an eight-person hoist. | Reinvest planks in a quarry or keep them for houses. The parish offers more ways to spend the same ground. |
| 2 · The long lots | Plant houses behind windbreaks, shorten trips with a granary, trade from a wharf. Choose two pillars among bread, trade and a warm winter. | A prized cove can feed the village or accommodate trade. |
| 3 · Pointe-aux-Roches | House six for the first boat and ten for the second. Send food or repairs without leaving home short. A wharf is optional. | Decide what the falls should make before committing to one convoy. |
| 4 · Sault-au-Moulin | Give the chute to a water sawmill or gristmill. A bridge shortens the portage. Either cargo remains possible with either wheel. | Shift from producing a surplus to getting supplies through snow with scarce hands. |
| 5 · The winter road | Reopen outposts and keep their fires lit. Cut a path for six walkers or spare four hands by arranging a sled. Cold comes in turns. | The next winter opens a transport route instead of closing one. |
| 6 · La Seigneurie | Pick two craft families. Choose where their work is strongest. Spend the ice window on stone and cedar to unite the banks before thaw. | Revisit with a different pair and see which jobs, lots and winter trips change. |

### Why this order is worth a test

Vigie proposed moving the Cape off the critical path and following the rescue with ice hauling. Castor initially favored the old order. The independent UX and visual reviewers preferred to keep the Cape as a teaching step and offer Winter road as a side trip. The designer would also move Pointe aside unless a first shipment shapes a later decision. The playtester favored the old sequence and found Pointe's second ten-bed climb weak. These are competing interpretations of the same game.

The Cape teaches clearing, quarry investment and scale. It also repeats the supper requirements before three more villages ask for ten beds. Its one compatible recorded completion took 1,349 simulation seconds. The most recent compatible Two shores and Long lots completions took 647 and 802. This is a reason to **try** a shorter route, with a very small sample. Restore the Cape as a main chapter if new players reach the parish unable to plan planks, stone or clearing. Move Winter road aside if its different clock and one-off outposts interrupt the campaign more than the rescue refreshes it.

## Where the middle still repeats

The clearest warning comes from **when the sixth neighbor moves in**. In the latest compatible completion at each of the three coastal villages, that happened within 16 seconds of the same first thaw. Each settlement starts four people with two beds, 8 food and 6 logs. Two houses and an invitation lead to six settled. The river closes to invitations during winter. The new order alone cannot fix a shared opening.

| Village | Six housed | Ten housed | Finish | Ice fishing orders with a safe forecast |
| --- | ---: | ---: | ---: | ---: |
| The long lots | 404 | 441 | 802 | 15 of 15 |
| Pointe-aux-Roches | 404 | 578 | 584 | None placed |
| Sault-au-Moulin | 416 | 569 | 569 | 4 of 7 |

Times are simulation seconds. The [read-only report](../Browser/campaign-review.mjs) checks each recording against the simulation and evaluates winter **before** an ice order. Safe means no hard nights forecast for the rest of that winter. Surplus may still be worth gathering. In the other Long lots completion all 11 ice orders also came with a safe forecast. Before adding automation, check whether players know when they can stop, and whether stockpiling is a deliberate plan.

**Would a smaller crew help Pointe?** In the recorded route, the first provisions were affordable at 128, four people had homes at 215, and the first boat left with repairs at 416. Seven orders separated it from the last boat. Castor tried a four-person gate in memory on the three [scripted island routes](../Browser/headland-checks.mjs). Only the farm route changed. It could now send at 144 instead of 227 and win at 272 instead of 487, skipping winter. Both repair routes still sent their first cargo at 400 or later. Keep the six-person gate for this comparison. The next question is whether the destination can give players a real choice between repairs and food while they're still deciding what to build.

## One earned change in the next village

In the revised route the two Pointe relief boats earn one paid exchange per Sault settlement. A skiff from Île aux Pommiers appears below Basin landing. Use it to get bridge stone while keeping both shores for fish, or rely on a quarry or regular barge route. The bridge costs 4 stone and 6 planks. No buildings, people or stock carry over.

| At the landing | What comes back | Cost of that choice |
| --- | --- | --- |
| Send 6 planks | 4 stone and 12 food | Spend a full water sawmill batch. Saw another before building the bridge. |
| Send 22 food | 4 stone and 6 planks | Keep a meal per neighbor. Those are expensive materials compared with a wharf, where 14 food buys 4 stone and 8 planks repeatedly. |
| Keep the cargo | The island offer stays available in open water | Build a wharf on one shore, or haul quarry tools up the long path first. |

**Why these prices.** Vigie proposed two cargos. Castor compared them against the same scripted openings. At 12 food the sawmill village could buy the whole bridge before producing planks, even though planks were its specialty. Both reviewers checked the revised prices. The sawmill route with a plank exchange ordered its bridge at 132 seconds and quarry at 166, reversing their order. Without it the quarry came at 92 and bridge at 268. Both departures were at 491. A gristmill village with a regular sawmill and two fishing piers could now finish in 509 seconds without building a quarry or wharf. The original one-wharf route also won, in 559 seconds. These are example policies, not optimal times or evidence of enjoyment. See [route comparisons](../Browser/rapids-routes.mjs) and [rule checks](../Browser/rapids-checks.mjs).

The benefit depends on a completed Pointe save on this device when ordering. After payment the Sault trace owns the trip. Resetting Pointe cannot revoke cargo in transit or allow a duplicate delivery. Canceling before completion refunds the cost. A fresh Sault can earn its own visit. Test for a player remembering who sent the boat, weighing both offers or deliberately keeping a different waterfront. If it becomes a routine fastest opening, revise or remove it.

## What to reuse

**Keep** the parts Simon has singled out in play. Repetitive gathering becomes automation. A tree can be land, heat or a permanent windbreak. Trade uses things the village might still need. A household can do a job that would otherwise cost a plot. The previous two La Seigneurie runs support household choice. They predate the revised winter and cannot establish that the latest balance works.

**Revise** the road between settlements. Make the next decision visible at the celebration. Give new players one obvious way to start and one exit to the river map. Returning players should find the village they last played. Their old settlement must survive the trip. A separate map URL or label is insufficient if reaching the next chapter still means hunting through menus.

**Test a reciprocal visit before a new production chain.** The visual reviewer proposed giving the people of Île aux Pommiers a reason to sail back after receiving aid. Test whether a one-time exchange at Sault changes a waterfront or mill decision. It must cost the player something useful, be visible at the landing, and leave an independent start viable. Does the benefit change what gets built, or only save time? Prefer the former. A source reset must never duplicate a shipment.

**Defer** a new iron stock, forge, extra household and another campaign map. Vigie's proposal has a strong idea inside it. Improving a workplace in place lets the player save land by spending materials needed for heat. Quarry shoring and refitting the wheel already supply comparison cases. Prove the value of that choice before paying for a new material across four simulation engines. The development lead's alternative, a household working a nearby site, is worth testing only if freeing a worker actually matters. The designer found all six pairs could satisfy both site wishes while leaving the rich field and a fishing site open. Tighter geography might accomplish more than a fifth profession.

## What we checked

- **Recorded play.** Castor checked 78 local journals by replay and checksum on the fixed build. 43 matched, including 14 completions across all six classic chapters. The two La Seigneurie journals used earlier rules. Exclude incompatible replays. These are local recordings, not a count of unique players or a controlled study.
- **Browser.** Castor opened and started all seven through isolated phone-size Chrome, then returned to the map. It promoted Two shores after La Seigneurie. The independent player verified through real controls that Long lots hid the map behind another chooser and that the map still recommended the older parish after opening La Seigneurie. The last village's own card restored it. Opening a chapter changed the pin without earning a completion.
- **Simulation and code.** The designer enumerated placements and ran scenario suites. The development lead traced two early settlements through `game.ts`, the rescue through `winterRoad.ts`, the three larger villages through `longLots.ts` and the family experiment through `seigneury.ts`. The UX reviewer traced saves, backup recovery, menus and endings. Revision counts within one save cannot establish recency across saves. Use local chapter state for navigation and a recorded simulation action for any benefit that affects a run.
- **Presentation and whole game.** The visual reviewer inspected 16 phone captures. Distinct terrain and the illustration of the falls help, yet the first three menus bury it under links. The following three share four hands, six logs, eight food and two beds. Keep visible work and a readable delivery at high speed. Native campaign navigation already offers onward play and tending. Public challenges and Creative serve different goals. Keep free arrangement, avoid carrying over the full building catalogue or unrelated needs. Native play, physical iPhone, new audio listening and human reaction to this route remain unobserved in the baseline pass.
