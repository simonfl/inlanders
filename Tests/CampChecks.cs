using Inlanders.Simulation;
static class CampChecks
{
    static void Check(bool ok,string why){if(!ok)throw new Exception(why);}
    static void Ok(string? issue){if(issue!=null)throw new Exception(issue);}
    static void Save(World w)
    {
        w.Validate();var clone=World.LoadJson(w.SaveJson());
        for(int i=0;i<10;i++){w.Tick(.1f);clone.Tick(.1f);}
        Check(w.SaveJson()==clone.SaveJson(),"Camp continuation diverged");
    }
    static void Until(World w,Func<bool> done,int limit=6000)
    {
        for(int i=0;i<limit && !done();i++)w.Tick(.1f);
        w.Validate();
        Check(done(),$"Stalled {w.Food.Time} {w.ReadVillageStory().Title} {w.Stored} logs {w.Planks} planks {w.CampMeal} food "+string.Join("|",w.People.Select(p=>p.Status))+" "+string.Join("|",w.Cottages.Select(c=>$"{c.Kind}:{c.Delivered}/{c.Required}")));
    }
    static void Plan(World w,BuildingKind kind,Cell at)
    {
        for(int i=0;i<150 && w.RiversideSiteProblem(at,0,kind)?.Contains("stepping")==true;i++)w.Tick(.1f);
        Ok(w.RiversideSiteProblem(at,0,kind));
        Check(w.PlanRiverside(at,0,kind),"Plan failed");
    }
    public static void Run()
    {
        var idle=World.NewCampHome();
        Until(idle,()=>idle.Food.Time>130);
        Check(idle.Stored==0 && idle.Food.GatheredBerries==0 && idle.Trees.All(t=>t.Preserved),"Passive camp");
        Ok(idle.CutStand(0));Until(idle,()=>idle.People.Any(p=>p.TreeId!=null));Ok(idle.CutStand(0,true));Save(idle);
        Check(idle.ReadCampStands()[0].Logs==6,"Lost poles");
        var cancel=World.NewCampHome();
        Ok(cancel.CutStand(0));Until(cancel,()=>cancel.Stored==6);
        Plan(cancel,BuildingKind.WoodcuttersYard,new(4,4));
        var yard=cancel.Cottages.Single(c=>c.Kind==BuildingKind.WoodcuttersYard);
        Until(cancel,()=>yard.Delivered>0);
        Check(cancel.Cancel(yard.Id),"Cannot withdraw the yard");Save(cancel);
        Until(cancel,()=>cancel.Stored==6);
        Check(!cancel.CampYard && cancel.ManagedWoodland.Count==0,"Cancelled yard automated logging");
        Ok(cancel.CampProject(BuildingKind.Lodge));
        Check(cancel.CampSiteProblem(new(4,4),0,BuildingKind.Lodge)!=null,"Double housing plan");
        Ok(cancel.CampProject(BuildingKind.Lodge,true));Save(cancel);
        foreach(string route in new[]{"yard","gather","manual"})
        {
            var w=World.NewCampHome();
            Ok(w.CutStand(0));Ok(w.OrderGathering(0));Save(w);
            Until(w,()=>w.Stored==6);
            if(route=="yard")Plan(w,BuildingKind.WoodcuttersYard,new(4,4));
            if(route=="gather")Plan(w,BuildingKind.ForagerHut,new(-5,-3));
            Ok(w.OrderGathering(1));
            if(route!="yard")foreach(int i in new[]{1,2,3,4,5,6})Ok(w.CutStand(i));
            if(route=="yard"){Until(w,()=>w.CampYard && w.ManagedWoodland.Count>0);Plan(w,BuildingKind.ForagerHut,new(4,-9));}
            if(route=="gather")Plan(w,BuildingKind.WoodcuttersYard,new(4,-9));
            if(route=="yard")Plan(w,BuildingKind.Bridge,World.RiversideShortcut);
            Plan(w,BuildingKind.Sawmill,new(1,5));
            Until(w,()=>w.Cottages.Any(c=>c.Complete && c.Kind==BuildingKind.Sawmill));
            Check(w.SawnLogs==0 && !w.People.Any(p=>p.Task==Work.ToSawLogs),"Speculative production");
            if(route=="gather")Plan(w,BuildingKind.Lodge,new(4,4));else Ok(w.CampProject(BuildingKind.Lodge));
            Ok(w.CampProject(BuildingKind.Square));
            Until(w,()=>w.People.Any(p=>p.Task==Work.Sawing));Save(w);
            for(int i=0;i<18000 && w.CampWelcomeProblem()!=null;i++)
            {
                if(route=="manual" && i%200==0 && w.CampMeal<10)
                    foreach(var b in w.Bushes.Where(b=>b.Ripe>=4 && w.GatherProblem(b.Id)==null).Take(1))Ok(w.OrderGathering(b.Id));
                w.Tick(.1f);
            }
            Until(w,()=>w.CampWelcomeProblem()==null,1);Save(w);
            Check(w.SawnLogs==(route=="gather"?6:4),"Milled too much");
            int before=w.ReachableEdibleStored;
            Ok(w.WelcomeCamp());Check(w.ReachableEdibleStored==before-8 && w.WelcomeCamp()!=null,"Welcome not paid exactly once");Save(w);
            Until(w,()=>w.VillageStory!.Complete);Save(w);
            Console.WriteLine($"PASS {route} · {w.Food.Time:F1}s · orders {w.GatheringSupply!.Orders.Count}, logs sawn {w.SawnLogs}, fed {w.People.Count(p=>p.Fed)}");
        }
    }
}
