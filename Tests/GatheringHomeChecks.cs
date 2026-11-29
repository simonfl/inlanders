using Inlanders.Simulation;

static class GatheringHomeChecks
{
    static void Check(bool b,string why){if(!b)throw new Exception(why);}
    static void Advance(World w,int ticks){for(int i=0;i<ticks;i++)w.Tick(.1f);w.Validate();}
    static void Save(World w){var c=World.LoadJson(w.SaveJson());for(int i=0;i<10;i++){w.Tick(.1f);c.Tick(.1f);}Check(w.SaveJson()==c.SaveJson(),"Gathering save continuation differs");w.Validate();}
    static void Until(World w,Func<bool> done,int ticks=12000){for(int i=0;i<ticks && !done();i++)w.Tick(.1f);w.Validate();Check(done(),$"Gathering stalled at {w.Food.Time}: {w.ReadVillageStory().Hint}");}
    static void Place(World w,Cell cell,BuildingKind kind){Until(w,()=>w.RiversideSiteProblem(cell,0,kind)==null,600);Check(w.PlanRiverside(cell,0,kind),$"Placement rejected: {kind} at {cell}");}
    public static void Run()
    {
        var outward=World.NewGatheringHome();outward.OrderGathering(0);
        Until(outward,()=>outward.People.Any(p=>p.GatheringOrderId!=null && p.Carried==0));Save(outward);
        Check(outward.CancelGathering(0)==null,"Outward cancellation refused");
        Check(outward.Bushes[0].Owner==null && outward.GatheringSupply!.Orders[0].Picked==0,"Outward cancellation retained a claim or picked food");Save(outward);
        var full=World.NewGatheringHome();full.Food.InitialBerries=full.Food.Berries=40;full.Validate();
        Check(!full.FoodWorkNeeded,"Full-reserve fixture is not full");Check(full.OrderGathering(0)==null,"Explicit full-reserve gathering refused");
        Until(full,()=>full.GatheringSupply!.Orders[0].Delivered==8);Save(full);
        var finite=World.NewGatheringHome();
        Check(finite.OrderGathering(0)==null,"Initial batch refused");Check(finite.OrderGathering(0)!=null,"Duplicate batch accepted");
        Until(finite,()=>finite.People.Any(p=>p.GatheringOrderId!=null && p.Carried>0));Save(finite);
        Until(finite,()=>finite.ActiveGathering(0)==null);
        var delivered=finite.GatheringSupply!.Orders.Single().Delivered;Check(delivered==8,"Batch did not bring exactly eight home");
        Advance(finite,900);Check(finite.GatheringSupply.Orders.Single().Delivered==8 && finite.Food.GatheredBerries==8,"Regrowth silently extended a finite order");Save(finite);
        Check(finite.OrderGathering(0)==null,"Second batch refused");Until(finite,()=>finite.People.Any(p=>p.GatheringOrderId!=null && p.Carried>0));
        int picked=finite.GatheringSupply.Orders.Last().Picked;Check(finite.CancelGathering(0)==null,"Cancel refused");Save(finite);
        Until(finite,()=>finite.ActiveGathering(0)==null);Check(finite.GatheringSupply.Orders.Last().Delivered==picked,"Cancelled carried berries disappeared");
        foreach(var plan in new[]{"gather-house","early-house","garden"})
        {
            var w=World.NewGatheringHome();
            if(plan!="early-house")Check(w.OrderGathering(0)==null,"Opening gather refused");
            if(plan=="gather-house") {Until(w,()=>w.GatheringSupply!.Orders[0].Delivered==8);Check(w.OrderGathering(1)==null,"Second patch refused");}
            var kind=plan=="garden"?BuildingKind.VegetableGarden:BuildingKind.ForagerHut;
            Place(w,new(-3,5),kind);
            if(plan=="garden")Place(w,new(-6,-8),kind);
            Until(w,()=>w.VillageStory!.Established);Save(w);
            foreach(var cell in new[]{new Cell(-6,-5),new Cell(3,-8)})Place(w,cell,BuildingKind.Cottage);
            Until(w,()=>w.StoryWelcomeProblem()==null);Check(w.WelcomeStory()==null,"Welcome refused");
            Until(w,()=>w.VillageStory!.Settled);
            Check(w.OrderStoryShipment("food")==null,"Cargo refused");
            if(plan!="garden")Check(w.PlanRiverside(new(1,-5),0,BuildingKind.ForagerHut),"Second house rejected");
            else {Place(w,World.RiversideShortcut,BuildingKind.Bridge);Place(w,new(-2,-4),BuildingKind.VegetableField);}
            Until(w,()=>w.StorySendProblem()==null,24000);Save(w);
            if(plan=="gather-house")
            {
                int packed=w.VillageStory!.PackedFood.Values.Sum(),food=w.ReachableEdibleStored;
                Check(w.CancelStoryShipment()==null,"Cargo cancellation refused");
                Check(w.ReachableEdibleStored==food+packed,"Cancelled cargo did not return food exactly");Save(w);
                Check(w.OrderStoryShipment("food")==null,"Cargo reorder refused");
            }
            Until(w,()=>w.StorySendProblem()==null,1200);
            if(plan!="garden")Check(w.VillageStory!.PackedFood.GetValueOrDefault(Resource.Berries)>0,"Local berries excluded from cargo");
            Check(w.SendStoryShipment()==null,"Send refused");Until(w,()=>w.VillageStory!.Complete);Save(w);
            Console.WriteLine($"PASS {plan}: {w.Food.Time:F1}s, finite batches {w.GatheringSupply!.Orders.Count}, organized deliveries {w.GatheringSupply.OrganizedDeliveries}, food {w.ReachableEdibleStored}");
        }
        Console.WriteLine("PASS finite jobs, regrowth, duplicate/cancel, carried-food conservation, local berry goals/cargo and current saves.");
    }
}
