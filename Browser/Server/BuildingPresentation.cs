using Inlanders.Simulation;

namespace Inlanders.Browser;

public sealed partial class VillageSessions
{
    static string SiteName(World w,BuildingKind kind)=>kind switch{
        BuildingKind.ForagerHut when w.IsGatheringHome=>"Gathering house",
        BuildingKind.Square when w.IsCamp=>"Founders’ hearth",
        BuildingKind.Lodge when w.IsCamp=>"Family home",
        BuildingKind.Cottage when w.IsCamp && !w.CampFire.Complete=>"Canvas shelter",
        _=>Buildings.Get(kind).Name
    };
    // Inspection describes the existing work queue; it does not assign or reprioritize it.
    static string BuildingStatus(World w,Cottage site)
    {
        if(w.IsCamp)
        {
            if(site.ConstructionPaused)return site.Kind==BuildingKind.Square?"Raise the hearth · 6 logs":"Old frame · save 4 planks";
            if(site.Kind==BuildingKind.Lodge)return site.Complete?"Four beds ready":site.MaterialsReady?$"Building {site.Construction:P0}":$"Planks {site.Delivered}/{site.Required} · {(w.Cottages.Any(c=>c.Kind==BuildingKind.Sawmill && c.Complete)?"supplied by the mill":"build a sawmill")}";
            if(site.Complete && site.Kind==BuildingKind.Sawmill)return w.CampHouse==null?"Choose a house to start sawing.":w.CampHouse.Complete?"The house is finished.":site.OutputPlanks>0?$"{site.OutputPlanks} planks to collect":site.InputLogs>0?$"Sawing {site.SawProgress:P0}":w.Available<2?"Waiting for 2 logs":"2 logs yield 4 planks";
            if(site.Complete && site.Kind==BuildingKind.WoodcuttersYard)return "Cutting and renewing the woods automatically.";
            if(site.Complete && site.Kind==BuildingKind.Square)return "The camp has permanent shelter.";
        }
        if(site.Id<0)return "Clearing ground, then building automatically";
        if(w.IsGatheringHome && site.Kind==BuildingKind.ForagerHut && site.Complete)
            return !w.FoodWorkNeeded ? "Food reserve ready · collection resumes as food is used" : "Collects ripe patches automatically · up to 2 available neighbors";
        if(site.Complete)return site.Kind==BuildingKind.Cottage ? "Home" :
            site.Kind==BuildingKind.Bridge ? "Crossing open" : w.ReadWorkplace(site).State;
        if(site.ConstructionPaused)return w.IsWillowRuin(site)?$"Restore · {site.Required-site.Delivered} logs":"Construction paused";
        if(site.MaterialsReady)return $"Building {site.Construction:P0}" +
            (site.Builder==null ? " · Waiting for a builder" : " · Builder assigned");

        string status=$"Logs {site.Delivered}/{site.Required}";
        if(site.Incoming>0)status+=$" · {site.Incoming} incoming";
        var report=w.ReadConstruction(site);
        if(report.Missing is {} missing)
        {
            status+=$" · Waiting for reachable {missing.ToString().ToLowerInvariant()}";
            if(missing==Resource.Logs && w.VillageStory is {Departed:false,PackedLogs:>0} cargo)
                status+=$" ({cargo.PackedLogs} aboard the boat)";
        }
        else if(site.Incoming==0)status+=" · Ready for delivery";
        return status;
    }
}
