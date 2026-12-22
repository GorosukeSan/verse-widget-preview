using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_overlay_alignment_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 100.0, Y := 60.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 120.0, Y := 80.0}}
        B4 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 200.0, Y := 100.0}}
        B5 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 150.0, Y := 50.0}}
        B6 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 90.0, Y := 90.0}}
        B7 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 10.0, Y := 40.0}}
        B8 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 80.0, Y := 30.0}}
        B9 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        T10 := text_block{DefaultText := LabelMsg("Overlay: 重なり順 / layers"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C11 := overlay:
            Slots := array:
                overlay_slot{Widget := B1}
                overlay_slot{Widget := B2, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 20.0, Top := 30.0, Right := 0.0, Bottom := 0.0}}
                overlay_slot{Widget := B3, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 0.0, Top := 10.0, Right := 25.0, Bottom := 0.0}}
                overlay_slot{Widget := B4, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center}
                overlay_slot{Widget := B5, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 10.0, Top := 0.0, Right := 0.0, Bottom := 15.0}}
                overlay_slot{Widget := B6, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Bottom}
                overlay_slot{Widget := B7, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Top, Padding := margin{Left := 200.0, Top := 150.0, Right := 200.0, Bottom := 0.0}}
                overlay_slot{Widget := B8, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 40.0, Top := 0.0, Right := 0.0, Bottom := 100.0}}
                overlay_slot{Widget := B9, HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Fill, Padding := margin{Left := 350.0, Top := 400.0, Right := 350.0, Bottom := 60.0}}
                overlay_slot{Widget := T10, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 300.0, Top := 0.0, Right := 0.0, Bottom := 0.0}}
        B12 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 400.0, Y := 300.0}}
        B13 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 500.0, Y := 100.0}}
        B14 := color_block{DefaultColor := MakeColorFromHex("E6BEFF"), DefaultDesiredSize := vector2{X := 350.0, Y := 40.0}}
        C15 := overlay:
            Slots := array:
                overlay_slot{Widget := B12, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Top}
                overlay_slot{Widget := B13, HorizontalAlignment := horizontal_alignment.Center, VerticalAlignment := vertical_alignment.Center}
                overlay_slot{Widget := B14, HorizontalAlignment := horizontal_alignment.Right, VerticalAlignment := vertical_alignment.Bottom, Padding := margin{Left := 0.0, Top := 0.0, Right := 10.0, Bottom := 10.0}}
        T16 := text_block{DefaultText := LabelMsg("はみ出し / child larger than parent"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        T17 := text_block{DefaultText := LabelMsg("パディング付き / padding"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C18 := canvas:
            Slots := array:
                canvas_slot{Widget := C11, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 50.0, Top := 50.0, Right := 800.0, Bottom := 500.0}, SizeToContent := false}
                canvas_slot{Widget := C15, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 1000.0, Top := 50.0, Right := 300.0, Bottom := 200.0}, SizeToContent := false}
                canvas_slot{Widget := T16, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 1000.0, Top := 300.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
                canvas_slot{Widget := T17, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 50.0, Top := 900.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C18

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
