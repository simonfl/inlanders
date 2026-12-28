# Cap aux Pins · integrated review

December 28, 2026. Five independent read-only reviewers evaluated game `f6dc437`, browser `1D8F75A3F3FA`. The harness at `237a911` adds captures across the autumn recap. Castor evaluated the reports and replayed the candidate separately.

## Decision

Keep **Two shores** and **The bell of Cap aux Pins** side by side for Simon. Fix the last-load conflict, misleading construction goals and risk of losing an unsaved village before switching. Hold new levels. Vigie finds the collective work convincing. All five reviewers find the overall direction only partially convincing. I agree with both on different questions.

The best moment is giving a village an intention, watching it become capable of doing that work on its own, then seeing the people you helped return for a shared task. That happens at the first pier or wood yard, the standing mill order, the new quarry teams and the lift. The weakest part is the long prescribed sequence between them. Two shores offers a real choice of hall site. Cap aux Pins gives the player more land but only one final route. A house on most lots changes little once the builder returns. We have evidence that Simon enjoyed finishing the first village. He has yet to judge the second.

## Where the evidence disagrees

* **Design.** One standing mill order handled either scripted finish. Shoring advanced the comparable supper from 1038 to 861 simulation seconds. Delaying island help still allowed a safe finish. Bread, fuel, heating and fish compete for a plan. Stone only has value on the way to one landmark. Adding another material would intensify the checklist risk.
* **Independent playtest.** In isolated Chrome at 402 × 740 the player checked the tower and bridge, cancelled a mistaken clearing, then tried a fresh start with four simultaneous clearings. At 40 seconds the village had 12 logs, four new lots and all five starting food. That can finance a mill and bridge before the first meal. Vigie had previously left five woods standing and used every cleared lot. Both are legal. The discovery of one efficient opening does not justify making it slower before observing Simon's approach.
* **UX and onboarding.** The long goal list concealed the return action and duplicated the directory. A mill under construction could still send the player to another empty lot for a duplicate the rules reject. Level switching promised local persistence even when storage failed. Keep direct taps, worker focus, winter projections and the ability to choose a lean supper. Put the current project and Back first, follow paid work and explicitly let players stay if saving fails.
* **Development lead.** At four stone short, a two-person trip at ordinary capacity can finish in the same time as a shored one. The candidate spent four of the bell's twelve planks anyway. Castor independently reproduced the lockout at low fuel. Resolve capacity after food work claims hands. Preserve shoring for a lone worker. Completing a stage should depend on the paid job, independent of translated helper labels.
* **Presentation.** The moving bronze bell and the two files pulling ropes explain the value of the new families. The first level's intimate table reads better than a row of backs. The overview has too many similar grove badges around tiny people, and paths converge on one crowd. Keep the river, seasonal contrast and optional close view. A stronger direction is to follow an identifiable household from the quarry to the tower with fewer permanent markers. Reject that if players lose sites or immediately dismiss the view. Stills show the lift. The cue test verifies an audio buffer start. Neither demonstrates how the phone sounds.

## What actually mattered at supper

Vigie's Round 29 journal replayed with a matching checksum. It contains 68 orders through the bread supper at 1637s, including 22 cuts, ten fishing orders and no manual sawing. Vigie took a different path from the automated production fixtures, building neither a wood yard nor a pier. Across this run 390 village seconds had no active jobs. All eight worked together at points after the second invitation, and the hoist occupied eight to ten people for 48 seconds. Those counts include accelerated time and do not measure boredom or human attention.

I replayed the same moment just before supper with ten food, ten logs and eight grain. I added the orders below before serving bread and ran to thaw without further intervention.

| Order before supper | First predicted shortfall | Actual difficult nights |
| --- | --- | ---: |
| None | Fuel in 433 seconds | 4 |
| Cut birch | Fuel in 433 seconds | 4 |
| Cut birch and pine | Fuel in 463 seconds | 3 |
| Build a fishing pier | Fuel in 433 seconds | 4 |
| Build a birch wood yard | None | 0 |

Buying the yard leaves only three logs after supper, yet its future trips cover winter. This is a real reason to reconsider a plan after the tower. The current ending lets the player ignore all four nights. Keep that freedom for this trial. Observe whether Simon cares enough to act on the forecast.

## What would change the decision

If the middle is a wait, replace one compulsory stage with a choice. Spend planks supporting local quarry work or repair island roofs so those families send haulers. Show who helped and keep both finishes. Prefer it only if players anticipate the returning families and change their plans, with no dominant route or new mandatory delay. If the opening becomes automatic clear-cutting, compare the same costs with one woodlot that can remain a recurring timber source or become farmland. Test one question at a time.

Keep the native campaign's competing sites, public Normal's costs, Relaxed tending and Creative's reversible arrangement as comparisons. The earlier browser supply boat made saving for strangers concrete. Leave manual staffing, recurring service checks and large building catalogues in those earlier versions. No fresh native or earlier browser play was conducted for this review. Human iPhone performance, speaker mix and Level 2 preference are open.

## Tooling

Keep one deterministic simulation for play, forecast and replay. The standalone route fixture lets Chrome use the same orders without rerunning the simulation suite in the browser harness. A matched one- or two-hauler test now checks the exact scarce-plank decision. Review two subsequent recordings for how often we still need to hand-build a scenario. Older traces may fail against changed rules. Report the recording ID and continue to other inputs when that happens. Defer a replay viewer and a second simulation stack.


## Follow-up on game `12d9139` · build `29B5695CE543`

The last ordinary pair now saves the four planks. When fishing takes one hand, shoring can still help the remaining hauler. Jobs follow their paid leader. The shortened goal sheet returns to construction in progress. A failed save offers a way to stay and the finished village can hear the bell again.

The seasonal, checkpoint and upriver suites passed, including 160 delayed bell orders and 176 safe winter skips across 420 continuations. Isolated Chrome at 402 × 681 exercised clearing, cancellation, a scripted finish, reload, separate villages, a failed switch write and denied storage. Both private and local hosts served the current build. This covers the revisions after review. Vigie will test the result separately.

## Round 30 · Hold for Simon

Vigie used the ordinary controls at 402 × 681 and 1280 × 800 on `29B5695CE543`. Crossing to a completed Two shores village and back preserved a saw job with two seconds left and a field with 38 seconds left. The goal opened the working mill. With shoring enabled, Luc and Marie brought the last four stone together. The twelve planks remained available to hang the bell. Returning to the gathering left the stocks unchanged.

I replayed the two final recordings against the shipped rules. Both matched their checksums. I counted new automatic saw jobs by their first second of work. A worker can start more than one batch.

| Through the first supper | Two shores | Cap aux Pins |
| --- | ---: | ---: |
| Simulation seconds | 866 | 1623 |
| Manual saw orders | 5 | 0 |
| Standing saw orders | 0 | 1 |
| Automatic saw batches | 0 | 18 |
| Orders from the first thaw | 19 | 41 |
| Of those, cutting or fishing | 10 | 22 |
| Seconds with no active job from thaw | 90 of 326 | 161 of 1083 |

The mill did substantial work. More than half the upriver orders after thaw still went to gathering, including three consecutive cuts before each of the final two invitations. This village used neither a wood yard nor a fishing pier. A player might deliberately trade those buildings for more land and more direct control, or feel stuck repeating chores. A lower fraction of idle simulation time cannot distinguish those experiences. See what Simon chooses once the mill is running. Hold the proposed alternate quarry route until we know which problem, if any, he encounters.

Both play links returned the same build locally and over the private network. The service worker and all 58 files in its offline manifest matched byte for byte. This checks delivery. Device testing on an iPhone remains open.
