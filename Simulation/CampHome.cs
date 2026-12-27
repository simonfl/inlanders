using System;
using System.Linq;

namespace Inlanders.Simulation;

public record CampStand(int Id, string Name, Cell[] Cells, int Logs, bool Ordered, bool Managed);
public sealed partial class World
{
    public bool IsCamp => VillageStory?.Situation=="camp-home";
    public static readonly Cell CampFrame = new(1,-6);
    public static readonly Cell CampHearth = new(-2,6);
    public static readonly Cell CampLanding = new(7,3);
    // Authored stands are stable across saves. Tree permission is the finite order,
    // ownership and carried logs use the normal logger pipeline.
    static readonly (string Name,Cell[] Cells,int Yield)[] CampWoods = {
        ("Alder poles",new Cell[]{new(-7,4),new(-7,5),new(-7,6)},2),
        ("South point",new Cell[]{new(5,7),new(3,8)},2),
        ("Old trail",new Cell[]{new(-7,-5),new(-7,-7)},2),
        ("Far cedars",new Cell[]{new(3,-3),new(5,-3)},4),
        ("North ridge",new Cell[]{new(-4,-9),new(-2,-9),new(0,-9)},2),
        ("East bluff",new Cell[]{new(5,-8),new(5,-6)},2),
        ("West bend",new Cell[]{new(-9,-4),new(-9,-6)},2)
    };
    public static World NewCampHome()
    {
        var w=NewRiverHolding();
        w.VillageStory=new(){Situation="camp-home",GatheringSupply=new()};
        w.Map.Name="Un toit avant la nuit · A roof before nightfall";
        w.ManagedWoodland.Clear();w.Trees.Clear();w.Bushes.Clear();
        w._yardLogs=0;w.Food.InitialBerries=w.Food.Berries=4;
        foreach(var cell in new[]{new Cell(-5,0),new(5,1),new(-3,-4),new(4,-5)})
            w.Bushes.Add(new(){Id=w.Bushes.Count,Cell=cell,Ripe=cell.Z<0?6:5});
        foreach(var stand in CampWoods)
            foreach(var cell in stand.Cells)
                w.Trees.Add(new(){Id=w._nextTree++,Cell=cell,Logs=stand.Yield,Preserved=true});
        // Large trees take a proper woodcutting operation. No extra stock is
        // created when a yard opens, and all poles are usable without one.
        foreach(var cell in new[]{new Cell(-5,7),new(1,7),new(4,-2)})
            w.Trees.Add(new(){Id=w._nextTree++,Cell=cell,Logs=TreeYield,Preserved=true});
        foreach(var (at,kind) in new[]{(CampFrame,BuildingKind.Lodge),(CampHearth,BuildingKind.Square)})
        {
            var site=w.Place(at,0,kind)??throw new InvalidOperationException(w.PlacementProblem(at,0,kind));
            site.ConstructionPaused=true;
            if(kind==BuildingKind.Lodge)site.RestorationCost=8;
        }
        w.InitialLogs=w.Trees.Sum(t=>t.Logs)+w.Cottages.Sum(c=>c.Delivered);
        w.History.Clear();w.History.Add("Four portions, no logs. Cut the alder poles and gather a berry patch. Another family needs a roof.");
        w.ValidateMapOccupancy();w.Validate();return w;
    }

    public CampStand[] ReadCampStands()=>CampWoods.Select((wood,id)=>{
        var trees=Trees.Where(t=>wood.Cells.Contains(t.Cell)).ToArray();
        return new CampStand(id,wood.Name,wood.Cells,trees.Sum(t=>t.Logs),
            trees.Any(t=>t.Logs>0 && !t.Preserved),wood.Cells.Any(ManagedWoodland.Contains));
    }).ToArray();
    public string? CutStand(int id,bool stop=false)
    {
        if(!IsCamp || id<0 || id>=CampWoods.Length)return "Choose a stand of poles.";
        if(Food.Celebrating)return "Wait until the meal is over.";
        var stand=ReadCampStands()[id];
        if(stand.Managed)return "The woodcutter’s yard tends these trees.";
        if(stand.Ordered==!stop || stand.Logs==0)return stop?"No cut to stop.":"Choose another uncut stand.";
        var trees=Trees.Where(t=>stand.Cells.Contains(t.Cell) && !t.Felled).ToArray();
        if(trees.Length==0)return "The last logs are already being hauled.";
        foreach(var t in trees)SetTreePreserved(t.Cell,stop);
        History.Add(stop?"Cut stopped. Felled logs will come home.":$"{stand.Name} · cut once for {stand.Logs} logs.");
        return null;
    }
    public Cottage CampShell=>Cottages.Single(c=>c.Kind==BuildingKind.Lodge && c.Cell==CampFrame);
    public Cottage CampFire=>Cottages.Single(c=>c.Kind==BuildingKind.Square);
    public Cottage? CampHouse=>Cottages.FirstOrDefault(c=>c.Kind==BuildingKind.Lodge && !c.ConstructionPaused);
    public bool CampYard=>Cottages.Any(c=>c.Kind==BuildingKind.WoodcuttersYard && c.Complete);
    public int CampMeal=>EdibleKinds.Sum(CentralFoodAvailable);
    // PendingPlanks includes stock reserved for the builder and batches in transit.
    // Delivered site goods and builders' carried planks count toward the same order.
    bool CampNeedsPlanks=>CampHouse is {Complete:false} h && PendingPlanks+h.Delivered+Trees.Where(t=>t.Salvage && t.Material==Resource.Planks).Sum(t=>t.Logs)<h.Required;
    public Cell[] CampDeliveryWalk(Cell at,int rotation,BuildingKind kind)
    {
        var plan=Footprint(at,rotation,kind).ToHashSet();
        return FindPath(YardAccess,Door(at,rotation),c=>Blocked(c) || plan.Contains(c))?.ToArray() ?? Array.Empty<Cell>();
    }
    public string? CampSiteProblem(Cell cell,int rotation,BuildingKind kind)
    {
        if(kind==BuildingKind.Bridge)return cell==RiversideShortcut ? PlacementProblem(cell,0,kind) : "Use the marked shortcut.";
        if(kind is not (BuildingKind.Lodge or BuildingKind.Sawmill or BuildingKind.ForagerHut or BuildingKind.WoodcuttersYard or BuildingKind.VegetableGarden))
            return "Choose a camp building.";
        if(kind==BuildingKind.Lodge && CampShell.Delivered>0)return "Finish the frame where the planks were delivered.";
        if(Cottages.Any(c=>c.Kind==kind && !c.ConstructionPaused))return "This village already has that plan.";
        var ground=Footprint(cell,rotation,kind).ToArray();
        if(kind==BuildingKind.Lodge && ground.Any(c=>c.Z<0))return "Choose this bank for a new home, or restore the old frame.";
        if(ground.Contains(CampLanding) || ground.Contains(new(0,0)) || ground.Contains(new(0,-2)))return "Leave the landing and crossing open.";
        if(PlacementProblem(cell,rotation,kind) is {} problem)return problem;
        var reachable=Reachable(YardAccess,c=>Blocked(c) || ground.Contains(c));
        if(!reachable.Contains(CampLanding) || reachable.Count(c=>(c.Point-CampFire.Entrance.Point).LengthSquared()<=16)<8)
            return "Keep the landing open and leave room for eight at the hearth.";
        return null;
    }
    public string? CampProject(BuildingKind kind,bool pause=false)
    {
        if(!IsCamp || kind is not(BuildingKind.Lodge or BuildingKind.Square))return "Choose the hearth or frame.";
        var site=kind==BuildingKind.Square?CampFire:CampShell;
        if(!pause && kind==BuildingKind.Lodge && CampHouse!=null)return "A home is already planned.";
        if(site.Complete || site.ConstructionPaused==pause || !SetConstructionPaused(site.Id,pause))return "This plan is unavailable.";
        return null;
    }
    public string? CampWelcomeProblem()
    {
        if(!IsCamp || VillageStory!.Arrived)return "The family is already here.";
        if(!CampFire.Complete)return "Finish the hearth for the founders.";
        if(CampHouse?.Complete!=true)return "Finish a four-bed house.";
        if(CampMeal<8)return $"Set aside eight portions · {CampMeal}/8 available.";
        if(SupperSpots(8).Count<8 || !Accessible(CampLanding))return "Keep the landing and hearth clear.";
        return null;
    }
    public string? WelcomeCamp()
    {
        if(CampWelcomeProblem() is {} issue)return issue;
        var s=VillageStory!;s.Arrived=true;s.DepartedAt=Food.Time;
        foreach(var name in new[]{"Anne","Jacques","Madeleine","Étienne"})
            People.Add(new(){Id=Population,Name=name,Position=CampLanding.Point,Role=Role.Unassigned,SharedWorker=true,NextMealTime=Food.Time+60});
        ReconcileHomes();
        BeginSharedSupper(EdibleKinds);
        foreach(var p in People.Skip(4))Go(p,CampHouse!.Entrance,Work.ToArrival,"Finding our new home before supper");
        History.Add("The family has landed. Eight portions are on the table.");
        return null;
    }
    private void AdvanceCamp()
    {
        if(CampYard && ManagedWoodland.Count==0)
        {
            foreach(var tree in Trees.Where(t=>!t.Salvage))SetHarvestGrove(tree.Cell);
            History.Add("The yard is cutting mature timber and renewing the stands.");
        }
        var s=VillageStory!;
        if(!s.Complete && Food.SupperComplete)
        {
            s.Complete=true;
            StoryEvent("Eight neighbors have a roof and a place at the table.");
        }
    }
    private VillageStoryReport ReadCamp()
    {
        var s=VillageStory!;var house=CampHouse;
        var mill=Cottages.FirstOrDefault(c=>c.Kind==BuildingKind.Sawmill);
        bool started=Stored>0 || Cottages.Any(c=>c.Kind!=BuildingKind.Cottage && c.Kind!=BuildingKind.Bridge && !c.ConstructionPaused) || SawnLogs>0 || CampFire.Complete;
        string Mark(bool done)=>done?"✓":"○";
        string Progress(Cottage? b)=>b==null || b.ConstructionPaused?"choose site":b.Complete?"ready":b.MaterialsReady?$"building {b.Construction:P0}":$"{b.Delivered}/{b.Required} {(b.Material==Resource.Planks?"planks":"logs")}";
        string? blocker=CampWelcomeProblem();
        string title=s.Complete?"A village of eight":s.Arrived?"Welcome the family to supper":blocker==null?"Bring the family ashore":
            !started?"Find food and cut the first poles":house==null?"Choose a roof for the newcomers":mill==null?"Build a sawmill for the frame":
            !CampFire.Complete?"Raise the founders’ hearth":!house.Complete?"Finish the family home":"Prepare eight portions";
        string hint=s.Complete?"The settlement is yours to tend.":s.Arrived?"The family visits their new home, then joins the table.":
            !started?"Tap a stand and a berry patch. Each order runs once.":!GatheringOrganized && CampMeal<4?"Gather another patch or build a gathering house.":
            !CampYard && !Trees.Any(t=>!t.Preserved && t.Logs>0) && Available<6 && house?.Complete!=true?"Order another cut or build a yard to tend the woods.":
            CampFire.Complete && house?.Complete==true?blocker??"Invite the family to supper.":
            house==null?"The old frame saves four planks. A short bridge speeds trips across the stream.":
            mill==null?"Workshops → Sawmill. Two logs make four planks for this house.":
            CampFire.ConstructionPaused?"Homes → Founders’ hearth. Six logs replace the tents.":"Neighbors carry materials and build when supplies arrive.";
        string[] goals=s.Arrived?new[]{s.Complete?"✓ Supper shared":$"At the table · {People.Count(p=>p.Task==Work.Supper)}/8",$"Eight portions served · {Housed}/8 housed"}:
            new[]{$"{Mark(CampFire.Complete)} Hearth · {(CampFire.ConstructionPaused?"6 logs":Progress(CampFire))}",$"{Mark(house?.Complete==true)} House · {Progress(house)}",
                $"{Mark(CampMeal>=8)} Meal · {Math.Min(8,CampMeal)}/8 free"};
        return new(s.Complete?"complete":s.Arrived?"supper":blocker==null?"welcome":!started?"camp":"building",title,goals,hint,
            !started?1:s.Arrived?3:2,new[]{"Gather","Build","Welcome"},s.Notice,s.Event,0,blocker,"none",0,0,0,0,8,
            "Prepare a welcome meal.","No outbound shipment.",false,0,
            new[]{house?.Cell==CampFrame?"The old frame became a home":"A new house on the near bank","Four founders and four newcomers shared supper",$"{SawnLogs*2} planks sawn here"},
            Array.Empty<ShipmentOption>(),hint);
    }
    private void ValidateCamp()
    {
        var s=VillageStory!;
        if(Riverside==null || s.Manifest!="none" || StoryLogsAway!=0 || s.ExportedFood.Count+s.PackedFood.Count!=0 ||
            s.Arrived!=(Food.Celebrating || Food.SupperComplete) || s.Complete!=Food.SupperComplete ||
            s.SupperFood.Count!=(s.Arrived?8:0) || s.SupperFood.Any(k=>!EdibleKinds.Contains(k)) ||
            Cottages.Count(c=>c.Kind==BuildingKind.Lodge && !c.ConstructionPaused)>1 ||
            CampShell.RestorationCost!=8 || CampFire.Cell!=CampHearth ||
            s.Arrived && (!CampFire.Complete || CampHouse?.Complete!=true || Housed!=8))
            throw new InvalidOperationException("Invalid camp construction or welcome");
    }
}
