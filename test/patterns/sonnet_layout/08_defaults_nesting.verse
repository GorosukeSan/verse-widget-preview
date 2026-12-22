using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_defaults_nesting_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 1.0, Y := 1.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 100.0, Y := 60.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 30.0, Y := 30.0}}
        C4 := overlay:
            Slots := array:
                overlay_slot{Widget := B2}
                overlay_slot{Widget := B3, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center}
        B5 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B6 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 300.0, Y := 50.0}}
        C7 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := C4}
                stack_box_slot{Widget := B5, Padding := margin{Left := 0.0, Top := 10.0, Right := 0.0, Bottom := 10.0}, Distribution := option{1.0}}
                stack_box_slot{Widget := B6, HorizontalAlignment := horizontal_alignment.Right, Padding := margin{Left := 0.0, Top := 0.0, Right := 10.0, Bottom := 0.0}}
        T8 := text_block{DefaultText := LabelMsg("入れ子 Nested"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C9 := overlay:
            Slots := array:
                overlay_slot{Widget := B1}
                overlay_slot{Widget := C7, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Fill, Padding := margin{Left := 20.0, Top := 20.0, Right := 20.0, Bottom := 20.0}}
                overlay_slot{Widget := T8, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 0.0, Top := 5.0, Right := 10.0, Bottom := 0.0}}
        B10 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B11 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        C12 := canvas:
            Slots := array:
                canvas_slot{Widget := B10, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 50.0, Top := 50.0, Right := 400.0, Bottom := 150.0}, SizeToContent := false}
                canvas_slot{Widget := B11, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 1.0}}, Offsets := margin{Left := -30.0, Top := -30.0, Right := -30.0, Bottom := -30.0}}
        B13 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 100.0, Y := 50.0}}
        B14 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 150.0, Y := 90.0}}
        B15 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 80.0, Y := 30.0}}
        C16 := stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := B13}
                stack_box_slot{Widget := B14}
                stack_box_slot{Widget := B15}
        B17 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 100.0, Y := 100.0}}
        B18 := color_block{DefaultColor := MakeColorFromHex("E6BEFF"), DefaultDesiredSize := vector2{X := 50.0, Y := 50.0}}
        B19 := color_block{DefaultColor := MakeColorFromHex("9A6324"), DefaultDesiredSize := vector2{X := 100.0, Y := 100.0}}
        C20 := stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := B17, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center, Distribution := option{1.0}}
                stack_box_slot{Widget := B18, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Bottom, Distribution := option{1.0}}
                stack_box_slot{Widget := B19, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 10.0, Top := 10.0, Right := 10.0, Bottom := 10.0}, Distribution := option{2.0}}
        B21 := color_block{DefaultColor := MakeColorFromHex("FFFAC8"), DefaultDesiredSize := vector2{X := 60.0, Y := 40.0}}
        T22 := text_block{DefaultText := LabelMsg("既定値 / Defaults"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C23 := canvas:
            Slots := array:
                canvas_slot{Widget := C9, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 50.0, Top := 50.0, Right := 500.0, Bottom := 400.0}, SizeToContent := false}
                canvas_slot{Widget := C12, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 60.0, Right := 300.0, Bottom := 200.0}, SizeToContent := false}
                canvas_slot{Widget := C16, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.7}, Maximum := vector2{X := 0.5, Y := 0.7}}, Offsets := margin{Left := -300.0, Top := 0.0, Right := 0.0, Bottom := 0.0}}
                canvas_slot{Widget := C20, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 60.0, Top := 600.0, Right := 800.0, Bottom := 200.0}, SizeToContent := false}
                canvas_slot{Widget := B21, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}}
                canvas_slot{Widget := T22, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 1300.0, Top := 100.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C23

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
