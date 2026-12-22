using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

aa_t<localizes>(S:string):message = "{S}"
aa_mix<localizes>(Name:string, Count:int, Rate:float, Inner:message):message = "{Name} x{Count} {Rate} <{Inner}>"
aa_unit := type{_X:float where 0.0 <= _X, _X <= 1.0}

aa_info := struct<concrete>:
    Title:string = "untitled"
    Cost:int = 0

aa_row := class:
    Name:string
    Count:int = 1
    Note:string = "-"
    Text()<transacts>:string = "{Name}/{Count}/{Note}"
aa_special_row := class(aa_row):
    Text<override>()<transacts>:string = "*{(super:)Text()}"
MakeAaRow<constructor>(Name:string, ?Count:int = 5) := aa_row:
    Name := Name
    Count := Count * 2

AaBlock(Hex:string, ?W:float = 30.0, ?H:float = W * 2.0):color_block =
    color_block{DefaultColor := MakeColorFromHex(Hex), DefaultDesiredSize := vector2{X := W, Y := H}}
(Block:color_block).AaScaled(Rate:float, ?KeepY:logic = false):color_block =
    Now := Block.GetDesiredSize()
    Block.SetDesiredSize(vector2{X := Now.X * Rate, Y := if (KeepY?) then Now.Y else Now.Y * Rate})
    Block
(W:widget).AaPad(L:float, T:float):overlay = overlay{Slots := array{overlay_slot{Widget := W, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := L, Top := T}}}}

AaShow(X:int):string = "int {X}"
AaShow(X:string):string = "string {X}"
AaShow(X:aa_info):string = "info {X.Title} {X.Cost}"

AaPair(A:int, B:string):tuple(string, int) = (B, A + 1)
AaTupleParam(Name:string, (X:float, Y:float)):string = "{Name} {X} {Y}"
AaSpread(P:tuple(int, int)):int = P(0) * 10 + P(1)
AaMaybe(X:?int, ?Else:string = "none"):string = if (V := X?) then "{V}" else Else
AaSum(Values:[]int):int =
    var Total:int = 0
    for (V : Values) { set Total += V }
    Total
AaApply(Values:[]int, F:type{_(:int):string}):string =
    var Out:string = ""
    for (I -> V : Values) { set Out += (if (I > 0) then "," else "") + F(V) }
    Out
AaDouble(X:int):string = "{X * 2}"
AaFirst(Items:[]t where t:type)<decides><transacts>:t = Items[0]
AaClamp(X:float):aa_unit = if (Y := aa_unit[X]) then Y else 1.0
AaHalf(X:int)<decides><transacts>:int =
    Mod[X, 2] = 0
    Quotient[X, 2]

aa_handler := class:
    Owner:api_args_device
    Step:int
    Tag:string
    OnPress(M:widget_message):void = Owner.Bump(Step, ?Tag := Tag)

api_args_device := class(creative_device):
    Lines:stack_box = stack_box{Orientation := orientation.Vertical}
    Counter:text_block = text_block{DefaultTextColor := NamedColors.White}
    Bar:color_block = color_block{DefaultDesiredSize := vector2{X := 0.0, Y := 16.0}}
    var Total:int = 0

    Say(S:string):void =
        Lines.AddWidget(stack_box_slot{Widget := text_block{DefaultText := aa_t(S), DefaultTextColor := NamedColors.White, DefaultTextSize := 18.0}})
    Bump(Step:int, ?Tag:string = "?", ?Times:int = 1):void =
        set Total += Step * Times
        Counter.SetText(aa_t("total {Total} by {Tag}"))
        Bar.SetDesiredSize(vector2{X := Total * 10.0, Y := 16.0})
    Button(Label:string, Step:int):button_regular =
        B := button_regular{DefaultText := aa_t(Label)}
        B.OnClick().Subscribe(aa_handler{Owner := Self, Step := Step, Tag := Label}.OnPress)
        B

    OnBegin<override>()<suspends>:void =
        Counter.SetText(aa_t("total 0"))
        Say(AaShow(3))
        Say(AaShow("three"))
        Say(AaShow(aa_info{Cost := 7}))
        Both := AaPair(8, "index")
        Say("{Both(0)} {Both(1)}")
        Say(AaTupleParam("tuple", (1.5, 2.5)))
        Say("spread {AaSpread(3, 4)} {AaSpread((5, 6))}")
        Empty:?int = false
        Say("maybe {AaMaybe(option{9})} {AaMaybe(Empty)} {AaMaybe(Empty, ?Else := "other")}")
        Say("sum {AaSum(array{1, 2, 3})} {AaSum(array{})}")
        Say("apply {AaApply(array{1, 2, 3}, AaDouble)}")
        if (F := AaFirst[array{"a", "b"}], N := AaFirst[array{7, 8}]):
            Say("first {F} {N}")
        Say("half {if (H := AaHalf[10]) then "{H}" else "odd"} {if (H := AaHalf[7]) then "{H}" else "odd"}")
        Say(MakeAaRow("ctor").Text())
        Say(MakeAaRow("ctor", ?Count := 3).Text())
        Say(aa_special_row{Name := "sub", Note := "n"}.Text())
        Lines.AddWidget(stack_box_slot{Widget := text_block{DefaultText := aa_mix("mix", 2, 0.5, aa_t("in")), DefaultTextColor := NamedColors.White}})
        Dim := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultOpacity := AaClamp(3.0), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        Root := canvas:
            Slots := array:
                MakeCanvasSlot(Lines, vector2{X := 40.0, Y := 20.0})
                MakeCanvasSlot(AaBlock("E6194B"), vector2{X := 1000.0, Y := 10.0})
                MakeCanvasSlot(AaBlock("3CB44B", ?W := 50.0), vector2{X := 1100.0, Y := 10.0})
                MakeCanvasSlot(AaBlock("FFE119", ?H := 12.0, ?W := 80.0), vector2{X := 1200.0, Y := 10.0})
                MakeCanvasSlot(AaBlock("4363D8", ?H := 5.0), vector2{X := 1300.0, Y := 10.0})
                MakeCanvasSlot(AaBlock("F58231", ?W := 20.0, ?H := 10.0).AaScaled(3.0), vector2{X := 1000.0, Y := 200.0})
                MakeCanvasSlot(AaBlock("42D4F4", ?W := 20.0, ?H := 10.0).AaScaled(3.0, ?KeepY := true), vector2{X := 1100.0, Y := 200.0})
                MakeCanvasSlot(AaBlock("F032E6", ?W := 20.0, ?H := 10.0).AaPad(7.0, 9.0), vector2{X := 1200.0, Y := 200.0})
                MakeCanvasSlot(Dim, vector2{X := 1300.0, Y := 200.0})
                MakeCanvasSlot(Counter, vector2{X := 1000.0, Y := 400.0})
                MakeCanvasSlot(Bar, vector2{X := 1000.0, Y := 460.0})
                MakeCanvasSlot(Button("plus 1", 1), vector2{X := 1000.0, Y := 500.0})
                MakeCanvasSlot(Button("plus 5", 5), vector2{X := 1200.0, Y := 500.0})
        for (P : GetPlayspace().GetPlayers(), UI := GetPlayerUI[P]):
            UI.AddWidget(Root)
