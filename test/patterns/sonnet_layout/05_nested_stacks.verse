using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_nested_stacks_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 100.0, Y := 140.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 150.0, Y := 60.0}}
        B4 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 200.0, Y := 100.0}}
        B5 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 80.0, Y := 40.0}}
        C6 := stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := B2}
                stack_box_slot{Widget := B3, VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 20.0, Top := 0.0, Right := 0.0, Bottom := 0.0}}
                stack_box_slot{Widget := B4, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 10.0, Top := 0.0, Right := 10.0, Bottom := 0.0}}
                stack_box_slot{Widget := B5, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 0.0, Top := 10.0, Right := 0.0, Bottom := 0.0}}
        B7 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 200.0, Y := 50.0}}
        B8 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 120.0, Y := 70.0}}
        B9 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 100.0, Y := 100.0}}
        B9.SetVisibility(widget_visibility.Hidden)
        B10 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 160.0, Y := 40.0}}
        B11 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 500.0, Y := 500.0}}
        B11.SetVisibility(widget_visibility.Collapsed)
        C12 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := B7}
                stack_box_slot{Widget := B8, HorizontalAlignment := horizontal_alignment.Right}
                stack_box_slot{Widget := B9}
                stack_box_slot{Widget := B10, HorizontalAlignment := horizontal_alignment.Center}
                stack_box_slot{Widget := B11}
        T13 := text_block{DefaultText := LabelMsg("入れ子 / Nested"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C14 := overlay:
            Slots := array:
                overlay_slot{Widget := B1}
                overlay_slot{Widget := C6, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 0.0, Top := 40.0, Right := 0.0, Bottom := 0.0}}
                overlay_slot{Widget := C12, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 0.0, Top := 0.0, Right := 30.0, Bottom := 30.0}}
                overlay_slot{Widget := T13, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 20.0, Top := 10.0, Right := 0.0, Bottom := 0.0}}
        B15 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 300.0, Y := 100.0}}
        B16 := color_block{DefaultColor := MakeColorFromHex("E6BEFF"), DefaultDesiredSize := vector2{X := 40.0, Y := 40.0}}
        T17 := text_block{DefaultText := LabelMsg("Auto row"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C18 := overlay:
            Slots := array:
                overlay_slot{Widget := B15}
                overlay_slot{Widget := B16, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 0.0, Top := 0.0, Right := 10.0, Bottom := 10.0}}
                overlay_slot{Widget := T17, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 10.0, Top := 0.0, Right := 0.0, Bottom := 0.0}}
        B19 := color_block{DefaultColor := MakeColorFromHex("9A6324"), DefaultDesiredSize := vector2{X := 5.0, Y := 5.0}}
        B20 := color_block{DefaultColor := MakeColorFromHex("FFFAC8"), DefaultDesiredSize := vector2{X := 300.0, Y := 60.0}}
        C21 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := C18}
                stack_box_slot{Widget := B19, Distribution := option{1.0}}
                stack_box_slot{Widget := B20, HorizontalAlignment := horizontal_alignment.Right}
        C22 := canvas:
            Slots := array:
                canvas_slot{Widget := C14, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.5, Y := 1.0}}, Offsets := margin{Left := 50.0, Top := 50.0, Right := 50.0, Bottom := 50.0}}
                canvas_slot{Widget := C21, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 1.0}}, Offsets := margin{Left := 50.0, Top := 50.0, Right := 50.0, Bottom := 50.0}}
        C22

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
