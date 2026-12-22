using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t03_msg<localizes>(S:string):message = "{S}"
t03_head<localizes>:message = "配列ラボ / Array Lab"
t03_b_rot<localizes>:message = "Rotate"
t03_b_ins<localizes>:message = "Insert 99 at 2"
t03_b_rem<localizes>:message = "Remove first"
t03_b_time<localizes>:message = "+1000 s"
t03_b_reset<localizes>:message = "Reset"

t03_lab := class:
    Word:string = "Hello World"
    var Nums:[]int = array{7, 12, 5, 20, 9, 14}
    var Seconds:int = 3725

    NumsText:text_block = text_block{DefaultTextColor := White}
    EvenText:text_block = text_block{DefaultTextColor := White}
    IdxText:text_block = text_block{DefaultTextColor := White}
    FindText:text_block = text_block{DefaultTextColor := Yellow}
    AvgText:text_block = text_block{DefaultTextColor := Yellow}
    TableText:text_block = text_block{DefaultTextColor := LightBlue}
    RevText:text_block = text_block{DefaultTextColor := LightBlue}
    AltText:text_block = text_block{DefaultTextColor := LightBlue}
    ClockText:text_block = text_block{DefaultTextColor := Orange}
    BtnRot:button_regular = button_regular{DefaultText := t03_b_rot}
    BtnIns:button_regular = button_regular{DefaultText := t03_b_ins}
    BtnRem:button_regular = button_regular{DefaultText := t03_b_rem}
    BtnTime:button_regular = button_regular{DefaultText := t03_b_time}
    BtnReset:button_loud = button_loud{DefaultText := t03_b_reset}

    Spaced(Parts:[]string):string =
        var S:string = ""
        for (Index -> P : Parts):
            if (Index = 0):
                set S = P
            else:
                set S = "{S} {P}"
        if (S = ""):
            "-"
        else:
            S

    Two(N:int):string =
        if (N < 10) then "0{N}" else "{N}"

    Refresh():void =
        Strs := for (N : Nums):
            "{N}"
        Evens := for (N : Nums, Mod[N, 2] = 0):
            "{N}"
        Tail := for (I -> N : Nums, I > 1):
            "{I}:{N}"
        Table := for (A := 1..3, B := 1..3, A < B, P := A * B):
            "{A}x{B}={P}"
        Reversed := for (I := 0..Word.Length - 1, C := Word[Word.Length - 1 - I]):
            C
        Every2nd := for (I -> C : Word, Mod[I, 2] = 0):
            C
        Found := if (I := Nums.Find[20]) then "{I}" else "none"
        Sum := Nums.Length
        var Total:int = 0
        for (N : Nums):
            set Total += N
        Mean := if (Sum > 0) then Round[(Total * 1.0) / (Sum * 1.0)] or 0 else 0
        Hours := Floor[(Seconds * 1.0) / 3600.0] or 0
        Rest := Mod[Seconds, 3600] or 0
        Minutes := Floor[(Rest * 1.0) / 60.0] or 0
        Secs := Mod[Rest, 60] or 0
        NumsText.SetText(t03_msg("Nums: {Spaced(Strs)}"))
        EvenText.SetText(t03_msg("Even: {Spaced(Evens)}"))
        IdxText.SetText(t03_msg("Idx>1: {Spaced(Tail)}"))
        FindText.SetText(t03_msg("Find 20: {Found}"))
        AvgText.SetText(t03_msg("Avg: {Mean}"))
        TableText.SetText(t03_msg("Table: {Spaced(Table)}"))
        RevText.SetText(t03_msg("Rev: {Reversed}"))
        AltText.SetText(t03_msg("Alt: {Every2nd}"))
        ClockText.SetText(t03_msg("Clock: {Two(Hours)}:{Two(Minutes)}:{Two(Secs)}"))

    OnRot(W:widget_message):void =
        if (Head := Nums.Slice[0, 1], Rest := Nums.Slice[1]):
            set Nums = Concatenate(Rest, Head)
        Refresh()

    OnIns(W:widget_message):void =
        if (NewNums := Nums.Insert[2, array{99}]):
            set Nums = NewNums
        Refresh()

    OnRem(W:widget_message):void =
        if (NewNums := Nums.RemoveElement[0]):
            set Nums = NewNums
        Refresh()

    OnTime(W:widget_message):void =
        set Seconds += 1000
        Refresh()

    OnReset(W:widget_message):void =
        set Nums = array{7, 12, 5, 20, 9, 14}
        set Seconds = 3725
        Refresh()

    Build():canvas =
        Refresh()
        BtnRot.OnClick().Subscribe(OnRot)
        BtnIns.OnClick().Subscribe(OnIns)
        BtnRem.OnClick().Subscribe(OnRem)
        BtnTime.OnClick().Subscribe(OnTime)
        BtnReset.OnClick().Subscribe(OnReset)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}
                    Alignment := vector2{X := 1.0, Y := 0.0}
                    Offsets := margin{Right := 40.0, Top := 60.0}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t03_head, DefaultTextColor := Orange}}
                            stack_box_slot{Widget := NumsText}
                            stack_box_slot{Widget := EvenText}
                            stack_box_slot{Widget := IdxText}
                            stack_box_slot{Widget := FindText}
                            stack_box_slot{Widget := AvgText}
                            stack_box_slot{Widget := TableText}
                            stack_box_slot{Widget := RevText}
                            stack_box_slot{Widget := AltText}
                            stack_box_slot{Widget := ClockText}
                            stack_box_slot:
                                Padding := margin{Top := 10.0}
                                Widget := stack_box:
                                    Orientation := orientation.Horizontal
                                    Slots := array:
                                        stack_box_slot{Widget := BtnRot}
                                        stack_box_slot{Widget := BtnIns}
                                        stack_box_slot{Widget := BtnRem}
                                        stack_box_slot{Widget := BtnTime}
                                        stack_box_slot{Widget := BtnReset}

t03_device := class(creative_device):
    var Labs:[]t03_lab = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                Lab := t03_lab{}
                set Labs += array{Lab}
                UI.AddWidget(Lab.Build())
