using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }

# 文字列で部品を探す・種類を文字列で分ける・番号で配列を指す・後から中身を足す・親を付け替える
sm<localizes>(S:string):message = "{S}"
ui_util := class<concrete>:
    var W:[string]widget = map{}
    var Arr:[]text_block = array{}
    var Root:canvas = canvas{}
    Put(K:string, Kind:string, X:float, Y:float, Wd:float, Ht:float, Text:string):void =
        var New:?widget = false
        case (Kind):
            "text" =>
                T := text_block{DefaultText := sm(Text), DefaultTextColor := NamedColors.White}
                T.SetTextSize(Ht * 0.7)
                set Arr += array{T}
                set New = option{T}
            "box" => set New = option{color_block{DefaultColor := NamedColors.DarkBlue, DefaultDesiredSize := vector2{X := Wd, Y := Ht}}}
            "btn" =>
                B := button_loud{}
                B.SetText(sm(Text))
                set New = option{B}
            _ =>
                Print("unknown kind {Kind}")
        if (N := New?):
            Root.AddWidget(canvas_slot{Widget := N, Offsets := margin{Left := X, Top := Y, Right := Wd, Bottom := Ht}, SizeToContent := false})
            if (set W[K] = N) {}

    Build():canvas =
        Put("bg", "box", 600.0, 200.0, 720.0, 500.0, "")
        Put("title", "text", 640.0, 220.0, 640.0, 60.0, "SETTINGS")
        var Y:float = 300.0
        for (Name : array{"Sound", "Music", "Voice"}):
            Put("l_{Name}", "text", 640.0, Y, 300.0, 40.0, Name)
            Put("b_{Name}", "btn", 1000.0, Y - 5.0, 280.0, 60.0, "ON")
            set Y += 80.0
        Put("close", "btn", 820.0, 600.0, 280.0, 60.0, "CLOSE")
        if (T := Arr[0]) { T.SetJustification(text_justification.Center) }
        if (T2 := Arr[2]) { T2.SetText(sm("Music (old)")); T2.SetTextColor(NamedColors.Orange) }
        if (Old := W["b_Voice"]):
            Old.SetEnabled(false)
            Root.RemoveWidget(Old)
            Root.AddWidget(canvas_slot{Widget := Old, Offsets := margin{Left := 1000.0, Top := 455.0, Right := 280.0, Bottom := 60.0}, SizeToContent := false})
        Root

make_settings():canvas = ui_util{}.Build()
