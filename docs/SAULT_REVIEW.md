# Sault-au-Moulin · Would the other mill change the village?

December 31 · Five independent read-only reviews on `e81f1c9` / `4EDE2ECEC4B0`. [Playable release](http://127.0.0.1:5180/seasons/?level=6) at `84edf46` / `D7EE23304F3C`.

**Keep the choice at the falls. Leave replay appeal open.** A logging village can keep three woodlots and make its own planks. A farming village can trade dinner for construction supplies. Both have a reason to care about the same bend in the river. The best decision we saw came when food earmarked for a meal would buy a bridge.

## Observations

**Simon.** On The long lots he enjoyed arranging homes, trading and deciding whether a woodlot was worth clearing. His latest return felt fine. In a replay without his last six ice-fishing orders, the village could still charter at 800 seconds. This prompted a test of a departure the player orders and a preview of what stays home. Simon has yet to judge Sault-au-Moulin.

**First independent agent play**, `ab457d6` / `D9B59F70D93F`. The tester chose the water sawmill, invited a pair just before freeze and used ice fishing to save winter. Even the trade wharf needed planks. Why choose a gristmill? Vigie and Castor opened the east quay to construction with logs. The first opportunity to sail now pauses the clock even at 6×.

**Independent playtest reviewer**, using ordinary controls in a fresh 402×681 Chrome session. A different agent chose the gristmill, exported 14 of 16 food before dinner and went fishing while wheat grew. They built a sheltered house before the bridge, cleared one woodlot, planted two fields and traded three times. They skipped both quarry and sawmill. After sending provisions, they kept tending through thaw. Loading left 15 food. The village entered spring with 10 food and 7 logs, as forecast.

The strongest objection came from that same run. Four people built ten beds. The player welcomed three pairs for six grain in a single pause. **Ten hands stood idle at launch. Only the canoes were ready.** Two feasible routes do not guarantee a dilemma at the dock.

## Decisions from the review

**Game design.** Keep trade flexible. In a scripted gristmill village, the same orders through 401s let canoes leave at 517s without further preparation. Trading food at 421s and 457s instead buys a raft by 485s. Both forecast four safe nights. The designer found a competitive sawmill plan with ice fishing and a second pier. On the revised rules a branch from the same 22s opening launched at 491s, kept three woodlots and slept warm for two winters with no fields or imports. These examples establish viable alternatives. They cannot establish an optimum or which route a player will prefer.

**The ending.** The designer proposed withholding the letter until thaw and playing through a threatened meal. The playtester preferred asking the newcomers to load the boats while other jobs compete for their time. Either could prolong play after the interesting work ends. Keep one decisive departure, let the village continue, and show the crew bringing the final load to the dock. Avoid a compulsory loading timer or a perfect-winter requirement.

A delayed departure shows both the value and limits of the forecast. At 593s in the trading village, we compared the following actions at the same instant.

| Choice | Result at home with no further orders |
| --- | --- |
| Send the raft | Four safe nights |
| Send the canoes | Two food short on the fourth night |
| Export ten stone, then send the canoes | Four safe nights. The raft is now six stone short |

The warning can change a decision, but players can wait it out. The designer found both loads safe by 917s without intervening orders. We also tried sending the risky cargo and staying to help. In the released phone layout, after a scripted setup, we used the regular controls to sail, mark the moment, continue at 6× and fish once at freeze. Jeanne brought back three food. We slept until thaw and had one food left. The save restored exactly offline at 800s and after a trip to Level 1.

**Development.** The reviewer made the bridge and housing through imports and built an unused wheel last. Preserve that expensive shortcut. A compulsory production count could turn it into a chore. A separate flaw affected survival. Starting a grinding job one second before freeze let a worker make flour on a stationary wheel. Engineering and audiovisual reviewers reproduced the mismatch. New villages require time for the outward walk and the work itself. A finished load can return over the ice. Old recordings retain their original rules.

**Onboarding.** Two recipes spend all six starting logs. Keep the alternatives side by side, preview their inputs and show both cargo costs from the opening. The 320-pixel layout made the final shortfall readable. At the mill, canceling a batch silently stopped later work, while adjusting a reserve could resume a paused workplace. The revised controls distinguish finishing from refunding. New settlements preserve a pause when the player changes a reserve. The selected workplace stays open.

**Visual and audio.** Keep the gorge, waterwheel and lanterns. The reviewer could distinguish the grind, saw and bell over the music. The worker disappeared against the wall and idle neighbors crowded the landing. The revised village shows a batch taking shape on a bench, then traveling on a shoulder. Pairs gather along the basin road. A carrier lowers the last load aboard and the blades dip in time with the water sounds. This connects the production choice to the send-off. It remains uncertain how much a player can follow at 6×.

**Changing course.** A winter refit in Chrome exposed a dark dismantle label on a dark button. The confirmation now shows the refund in cream on brick red. The objective and convoy panel acknowledge construction as soon as the player orders it. They wait for completion to award the check. The wharf stops suggesting stone for a bridge already paid for.

In that test, we used touch controls to replace the sawmill, recover three logs and spend six on a gristmill. Switching tabs at 6× paused both the build and the ice fishing. An offline reload restored both jobs at 289s. We replayed the remaining orders to 549s and sent the canoes by hand with four safe nights forecast. A reload restored the completed voyage.

**Switching levels after a pinch.** In mobile Chrome emulation on `59D19B13ADDF`, we could pan after a pinch in Sault-au-Moulin. After sailing back to Pointe-aux-Roches, the new map received only clicks. A 53-pixel drag moved the view zero pixels. With a passive touch listener on the window, the same route let us open the west cove, pan, return to the falls, zoom again and open the wheel. This is a separate reproduction from Simon's earlier report of a swipe zooming the map. Real iPhone behavior remains unobserved.

**Replay and saves.** Of 72 archived playtest recordings, 39 matched their recorded checksums on the pre-session commit `b1b28cd`. All 39 produced identical final states on `a594e40` and `84edf46`. The remaining 33 already failed the baseline check. We left the originals untouched. In a separate, disposable Chrome profile, canceling a restart kept the completed raft village. Confirming it let us begin again with a gristmill. That village restored offline at 26s, and Cap aux Pins still had its quarry and sawmill working at 450s.

## Before owner play

We kept the rules and music from `a594e40`. An independent runtime evaluator and a visual and audio reviewer assessed the first polish pass on `5aa9fa4` / `635FAE2AA459`. One delivery was easy to miss at 6× when summer arrived. We now count down the label only while the game is visible and the dialog is closed. On the release build, the sawmill delivered six planks, the summer sheet stayed open for several seconds, and the count was still visible after dismissal. The label returned to the mill name while paused.

Vigie distinguished the two mills with a stone and a stack of boards, carved the bluff and added movement around the upper landing. Castor added a separate landing sound for each load. The Falls button shows missing supplies and the convoy compares winter nights alongside the cargo. The opening and both letters have their own river prints. Each letter describes what a family upriver did with the shipment.

In isolated Chrome, a two-pier village sent a raft at 491s. The trading village at 593s tried the stone trade above and sent the canoes. Both restored exactly offline before and after departure. At 320×568 both manifests, confirmations and replies fit without scrolling. At 1280×800 and 1366×768 all ten neighbors fit in the activity panel. These checks used scripted positions and browser controls. Simon has yet to play this version.

**Input caveat.** In two Chrome tests switching between desktop and phone emulation, a drag just after entering Level 5 from Level 6 did nothing. The instrumented attempt recorded no touch or pointer events at the page. A repeat of that sequence, direct entry to Level 5 and a phone-sized pass through all six levels worked. The cause is unresolved. Keep this separate from the previous stuck pinch report. In Level 6, cancelling a pinch and dragging moved the map by 47 pixels with unchanged zoom.

## Across the project

Keep the geography that changes a plan. Two shores and Cap aux Pins give people a reason to gather, but share much of their production progression. The winter road changes the rhythm most through its rescue routes. The long lots risks a checklist of pillars. Preserve its scarce land and freedom to repurpose a working lot. Pointe-aux-Roches makes the first shipment change the second. Sault risks feeling like another housing and shipping exercise if players never consider a different wheel.

Starting over, build around a few settlements whose terrain and neighbors change what the player wants to make. Retain the earlier browser comparisons for grove delegation, crossing repair and timed relief. Borrow the native campaign's household intimacy and land conflicts and Creative's freedom to rearrange. Leave repeated meal quotas, service administration and large desktop drawers out of phone play. Keep Normal, Relaxed, Creative and the previous campaign available. Defer another map and an engine change.

**What would change the decision?** If the wheel is clear and the villages still feel interchangeable, replace the repeated housing requirement before adding another resource. If the mill changes the plan but arrivals feel pointless, compare a reversible loading party against this version. Keep it only if it changes when people settle or what they ship. Try the longer homecoming only if a player understands the danger and dismisses it because departure ends their responsibility. Drop it if it encourages another year of waiting.

## Tools and limits

1. Protect the alternatives with focused checks. A legal two-pier counterexample and exact freeze boundaries belong in `Browser/rapids-checks.mjs`. The analyst can repeat these comparisons without building another browser session.
2. Extend the existing recording summary. A mark includes every order in its second, so a trade before or after departure once required a manual replay. `Browser/year-summary.mjs` now reconstructs the alternatives at the actual decision. Two disposable recordings took about 0.2s each to check and matched the winter actually played. Verify against the next owner recording. Keep this if it removes the manual reconstruction. It adds no player telemetry.
3. The local review driver now lists usable tap selectors. Check missed selections on the next two phone sessions. Defer a general replay platform, new editor and first-production timeline until the lack of that evidence blocks a decision.

Only the playtest reviewer used the fixed candidate's controls directly. The other reviewers used source, scripted simulations and stills. The audiovisual reviewer also heard mono browser captures at 1× and 6×. Castor checked revised movement in timed frames and listened to the browser mix. The review of earlier modes was indirect. No new native runtime, physical iPhone, speaker balance or human enjoyment evidence.
