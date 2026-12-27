using System;
using System.Collections.Generic;
using System.Linq;

namespace Inlanders.Simulation;

public sealed class GatheringOrder
{
    public int Id {get;set;}
    public int BushId {get;set;}
    public int Target {get;set;}
    public int Picked {get;set;}
    public int Delivered {get;set;}
    public bool Cancelled {get;set;}
    public int Remaining=>Cancelled?0:Target-Picked;
}
public sealed class GatheringProgress
{
    public int NextOrder {get;set;}=1;
    public List<GatheringOrder> Orders {get;set;}=new();
    public int OrganizedDeliveries {get;set;}
    public float FirstDeliveryAt {get;set;}=-1;
}
public sealed partial class World
{
    public bool IsGatheringHome=>VillageStory?.Situation is "gathering-home" or "camp-home";
    public GatheringProgress? GatheringSupply=>VillageStory?.GatheringSupply;
    public static World NewGatheringHome()
    {
        var w=NewRiverHolding();
        w.VillageStory!.Situation="gathering-home";w.VillageStory.GatheringSupply=new();
        w.Map.Name="Vivre de la terre · A living from the land";
        w.Bushes.Clear();
        foreach(var cell in new[]{new Cell(-6,0),new(4,0),new(-6,6),new(3,-5)})
            w.Bushes.Add(new(){Id=w.Bushes.Count,Cell=cell});
        // The existing homes, open crossing and renewing woodlot remain useful.
        // Close patches can feed today; the far patch rewards a better arrangement.
        w.Trees.RemoveAll(t=>w.Bushes.Any(b=>b.Cell==t.Cell || b.Access==t.Cell));
        w.ManagedWoodland.RemoveWhere(c=>!w.Trees.Any(t=>t.Cell==c));
        w.InitialLogs=w.Trees.Sum(t=>t.Logs)+w.Cottages.Sum(c=>c.Delivered)+w._yardLogs;
        w.Food.InitialBerries=w.Food.Berries=4;
        w.History.Clear();w.History.Add("Four neighbors and four portions. Gather a ripe patch for today's food while choosing a lasting supply. A gathering house keeps collecting without new orders; gardens and fishing are alternatives. Make room for four more neighbors, then send supplies upriver. Your renewing woodlot is already working.");
        w.Validate();w.ValidateMapOccupancy();return w;
    }
    public bool GatheringOrganized=>IsGatheringHome && Cottages.Any(c=>c.Kind==BuildingKind.ForagerHut && c.Complete && !c.WorkPaused && !c.DemolitionRequested && Accessible(c.Entrance));
    public GatheringOrder? ActiveGathering(int bushId)=>GatheringSupply?.Orders.LastOrDefault(o=>o.BushId==bushId && (o.Remaining>0 || o.Picked>o.Delivered));
    public string? GatherProblem(int bushId)
    {
        if(!IsGatheringHome)return "Gathering orders belong to A living from the land.";
        if(Food.Celebrating)return "Wait until supper is over.";
        var bush=Bushes.FirstOrDefault(b=>b.Id==bushId);
        return bush==null?"Choose a berry patch.":!Accessible(bush.Access)?"Open a route to this patch first.":ActiveGathering(bushId)!=null?"This patch already has a gathering order.":bush.Owner!=null?"A neighbor is already collecting from this patch.":bush.Ripe==0?"This patch is regrowing.":null;
    }
    public string? OrderGathering(int bushId)
    {
        if(GatherProblem(bushId) is {} problem)return problem;
        var g=GatheringSupply!;var bush=Bushes.Single(b=>b.Id==bushId);
        g.Orders.Add(new(){Id=g.NextOrder++,BushId=bushId,Target=bush.Ripe});_retry=0;
        History.Add($"Gather {bush.Ripe} food from this patch once. Neighbors collect and bring it home; regrowth is not included.");return null;
    }
    public string? CancelGathering(int bushId)
    {
        var order=ActiveGathering(bushId);
        if(order==null || order.Cancelled)return "There is no gathering order to stop.";
        order.Cancelled=true;
        foreach(var p in People.Where(p=>p.GatheringOrderId==order.Id && p.Carried==0).ToArray())Interrupt(p);
        History.Add("Gathering stopped. Picked food will still come home.");return null;
    }
    private bool HasGatheringWork=>GatheringSupply?.Orders.Any(o=>o.Remaining>0)==true;
    private bool ClaimGathering(Villager p)
    {
        if(!IsGatheringHome || !p.SharedWorker)return false;
        var next=GatheringSupply!.Orders.Where(o=>o.Remaining>0)
            .Select(o=>new{Order=o,Bush=Bushes.Single(b=>b.Id==o.BushId)})
            .Where(x=>x.Bush.Ripe>0 && x.Bush.Owner==null && Accessible(x.Bush.Access))
            .OrderBy(x=>TravelCost(At(p),x.Bush.Access)).ThenBy(x=>x.Order.Id).FirstOrDefault();
        if(next==null)return false;
        p.GatheringOrderId=next.Order.Id;p.BushId=next.Bush.Id;next.Bush.Owner=p.Id;
        Go(p,next.Bush.Access,Work.ToBush,"Gathering this patch once");return true;
    }
    private void RecordGatheringDelivery(Villager p,int amount)
    {
        if(!IsGatheringHome || !EdibleKinds.Contains(p.Cargo) || amount==0)return;
        if(GatheringSupply!.FirstDeliveryAt<0)GatheringSupply.FirstDeliveryAt=Food.Time;
        if(p.Cargo!=Resource.Berries)return;
        if(p.GatheringOrderId is int id)
        {
            var order=GatheringSupply!.Orders.Single(o=>o.Id==id);order.Delivered+=amount;
            if(order.Delivered==order.Picked && order.Remaining==0)
                History.Add($"Gathering finished: {order.Delivered} food home. The patch regrows; gather again when needed or organize a gathering house.");
        }
        else if(p.WorkplaceId is int site && Cottages.Any(c=>c.Id==site && c.Kind==BuildingKind.ForagerHut))
            GatheringSupply!.OrganizedDeliveries+=amount;
    }
    private void ValidateGatheringSupply()
    {
        if(!IsGatheringHome){if(GatheringSupply!=null || People.Any(p=>p.GatheringOrderId!=null))throw new InvalidOperationException("Gathering outside its situation");return;}
        var g=GatheringSupply;
        if(g==null || g.Orders==null || g.NextOrder<1 || g.OrganizedDeliveries<0 || !float.IsFinite(g.FirstDeliveryAt) || g.FirstDeliveryAt < -1 || g.FirstDeliveryAt>Food.Time || g.Orders.Select(o=>o.Id).Distinct().Count()!=g.Orders.Count ||
            g.Orders.Any(o=>o.Id<1 || o.Id>=g.NextOrder || !Bushes.Any(b=>b.Id==o.BushId) || o.Target is <1 or >8 || o.Picked<0 || o.Picked>o.Target || o.Delivered<0 || o.Delivered>o.Picked ||
                o.Picked-o.Delivered!=People.Where(p=>p.GatheringOrderId==o.Id).Sum(p=>p.Carried)))
            throw new InvalidOperationException("Invalid gathering orders");
        foreach(var p in People.Where(p=>p.GatheringOrderId!=null))
            if(!g.Orders.Any(o=>o.Id==p.GatheringOrderId) || p.WorkplaceId!=null || p.Task is not(Work.ToBush or Work.Foraging or Work.ToPantry) || p.Carried>0 && p.Cargo!=Resource.Berries)
                throw new InvalidOperationException("Invalid gathering worker");
    }
}
