# Les Habitants browser prototype

## Six chapters and an optional charter

Open the [St. Lawrence map](http://127.0.0.1:5180/seasons/) or select **Village → St. Lawrence map**. Use `/seasons/` on the private HTTPS host from a phone. The [chapter list](../README.md#inlanders) links to each settlement using its permanent `level` ID. The bare host opens an older comparison. Each level saves separately. Babylon.js and the TypeScript simulation run on the device. Time stops when the page is hidden. A reloaded village opens paused.

After a celebration the gold button leads to the next unfinished chapter or back to the map. **Continue** resumes a saved village. If you finished Sault before helping Pointe, **Revisit** lets you see your convoy and choose whether to start a new settlement with the island trade. Travel keeps your existing saves.

In [The long lots](http://127.0.0.1:5180/seasons/?level=4), open **Charter** to check the parish requirements. In [Pointe-aux-Roches](http://127.0.0.1:5180/seasons/?level=5), open **Coves** to compare fishing and trade. Tap the boat count to inspect the next cargo. The totals include food kept at home. Preview winter before sending. The landing can send aid without a trade wharf.

Run `node --experimental-strip-types Browser/campaign-checks.mjs` from the repository root to test the route, save isolation, recovery and the island relief requirement. It uses in-memory saves only.

Run `node --experimental-strip-types Browser/campaign-review.mjs` from the same directory to compare the latest full completion per settlement. The report reads local seasonal journals, verifies replays, and shows order gaps, housing milestones and boat timing in simulation seconds. A gap may include time watching, planning or skipping ahead. The report cannot tell who played or whether they enjoyed it.

- `sixBeds` records when the sixth bed was first ready. `sixHoused` records when six people were actually housed.
- `inviteWindow` counts seconds before the first pair moved in when either welcome was possible, after all orders at that instant. Winter, shortages and same-tick invitations add no time.
- `alreadySafe` counts ice orders placed while the winter forecast showed no hard nights remaining.

Run `node --experimental-strip-types Browser/coast-review.mjs` to try the same opening across the three coastal villages. The last table compares [Pointe’s first cargoes](../docs/CAMPAIGN_EVIDENCE.md#what-can-the-second-boat-carry) from identical stores. Read `foodFirst` and `suppliesFirst` as the times the second boat sails. In `foodThenShore`, the player enables **Shore up** at the next opportunity if the second boat cannot yet sail. A blank `brace` means it could sail immediately on that turn. Forecasts assume the first cargo has just left.

Run `node --experimental-strip-types Browser/seigneury-review.mjs` to compare the four families without recordings. It swaps cottages between the same two lots in each invitation order. The plans vary the first invitation time in seconds, one ice fishing order and one cedar trip. Of the swaps that change how many site wishes are met, `helped` and `hurt` count how often the better match gained or lost a warm first thaw. See the [family placement results](../docs/CAMPAIGN_EVIDENCE.md#do-the-families-need-their-favorite-lots) for the limits of that comparison.

In [Sault-au-Moulin](http://127.0.0.1:5180/seasons/?level=6), tap **Falls** to compare the two mills and **Convoy** to see what each voyage needs. The portage reaches the far bank from the start. Build a mill, span the gorge, house ten neighbors and send **one** cargo. Compare what stays home before casting off. The first chance to sail pauses the clock. You can keep preparing or tend the village after departure.

On this configured Windows laptop, run `./Browser.ps1 Status` from the repository root. Use `./Browser.ps1 Start` if stopped. For a changed build run Stop, Build and Start in that order. Check **Village** for the build ID. The launcher needs the project-local tools described below.

The first online visit installs an offline copy. Wait for **Ready offline** before disconnecting. **Saved here** refers to this browser and origin. **Review synced** means the laptop acknowledged the current recording. **Review pending** retries automatically when the page is visible and online. **Review differs** means the laptop rejected an older or conflicting revision. The laptop copy is for review and cannot restore the phone. Replacing the village while offline can discard an unsent review.

Use **Mark** to flag a moment. In PowerShell, pass the recording filename without its extension to `node Browser/year-summary.mjs <id>`. Files are in `artifacts/browser/years/`. Pass several IDs to review a batch. A failed replay reports the ID and sets a failing exit code while the other recordings still run. The summary verifies replay and shows stocks, jobs and nearby orders at each mark. It includes every order in the marked second. Once a long recording rolls forward, only the retained interval can be reconstructed. Order counts use simulation time and do not measure player attention.

`endingTaps` lists retained taps on Keep tending and the travel button. New recordings include the displayed destination because travel can skip settled stops. A failed save can interrupt travel. Repeated taps can mean a retry. Older recordings and rolled checkpoints can lack these events. At the falls, `islandOfferOpenedAt` gives the first retained opening of the offers, if any. These actions alone cannot establish arrival or enjoyment.

For Sault-au-Moulin (chapter 4, `level=6`), `departure` reconstructs the choice immediately before dispatch, including any trade ordered earlier in the same second. It compares both loads with staying home, reports what blocked an alternative and gives the winter forecasts assuming no further orders. `readyNoticeAt` is null if the recording lacks that event. The time since the previous order can include deliveries, inspection and fast-forwarding.

`islandExchange` checks what the trade from Pointe enabled. After delivery it replays the same orders without that exchange up to the convoy or the last recorded second. `firstBlockedWithoutTrade` identifies the first order that could no longer be placed on time. A null result there means the same orders were still legal, even if stock or winter outcomes differed. A null `islandExchange` means no trip appears in the retained record. It cannot tell us whether the player saw the offer.

For isolated review, use a separate browser profile and `/seasons/?test` or append a level number as in `/seasons/?test&level=6`. This suppresses uploads and still writes local saves. Use ordinary controls for a playtest. For scripted checks, `window.inlandersYear` exposes `observe()`, `preview({at, action})`, `order({at, action})`, `advance(seconds)` and `trace()`. Seasonal sheets pause advancement. Run the rules and local recovery checks from the repository root with Node 24.

```powershell
foreach ($suite in 'season','upriver','road','lots','headland','rapids','seigneury','checkpoint','gesture','campaign') {
    node --experimental-strip-types "Browser/$suite-checks.mjs"
    if ($LASTEXITCODE) { throw "$suite checks failed" }
}
```

With the server running, `./Browser/check-year-sync.ps1` exercises file-lock recovery on one disposable recording.

For an unscripted playthrough, start `node Browser/render.mjs --play --width 402 --height 681` from the repository root in an interactive terminal. This opens the river map in a fresh, muted Chrome profile on the local test server. The same village saves follow you through the chapters until you quit.

Try these lines individually. Each line prints the current screen text. The clock keeps running between commands when the game is playing.

```text
controls
tap Settle Two shores|shot
tap Make camp|controls
tap Birch grove|tap Cut once
tap Next event|shot
quit
```

`controls` lists on-screen buttons with their centers and accessible labels. Tap a unique label prefix or a position like `tap 201 473`. To scroll, use `drag 140 520 140 260`. Use `wait 1000` for a one-second delay, `show` to read the screen again and `shot` to replace `artifacts/browser/play/latest.png`. A missing, ambiguous or disabled button stops the current command chain. The session uses touch events, without game commands or save injection. Stay in Seasons so test mode stays active. Quit explicitly when done. Three minutes of inactivity also closes Chrome and removes the temporary profile.

For the journey, run `node --experimental-strip-types Browser/render.mjs --url 'http://127.0.0.1:5180/seasons/?test&level=map' --width 402 --height 681 --out artifacts/browser/season-402` with a fresh test profile. It exercises a direct start, the map, backup recovery, a failed write at victory, an existing destination, and an in-flight exchange after the source village has gone.

For the cape at phone size, run `node Browser/render.mjs --url 'http://127.0.0.1:5180/seasons/?test&level=2&motion' --width 402 --height 681 --out artifacts/browser/season-402`. This compares the canopy and water while paused with motion on and off, then plays the bell route and checks level switching.

For La Seigneurie, run `node Browser/render.mjs --url 'http://127.0.0.1:5180/seasons/?test&level=seigneury' --width 402 --height 681 --out artifacts/browser/seigneury`. This checks map resizing, consecutive automatic stone runs, a manual cedar trip, the finished bridge forecast and sleep past thinning ice to a warm thaw.

To check interruption without reloading, run this against the local server in PowerShell with Chrome installed.

```powershell
node Browser/render.mjs --url 'http://127.0.0.1:5180/seasons/?test&background' --width 402 --height 681 --out artifacts/browser/season-402
```

The test switches tabs at 6× during gathering and again after paying for a field. It requires browser-generated visibility events and checks the local save, automatic pause, single charge and final replay. This covers Chrome tab switches. A phone OS terminating the browser is a separate case.

## Earlier browser games

The default level is **A living from the land**: gather finite berry-patch batches, choose whether to organize recurring collection, house newcomers and send supplies upriver. **Home again at Les Saules**, **A harvest to share** and **A home on the river** remain in Village. Earlier comparisons remain under Village → Earlier playtests. The C# simulation runs on this Windows laptop; Babylon.js renders a touch-friendly village in the browser. The browser and agent use the same ordinary commands. No Godot window is needed.

## Run

From the repository root, with the local .NET SDK and Node available:

```powershell
./Browser.ps1 Build
./Browser.ps1 Start
./Browser.ps1 Status
./Browser.ps1 Stop
```

Open `http://127.0.0.1:5180` or `/?scenario=gathering-home` for the gathering comparison; `/?scenario=willow-home` retains restoration; `/?scenario=harvest-relief` relief; `/?scenario=river-home` the first village story and `/?scenario=crossing` the earlier short recovery. The private Tailscale URL accepts the same query. Each scenario keeps its own browser session. The server listens only on loopback. Start runs a hidden background process; it does not install a startup service or change sleep settings. Stop verifies the recorded process identity before stopping it. Stop before rebuilding; a prototype build has its own save/recording identity.

`node Browser/checks.mjs --openings` checks all named starts through the public create/observe boundary without playing them. `dotnet run --project Tests -- --gathering-home` checks finite orders, cancellation, reserves, saves and complete alternative routes. `Browser/render.mjs` captures isolated local phone-sized UI; a `motion` step records current time and does not resume a paused game—explicitly click Resume first when checking motion.

Generated evidence is temporary: keep only the latest playable outcome's captures/reports. Remove isolated review-browser profiles when finished, and older artifact runs/build archives after the next delivery. Preserve current-build session saves/journals and the running service's files. Historical artifact paths in older documents may have been retired; committed findings remain the durable record. See [retention policy](../docs/DEVELOPMENT_PROCESS.md#generated-artifact-retention).

Client dependencies are pinned in `client/package-lock.json`. Standard Node installations can use `npm ci` and `npm run build` in `Browser/client`. This laptop has Node without npm on PATH; the project-local npm bootstrap is `.tools/npm/package/bin/npm-cli.js`. The launcher currently uses that local installation. No global packages are required.

## Private iPhone access

Install/sign in to Tailscale on the laptop and iPhone using the same account. With the server running, configure private HTTPS serving on the laptop:

```powershell
& 'C:/Program Files/Tailscale/tailscale.exe' serve --bg http://127.0.0.1:5180
& 'C:/Program Files/Tailscale/tailscale.exe' serve status
```

Complete Tailscale's HTTPS enablement if prompted. Open the resulting `https://…ts.net` URL in Safari while Tailscale is connected. Use **Serve**, not public Funnel. The service deliberately trusts this private access boundary; there is no additional application login. Do not publish it to the open internet unchanged.

The laptop must be awake and connected. No cloud hosting, port-forwarding or native iOS packaging is needed. Actual iPhone performance and Safari lifecycle/audio still require device testing; a desktop phone-size viewport is not that evidence.

## A harvest to share

Eight residents already have four homes and a working dock, with24food and12logs. Anse aux Saules lost its crop and needs48food/16logs. One explicit packing order; no arrivals, extra homes, deadline or authored bridge shortcut. The connected inland path, wooded village plots, open meadow and outer fishing reach support different food plans. Starting dock supply alone cannot finish the request in the tested30simulated-minute baseline; additional gardens, fields and fishing-only plans all complete.

Packing takes available logs ahead of new construction, protects existing claims and packs local food only above16available portions. Residents continue eating that reserve. Cancel to return all packed goods for use in your village, then resume the same request. Full cargo is not permission to leave with an empty pantry: current local food, housed/fed people and the exact blocker remain visible. The boat leaves at1×, then restores prior speed at the paused ending. Continued tending remains available.

Use `node Browser/agent.mjs new harvest-relief`. Ordinary `shipment-food`, `shipment-cancel`, `shipment-send`, placement and grove commands share the human rules. `state.story` is authoritative; `state.riverside.shortcutAvailable` is false and route counts are0. Focused checks: `--harvest-relief` (optionally `baseline`, `gardens`, `fields`, `fishing` or `recovery`) on `Tests/SimulationTests.csproj`. [Delivery and critical review](../docs/HARVEST_RELIEF_265.md).

An open client identifies server process changes and accepts the restored paused checkpoint even when its simulation step is older than the last observed frame. Same-process out-of-order responses and late responses from retired processes remain rejected. This supports laptop restarts; it is not a promise of crash-proof saving of every frame.

## A home on the river

Begin with four residents, two homes, twelve food and ten logs. Choose a garden, field or fishing; four local deliveries and a first fresh meal establish the livelihood. Four newcomers arrive at eight simulated minutes, or welcome them early with eight beds and twelve food. When all eight are housed and fed, choose either 64 logs + 24 food or 24 logs + 64 food for the settlement upriver.

Packing takes unclaimed central logs and surplus locally produced food. It excludes opening provisions, existing claims and carried goods, leaving two available portions per resident before packing more. Residents can subsequently eat that reserve; it is not a permanent food guarantee. Packed cargo is separate from the top resource bar. Cancel an unfinished shipment to return everything; existing construction can be delayed by log packing. Cargo details show recent food brought home versus eaten, so improving production or routes has a visible purpose.

Send deliberately when cargo is full and all eight are housed/fed with sixteen food still stored. The boat leaves at 1× for twelve simulated seconds, restores the prior speed at the paused ending, and reports the actual contribution. Keep tending remains available. There is no forced sustain timer or promised real-time duration. [Delivery and critical review](../docs/VILLAGE_STORY_264.md).

Agent commands: `story-welcome`, `shipment-building`, `shipment-food`, `shipment-cancel`, `shipment-send`. `state.story` is authoritative for objectives, choices and rejection reasons. `node Browser/agent.mjs new river-home` starts a disposable ordinary session. Focused simulation checks: `--village-story`; the matched additional-field pacing diagnostic is `--village-story-pacing`. Both use `Tests/SimulationTests.csproj`.

## Earlier comparison: Room by the river

Open `/?scenario=room-by-river` for an established four-person settlement expecting four neighbors. Fit homes nearby, clear woodland as part of a building order, or use the far bank. The existing crossing already works; the six-log shortcut is optional. Preview explains woodland loss and reference travel distance. Arrivals pause at180 simulated seconds, or welcome early with eight beds and eight food.

Inspect a completed garden to **Change garden entrance**. This reverses its entrance on the same planted ground, retains the crop and costs no timber. Preview compares actual walking distance to food stores; a change can help or hurt. Inspect a person to show their actual current route.

The matched engineering start `/?scenario=room-by-river-far` places the working garden across the stream. It is not a separate campaign level. Completion has no extra sustain timer. [Evidence and remaining question](../docs/RIVERSIDE_263.md).

## Play

The trade scenario opens with time to begin a grove and watch the village. A trader arrives after45 simulated seconds and automatically pauses play. Agree within60 further seconds to pack12logs for16provisions, even with0logs stored. Available central timber is packed automatically before new worker claims, while existing loads remain safe. Provisions arrive only when all12logs are ready. Agreed orders have no delivery deadline; cancel an unfinished order to reclaim packed timber. [Shipment evidence](../docs/TIMBER_SHIPMENT_262.md).

In the trade and longer settlement scenarios, **Food sources** groups gardens (4 logs), fields (10) and fishing docks (12). Place a dock on dry shore and rotate its blue launch toward water. Workers handle fishing automatically. Each trip catches up to four fish from renewing grounds shared by all docks; inspection shows stocks, renewal and route distance. The short crossing deliberately keeps its smaller action set. See [the fishing comparison](../docs/BROWSER_FISHING_261.md) for evidence and remaining design questions.

- Repair the existing crossing for six logs, or place a garden on the home bank for four.
- Work a grove by tapping two corners around trees, then confirming. Neighbors harvest and renew the selected trees automatically.
- Drag to move the map; pinch/scroll or use the zoom buttons. Tap people/buildings to inspect. Unfinished plans can be cancelled.
- Pause, choose 1×/3×/6×, or use **Next event** while paused to advance up to fifteen simulated seconds. No free resources or instant construction.
- Three objectives remain visible. Fresh meals are distinct from eating the initial provisions.
- Backgrounding the page requests an immediate pause/save. A six-second missing-heartbeat fallback covers lost connections; returning does not resume automatically.
- **Mark moment** records a bookmark. Village → Review this session opens a read-only timeline with objectives, camera, selection, preview and explanation. Recording is disclosed in the opening screen.

## Longer settlement

The crossing already works and the first field is growing. Prepare for four neighbors at minute8 (+24 food), four more at minute16 (no food), and closure at minute24. Major arrivals, closure and completion pause the village with a visible explanation. Prepare early to enable **Welcome the boat early** / **Begin the final trial**; there is no compulsory wait after readiness.

Three main intents remain visible: build a cottage (6logs,2beds), grow food (garden4logs/8perharvest, field10logs/20perharvest), and work a grove. Crops, delivery distance and labor affect real supply; yield is not a per-minute production promise. No manual worker assignment. The short crossing remains available in Village menu.

Before closure, the current goal shows beds, reserve and a measured fresh-supply window. After closure, housing/fed counts, reserve/fresh-meal counts, steady time and delivery-versus-consumption are separate conditions. The full4:00 clock alone is not completion. Remaining-food deficits are explicit; waiting residents are named in the hint and listed individually in Village. Hunger is recoverable.

This is a longer simulation, not a promised15–20-minute real-time duration. Effective early preparation and faster speed can shorten it substantially. Whether the final sustain phase is rewarding still needs owner play.

## Agent play

```powershell
node Browser/agent.mjs guide
node Browser/agent.mjs new
node Browser/agent.mjs new room-by-river
node Browser/agent.mjs new river-closing
node Browser/agent.mjs observe SESSION_ID
node Browser/agent.mjs preview SESSION_ID '{"type":"garden","x":0,"z":6}'
node Browser/agent.mjs command SESSION_ID '{"type":"advance","seconds":15,"untilEvent":true}'
node Browser/agent.mjs recording SESSION_ID
```

The first two commands provide the situation and legal actions; no authored placement recipe is required. All observations describe player-visible objects, resources, objectives and events. Engineering checks in `checks.mjs` intentionally use known solutions and must not be described as independent play.

HTTP equivalents:

| Method/path | Use |
| --- | --- |
| GET `/api/guide` | Discover commands and premise |
| POST `/api/sessions?scenario=crossing` or `river-closing` | New isolated paused village |
| GET `/api/sessions/{id}` | Observe; never keeps the player session running |
| POST `/api/sessions/{id}/preview` | Validate proposed placement or grove |
| POST `/api/sessions/{id}/command` | Ordinary player command, accepted/rejected receipt and state |
| POST `/api/sessions/{id}/heartbeat` | Human presence and displayed view; inactive pauses |
| GET `/api/sessions/{id}/recording` | JSONL experience frames and command receipts |

`/?watch=SESSION_ID` is a read-only spectator view; it does not keep an absent player's village alive. `/?replay=SESSION_ID` reconstructs recorded frames. These are private URLs under the same service boundary.

## Evidence, persistence and limits

`artifacts/browser/sessions/{id}` contains an append-only experience journal, immutable world checkpoints and bookmark snapshots. Completed checkpoint files become visible via rename; unfinished temporary files are ignored. This avoids replacing a hot save while Dropbox indexes it. Prototype sessions are disposable; saves from different builds are rejected. No migrations.

The build identity covers the server and built client assets. Keep the matching code/build when comparing evidence. Replay renders recorded visible frames rather than re-simulating commands; it is not a video, does not prove pixel-identical iPhone rendering, and does not reproduce the audible mix. Its initial purpose is to explain exactly which objective and action the player was considering. Current playback is seek/bookmark based, not a polished video editor.

State is checkpointed after commands, on interruption, and every five seconds while running. Unexpected process termination can lose the last few seconds of free-running simulation. Recordings/checkpoints are kept locally without automatic pruning in this first slice. A running session writes roughly one visible frame per second; long sessions consume more disk space. Normal disconnected sessions pause instead of recording indefinitely.

Sound is optional, with its preference saved in this browser. Les Saules enables the existing sparse river/work layer on the Begin gesture unless previously muted; Village → Sound changes the preference. It includes sparse activity/water sounds and fresh-food/completion cues; this release's review did not audition it. The desktop music and full asset catalogue are deliberately not ported. Continuous movement, carrying and simple work poses remain visible.

Checks:

```powershell
node Browser/checks.mjs
node Browser/river-checks.mjs
# After a completed, owned river test session exists:
node Browser/concurrency-checks.mjs SESSION_ID after
# Restart the same build, then:
node Browser/checks.mjs --restored
```

Checks cover rejected actions, both food routes, cancellation/recovery after shortage, recorded preview/objective/bookmark state, pause on interruption/disconnect, cross-site request rejection and exact saved state after service restart. Actual visible-control play and independent decision play are separately recorded in the experiment report.

Sessions have separate simulation locks. Advancing one agent village does not hold another village's input/heartbeat behind that simulation; commands within a village remain serialized. The clock skips a busy world instead of holding up every world. This removes cross-session simulation blocking, not CPU or storage contention under unlimited load.

## Les Saules and isolated rendered checks

`willow-home` uses `restore-site` / `pause-restoration` with an existing siteId, ordinary food/home/grove placement, and `willow-supper`. Public `state.willow.supperProblem` is the authoritative readiness explanation. The old field has12 salvage portions, then needs6 logs to restore cultivation. Supper requires24 non-berry local portions, consumes8 once, and satisfies each resident at the gathering. `--willow-home` runs alternative layouts, shortage recovery and exact save-continuation checks.

When the Windows desktop is unavailable, `node Browser/render.mjs --out artifacts/browser/capture --height 681 --steps artifacts/browser/steps.json` launches isolated headless Chrome on localhost only. Steps support CSS-selector pointer clicks, pointer taps/drags, ordinary API commands, public-state `until` conditions, PNG/DOM/state captures and short1×motion frame sequences. Disabled/hidden controls fail rather than count as clicks. Use `--profile artifacts/browser/owned-profile` to test reconnecting the same isolated browser. Never point it at a personal browser profile. Output remains in repository artifacts. Examples and evidence are under `artifacts/browser/willow-home`.

This is actual headless browser integration/render evidence. API-prepared states, timed frame sequences, source audio review and real physical-phone play remain distinct; the helper does not prove touch feel, an audible mix or enjoyment.
