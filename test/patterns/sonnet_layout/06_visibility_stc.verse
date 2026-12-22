using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_visibility_stc_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 100.0, Y := 100.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 80.0, Y := 80.0}}
        B2.SetVisibility(widget_visibility.Hidden)
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 60.0, Y := 60.0}}
        B3.SetVisibility(widget_visibility.Collapsed)
        B4 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 120.0, Y := 50.0}}
        B5 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 70.0, Y := 90.0}}
        C6 := stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := B1}
                stack_box_slot{Widget := B2}
                stack_box_slot{Widget := B3}
                stack_box_slot{Widget := B4}
                stack_box_slot{Widget := B5}
        B7 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B8 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 500.0, Y := 80.0}}
        B8.SetVisibility(widget_visibility.Collapsed)
        B9 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 200.0, Y := 300.0}}
        B9.SetVisibility(widget_visibility.Hidden)
        B10 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 300.0, Y := 200.0}}
        C11 := overlay:
            Slots := array:
                overlay_slot{Widget := B7}
                overlay_slot{Widget := B8}
                overlay_slot{Widget := B9, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Top}
                overlay_slot{Widget := B10, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Bottom}
        B12 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 100.0, Y := 50.0}}
        B13 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 100.0, Y := 50.0}}
        B14 := color_block{DefaultColor := MakeColorFromHex("E6BEFF"), DefaultDesiredSize := vector2{X := 50.0, Y := 50.0}}
        B15 := color_block{DefaultColor := MakeColorFromHex("9A6324"), DefaultDesiredSize := vector2{X := 30.0, Y := 30.0}}
        B15.SetVisibility(widget_visibility.Collapsed)
        B16 := color_block{DefaultColor := MakeColorFromHex("FFFAC8"), DefaultDesiredSize := vector2{X := 30.0, Y := 30.0}}
        B16.SetVisibility(widget_visibility.Hidden)
        B17 := color_block{DefaultColor := MakeColorFromHex("800000"), DefaultDesiredSize := vector2{X := 50.0, Y := 50.0}}
        B17.SetVisibility(widget_visibility.Hidden)
        B18 := color_block{DefaultColor := MakeColorFromHex("AAFFC3"), DefaultDesiredSize := vector2{X := 50.0, Y := 50.0}}
        B18.SetVisibility(widget_visibility.Collapsed)
        B19 := color_block{DefaultColor := MakeColorFromHex("808000"), DefaultDesiredSize := vector2{X := 50.0, Y := 50.0}}
        B20 := color_block{DefaultColor := MakeColorFromHex("FFD8B1"), DefaultDesiredSize := vector2{X := 50.0, Y := 100.0}}
        C21 := stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := B17, Distribution := option{1.0}}
                stack_box_slot{Widget := B18, Distribution := option{5.0}}
                stack_box_slot{Widget := B19, Distribution := option{3.0}}
                stack_box_slot{Widget := B20}
        T22 := text_block{DefaultText := LabelMsg("Hidden と Collapsed の違い"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C23 := canvas:
            Slots := array:
                canvas_slot{Widget := C6, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 100.0, Top := 100.0, Right := 0.0, Bottom := 0.0}}
                canvas_slot{Widget := C11, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 100.0, Top := 300.0, Right := 0.0, Bottom := 0.0}}
                canvas_slot{Widget := B12, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 200.0, Bottom := 200.0}, SizeToContent := true}
                canvas_slot{Widget := B13, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.6}, Maximum := vector2{X := 0.5, Y := 0.6}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 200.0, Bottom := 200.0}, SizeToContent := false}
                canvas_slot{Widget := B14}
                canvas_slot{Widget := B15, Anchors := anchors{Minimum := vector2{X := 0.3, Y := 0.9}, Maximum := vector2{X := 0.3, Y := 0.9}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 30.0, Bottom := 30.0}, SizeToContent := false}
                canvas_slot{Widget := B16, Anchors := anchors{Minimum := vector2{X := 0.35, Y := 0.9}, Maximum := vector2{X := 0.35, Y := 0.9}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 30.0, Bottom := 30.0}, SizeToContent := false}
                canvas_slot{Widget := C21, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 1000.0, Top := 100.0, Right := 400.0, Bottom := 800.0}, SizeToContent := false}
                canvas_slot{Widget := T22, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 1500.0, Top := 100.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C23

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
