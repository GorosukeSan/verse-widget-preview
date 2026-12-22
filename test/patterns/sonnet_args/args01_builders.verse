using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

args01_text<localizes>(S:string):message = "{S}"

# Builder with named optional arguments; Gap and Padding refer to earlier parameters.
MakeBadge01(Text:string, ?Size:float = 26.0, ?Color:color = NamedColors.White, ?Padding:float = 8.0, ?Bold:logic = false):widget =
    ShownSize := if (Bold?) then Size * 1.25 else Size
    Label := text_block:
        DefaultText := args01_text(Text)
        DefaultTextSize := ShownSize
        DefaultTextColor := Color
        DefaultShadowOffset := if (Bold?) then option{vector2{X := 2.0, Y := 2.0}} else false
    Box := stack_box{Orientation := orientation.Vertical}
    Box.AddWidget(stack_box_slot:
        Widget := Label
        Padding := margin{Left := Padding, Top := Padding, Right := Padding, Bottom := Padding}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
    )
    Box

MakeRow01(Title:string, ?Size:float = 24.0, ?Gap:float = Size / 2.0, ?Color:color = NamedColors.White):widget =
    Box := stack_box{Orientation := orientation.Vertical}
    Box.AddWidget(stack_box_slot:
        Widget := text_block{DefaultText := args01_text(Title), DefaultTextSize := Size, DefaultTextColor := Color}
        Padding := margin{Left := 0.0, Top := Gap, Right := 0.0, Bottom := Gap}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
    )
    Box

Rect01(Hex:string, W:float, H:float):color_block =
    color_block:
        DefaultColor := MakeColorFromHex(Hex)
        DefaultOpacity := 1.0
        DefaultDesiredSize := vector2{X := W, Y := H}

Slot01(Child:widget, X:float, Y:float):canvas_slot =
    canvas_slot:
        Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
        Offsets := margin{Left := X, Top := Y, Right := 0.0, Bottom := 0.0}
        SizeToContent := true
        Alignment := vector2{X := 0.0, Y := 0.0}
        Widget := Child

args01_screen := class:
    Status:text_block
    var Count:int = 0

    OnRefresh(Msg:widget_message):void =
        set Count += 1
        Status.SetText(args01_text("状態: 更新 {Count} 回 / Refreshed x{Count}"))

    OnReset(Msg:widget_message):void =
        set Count = 0
        Status.SetText(args01_text("状態: リセット / Reset"))

    Build():canvas =
        Root := canvas{}
        Root.AddWidget(Slot01(Rect01("1B2A41", 800.0, 600.0), 560.0, 200.0))
        Root.AddWidget(Slot01(Rect01("324A5F", 800.0, 80.0), 560.0, 200.0))
        Root.AddWidget(Slot01(Rect01("F4B942", 20.0, 600.0), 540.0, 200.0))
        Root.AddWidget(Slot01(Rect01("CCC9DC", 800.0, 8.0), 560.0, 700.0))
        # all, some (different order), and none of the optional arguments
        Root.AddWidget(Slot01(MakeBadge01("ロビー / Lobby", ?Size := 32.0, ?Color := NamedColors.White, ?Padding := 12.0, ?Bold := true), 580.0, 205.0))
        Root.AddWidget(Slot01(MakeBadge01("Players: 4 / 8", ?Bold := true, ?Color := NamedColors.Orange), 600.0, 300.0))
        Root.AddWidget(Slot01(MakeBadge01("準備完了 / Ready", ?Color := NamedColors.Green, ?Size := 22.0), 600.0, 370.0))
        Root.AddWidget(Slot01(MakeBadge01("Ping 32ms", ?Padding := 2.0), 600.0, 430.0))
        Root.AddWidget(Slot01(MakeRow01("マップ / Map: Harbor"), 600.0, 480.0))
        Root.AddWidget(Slot01(MakeRow01("ルール / Rules: Classic", ?Size := 30.0), 600.0, 540.0))
        Root.AddWidget(Slot01(MakeRow01("ヒント / Tip", ?Gap := 20.0, ?Color := NamedColors.Cyan, ?Size := 20.0), 600.0, 610.0))
        Root.AddWidget(Slot01(Status, 600.0, 660.0))
        RefreshBtn := button_regular{DefaultText := args01_text("更新 / Refresh")}
        ResetBtn := button_quiet{DefaultText := args01_text("リセット / Reset")}
        RefreshBtn.OnClick().Subscribe(OnRefresh)
        ResetBtn.OnClick().Subscribe(OnReset)
        Root.AddWidget(Slot01(RefreshBtn, 1000.0, 730.0))
        Root.AddWidget(Slot01(ResetBtn, 1160.0, 730.0))
        Root

args01_device := class(creative_device):
    var Screens:[]args01_screen = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                S := args01_screen{Status := text_block{DefaultText := args01_text("状態: 待機中 / Idle"), DefaultTextSize := 26.0, DefaultTextColor := NamedColors.Yellow}}
                UI.AddWidget(S.Build())
                set Screens += array{S}
        Sleep(2.0)
        for (S : Screens):
            S.Status.SetText(args01_text("状態: 接続完了 / Connected"))
