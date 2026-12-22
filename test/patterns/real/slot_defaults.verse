using { /Fortnite.com/Devices }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

# 揃えを省いた overlay_slot・stack_box_slot・button_slot。期待値（.json）は、実機の画面から読んだ位置
slot_defaults_device := class(creative_device):

    Box(Hex:string):color_block =
        color_block{DefaultColor := MakeColorFromHex(Hex), DefaultDesiredSize := vector2{X := 80.0, Y := 40.0}}

    At(W:widget, X:float):canvas_slot =
        canvas_slot{Widget := W, Offsets := margin{Left := X, Top := 400.0, Right := 400.0, Bottom := 200.0}, SizeToContent := false}

    BuildRoot():canvas =
        Over := overlay{Slots := array{overlay_slot{Widget := Box("E6194B")}}}
        Column := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Box("3CB44B")}, stack_box_slot{Widget := Box("FFE119")}}}
        Row := stack_box{Orientation := orientation.Horizontal, Slots := array{stack_box_slot{Widget := Box("4363D8")}, stack_box_slot{Widget := Box("F58231")}}}
        Press := button{Slot := button_slot{Widget := Box("911EB4")}}
        canvas{Slots := array{At(Over, 100.0), At(Column, 550.0), At(Row, 1000.0), At(Press, 1450.0)}}

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers(), PlayerUI := GetPlayerUI[Player]):
            PlayerUI.AddWidget(BuildRoot())
