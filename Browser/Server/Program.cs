using System.Text.Json;
using Microsoft.Extensions.FileProviders;
using Inlanders.Browser;

var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, ContentRootPath = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../..")) });
builder.WebHost.UseUrls("http://127.0.0.1:5180");
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 32 * 1024);
builder.Logging.AddFilter("Microsoft.AspNetCore", LogLevel.Warning);
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase);
builder.Services.AddResponseCompression(o => { o.EnableForHttps = true; o.MimeTypes = Microsoft.AspNetCore.ResponseCompression.ResponseCompressionDefaults.MimeTypes.Concat(new[] { "application/x-ndjson" }); });
builder.Services.AddSingleton<VillageSessions>();
builder.Services.AddHostedService<ClockService>();
var app = builder.Build();
app.UseResponseCompression();
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    context.Response.Headers["Content-Security-Policy"] = "frame-ancestors 'none'";
    if (context.Request.Path == "/" || context.Request.Path.StartsWithSegments("/seasons"))
        context.Response.Headers.CacheControl = "no-cache";
    if (context.Request.Path.StartsWithSegments("/api"))
    {
        context.Response.Headers.CacheControl = "no-store";
        // Loopback-only listener + private Tailscale Serve. Reject cross-site browser writes.
        var origin = context.Request.Headers.Origin.ToString();
        if (origin.Length > 0 && (!Uri.TryCreate(origin, UriKind.Absolute, out var uri) || uri.Authority != context.Request.Host.Value))
        { context.Response.StatusCode = 403; return; }
    }
    try { await next(); }
    catch (KeyNotFoundException) { context.Response.StatusCode = 404; await context.Response.WriteAsJsonAsync(new { error = "This village could not be found. Start a new village." }); }
    catch (ArgumentException e) { context.Response.StatusCode = 400; await context.Response.WriteAsJsonAsync(new { error = e.Message }); }
});
app.MapGet("/api/health", () => new { status = "ready", build = VillageSessions.Build });
app.MapPost("/api/sessions", (string? scenario, string? requestId, VillageSessions villages) => villages.Create(scenario ?? "crossing",requestId));
app.MapGet("/api/sessions/{id}", (string id, VillageSessions villages) => villages.Observe(id));
app.MapPost("/api/sessions/{id}/command", (string id, Order order, VillageSessions villages) => villages.Command(id, order));
app.MapPost("/api/sessions/{id}/preview", (string id, Order order, VillageSessions villages) => villages.Preview(id, order));
app.MapPost("/api/sessions/{id}/heartbeat", (string id, ClientView view, VillageSessions villages) => villages.Heartbeat(id, view));
app.MapGet("/api/sessions/{id}/recording", (string id, VillageSessions villages) => Results.Text(villages.Recording(id), "application/x-ndjson"));
app.MapGet("/api/guide", () => new {
    title = "Les Habitants browser levels", premise = "POST /api/sessions?scenario=camp-home for A roof before nightfall. Start with finite cuts (cut-stand with siteId from camp.stands) and gather (siteId from bushes). Wood-yard automates logging and renewal. Gathering-house automates picking. Raise a hearth and saw logs on demand for either a new lodge or the old frame. Welcome eight to supper with camp-welcome. Observe camp, story and actions. POST /api/sessions?scenario=gathering-home for A living from the land: four neighbors, four portions, ripe berry patches. Tap a patch to order its current ripe food once; free neighbors gather and deliver it. The optional four-log gathering house repeats collection as patches regrow. Gardens and fishing remain alternatives. Then house four newcomers and provision an upriver boat. Newly gathered berries count as local food and cargo; opening provisions do not. state.gathering shows order progress and organized deliveries. POST /api/sessions?scenario=willow-home for Home again at Les Saules: eight neighbors, four beds, two ruined homes beyond a broken crossing, a last crop of twelve portions and a damaged fishing landing. Restore existing sites or build a new livelihood and homes on the near bank. The old crop is finite; restoring its ground afterward costs six logs. Opening relief berries cannot provision supper: accumulate24locally produced food, house all eight, then choose willow-supper to share eight and keep sixteen. Supper is an actual gathering, not an outbound shipment. Observe state.willow and buildings.restoration for exact blockers and costs. POST /api/sessions?scenario=harvest-relief for A harvest to share: eight established neighbors and a working dock, one request for48food+16logs to help Anse aux Saules after a lost crop. No newcomer or housing chapter. Choose production and land to make a surplus; shipment-food begins reversible packing. The inland path is open, no shortcut order. POST /api/sessions?scenario=river-home for A home on the river: establish food for four, welcome four neighbors, then choose a building-heavy or food-heavy cargo and send real supplies upriver. Three chapters form one complete level. Top resources exclude packed cargo. Packing protects two local meals per person and existing worker claims; cancellation returns all packed goods. The outbound boat waits until you choose to send; sending starts its visible departure. All objective quantities and manifest choices are in state.story. POST /api/sessions?scenario=room-by-river for an established four-person village expecting four more neighbors. Fit homes nearby, clear woodland for more room, or develop the open far bank. The old crossing works; an optional six-log shortcut reduces walking. room-by-river-far starts the working garden on the far bank for comparison. Arrivals after 180s pause; welcome early when ready. No final sustain timer. Wooded home/food placements automatically clear then build; previews disclose that consequence. POST /api/sessions?scenario=timber-trade for an optional twelve-log/sixteen-food trade arriving after 45 simulation seconds, before four neighbors arrive, timber-trade-ripe for a nearly ripe first crop, or timber-control for the same slow-crop setup without a trader. Trader arrival, departure and neighbor arrivals pause; local-food completion has no sustain timer. POST /api/sessions?scenario=crossing for the short recovery, or ?scenario=river-closing for a longer growing settlement. The latter starts with a working bridge and a growing field: prepare homes and food for two arrivals, then sustain twelve neighbors after closure. Arrivals and closure pause automatically. Hunger is recoverable.",
    instructions = "Requests use JSON with a type field; see example below. POST /api/sessions/{id}/preview to preview a placement; POST /api/sessions/{id}/command to execute; GET /api/sessions/{id} to observe. Create a session, then observe its visible world and objectives. Start paused. Preview actions before confirming. Commands share the human game's rules. Advance at most 30 seconds while paused; untilEvent stops at a changed goal or event. No hidden state is provided.",
    example = new { type = "home", x = 1, z = 6, rotation = 0 },
    commands = new[] { "camp-home: cut-stand / stop-cut (siteId), hearth / frame (existing sites), wood-yard / sawmill / lodge / garden / gathering-house (x,z,rotation), shortcut, camp-welcome (when camp.welcomeProblem is null)", "gather (gathering-home; siteId from bushes.id; current ripe food once, no repeating regrowth)", "gather-cancel (siteId; stop unpicked work, carried food still delivered)", "gathering-house (gathering-home; x,z,rotation; four logs; up to two available neighbors collect regrowth automatically)", "restore-site (willow-home; siteId from buildings.restoration; activate ordinary construction at an existing damaged site)", "pause-restoration (willow-home; siteId; release uncollected materials, keep delivered materials)", "willow-supper (willow-home; when willow.supperProblem is null; consume eight local portions and gather the neighbors)", "story-welcome (river-home; welcome neighbors early when story.welcomeProblem is null)", "shipment-building / shipment-food (river-home; choose the corresponding story.options manifest after settling eight neighbors; no resources required upfront)", "shipment-cancel (return all packed logs/food, choose differently)", "shipment-send (send cargo when story.sendProblem is null; starts departure automatically)", "garden-entrance (Room by the river only; siteId of completed vegetable garden; preview opposite entrance on same ground and actual food-store walk; crop retained, no logs needed)", "shortcut (Room by the river only; authored optional six-log crossing; preview gives route comparison)", "welcome (Room by the river only; bring expected neighbors early when visible readiness allows)", "dock (x,z,rotation; 12 logs; shore with dry entrance and water launch; settlement scenarios only; automatic fishing, shared renewing grounds)", "trade-buy (trade scenarios: agree to pack 12 logs automatically for 16 food; accepts zero available logs; provisions only after full shipment; accepted orders have no deadline)", "trade-decline (keep logs and dismiss offer)", "trade-cancel (cancel an unfinished shipment and return packed logs)", "repair (short crossing only)", "garden (x,z,rotation; 4 logs)", "home (x,z,rotation; 6 logs, two beds; river only)", "field (x,z,rotation; 10 logs, larger harvest; river only)", "grove (x,z,x2,z2)", "next-season (river only; gated by visible readiness, brings next event early)", "cancel (siteId; unfinished plans only)", "pause", "resume (speed:1,3,6)", "advance (seconds:1..30, untilEvent:true|false)", "bookmark (note)", "view (view: camera/selection/panel/viewport)" }
});
// Optional, write-only playtest mirror. Client play and saves never depend on it.
var traces = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "../../artifacts/browser/years"));
var traceLock = new object();
app.MapPost("/api/year/{id:guid}", async Task<IResult> (Guid id, JsonElement trace) =>
{
    if (trace.ValueKind!=JsonValueKind.Object || !trace.TryGetProperty("id",out var session) ||
        session.ValueKind!=JsonValueKind.String || session.GetString()!=id.ToString("D") ||
        !trace.TryGetProperty("revision",out var rev) || rev.ValueKind!=JsonValueKind.Number ||
        !rev.TryGetInt64(out var revision) || revision<1 || !trace.TryGetProperty("trace",out _))
        return Results.BadRequest();
    var file=Path.Combine(traces,id.ToString("N")+".json");
    var payload=trace.GetRawText();
    // Indexers can briefly block replacement on Windows. Back off outside
    // the lock, checking for a newer snapshot again on every attempt.
    for(int attempt=0;;attempt++)
    {
        try
        {
            lock(traceLock)
            {
                Directory.CreateDirectory(traces);
                if(File.Exists(file))
                {
                    using var old=JsonDocument.Parse(File.ReadAllText(file));
                    // A recovered local backup can reuse a revision with different
                    // contents. Acknowledge exact retries, never a discarded copy.
                    if(old.RootElement.GetProperty("revision").GetInt64()>=revision)
                    {
                        if(old.RootElement.GetRawText()==payload)return Results.NoContent();
                        return Results.Conflict();
                    }
                }
                File.WriteAllText(file+".tmp",payload);
                File.Move(file+".tmp",file,true);
            }
            return Results.NoContent();
        }
        catch(Exception ex) when(ex is IOException or UnauthorizedAccessException)
        {
            if(attempt>=6)
            {
                app.Logger.LogWarning(ex,"Playtest mirror temporarily unavailable for {Session}",id);
                return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
            }
            await Task.Delay(25 << attempt);
        }
    }
});
var client = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "../client/dist"));
if (Directory.Exists(client))
{
    // Cache the build with the page so an offline phone identifies its own copy.
    var seasons = Path.Combine(client, "seasons", "index.html");
    if (File.Exists(seasons))
    {
        var page = File.ReadAllText(seasons).Replace("data-build=\"dev\"", $"data-build=\"{VillageSessions.Build}\"");
        app.MapGet("/seasons/", () => Results.Content(page, "text/html"));
        app.MapGet("/seasons/index.html", () => Results.Content(page, "text/html"));
    }
    var files = new PhysicalFileProvider(client);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = files });
    var types=new Microsoft.AspNetCore.StaticFiles.FileExtensionContentTypeProvider();
    types.Mappings[".webmanifest"]="application/manifest+json";
    app.UseStaticFiles(new StaticFileOptions { FileProvider = files, ContentTypeProvider = types });
}
app.Run();

namespace Inlanders.Browser
{
    sealed class ClockService(VillageSessions sessions) : BackgroundService
    {
        protected override async Task ExecuteAsync(CancellationToken token)
        {
            using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(100));
            try { while (await timer.WaitForNextTickAsync(token)) sessions.Tick(); }
            catch (OperationCanceledException) when (token.IsCancellationRequested) { }
        }
        public override Task StopAsync(CancellationToken cancellationToken) { sessions.SaveAll(); return base.StopAsync(cancellationToken); }
    }
}
