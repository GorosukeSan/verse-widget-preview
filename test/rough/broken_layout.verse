using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }

# 見た目そのものが壊れている: はみ出す・重なる・小さい・薄い・大きさ 0・同じ部品を 2 か所に入れる・大きさが使われない
m_<localizes>(S:string):message = "{S}"
broken_hud := class<concrete>:
    Make():canvas =
        C := canvas{}
        Shared := text_block{DefaultText := m_("Shared"), DefaultTextColor := NamedColors.White, DefaultTextSize := 28.0}
        C.AddWidget(canvas_slot{Widget := color_block{DefaultColor := NamedColors.DimGray}, Offsets := margin{Left := 100.0, Top := 100.0, Right := 260.0, Bottom := 60.0}, SizeToContent := false})
        C.AddWidget(canvas_slot{Widget := text_block{DefaultText := m_("This sentence is much wider than its box"), DefaultTextColor := NamedColors.White, DefaultTextSize := 32.0}, Offsets := margin{Left := 100.0, Top := 100.0, Right := 260.0, Bottom := 60.0}, SizeToContent := false})
        C.AddWidget(canvas_slot{Widget := text_block{DefaultText := m_("Overlap A"), DefaultTextColor := NamedColors.White, DefaultTextSize := 40.0}, Offsets := margin{Left := 100.0, Top := 300.0}, SizeToContent := true})
        C.AddWidget(canvas_slot{Widget := text_block{DefaultText := m_("Overlap B"), DefaultTextColor := NamedColors.Yellow, DefaultTextSize := 40.0}, Offsets := margin{Left := 160.0, Top := 315.0}, SizeToContent := true})
        C.AddWidget(canvas_slot{Widget := button_loud{DefaultText := m_("OFF SCREEN")}, Offsets := margin{Left := 1800.0, Top := 1000.0, Right := 300.0, Bottom := 120.0}, SizeToContent := false})
        C.AddWidget(canvas_slot{Widget := text_block{DefaultText := m_("tiny note"), DefaultTextColor := NamedColors.White, DefaultTextSize := 9.0}, Offsets := margin{Left := 100.0, Top := 450.0}, SizeToContent := true})
        C.AddWidget(canvas_slot{Widget := color_block{DefaultColor := NamedColors.DarkGray, DefaultDesiredSize := vector2{X := 300.0, Y := 60.0}}, Offsets := margin{Left := 100.0, Top := 520.0}, SizeToContent := true})
        C.AddWidget(canvas_slot{Widget := text_block{DefaultText := m_("low contrast"), DefaultTextColor := NamedColors.Gray, DefaultTextSize := 28.0}, Offsets := margin{Left := 110.0, Top := 530.0}, SizeToContent := true, ZOrder := 1})
        C.AddWidget(canvas_slot{Widget := text_block{DefaultText := m_("zero size")}, Offsets := margin{Left := 100.0, Top := 650.0}, SizeToContent := false})
        C.AddWidget(canvas_slot{Widget := Shared, Offsets := margin{Left := 900.0, Top := 100.0}, SizeToContent := true})
        C.AddWidget(canvas_slot{Widget := Shared, Offsets := margin{Left := 900.0, Top := 300.0}, SizeToContent := true})
        C.AddWidget(canvas_slot{Widget := button_quiet{DefaultText := m_("COVERED")}, Offsets := margin{Left := 900.0, Top := 500.0, Right := 260.0, Bottom := 70.0}, SizeToContent := false})
        C.AddWidget(canvas_slot{Widget := color_block{DefaultColor := NamedColors.Red, DefaultOpacity := 0.3}, Offsets := margin{Left := 880.0, Top := 480.0, Right := 300.0, Bottom := 110.0}, SizeToContent := false, ZOrder := 3})
        # SizeToContent を省いたので、書いた大きさは使われない
        C.AddWidget(canvas_slot{Widget := color_block{DefaultColor := NamedColors.Blue}, Offsets := margin{Left := 1300.0, Top := 700.0, Right := 400.0, Bottom := 200.0}})
        C
