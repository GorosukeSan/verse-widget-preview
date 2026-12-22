using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }

# 継承の鎖・super 呼び出し・状態を持つ親・tuple 返し・外の関数で組み立て・長い if の連なり
M0<localizes>(S:string):message = "{S}"
Globals := class<concrete>:
    Pad:float = 12.0
    Sizes:[]float = array{48.0, 24.0, 18.0}

base_dialog := class<abstract>:
    G:Globals = Globals{}
    var Kids:[]widget = array{}
    Title():string = "BASE"
    Color1:color = NamedColors.DarkSlateGray
    Add(W:widget):void = { set Kids = Kids + array{W} }
    Fill():void = Add(MkText(Title(), 0))
    MkText(S:string, Lv:int):text_block =
        T := text_block{DefaultTextColor := NamedColors.White}
        T.SetText(M0(S))
        if (Z := G.Sizes[Lv]). T.SetTextSize(Z)
        T
    Size():tuple(float, float) = (600.0, 300.0)
    Render():overlay =
        set Kids = array{}
        Fill()
        S := stack_box{Orientation := orientation.Vertical}
        var N:int = 0
        for (K : Kids):
            S.AddWidget(stack_box_slot{Widget := K, Padding := margin{Left := G.Pad, Right := G.Pad, Top := if (N = 0) then G.Pad * 2.0 else G.Pad / 2.0, Bottom := if (N = Kids.Length - 1) then G.Pad * 2.0 else 0.0}, HorizontalAlignment := if (N = 0) then horizontal_alignment.Center else horizontal_alignment.Left})
            set N += 1
        WH := Size()
        O := overlay{Slots := array{overlay_slot{Widget := color_block{DefaultColor := Color1, DefaultDesiredSize := vector2{X := WH(0), Y := WH(1)}}}, overlay_slot{Widget := S, HorizontalAlignment := horizontal_alignment.Fill}}}
        O

mid_dialog := class<abstract>(base_dialog):
    Fill<override>():void =
        (super:)Fill()
        Add(MkText("-- from the middle class --", 2))

rank_dialog := class<concrete>(mid_dialog):
    Title<override>():string = "RESULT"
    Color1<override>:color = NamedColors.MidnightBlue
    Score:int = 7350
    Size<override>():tuple(float, float) =
        B := (super:)Size()
        (B(0) + 100.0, B(1))
    Rank():string =
        if (Score > 9000). "S"
        else if (Score > 7000, Score <= 9000). "A"
        else if (Score > 5000):
            "B"
        else { "C" }
    Fill<override>():void =
        (super:)Fill()
        L := for (X := 0..2, not X = 1) { X * 2 }
        Add(MkText("Score {Score} / Rank {Rank()}", 1))
        for (I -> V : L) { Add(MkText("extra {I}:{V}", 2)) }
        R := stack_box{Orientation := orientation.Horizontal}
        var Left:int = 5
        loop:
            if (Left <= 0) { break }
            R.AddWidget(stack_box_slot{Widget := color_block{DefaultDesiredSize := vector2{X := 24.0, Y := 24.0}, DefaultColor := PickColor(Left)}, Padding := margin{Right := 6.0}})
            set Left -= 1
        Add(R)
    PickColor(N:int):color =
        case (N):
            5 => NamedColors.Red
            4 => NamedColors.Orange
            3 => return NamedColors.Yellow
            2 => NamedColors.Lime
            _ => NamedColors.DeepSkyBlue

ShowRank(Pl:player):void =
    if:
        Ui := GetPlayerUI[Pl]
    then:
        D := rank_dialog{}
        C := canvas{}
        C.AddWidget(canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := D.Render()})
        Ui.AddWidget(C, player_ui_slot{ZOrder := 3, InputMode := ui_input_mode.All})
