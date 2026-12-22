using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

LabelMsg<localizes>(S:string):message = "{S}"

layout_stretch_anchors_device := class(creative_device):

    BuildRoot():canvas =
        B1 := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B2 := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B3 := color_block{DefaultColor := MakeColorFromHex("FFE119"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B4 := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B5 := color_block{DefaultColor := MakeColorFromHex("F58231"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B6 := color_block{DefaultColor := MakeColorFromHex("911EB4"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B7 := color_block{DefaultColor := MakeColorFromHex("46F0F0"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        B8 := color_block{DefaultColor := MakeColorFromHex("F032E6"), DefaultDesiredSize := vector2{X := 77.0, Y := 33.0}}
        B9 := color_block{DefaultColor := MakeColorFromHex("BCF60C"), DefaultDesiredSize := vector2{X := 10.0, Y := 10.0}}
        T10 := text_block{DefaultText := LabelMsg("伸縮アンカー / Stretch anchors"), DefaultTextColor := MakeColorFromHex("202020"), DefaultTextSize := 22.0}
        C11 := canvas:
            Slots := array:
                canvas_slot{Widget := B1, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.5, Y := 0.5}}, Offsets := margin{Left := 10.0, Top := 20.0, Right := 30.0, Bottom := 40.0}}
                canvas_slot{Widget := B2, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}, Offsets := margin{Left := 40.0, Top := 20.0, Right := 60.0, Bottom := 100.0}, SizeToContent := false}
                canvas_slot{Widget := B3, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}, Offsets := margin{Left := 40.0, Top := 300.0, Right := 60.0, Bottom := 100.0}, SizeToContent := false, Alignment := vector2{X := 0.5, Y := 1.0}}
                canvas_slot{Widget := B4, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.5}, Maximum := vector2{X := 0.0, Y := 1.0}}, Offsets := margin{Left := 30.0, Top := 40.0, Right := 150.0, Bottom := 60.0}, SizeToContent := false}
                canvas_slot{Widget := B5, Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 1.0}}, Offsets := margin{Left := 0.0, Top := 0.0, Right := 200.0, Bottom := 0.0}, SizeToContent := false, Alignment := vector2{X := 0.5, Y := 0.0}}
                canvas_slot{Widget := B6, Anchors := anchors{Minimum := vector2{X := 0.75, Y := 0.5}, Maximum := vector2{X := 1.0, Y := 1.0}}, Offsets := margin{Left := 20.0, Top := 20.0, Right := 20.0, Bottom := 20.0}, SizeToContent := false, Alignment := vector2{X := 1.0, Y := 1.0}}
                canvas_slot{Widget := B7, Anchors := anchors{Minimum := vector2{X := 0.15, Y := 0.6}, Maximum := vector2{X := 0.4, Y := 0.6}}, Offsets := margin{Left := -20.0, Top := 0.0, Right := -20.0, Bottom := 80.0}, SizeToContent := false}
                canvas_slot{Widget := B8, Anchors := anchors{Minimum := vector2{X := 0.15, Y := 0.8}, Maximum := vector2{X := 0.4, Y := 0.8}}, Offsets := margin{Left := 10.0, Top := 0.0, Right := 10.0, Bottom := 0.0}, SizeToContent := true}
                canvas_slot{Widget := B9, Anchors := anchors{Minimum := vector2{X := 0.6, Y := 0.4}, Maximum := vector2{X := 0.7, Y := 0.5}}, Offsets := margin{Left := 12.0, Top := 8.0, Right := 12.0, Bottom := 8.0}, SizeToContent := false}
                canvas_slot{Widget := T10, Anchors := anchors{Minimum := vector2{X := 0.0, Y := 1.0}, Maximum := vector2{X := 0.0, Y := 1.0}}, Offsets := margin{Left := 20.0, Top := -40.0, Right := 0.0, Bottom := 0.0}, SizeToContent := true}
        C11

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                PlayerUI.AddWidget(BuildRoot())
