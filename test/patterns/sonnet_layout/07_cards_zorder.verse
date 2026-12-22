using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_cards_zorder_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 300.0, Y := 150.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 50.0, Y := 30.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 200.0, Y := 20.0}}
        C4 := overlay:
            Slots := array:
                overlay_slot{Widget := B1}
                overlay_slot{Widget := B2, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 0.0, Top := 10.0, Right := 10.0, Bottom := 0.0}}
                overlay_slot{Widget := B3, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 15.0, Top := 0.0, Right := 0.0, Bottom := 12.0}}
        B5 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 300.0, Y := 200.0}}
        B6 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 100.0, Y := 100.0}}
        C7 := overlay:
            Slots := array:
                overlay_slot{Widget := B5}
                overlay_slot{Widget := B6, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center}
        B8 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B9 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 80.0, Y := 80.0}}
        B10 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 10.0, Y := 80.0}}
        C11 := overlay:
            Slots := array:
                overlay_slot{Widget := B8}
                overlay_slot{Widget := B9, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Center}
                overlay_slot{Widget := B10, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 100.0, Top := 30.0, Right := 100.0, Bottom := 0.0}}
        C12 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := C4}
                stack_box_slot{Widget := C7, Padding := margin{Left := 0.0, Top := 20.0, Right := 0.0, Bottom := 0.0}}
                stack_box_slot{Widget := C11, Padding := margin{Left := 0.0, Top := 20.0, Right := 0.0, Bottom := 20.0}, Distribution := option{1.0}}
        B13 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B14 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B15 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B16 := color_block{DefaultColor := MakeColorFromHex("E6BEFF"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B17 := color_block{DefaultColor := MakeColorFromHex("9A6324"), DefaultDesiredSize := vector2{X := 100.0, Y := 100.0}}
        B18 := color_block{DefaultColor := MakeColorFromHex("FFFAC8"), DefaultDesiredSize := vector2{X := 100.0, Y := 60.0}}
        B19 := color_block{DefaultColor := MakeColorFromHex("800000"), DefaultDesiredSize := vector2{X := 100.0, Y := 80.0}}
        C20 := stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := B17}
                stack_box_slot{Widget := B18, VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 10.0, Top := 0.0, Right := 10.0, Bottom := 0.0}}
                stack_box_slot{Widget := B19, VerticalAlignment := vertical_alignment.Bottom}
        C21 := overlay:
            Slots := array:
                overlay_slot{Widget := B16}
                overlay_slot{Widget := C20, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center}
        T22 := text_block{DefaultText := LabelMsg("カード / Cards + ZOrder"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C23 := canvas:
            Slots := array:
                canvas_slot{Widget := C12, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 1.0}}, Offsets := margin{Left := 60.0, Top := 60.0, Right := 500.0, Bottom := 60.0}, SizeToContent := false}
                canvas_slot{Widget := B13, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 850.0, Top := 200.0, Right := 400.0, Bottom := 300.0}, SizeToContent := false, ZOrder := 2}
                canvas_slot{Widget := B14, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 1000.0, Top := 300.0, Right := 400.0, Bottom := 300.0}, SizeToContent := false, ZOrder := 1}
                canvas_slot{Widget := B15, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 100.0, Right := 400.0, Bottom := 300.0}, SizeToContent := false, ZOrder := 0}
                canvas_slot{Widget := C21, Anchors := anchors{Minimum := vector2{X := 1.0, Y := 1.0}, Maximum := vector2{X := 1.0, Y := 1.0}}, Offsets := margin{Left := -40.0, Top := -40.0, Right := 600.0, Bottom := 200.0}, SizeToContent := false, Alignment := vector2{X := 1.0, Y := 1.0}}
                canvas_slot{Widget := T22, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 30.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C23

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
