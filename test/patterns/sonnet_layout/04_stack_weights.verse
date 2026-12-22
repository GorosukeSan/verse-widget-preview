using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_stack_weights_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 100.0, Y := 80.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 50.0, Y := 50.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 200.0, Y := 60.0}}
        B4 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 30.0, Y := 30.0}}
        C5 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := B1}
                stack_box_slot{Widget := B2, Distribution := option{1.0}}
                stack_box_slot{Widget := B3, HorizontalAlignment := horizontal_alignment.Center, Padding := margin{Left := 0.0, Top := 10.0, Right := 0.0, Bottom := 10.0}}
                stack_box_slot{Widget := B4, Padding := margin{Left := 20.0, Top := 20.0, Right := 20.0, Bottom := 20.0}, Distribution := option{3.0}}
        B6 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 40.0, Y := 40.0}}
        B7 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 40.0, Y := 40.0}}
        B8 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 999.0, Y := 999.0}}
        B8.SetVisibility(widget_visibility.Collapsed)
        B9 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 150.0, Y := 120.0}}
        B10 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        C11 := stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := B6, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Top, Distribution := option{1.0}}
                stack_box_slot{Widget := B7, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 10.0, Top := 0.0, Right := 10.0, Bottom := 0.0}, Distribution := option{2.0}}
                stack_box_slot{Widget := B8}
                stack_box_slot{Widget := B9, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 5.0, Top := 5.0, Right := 5.0, Bottom := 5.0}}
                stack_box_slot{Widget := B10, Distribution := option{1.0}}
        B12 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B13 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        C14 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := B12, Distribution := option{0.5}}
                stack_box_slot{Widget := B13, Padding := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := 20.0}, Distribution := option{1.5}}
        T15 := text_block{DefaultText := LabelMsg("重み配分 / Distribution weights"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C16 := canvas:
            Slots := array:
                canvas_slot{Widget := C5, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 100.0, Top := 100.0, Right := 400.0, Bottom := 800.0}, SizeToContent := false}
                canvas_slot{Widget := C11, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 100.0, Right := 1000.0, Bottom := 300.0}, SizeToContent := false}
                canvas_slot{Widget := C14, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 500.0, Right := 400.0, Bottom := 400.0}, SizeToContent := false}
                canvas_slot{Widget := T15, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 920.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C16

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
