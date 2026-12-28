# Two shores, before the ice — Is the village worth finishing?

December 28, 2026 · Five independent read-only reviews · Game `a7f981e` · Browser `2B62FCC2BCF6`

**Keep one finite village for Simon's playtest. Revise misleading recovery advice. Hold expansion.** Simon enjoyed the first year of an earlier build. He missed how to invite people and when the game was done. Agent play now reaches a definite end. How much he cares about hosting it is still unknown.

## What the work buys

The most promising moment is seeing a precarious winter become manageable because of an order the player chose. Vigie saw the supper forecast change immediately after sending someone to cut cedar. Food and logs already in store did not change. The people coming home made the difference.

The designer tested this with a mixed farm and pier opening in Node. A prepared village could finish with four orders in 88 simulation seconds after thaw. At 628s, supper left four food and six logs. Keeping grain on hold led to one difficult night. Releasing it while roofing gave the same supper time and stores with a warm winter. Repairing the fishers' homes during roof work protected winter too. Preserve these alternatives, the shared canoe, fuel savings from occupied beds, and the choice of hall.

The opposing case is busywork. In five completed agent recordings that replayed under these rules, cutting, fishing and sawing accounted for 6 of 13, 9 of 14, 17 of 24, 19 of 28 and 40 of 52 orders after first thaw. Three suppers forecast a food shortage. These were different routes and some were deliberate stress cases. The records do not tell us whether a player enjoyed the labor, understood the risk or simply wanted to finish. A sixth replay ended before supper. An older recording from before the current save format failed the checksum and was excluded.

## What the reviewers saw

* **Playtest.** The evaluator used ordinary controls at 402 × 740, sent three of five food to the woodcutters before gathering anything, and recovered from an empty pantry. At 135s the player ordered fishing. At 140s the summer sheet advised fishing. Following that advice offered only Cancel and Back because Louis was already fishing with 16 seconds left. A reload preserved both jobs, debt and river progress. Revise this contradiction. Keep a risky opening and automatic relief.
* **UX.** Named previews, the invitation and the finite table work in the reviewed stills. The completed hall becomes quiet among busy pins. The gold goal is a fallback. The line about food before freeze may sound like a deficit even when current deliveries suffice. Observe an unaided return before sending the goal directly to the supper sheet. Preserve access to the checklist.
* **Visual and audio.** The ten places, fish dish and lanterns give the chosen shore a payoff. Five people can bunch at the fire during ordinary play. The fire responds to cold, but hunger has little visible effect. Keep the river framing and manual camera. If players miss relief, compare a visible handoff at the fire with the current return walk at 1× and accelerated speed. Reject it if it distracts from the next decision. Earlier audio excerpts and current source informed the review. The site 2 sound now uses the paddle cue.
* **Engineering.** Keep the same rules for play, prediction and replay. A mark before a pier order and another after it both replayed after a cancellation made in the same paused second. A matching final checksum cannot determine that sequence. The new [recording summary](../Browser/year-summary.mjs) flags this ambiguity and labels retained counts. Two uses reconstructed three active jobs at the busy reload and isolated a much longer 52-order stretch after thaw. Reuse it before building another replay viewer. If a disputed moment still cannot be reconstructed, record the order index and client build with future marks. Test interrupted updates separately from ordinary offline reloads.

## Alternatives and decision

The five reviewers found a promising, limited case. Vigie would freeze the build. The independent playtester found a real reason to revisit a summer instruction. Keep economics and content steady. Verify the conflict with and without an incoming catch. Avoid a new prompt when a short statement of what is coming would do.

If the player feels done at the first thaw, consider replacing the frame and roof sequence with a shorter gathering organized around the households helped. Let their promised deliveries arrive visibly at the table. Compare the same first winter and costs against the current two-site project. Favor the alternative only if players anticipate who is coming and still value the work they did. A mandatory second winter would extend play without testing that question.

Keep the native campaign's land conflicts, public Normal's cost pressure, Relaxed tending, Creative placement and the earlier browser supply boats as comparisons. Their larger catalogues and recurring service checks would obscure this test. Fixed sites restrict authorship. Revisit geography before adding more levels if the second opening has no appeal.

**Evidence limits.** The reviews combined direct early browser play, replay, simulation, source, candidate stills, earlier presentation evidence and prior assessments of older modes. Vigie separately finished, reloaded the gathering and returned to tending on this build. No fresh native campaign or Creative play, physical iPhone, live speaker mix or owner preference test was observed. An installed older offline copy during a partial update remains a separate risk.

## Follow-up on the playable revision

Game `00d7d3d` · Browser `5B73C037ABF9` · The [verification notes](CHECKPOINTS.md) cover the corrected worker controls, summer advice, supper wording and interrupted background update.

**Vigie's uninterrupted run.** The first stretch felt routine when the second house and last fishing trip were queued at 368 simulation seconds. The first recorded switch to 3× followed at 376s. The player skipped the prepared winter and returned to 1× to compare shores, welcome two neighbors and organize the roof crew, then reconsider supper. The village served bread at the island hall in the second autumn. Of 19 orders after thaw, 13 were cutting, fishing or sawing. Vigie still found a reason to slow down. These are agent impressions and simulation times.

**Castor's comparison.** At the first supper check, 823s, the village had 25 food, eight logs, 24 grain and four planks. Either supper forecast a fuel shortage in 197s. I replayed all subsets of the six following orders, retaining their original times, and tried both menus at 866s. I then ran to thaw without additional orders. All 128 combinations were legal. The forecast agreed with the presence or absence of a difficult night in every branch.

| Orders before serving at 866s | Hard nights after the harvest supper | Hard nights after the bread supper |
| --- | ---: | ---: |
| Wait without orders | 3 | 3 |
| Cut birch and pine | 0 | 1 |
| Cut birch and cedar | 0 | 0 |
| Cut birch and pine, fish once | 0 | 0 |
| Vigie's three cuts, two fishing trips and one delivery to both fishing homes | 0 | 0 |

Here the bread supper spends fuel directly. One catch can also spare oven fuel. In this village there was more than one way out, and the meal itself mattered. That supports keeping the forecast and leaving both menus available. Whether Simon wants to make that choice remains the open question.
