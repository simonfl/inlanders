# Earned automation audit

November29,2026. Audited source `9aaa276b5229af9db2651252b504854c38f0d755`, shipped browser build `7FA6196EBDD4`. This is an audit and proposed comparison, not a gameplay change or another playable outcome.

The owner reports that doing useful work manually first can make later automation satisfying, citing their experience of other games. This is new preference evidence, not a report that they disliked or completed Les Saules. Earlier evidence remains relevant: individual tree selection was tedious; Harvest & renew was welcome; automatic shared work was confusing when idle people could not fish; clear food urgency and contributing supplies felt purposeful.

## Conclusion

We have largely delivered the organized village at the beginning, then asked the player to enlarge it. Most improvements increase capacity or unlock another product. Few take over a responsibility the player has already understood and handled. That is a plausible contributor to the repeated quiet middle, alongside insufficient logistical choices and presentation. It is not proven to be its only cause.

We overgeneralized the useful instruction that people should carry out work automatically. Worker execution and recurring village decisions are different. Keep competent autonomous workers. Test whether the player should initially choose finite jobs, then invest in places that undertake recurring work on their behalf.

| Layer | What we built | Audit decision |
| --- | --- | --- |
| Physical execution | People walk, chop, carry, build and eat themselves. | Keep. Do not introduce unit movement, individual basket delivery or repeated construction clicks. |
| Finite intentions | Construction, restoration, shipment commitments and the final Les Saules crop. | Keep. Finite useful orders can create decisions without manual execution. |
| Standing production | Groves repeat harvesting and replanting; food workplaces repeat production; shared workers manage reserves and change professions. | Potential progression reward, currently mostly immediate. Test one responsibility becoming organized rather than withdrawing every convenience. |
| Efficiency | Travel, entrances, land use, producer capacity and native local storage. | Keep real differences. Faster numbers alone do not necessarily change what the player is responsible for. |
| Product access | Native farms/bakeries, sawmills/lodges and other chains. | New products are not inherently earned automation. A bakery introduces bread; it does not replace an existing hand-baking activity. |

## What the code actually does

- [SharedWork.cs](../Simulation/SharedWork.cs) dispatches shared workers into the same professions and work routines as dedicated workers. There is no blanket generalist speed penalty. Dedication changes eligibility, reserved slots and continuity; it is not a tool upgrade. Food normally replenishes below four portions per resident, with urgent food considered below three. Logs target32 plus unfinished active construction. Those policies are already provided to the player.
- [VillageSessions.cs](../Browser/Server/VillageSessions.cs) exposes `grove` as `WoodlandIntent.Renew` with `plantBareGround=false`. That flag prevents adding empty planting spots; it does not make the order finite. [ManagedWoodland.cs](../Simulation/ManagedWoodland.cs) permits cutting and registers automatic replanting immediately, without an infrastructure investment. [WoodlandCare.cs](../Simulation/WoodlandCare.cs) offers Keep/Renew/Clear; Clear also removes stumps and must not be relabeled ordinary harvest.
- [Food.cs](../Simulation/Food.cs) requires a completed forager hut before any berry gathering, even by shared workers. Fishing requires a dock and crops require a plot. Once built, these repeat their work. There is no building-free food collection fallback. Gardens/fields/docks offer geography, throughput and timing differences, not basic-versus-organized versions of the same responsibility.
- Native [Storage.cs](../Simulation/Storage.cs) and [Pantries.cs](../Simulation/Pantries.cs) already implement physical local supply and replenishment. These can eventually make organization visibly useful through shorter journeys. Browser commands currently omit them; no stack rewrite is necessary to explore this later.
- [FirstHome.cs](../Simulation/FirstHome.cs), [VillageStory.cs](../Simulation/VillageStory.cs) and [WillowHome.cs](../Simulation/WillowHome.cs) use non-berry food as a proxy for food produced locally. Newly gathered berries would count as deliveries in the economy but fail story fresh-meal, cargo or supper rules. Any food-gathering comparison must deliberately resolve this contradiction. Do not add a useful action that its objectives refuse to recognize, and do not allow opening provisions alone to satisfy production goals.

## Level audit

| Situation | Existing progression | Finding and disposition |
| --- | --- | --- |
| A home on the river | Choose a producer; expand from four to eight residents; choose and accumulate useful cargo. Renewing groves already exist. | Best starting point for a food comparison: purpose is supported by owner play, but the first producer already does its whole cycle. Rework the beginning while preserving a complete later contribution. |
| A harvest to share | Eight housed people, operating dock and managed groves; expand food capacity for relief. | Begins after the proposed delegation transition. Keep as an established-village scenario, but it needs another worthwhile responsibility; do not pretend a larger cargo order supplies that. |
| Home again at Les Saules | Repair access/homes/landing or build alternatives; recover a finite crop; prepare supper. | Closest current immediate-versus-lasting supply contrast. Restoration changes the map, but does not automate work the player previously directed. Preserve it as the delivered baseline; do not force repair of every ruin. |
| The broken crossing | Choose restored access to a crop economy or near-bank cultivation. | Useful short recovery tutorial. It teaches an initial solution, not earned delegation. No need to retrofit it into a larger progression ladder. |
| Before the river closes | Working crossing/field, arrivals, growing demand, closure and sustained readiness. | Scales already automated work. More minutes and population waves are not a substitute for a change in responsibility. Retain as an earlier comparison, not the template for extending the new experiment. |
| Room by the river, including far-bank start | Established garden and groves; arrange homes/food and optionally shorten routes. | A logistics/layout comparison. Established settlements may legitimately begin automated if a different problem earns attention. |
| The price of provisions, ripe/control variants | Decide whether logs should fund outside food while local crops develop. | Owner called it a real choice but quiet afterward. Keep the commitment; manually loading every shipment would add chores rather than a different decision. |
| Native campaign1–5 | Forager/cottages, bread chain, sawmill/lodge, square/supper and food variety. All buildings remain available. | Mostly a curriculum of products and certificates. Reintroducing its catalogue would not supply the missing basic-work phase. |
| Native campaign6–10 | Crossings, fishing ecology, quarry locations, woodland habitat and larger settlement/service layouts. | Reusable environmental decisions, but not automatically a good campaign progression. Select real access/labor/resource problems rather than mandatory buildings or service memories. |
| Native founding/public Normal and Relaxed | Shared work, optional dedication, more local production/storage/arrangement systems. | Retain useful autonomous execution. Do not restore the confusing job-versus-shared-worker activation requirement as a supposed technology. Relaxed keeps its separate lower-pressure contract. |
| Native Creative and browser continued tending | Expression, observation, and post-objective development. | Creative should retain free conveniences. Continued tending is not evidence that the game supports satisfying open-ended play. Do not impose a compulsory scarcity ladder on these modes. |

Previous independent Les Saules play placed its last strategic order at60.5s and reached readiness at270.5s:210simseconds of observation/advancement. Prior264/265 reviews also recorded quiet accumulation after establishing capacity. These are evidence of front-loaded plans, not measurements of human boredom. Their exact methods and limitations remain in [the266 assessment](WILLOW_HOME_266.md), [264 review](VILLAGE_STORY_264_REVIEWS.md) and [265 review](HARVEST_RELIEF_265_REVIEWS.md).

## Choose food for one comparison

Test finite food gathering followed by organized supply in one complete river-home variant. The point is to experience “they can handle this now,” then use the freed attention for something worthwhile.

1. A marked patch or batch creates a finite gathering order. Shared people travel, collect and deliver automatically. One order covers useful work, not one click per berry, tree or trip. Its scope and completion are visible.
2. A player-built gathering place can take over repeated collection from actual resources. Placement, construction and committed capacity make this an investment. Automatic staffing remains legible; no per-person assignment is required to activate it. The existing native forager hut is a candidate, not proof that the complete behavior already exists.
3. Gardening or fishing remains a valid alternative investment. No “forage three times” gate or obligatory automation building. Tune the opening so gathering is useful while establishing a livelihood; allow an efficient permanent-supply bypass.
4. Finite gathering stays available for emergencies or extra food after organization. It must not remain optimal to spam it forever. Test attention cost and real journeys before introducing arbitrary generalist speed penalties.
5. Retain a complete purpose after establishment—housing others and sending help—so the new capability is used. Do not end as soon as an upgrade finishes, or add another need merely to replace the work just removed.

Keep current grove renewal, construction, hauling and meals automatic. Logs-first is cheaper technically but weaker experientially: the owner specifically liked renewal, and Les Saules contains80logs in its initial trees. Successful short routes may never need a renewal cycle. Charging for the praised feature could manufacture toil without demonstrating a valuable improvement.

No research currency, technology tree, universal worker handicap, repetitive click requirement or global retrofit is selected. In this theme, organizing a lasting workplace can express advancement without fictional research into ordinary gathering.

The strongest counterargument is that finite gathering merely adds a toll before the same passive game. Compare with the existing immediate-automation experience; reject the change if orders are repetitive obligations, the investment is instantly obvious, or nothing worthwhile remains once it operates. Success is recognizable relief and a useful new choice, not a higher command count or longer duration.

## Evidence, external analogy and process

Two independent read-only specialists answered named unresolved questions: design value of earned delegation versus renewed tedium, and actual existing labor capabilities versus a merely hidden control. Their source audits agreed on the missing distinction. We reused the unchanged full-game264–266 reviews instead of reconvening five reviewers on the same build. No new runtime, phone, audiovisual or human play evidence is claimed by this audit.

The Wandering Village analogy is useful at the control level. In a [September2022 developer explanation](https://steamcommunity.com/app/1121640/discussions/0/6431726046910972283/), marked harvest jobs go to free workers while farms automatically plant/harvest; worker posts reserve labor for task categories. A [March2022 developer reply](https://steamcommunity.com/app/1121640/discussions/0/3192493998741116402/) describes using those posts to prioritize transport or emergency harvesting. These historical primary sources support the distinction between one-off jobs, repeating workplaces and priorities. They do not establish current efficiency values or prove that the exact mechanism will be fun here. The owner's recent play supplies the preference evidence.

Implementation remains proposed. Reuse ordinary command receipts, saves, public-state observation and the isolated browser renderer if selected. Record a few meaningful events—finite order, delivery, organized work becoming active, optional later gathering, next village commitment—through existing journals. Do not build another analytics framework. One independent runtime evaluator should test its ordinary controls and recovery; source feasibility cannot substitute for that. No playable count increment or game deployment accompanies this audit.
