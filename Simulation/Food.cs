using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Serialization;

namespace Inlanders.Simulation;

public sealed class BerryBush
{
    public int Id { get; init; }
    [JsonInclude] public Cell Cell { get; internal set; }
    public int Ripe { get; set; } = 8;
    public float Regrowth { get; set; }
    public int? Owner { get; set; }
    public Cell Access => new(Cell.X + 1, Cell.Z);
}
public sealed class FoodState
{
    public int NextMealId { get; set; } = 1;
    public List<MealOutcome> MealOutcomes { get; set; } = new();
    public List<MealConsumption> MealConsumptions { get; set; } = new();
    public int VegetableChoiceMeals { get; set; }
    public int LastMealChoices { get; set; }
    public int LastMealBerries { get; set; }
    public int LastMealVegetables { get; set; }
    public int LastMealBread { get; set; }
    public int LastMealFish { get; set; }
    public int LastMealGame { get; set; }
    public int LastMealFruit { get; set; }
    public int Fruit { get; set; }
    public int GrownFruit { get; set; }
    public int EatenFruit { get; set; }
    public int Game { get; set; }
    public int HuntedGame { get; set; }
    public int EatenGame { get; set; }
    public int LastMealServed => LastMealBerries+LastMealVegetables+LastMealBread+LastMealFish+LastMealGame+LastMealFruit;
    public int LastMealNonDominant => LastMealServed-Math.Max(LastMealFruit,Math.Max(LastMealGame,Math.Max(Math.Max(LastMealBerries,LastMealVegetables),Math.Max(LastMealBread,LastMealFish))));
    public int LastMealRequired { get; set; }
    public int InitialBerries { get; set; } = 24;
    public int Berries { get; set; } = 24;
    public int Vegetables { get; set; }
    public int GrownVegetables { get; set; }
    public int EatenVegetables { get; set; }
    public int Fish { get; set; }
    public int CaughtFish { get; set; }
    public int EatenFish { get; set; }
    public int EdibleStored => Berries + Vegetables + Bread + Fish + Game + Fruit;
    public int Grain { get; set; }
    public int Bread { get; set; }
    public int GatheredBerries { get; set; }
    public int GrownGrain { get; set; }
    public int BakedBread { get; set; }
    public int UsedGrain { get; set; }
    public int TradedBerries { get; set; }
    public int EatenBerries { get; set; }
    public int EatenBread { get; set; }
    public int SupperBread { get; set; }
    public float Time { get; set; }
    public float MealClock { get; set; }
    public float Hunger { get; set; }
    public bool Celebrating { get; set; }
    public bool SupperComplete { get; set; }
    public float MeetingClock { get; set; }
    public float WorkEfficiency => 1 - 0.5f * Hunger;
    public int Day => 1 + (int)(Time / 60);
}

public sealed partial class World
{
    public int BreadPerGrain => Founding?.RiverFarmstead==true?4:2;
    public int SupperCost => Population * 2;
    public FoodState Food { get; private set; } = new();
    public List<BerryBush> Bushes { get; } = new();
    public List<Cell> MeetingSpots { get; } = new();
    public int ReservedGrain => GrainReservedAt(null);
    public bool CanCelebrate => Neighborhood==null && !Creative && FinaleSupperProblem()==null && Housed == Population && CentralFoodAvailable(Resource.Bread) >= SupperCost && !Food.Celebrating && !Food.SupperComplete && (Campaign?.Level != 4 || Cottages.Any(c => c.Kind == BuildingKind.Square && c.Complete && !c.DemolitionRequested)) && SupperSpots().Count == Population;

    private void InitializeFood()
    {
        foreach (var cell in new[] { new Cell(-7,2), new(-8,4), new(0,-2) }) Bushes.Add(new BerryBush { Id = Bushes.Count, Cell = cell });
    }
    public static World NewScenario()
    {
        var world = new World();
        var roles = new[] { Role.Logger, Role.Logger, Role.Builder, Role.Builder, Role.Forager, Role.Forager, Role.Farmer, Role.Baker };
        for (int i = 0; i < 8; i++) world.Assign(i, roles[i]);
        return world;
    }
    private void ReleaseFoodClaims(Villager v)
    {
        if(v.Carried==0)v.GatheringOrderId=null;
        if (v.BushId is int id) Bushes.Single(b => b.Id == id).Owner = null;
        v.BushId = null; v.WorkplaceId = null; v.FoodReserved = 0;v.GrainSourceId=null;v.GrainDestinationId=null;
    }
    private static bool IsField(Cottage c) => c.Kind is BuildingKind.Farm or BuildingKind.VegetableField or BuildingKind.VegetableGarden or BuildingKind.Orchard;
    private bool FreeStation(Cottage c) => People.Count(v => v.WorkplaceId == c.Id) < Buildings.Get(c.Kind).Slots;
    private Cottage? FoodSite(Villager person,BuildingKind kind, Func<Cottage, bool> condition) =>
        Cottages.Where(c => c.Complete && !c.WorkPaused && c.Kind == kind && CanClaimWorkplace(person,c) && FreeStation(c) && condition(c))
            .OrderBy(c=>TravelCost(At(person),c.Entrance)).ThenBy(c => c.Id).FirstOrDefault();
    private void ClaimFoodWork(Villager v)
    {
        if (v.Role == Role.Forager)
        {
            if(ClaimGathering(v))return;
            var huts=Cottages.Where(c=>c.Complete && !c.WorkPaused && !c.DemolitionRequested && c.Kind==BuildingKind.ForagerHut && CanClaimWorkplace(v,c) && FreeStation(c) && BelowOutputTarget(c)).ToArray();
            if(huts.Length==0){v.Status=ProductionWait(v);return;}
            var berries=Bushes.Where(b=>b.Ripe>0 && b.Owner==null && Accessible(b.Access) && (ActiveGathering(b.Id)?.Remaining??0)==0).ToArray();
            var trip=huts.SelectMany(h=>berries.Select(b=>new{Hut=h,Bush=b,Cost=TravelCost(At(v),b.Access)+TravelCost(b.Access,h.Entrance)}))
                .OrderBy(t=>t.Cost).ThenBy(t=>t.Hut.Id).ThenBy(t=>t.Bush.Id).FirstOrDefault();
            if(trip==null){v.Status="Waiting for ripe reachable berries or another forager; a bridge may open more patches";return;}
            var hut=trip.Hut;var bush=trip.Bush;
            v.WorkplaceId = hut.Id; v.BushId = bush.Id; bush.Owner = v.Id;
            Go(v, bush.Access, Work.ToBush, "Walking to ripe berries"); return;
        }
        if (v.Role == Role.Farmer)
        {
            bool urgentFood=ProvisionedLife && ReachableEdibleStored<Population*2;
            var fields = Cottages.Where(c => c.Complete && !c.WorkPaused && IsField(c) && TravelCost(At(v),c.Entrance)!=int.MaxValue && CanClaimWorkplace(v,c) && FreeStation(c)).OrderByDescending(c=>urgentFood && (IsVegetablePlot(c.Kind) || c.Kind==BuildingKind.Orchard)).ThenBy(c=>TravelCost(At(v),c.Entrance)).ThenBy(c => c.Id);
            var farm = fields.FirstOrDefault(c => c.Harvest > 0) ?? fields.FirstOrDefault(c => !c.Planted && !c.OrchardMature && BelowOutputTarget(c) && (!ProvisionedLife || !v.SharedWorker || FoodWorkNeeded || EstablishmentWork(c)));
            if (farm == null) { v.Status = ProductionWait(v); return; }
            v.WorkplaceId = farm.Id;
            string crop = ProductionOutput(farm.Kind)!.Value.ToString().ToLowerInvariant();
            Go(v, farm.Entrance, Work.ToFarm, farm.Harvest > 0 ? $"Walking to harvest {crop}" : $"Walking to sow {crop}"); return;
        }
        var bakery = FoodSite(v,BuildingKind.Bakery, c => c.OutputBread > 0) ?? FoodSite(v,BuildingKind.Bakery, c => c.InputGrain > 0)
            ?? FoodSite(v,BuildingKind.Bakery, c => BelowOutputTarget(c) && (!ProvisionedLife || !v.SharedWorker || FoodWorkNeeded || EstablishmentWork(c)) && TryGrainSource(At(v),c.Entrance,out _));
        if (bakery == null)
        {
            v.Status = ProductionWait(v); return;
        }
        v.WorkplaceId = bakery.Id;
        if (bakery.OutputBread > 0) Go(v, bakery.Entrance, Work.ToBread, "Collecting baked bread");
        else if (bakery.InputGrain > 0) Go(v, bakery.Entrance, Work.ToOven, "Resuming the bakery's batch");
        else
        {
            if(!TryGrainSource(At(v),bakery.Entrance,out var source))throw new InvalidOperationException("Claimed bakery lost grain source");
            v.FoodReserved=2;v.GrainSourceId=source;
            Go(v,GrainAccess(source),Work.ToGrain,source is int id?$"Fetching 2 grain from farm {id} for bakery {bakery.Id}":"Fetching 2 reserved grain from the central pantry");
        }
    }
    private void TickFoodWork(Villager v, float dt)
    {
        Cottage Station() => Cottages.Single(c => c.Id == v.WorkplaceId);
        void CarryFood(Resource resource, int amount)
        {
            v.Cargo = resource; v.Carried = amount;
            DeliverFood(v);
        }
        switch (v.Task)
        {
            case Work.ToBush: v.Task = Work.Foraging; v.Timer = 0; v.Status = "Picking ripe berries"; break;
            case Work.Foraging:
                if (v.Timer < 2) break;
                var bush = Bushes.Single(b => b.Id == v.BushId); int picked = Math.Min(2, bush.Ripe);
                if(v.GatheringOrderId is int gatheringId){var order=GatheringSupply!.Orders.Single(o=>o.Id==gatheringId);picked=Math.Min(picked,order.Remaining);order.Picked+=picked;}
                bush.Ripe -= picked; bush.Owner = null; v.BushId = null; Food.GatheredBerries += picked; CarryFood(Resource.Berries, picked); break;
            case Work.ToFarm:
                v.Task = Station().Harvest > 0 ? Work.Harvesting : Work.Planting; v.Timer = 0;
                v.Status = v.Task == Work.Harvesting ? $"Harvesting ripe {ProductionOutput(Station().Kind)!.Value.ToString().ToLowerInvariant()}" : Station().Kind==BuildingKind.Orchard?"Planting fruit trees":"Sowing the next crop"; break;
            case Work.Planting:
                if (v.Timer < FieldWorkSeconds(Station(),true)) break;
                Station().Planted = true; Station().Growth = 0; Finish(v); break;
            case Work.Harvesting:
                if (v.Timer < FieldWorkSeconds(Station(),false)) break;
                var farm = Station(); int grain = Math.Min(FieldCollectionSize(farm), farm.Harvest); farm.Harvest -= grain;
                if (farm.Harvest == 0) { if(farm.HarvestThenPause)farm.WorkPaused=true; farm.Planted = false; farm.Growth = 0; farm.EstablishmentPending=false; }
                CarryFood(ProductionOutput(farm.Kind)!.Value, grain); break;
            case Work.ToGrain:
                ChangeGrainAt(v.GrainSourceId,-v.FoodReserved);v.GrainSourceId=null; v.Carried = v.FoodReserved; v.Cargo = Resource.Grain; v.FoodReserved = 0;
                Go(v, Station().Entrance, Work.ToOven, "Delivering grain to the oven"); break;
            case Work.ToOven:
                var oven = Station(); oven.InputGrain += v.Carried; v.Carried = 0;
                v.Task = Work.Baking; v.Status = $"Baking 2 grain into {2*BreadPerGrain} loaves"; break;
            case Work.Baking:
                var bakery = Station(); bakery.BakeProgress += dt / 10;
                if (bakery.BakeProgress < 1) break;
                Food.UsedGrain += bakery.InputGrain; Food.BakedBread += bakery.InputGrain * BreadPerGrain;
                bakery.EstablishmentPending=false;
                bakery.OutputBread += bakery.InputGrain * BreadPerGrain; bakery.InputGrain = 0; bakery.BakeProgress = 0;
                v.Task = Work.ToBread; break;
            case Work.ToBread:
                var shop = Station(); int bread = Math.Min(4, shop.OutputBread); shop.OutputBread -= bread;
                CarryFood(Resource.Bread, bread); break;
            case Work.ToPantry:
                if(v.GrainDestinationId is int farmId)
                {
                    ChangeGrainAt(farmId,v.Carried);RecordFoodDelivery(Resource.Grain,v.Carried);v.Carried=0;Finish(v);break;
                }
                if(!v.FoodTransfer)
                {
                    RecordGatheringDelivery(v,v.Carried);
                    RecordFoodDelivery(v.Cargo, v.Carried,v.WorkplaceId);
                    if(v.Carried>0 && v.WorkplaceId is int sourceId && Cottages.FirstOrDefault(c=>c.Id==sourceId) is {Kind:BuildingKind.ForagerHut or BuildingKind.HuntingLodge} gathering)
                        gathering.EstablishmentPending=false;
                }
                if(v.FoodDestinationId is int pantry)
                {
                    ChangeFoodAt(pantry,v.Cargo,v.Carried); v.Carried=0; Finish(v); break;
                }
                switch (v.Cargo)
                {
                    case Resource.Game: Food.Game += v.Carried; break;
                    case Resource.Fruit: Food.Fruit += v.Carried; break;
                    case Resource.Fish: Food.Fish += v.Carried; break;
                    case Resource.Vegetables: Food.Vegetables += v.Carried; break;
                    case Resource.Berries: Food.Berries += v.Carried; break;
                    case Resource.Grain: Food.Grain += v.Carried; break;
                    case Resource.Bread: Food.Bread += v.Carried; break;
                    default: throw new InvalidOperationException("Non-food cargo delivered to pantry");
                }
                v.Carried = 0; Finish(v); break;
            case Work.ToSupper: v.Task = Work.Supper; v.Status = "Sharing the first village supper"; break;
        }
    }
    private void AdvanceFoodTime(float dt)
    {
        Food.Time += dt; AdvanceWildlife(dt);
        RecentFood.RemoveAll(e => e.Time <= Food.Time - FoodFlowWindow);
        foreach (var bush in Bushes)
        {
            int capacity=IsCamp?(bush.Cell.Z<0?6:5):8;
            if (bush.Ripe >= capacity) { bush.Regrowth = 0; continue; }
            bush.Regrowth += dt;
            while (bush.Regrowth >= 8 && bush.Ripe < capacity) { bush.Regrowth -= 8; bush.Ripe++; }
        }
        foreach(var orchard in Cottages.Where(c=>c.Kind==BuildingKind.Orchard && c.Complete && !c.DemolitionRequested && c.OrchardMature && !c.Planted && !c.WorkPaused && BelowOutputTarget(c)))
        {orchard.Planted=true;orchard.Growth=0;}
        foreach (var farm in Cottages.Where(c => IsField(c) && c.Complete && !c.DemolitionRequested && c.Planted && c.Growth < 1))
        {
            farm.Growth = Math.Min(1, farm.Growth + dt / (farm.Kind==BuildingKind.Orchard ? farm.OrchardMature?60:180 : IsVegetablePlot(farm.Kind) ? 60 : 45));
            if (farm.Growth == 1)
            {
                if(farm.Kind==BuildingKind.Orchard){farm.Harvest=8;farm.OrchardMature=true;Food.GrownFruit+=8;}
                else if (IsVegetablePlot(farm.Kind)) { farm.Harvest = VegetableYield(farm); Food.GrownVegetables += farm.Harvest; }
                else { farm.Harvest = 6; Food.GrownGrain += 6; }
            }
        }
        if (!SimulatesMeals) { Food.Hunger = 0; return; }
        if (Food.Celebrating)
        {
            foreach(var person in People) { person.NextMealTime+=dt; if(person.Meal!=null) person.Meal.Due+=dt; }
            if (People.All(v => v.Task == Work.Supper)) Food.MeetingClock += dt;
            if (Food.MeetingClock >= 6)
            {
                if(IsWillowHome || IsCamp)FinishSharedSupper();
                Food.Celebrating = false; Food.SupperComplete = true; History.Add("The first village supper");
                foreach (var person in People) Finish(person);
                // Gathering destinations reserve access only while supper is active.
                MeetingSpots.Clear();
            }
            return;
        }
        AdvanceMealRequests();
        if(Creative)Food.Hunger=0;
        Food.MealClock += dt;
        while (Food.MealClock >= 60)
        {
            Food.MealClock -= 60;
            SnapshotMeals();
        }
    }
    private List<Cell> SupperSpots(int? seats=null)
    {
        var square = Cottages.FirstOrDefault(c => c.Kind == BuildingKind.Square && c.Complete && !c.DemolitionRequested);
        var center = square?.Entrance ?? YardAccess;
        var reachable = Reachable(YardAccess, Blocked);
        return reachable.Where(c => square == null || (c.Point - center.Point).LengthSquared() <= 16)
            .OrderBy(c => (c.Point - center.Point).LengthSquared()).ThenBy(c => c.Z).ThenBy(c => c.X).Take(seats??Population).ToList();
    }
    public bool BeginSupper()
    {
        if (!CanCelebrate) return false;
        MeetingSpots.Clear();
        MeetingSpots.AddRange(SupperSpots());
        if (MeetingSpots.Count != Population) return false;
        Food.Bread -= SupperCost; Food.SupperBread += SupperCost;
        foreach (var v in People) Interrupt(v);
        Food.Celebrating = true; Food.MeetingClock = 0; _retry = 0; return true;
    }
    private void ValidateFood()
    {
        ValidateGatheringSupply();
        ValidateLocalGrain();
        ValidateNeighborhood();ValidateFounding();
        void Check(bool condition, string message) { if (!condition) throw new InvalidOperationException(message); }
        int Cargo(Resource resource) => People.Where(v => v.Cargo == resource).Sum(v => v.Carried);
        Check(Food.Fruit>=0 && Food.GrownFruit>=0 && Food.EatenFruit>=0 && StoredFood(Resource.Fruit)+Cargo(Resource.Fruit)+Cottages.Where(c=>c.Kind==BuildingKind.Orchard).Sum(c=>c.Harvest)+Food.EatenFruit+StoryFoodAway(Resource.Fruit)==Food.GrownFruit+CreativeNet(Resource.Fruit),"Fruit conservation failed");
        Check(Cottages.All(c=>(!c.OrchardMature || c.Kind==BuildingKind.Orchard && c.Complete) && (c.Kind!=BuildingKind.Orchard || c.Harvest<=8 && (c.Harvest==0 || c.OrchardMature))),"Invalid orchard state");
        Check(Food.Berries >= 0 && Food.Grain >= ReservedGrain && Food.Bread >= 0, "Negative or over-reserved food");
        Check(Food.InitialBerries >= 0 && StoredFood(Resource.Berries) + Cargo(Resource.Berries) + Food.EatenBerries + Food.TradedBerries + StoryFoodAway(Resource.Berries) == Food.InitialBerries + Food.GatheredBerries + CreativeNet(Resource.Berries), "Berry conservation failed");
        Check(StoredGrain + Cargo(Resource.Grain) + Cottages.Where(c => c.Kind == BuildingKind.Farm).Sum(c => c.Harvest) + Cottages.Sum(c => c.InputGrain) + Food.UsedGrain == Food.GrownGrain + CreativeNet(Resource.Grain), "Grain conservation failed");
        Check(StoredFood(Resource.Bread) + Cargo(Resource.Bread) + Cottages.Sum(c => c.OutputBread) + Food.EatenBread + Food.SupperBread + StoryFoodAway(Resource.Bread) == Food.BakedBread + CreativeNet(Resource.Bread), "Bread conservation failed");
        Check(Food.Vegetables >= 0 && Food.GrownVegetables >= 0 && Food.EatenVegetables >= 0 &&
            StoredFood(Resource.Vegetables) + Cargo(Resource.Vegetables) + Cottages.Where(c=>IsVegetablePlot(c.Kind)).Sum(c=>c.Harvest) + Food.EatenVegetables + StoryFoodAway(Resource.Vegetables) == Food.GrownVegetables + CreativeNet(Resource.Vegetables), "Vegetable conservation failed");
        Check(Food.BakedBread == Food.UsedGrain * BreadPerGrain, "Recipe conversion failed");
        Check(Food.Fish>=0 && Food.EatenFish>=0 && Food.CaughtFish>=0 && StoredFood(Resource.Fish)+Food.EatenFish+Cargo(Resource.Fish)+Cottages.Sum(c=>c.Boat?.Fish??0)+StoryFoodAway(Resource.Fish)==Food.CaughtFish+CreativeNet(Resource.Fish),"Fish conservation failed");
        foreach (var bush in Bushes)
        {
            var owners = People.Where(v => v.BushId == bush.Id).ToArray();
            Check(bush.Ripe is >= 0 and <= 8 && owners.Length == (bush.Owner.HasValue ? 1 : 0) && (owners.Length == 0 || owners[0].Id == bush.Owner), "Berry source ownership mismatch");
        }
        foreach (var c in Cottages)
        {
            Check(People.Count(v => v.WorkplaceId == c.Id) <= Buildings.Get(c.Kind).Slots, "Production capacity exceeded");
            Check(c.Harvest >= 0 && c.InputGrain is >= 0 and <= 2 && c.OutputBread >= 0 && c.OutputBread <= 2*BreadPerGrain, "Invalid production buffer");
        }
        foreach (var v in People)
        {
            Check(v.WorkplaceId == null || Cottages.Any(c => c.Id == v.WorkplaceId && c.Complete), "Missing food workplace");
            Check(v.FoodReserved == 0 || (v.FoodReserved == 2 && v.Task == Work.ToGrain), "Orphaned grain claim");
        }
    }
}
