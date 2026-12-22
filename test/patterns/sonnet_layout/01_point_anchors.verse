using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_point_anchors_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B4 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B5 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B6 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 64.0, Y := 64.0}}
        B7 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B8 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 40.0, Y := 40.0}}
        B9 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B10 := color_block{DefaultColor := MakeColorFromHex("FABEBE"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B11 := color_block{DefaultColor := MakeColorFromHex("008080"), DefaultDesiredSize := vector2{X := 100.0, Y := 60.0}}
        B12 := color_block{DefaultColor := MakeColorFromHex("E6BEFF"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        T13 := text_block{DefaultText := LabelMsg("点アンカー / Point anchors"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        T14 := text_block{DefaultText := LabelMsg("原点 Origin"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C15 := canvas:
            Slots := array:
                canvas_slot{Widget := B1, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 100.0, Top := 50.0, Right := 200.0, Bottom := 80.0}, SizeToContent := false}
                canvas_slot{Widget := B2, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 300.0, Bottom := 100.0}, SizeToContent := false, Alignment := vector2{X := 0.5, Y := 0.5}}
                canvas_slot{Widget := B3, Anchors := anchors{Minimum := vector2{X := 1.0, Y := 1.0}, Maximum := vector2{X := 1.0, Y := 1.0}}, Offsets := margin{Left := -20.0, Top := -20.0, Right := 150.0, Bottom := 60.0}, SizeToContent := false, Alignment := vector2{X := 1.0, Y := 1.0}}
                canvas_slot{Widget := B4, Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}, Offsets := margin{Left := -40.0, Top := 30.0, Right := 120.0, Bottom := 120.0}, SizeToContent := false, Alignment := vector2{X := 1.0, Y := 0.0}}
                canvas_slot{Widget := B5, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 1.0}, Maximum := vector2{X := 0.0, Y := 1.0}}, Offsets := margin{Left := 60.0, Top := -50.0, Right := 80.0, Bottom := 40.0}, SizeToContent := false, Alignment := vector2{X := 0.0, Y := 1.0}}
                canvas_slot{Widget := B6, Anchors := anchors{Minimum := vector2{X := 0.25, Y := 0.25}, Maximum := vector2{X := 0.25, Y := 0.25}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 999.0, Bottom := 999.0}, SizeToContent := true}
                canvas_slot{Widget := B7, Anchors := anchors{Minimum := vector2{X := 0.75, Y := 0.5}, Maximum := vector2{X := 0.75, Y := 0.5}}, Offsets := margin{Left := 10.0, Top := 20.0, Right := 100.0, Bottom := 50.0}, SizeToContent := false, Alignment := vector2{X := 0.5, Y := 1.0}}
                canvas_slot{Widget := B8}
                canvas_slot{Widget := B9, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 700.0, Top := 700.0, Right := 200.0, Bottom := 200.0}, SizeToContent := false, ZOrder := 1}
                canvas_slot{Widget := B10, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 800.0, Top := 750.0, Right := 200.0, Bottom := 200.0}, SizeToContent := false, ZOrder := 0}
                canvas_slot{Widget := B11, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.25}, Maximum := vector2{X := 0.5, Y := 0.25}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true, Alignment := vector2{X := 0.5, Y := 0.5}}
                canvas_slot{Widget := B12, Anchors := anchors{Minimum := vector2{X := 0.9, Y := 0.5}, Maximum := vector2{X := 0.9, Y := 0.5}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 60.0, Bottom := 60.0}, SizeToContent := false, Alignment := vector2{X := 0.5, Y := 0.5}}
                canvas_slot{Widget := T13, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.0}, Maximum := vector2{X := 0.5, Y := 0.0}}, Offsets := margin{Left := 0.0, Top := 10.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true, Alignment := vector2{X := 0.5, Y := 0.0}}
                canvas_slot{Widget := T14, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.5}, Maximum := vector2{X := 0.0, Y := 0.5}}, Offsets := margin{Left := 300.0, Top := 0.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C15

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
