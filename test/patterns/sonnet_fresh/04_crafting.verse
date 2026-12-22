using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

CraftTitle<localizes> : message = "クラフト Crafting"
CraftStockLine<localizes>(Wood:int, Iron:int, Stone:int) : message = "木材 {Wood}  鉄 {Iron}  石 {Stone}"
CraftBagLine<localizes>(Count:int, Limit:int) : message = "バッグ Bag {Count}/{Limit}"
CraftGatherWood<localizes> : message = "木を切る (+2 木材)"
CraftGatherIron<localizes> : message = "鉱石を掘る (+1 鉄)"
CraftGatherStone<localizes> : message = "石を拾う (+3 石)"
CraftRecipeLine<localizes>(Name:string, Cost:string) : message = "{Name}: {Cost}"
CraftButtonLabel<localizes>(Name:string) : message = "{Name}を作る"
CraftHint<localizes> : message = "レシピを選んでください"
CraftOkText<localizes>(Name:string) : message = "{Name} を作りました! Crafted"
CraftNoMaterial<localizes>(Missing:string) : message = "素材が足りません: {Missing}"
CraftBagFull<localizes> : message = "バッグがいっぱいです (Bag is full)"

craft_error := enum:
    MissingWood
    MissingIron
    MissingStone
    BagFull

craft_recipe := class:
    Name : string
    CostText : string
    Wood : int
    Iron : int
    Stone : int

craft_state := class:
    Player : player
    Root : canvas
    StockText : text_block
    BagText : text_block
    StatusText : text_block
    var Wood : int = 0
    var Iron : int = 0
    var Stone : int = 0
    var Crafted : []string = array{}

crafting_device := class(creative_device):

    @editable
    BagMax : int = 3

    var States : [player]craft_state = map{}

    Recipes : []craft_recipe = array{
        craft_recipe{Name := "木の剣", CostText := "木材2", Wood := 2, Iron := 0, Stone := 0},
        craft_recipe{Name := "鉄の斧", CostText := "木材1 鉄2", Wood := 1, Iron := 2, Stone := 0},
        craft_recipe{Name := "石の壁", CostText := "石6", Wood := 0, Iron := 0, Stone := 6}}

    OnBegin<override>()<suspends> : void =
        for (P : GetPlayspace().GetPlayers()):
            Open(P)

    Open(P : player) : void =
        if (not States[P], PlayerUI := GetPlayerUI[P]):
            State := Build(P)
            if:
                set States[P] = State
            PlayerUI.AddWidget(State.Root, player_ui_slot{InputMode := ui_input_mode.All})

    # 作れるかどうかの判定。成功ならレシピをそのまま返す
    Validate(State : craft_state, Recipe : craft_recipe) : result(craft_recipe, craft_error) =
        if (State.Crafted.Length >= BagMax):
            return MakeError(craft_error.BagFull)
        if (State.Wood < Recipe.Wood):
            return MakeError(craft_error.MissingWood)
        if (State.Iron < Recipe.Iron):
            return MakeError(craft_error.MissingIron)
        if (State.Stone < Recipe.Stone):
            return MakeError(craft_error.MissingStone)
        return MakeSuccess(Recipe)

    ErrorMessage(Error : craft_error) : message =
        case (Error):
            craft_error.MissingWood => CraftNoMaterial("木材 Wood")
            craft_error.MissingIron => CraftNoMaterial("鉄 Iron")
            craft_error.MissingStone => CraftNoMaterial("石 Stone")
            craft_error.BagFull => CraftBagFull

    Build(P : player) : craft_state =
        Stock := text_block{DefaultText := CraftStockLine(0, 0, 0), DefaultTextColor := Yellow, DefaultTextSize := 26.0}
        Bag := text_block{DefaultText := CraftBagLine(0, BagMax), DefaultTextColor := LightGray, DefaultTextSize := 22.0}
        Status := text_block{DefaultText := CraftHint, DefaultTextColor := White, DefaultTextSize := 24.0}
        State := craft_state{Player := P, Root := canvas{}, StockText := Stock, BagText := Bag, StatusText := Status}

        Gather := stack_box{Orientation := orientation.Horizontal}
        WoodButton := button_regular{DefaultText := CraftGatherWood}
        IronButton := button_regular{DefaultText := CraftGatherIron}
        StoneButton := button_regular{DefaultText := CraftGatherStone}
        WoodButton.OnClick().Subscribe(OnGatherWood)
        IronButton.OnClick().Subscribe(OnGatherIron)
        StoneButton.OnClick().Subscribe(OnGatherStone)
        Gather.AddWidget(stack_box_slot{Widget := WoodButton, Padding := margin{Right := 8.0}})
        Gather.AddWidget(stack_box_slot{Widget := IronButton, Padding := margin{Right := 8.0}})
        Gather.AddWidget(stack_box_slot{Widget := StoneButton})

        Column := stack_box{Orientation := orientation.Vertical}
        Column.AddWidget(stack_box_slot{Widget := text_block{DefaultText := CraftTitle, DefaultTextColor := White, DefaultTextSize := 36.0}, Padding := margin{Bottom := 8.0}})
        Column.AddWidget(stack_box_slot{Widget := Stock})
        Column.AddWidget(stack_box_slot{Widget := Bag, Padding := margin{Bottom := 10.0}})
        Column.AddWidget(stack_box_slot{Widget := Gather, Padding := margin{Bottom := 14.0}})
        for (Index -> Recipe : Recipes):
            Column.AddWidget(stack_box_slot{Widget := MakeRecipeRow(Recipe, Index), Padding := margin{Bottom := 6.0}})
        Column.AddWidget(stack_box_slot{Widget := Status, Padding := margin{Top := 12.0}})

        Back := overlay{}
        Back.AddWidget(overlay_slot{Widget := color_block{DefaultColor := color{R := 0.12, G := 0.08, B := 0.05}, DefaultOpacity := 0.92, DefaultDesiredSize := vector2{X := 820.0, Y := 560.0}}})
        Back.AddWidget(overlay_slot{Widget := Column, Padding := margin{Left := 28.0, Top := 20.0, Right := 28.0, Bottom := 20.0}})
        State.Root.AddWidget(MakeCanvasSlot(Back, vector2{X := 550.0, Y := 220.0}))
        return State

    MakeRecipeRow(Recipe : craft_recipe, Index : int) : widget =
        Row := stack_box{Orientation := orientation.Horizontal}
        Label := text_block{DefaultText := CraftRecipeLine(Recipe.Name, Recipe.CostText), DefaultTextColor := White, DefaultTextSize := 24.0}
        Craft := button_loud{DefaultText := CraftButtonLabel(Recipe.Name)}
        Handler := craft_click_handler{Owner := Self, Recipe := Recipe}
        Craft.OnClick().Subscribe(Handler.OnClick)
        Row.AddWidget(stack_box_slot{Widget := Label, Distribution := option{1.0}, VerticalAlignment := vertical_alignment.Center})
        Row.AddWidget(stack_box_slot{Widget := Craft})
        return Row

    OnGatherWood(Msg : widget_message) : void =
        if (State := States[Msg.Player]):
            set State.Wood += 2
            Refresh(State)

    OnGatherIron(Msg : widget_message) : void =
        if (State := States[Msg.Player]):
            set State.Iron += 1
            Refresh(State)

    OnGatherStone(Msg : widget_message) : void =
        if (State := States[Msg.Player]):
            set State.Stone += 3
            Refresh(State)

    Refresh(State : craft_state) : void =
        State.StockText.SetText(CraftStockLine(State.Wood, State.Iron, State.Stone))
        State.BagText.SetText(CraftBagLine(State.Crafted.Length, BagMax))

    TryCraft(Msg : widget_message, Recipe : craft_recipe) : void =
        if (State := States[Msg.Player]):
            Outcome := Validate(State, Recipe)
            if (Done := Outcome.GetSuccess[]):
                set State.Wood -= Done.Wood
                set State.Iron -= Done.Iron
                set State.Stone -= Done.Stone
                set State.Crafted += array{Done.Name}
                State.StatusText.SetText(CraftOkText(Done.Name))
                State.StatusText.SetTextColor(LimeGreen)
                Refresh(State)
            else if (Problem := Outcome.GetError[]):
                State.StatusText.SetText(ErrorMessage(Problem))
                State.StatusText.SetTextColor(Red)

craft_click_handler := class:
    Owner : crafting_device
    Recipe : craft_recipe

    OnClick(Msg : widget_message) : void =
        Owner.TryCraft(Msg, Recipe)
