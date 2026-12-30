# Pointe-aux-Roches · December 30, 2026

## Integrated decision

**Keep the headland for Simon to try. Hold expansion.** The most convincing moment in independent play was dismantling a working granary to heat homes after sawing away the firewood. The weakest was a final forecast that could safely be ignored. Helping families across the water gives the village a purpose. Whether it changes how Simon lays out that village is still open.

The first revision replaced a second charter with two voyages. A phone-sized evaluator on `bf92692` sent provisions twice using a field, oven and manual fishing. Clearing Maple doubled the winter log bill from four to eight. A sheltered house helped recover. Only after winning did the evaluator discover that a West pier changed two hard nights to none. The next build brought that forecast into the confirmation, included the home reserve in the goal, and brought the islanders’ reply out of the recap.

### Five independent reviews on f50e3c9 · A8A519E277DB

- **Ordinary controls.** The fresh 402 × 681 Chrome player also skipped both piers and the wharf. Provisions went out six seconds before freeze with four safe nights still forecast. After milling too much, the player salvaged three logs from the granary and ice-fished through four warm nights. The second boat carried building supplies with three safe nights forecast either way. The departure and letter felt rewarding. Winter drove the change of plan.
- **Design.** A two-pier village with a quarry sent building supplies at 423 and 649 seconds with no orders between. The same settlement at 405 could wait and send both types at 555, risking one hard night. Affordable conversion has value, but the island makes the same second request either way.
- **Development.** A slower farm-only simulation bypassed the entire shore and still finished. Its last load turned zero projected hard nights into three. Keep that freedom. No compulsory winter, wharf or delay. The forecast matters most to someone who wants to keep tending.
- **UX.** The player and reviewer separately flagged a prompt to get twelve beds with ten already housed. The player also caught the lost future windbreak at Maple. The reviewer found the building supplies confirmation showed unchanged food and logs instead of materials spent.
- **Presentation.** At normal speed the barge visibly exchanged boxes for barrels. The dock label identified the goods. The small sail and the island reply distinguished relief from trade. Keep the immediate reply for now. Delaying it until the animation ends may hide it from a player who has already returned to work.

### How much can a decision change?

Castor branched one simulation at 336 seconds. Ten housed neighbors, two piers, 24 food, 21 logs, 12 planks and two ice-fishing trips underway. The first boat had carried provisions. All five branches survived winter without a hard night. Times below are simulated seconds from the start, with the last boat sent as soon as possible under each plan.

| Next decision | Last boat | Departure |
| --- | --- | ---: |
| Leave both piers running | Provisions | 627 |
| Order three extra ice-fishing trips | Provisions | 559 |
| Open the quarry | Building supplies | 624 |
| Open the quarry and shore it up with planks | Building supplies | 520 |
| Convert West, cut wood and trade logs three times | Provisions | 517 |

Across 220 scripted runs (11 plans, five cargo policies and four order intervals), all 20 two-pier runs without farms or trade had over 160 simulated seconds between the penultimate and final orders. None of the 20 West conversions or 20 wharf-plus-farm runs did. Time jumps and safe winter sleep can compress those gaps. These are policy comparisons, not measures of player boredom or proof of an optimal strategy.

**Response on `fe2129d` · `EE89FA51EC0C`.** Match the crew hint to the current voyage, identify shelter lost on empty house sites, show ice fishing at frozen coves and compare the actual goods loaded. Verified all four through isolated Chrome. Keep the first three villages’ distinct bridge, bell and rescue objectives and the fourth’s specialization. Leave native public and Creative free arrangement separate. The integrated review used source and existing evidence for those modes. No new native playthrough, real phone performance measurement, speaker audition or human Level 5 preference is claimed.

**What would change this decision.** If the player waits for a second counter to fill after understanding both choices, test an island need shaped by the first delivery. If they value building freely and ignore the cargo, consider cutting the repeated delivery. Check the existing order recording and the player's reaction before adding another mechanic or more tooling.

## Earlier comparison with a charter

**Revise the two coves.** Five independent, read-only reviews of `c29fa57`, browser build `98197821AC64`. Keep the option to give up a productive fishing pier in exchange for trade. Change what each cove offers and what the village is trying to do. Two fewer shore sites alone leave much of The long lots intact.

### What we knew

Simon enjoyed choosing which working lots to sacrifice, trading by barge and saving woods in Level 4. His [recorded run](NEXT_CHUNKS.md) verifies where those choices mattered. Earlier he liked gathering supplies for others. He recognized the repeated layout in the original second village and found the rescue in Level 3 visually distinct but hard to influence. **No human has assessed this Level 5 candidate.**

- **Playtest.** In fresh phone-sized Chrome (402 × 681), the evaluator canceled a clearing to free a hand, built both piers, then gave up East for two logs and a wharf. Keeping Maple later sheltered a house, a benefit discovered by accident. Ten stone and twelve planks bought 24 food. With 45 of 40 winter food and 26 of 4 logs, the village could finish in Year 3 spring without clearing, growing wheat or baking. The pivot was satisfying. Neither shore stood out and eight to ten neighbors often idled late. The hall gathering worked, but the confirmation promised a different festival. Spring announced wheat in a village without fields.
- **Design.** In one scripted comparison with seven seconds between actions, converting a second pier finished at 553 seconds without hunger. Saving the berth took 826 seconds with six hunger rescues. Castor's separate comparison could tie at 553 by fishing manually nine more times. An inland route worked without fishing. Those are examples, not estimates of typical completion times. Reserving the berth needs a real early payoff.
- **UX.** The Coves button finds one site and hides the comparison. Expose the shared catch, next refill, pending construction, effective yields, cost of conversion and permanent commitments before spending. Preserve prices when hands are busy. Never infer a fishing village solely from zero trade.
- **Development lead.** Scripted farming finished in 426 seconds with either pier or both. The extra food displaced baking. A charter could pass after selling all homes. A barge accepted one second too late was silently refunded at freeze. Canceling a catch across a seasonal refill inflated the new stock. Castor also reproduced a second job on a frozen pier with a boat still returning, and a pending wood yard falsely increasing the projected yield next door. Fix these boundaries in the shared rules and cover them with replay and focused tests. Check render cost with an open sheet before changing the render loop.
- **Visual and audio.** The phone still and source show a nearly straight shore with only about nine pixels of point, repeated markers covering buildings and idle positions near water. Shape two actual inlets around a projecting rocky landing. Show boats traveling with cargo, let the built structures read and time existing sound cues to departures and arrivals. Motion and sound still need direct verification.

### Whole game and limits

Keep the bridge and earned mill automation of Two shores, the land choices of Cap aux Pins and the travelers and staging of The winter road. Leave the charter festival in The long lots. The earlier native campaign's longer production and needs objectives, public village deliveries and Creative free building provide useful comparisons for direction and expression. Their broader building menus would dilute this shore decision. Keep free arrangement there. Preserve the seasonal controls and separate local saves. The broad comparison uses prior player evidence, existing reviews and source, without a fresh playthrough of those modes. Only the playtest reviewer interacted live with this candidate. No physical iPhone or speaker audition was part of this review.

### Initial decision

Try [one revised headland](NEXT_CHUNKS.md). Give the richest fishing berth the cheapest path to early trade. Let the village send aid from the point using either surplus, replacing the repeat charter. Keep farming and the affordable pier reversal. If the same opening wins every comparison or the voyage amounts to waiting for a counter, retune or cut it before adding content. Use the existing replay, touch driver and simulation checks. The missing evidence is a fresh player's reason to change plans.
