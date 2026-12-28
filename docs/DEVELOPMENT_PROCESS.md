# Development process reset

Adopted November 8, 2026 under the user's instruction to reconsider the whole process. This supersedes checkpoint batch planning and the every-ten review cadence. The existing game at 249 is the baseline for bounded experiments.

## Diagnosis

We rewarded delivered increments, generated long lists of plausible improvements, and repeatedly reviewed similar evidence. Reviews correctly identified a weak loop yet permitted another batch of local repairs. Source inspection, scripted success and screenshots accumulated faster than knowledge of what the owner enjoyed. Five perspectives on one evidence set cannot supply five independent observations of player experience.

The latest bridge proposal also reflects implementation convenience. It may create a satisfying spatial puzzle or an irritating artificial penalty. The user's positive response to grove renewal suggests a separate source of enjoyment in expressing an intention and watching useful work happen. Both deserve consideration. Difficulty, reconsideration and efficiency are optional design goals. Calm mastery, anticipation, expression and attachment can carry the game too.

## One active question

Before implementing, write a brief experiment card in NEXT_CHUNKS.md with:

- The moment we want the player to enjoy and why it might matter to this owner.
- The strongest competing explanation for the current problem.
- The smallest playable comparison and the existing baseline.
- What observation would support the idea, what would disprove it, and its time budget.
- The minimum presentation needed for that experience to be judged.

Keep one challenger active. Budget one focused development session, at most half a day, before reassessing scope. A prototype can reuse existing code or replace it entirely. Prefer whichever gets the experience into playable form sooner. Every change must serve the active question or remove a blocker to trying it.

## Build, observe, decide

The owner clarified November11 that they primarily provide feedback and the lead is in charge. Translate that evidence into a concrete decision and tested revision without asking the owner to micromanage the solution. Holding expansion for experience evidence does not mean leaving an actionable reported problem as an explanation or a proposal. Choose and execute the bounded response; seek input only when it is genuinely necessary.

The builder makes the slice usable and verifies relevant mechanics, failure recovery and current-format saves. A fresh evaluator then uses ordinary controls, attempts an unintended shortcut and tries a recoverable mistake. Report scripted simulation, direct UI interaction, motion inspection and human play separately. Source review alone cannot satisfy the interaction step.

Prepare a fresh start that launches in one action. Ask the owner for roughly 10–15 minutes per design decision, at a convenient time. Provide a neutral premise and functioning controls. Observe intention, confusion, anticipation, moments worth watching, voluntary continuation and what they want to try next. Two useful questions are “What felt worth doing?” and “What would you try next?” The owner owes no metrics spreadsheet or formal bug report.

Record keep, revise or drop before expanding the idea. Allow one focused revision when observation identifies a specific obstacle. If a clearly understood experience still feels empty, replace the idea. If evidence is unavailable, leave it provisional and hold expansion. A repeated unsupported hypothesis cannot earn another cycle through new wording.

A promising first run earns a second play or a fresh layout. Expand the game only when the pleasure survives that return. Then harden the chosen slice, add one experience that builds on it, and evaluate again. Avoid endless prototypes by resolving one question before opening another.

## Presentation and tools

For a game about watching a settlement, timing, motion, sound and visible human activity belong in the smallest credible prototype. Use existing assets or cheap authored staging. A blank prototype can test spatial constraints but cannot settle whether the village feels alive. Capture a short normal-speed example of the intended payoff and check accelerated play separately.

Keep Godot/C# and existing fixtures provisionally because they already produce playable scenes. A stack replacement needs a concrete experiment bottleneck. Budget at most two hours for launch/capture improvements around the first comparison. Target a warm launch under one minute. Additional tooling must remove a repeated cost and demonstrate benefit by the second use. Reuse focused checks during experiments and broader checks when integrating a chosen design.

## Reviews and records

### Generated artifact retention

Owner decision, November29,2026: keep generated screenshots and review artifacts only for the latest playable outcome. After its review is complete, remove older captures, recordings, disposable fixtures and archived builds from `artifacts/`; remove temporary review-browser profiles once their reconnect checks are done. Keep the latest outcome's evidence, current-build browser saves/journals and live service files. Written findings, decisions and source history remain in Git; historical artifact paths in older reports record provenance, not a promise of permanent storage. Verify resolved cleanup paths stay inside this repository's artifact directory and never delete live browser profiles, game assets or unrelated files. This housekeeping does not advance the playable count.

One builder and one independent runtime evaluator are sufficient for a normal experiment. Request another specialist only for a named question. Full game designer, UX, playtest, development lead and visual/audio review occurs when choosing a substantially new direction, promoting a prototype into production, or assessing a substantial integrated release. These reviewers remain independent and read-only on a fixed build. They assess the whole game, name unobserved areas and may recommend cuts or replacement. A design review must conclude with a decision and the evidence that could overturn it.

Use fresh observation to resolve uncertainty. Repeated discussion of an unchanged build reuses its existing review and states the remaining uncertainty.

ROADMAP.md records the chosen experience and deferred bets. NEXT_CHUNKS.md holds one active experiment and its decision. CHECKPOINTS.md retains historical delivery facts. Update these when evidence changes the decision or a slice is delivered. No numeric batch target determines what to build. Documentation and tooling do not advance playable outcome counts.

## Current decision

November 13, outcome262: browser access, ordinary agent commands, recorded sessions and actual iPhone play are established for the small prototype. Keep that delivery path and the shared C# simulation. The native catalogue and Creative mode are not automatic migration scope.

The owner's request to think bigger triggers the [five-role village direction review](VILLAGE_DIRECTION_262.md). Select one connected village arc, and first test its missing middle through an established settlement, consequential land use and an optional useful shortcut. [NEXT_CHUNKS](NEXT_CHUNKS.md) holds the only active experiment. This direction decision does not count as a playable outcome or establish enjoyment.

Shipment262 remains provisional; no new owner preference evidence is claimed. Stop refining its timing as the strategic answer. The lead may make the distinct middle-game comparison concrete without waiting for another shipment reaction, while holding broader integration until the comparison earns it. Existing native launch-tooling budgets and archived numeric batches do not override the current bounded experiment.

Outcome263 delivers that bounded comparison, including one map revision and a same-ground garden entrance correction prompted by independent play. The actual route benefit is verified; forced woodland sacrifice and richer-arc acceptance are not. Keep provisionally and hold integration for owner experience. [Evidence](RIVERSIDE_263.md); NEXT_CHUNKS remains the single active question. This does not reopen checkpoint batches.

## November14 handoff correction — complete levels

The owner reports that tiny experiment handoffs require babysitting and that they can play roughly once daily. Their latest instruction supersedes the midpoint approval/hold before integration. The lead should deliver a coherent full level, autonomously resolving intermediate design, usability and reliability issues with independent play/review. Keep one active hypothesis, honest evidence boundaries and limited scope, but put internal revisions inside that deliverable instead of making each one an owner task. Human preference remains unknown until actual play; it is not a gate requiring repeated owner replies before a full level can be made concrete. No return to arbitrary checkpoint batches.

The November deliverable was **A home on the river** — establish a livelihood, settle newcomers, provision a real outbound supply boat, and watch it depart. Use the existing small resource/building vocabulary. Run the five-role integrated review on a fixed candidate, address material blockers, then hand over one playable level. Do not request another micro-playtest in between.

The current full-level comparison is [Two shores, before the ice](TWO_SHORES_MORNING_268.md) at `/seasons/`. The [active question](NEXT_CHUNKS.md) applies to that level. Earlier browser and native games remain available for reference.
