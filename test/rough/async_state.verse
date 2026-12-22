using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /Verse.org/Simulation }
using { /Verse.org/Concurrency }
using { /Verse.org/Colors }
using { /Verse.org/Random }

# logic を並べた状態・1 フレームごとに全部書き直す・待ちの中で組み立てる・再帰・下請けの下請け
msg<localizes>(S:string):message = "{S}"
quest_thing := class<concrete>:
    var IsOpen:logic = false
    var IsDone:logic = false
    var IsLocked:logic = true
    var Title:string = "Find 3 keys"
    var Cur:int = 0
    var Goal:int = 3
quest_panel_mgr := class<concrete>:
    var Quests:[]quest_thing = array{}
    var Box:stack_box = stack_box{Orientation := orientation.Vertical}
    var Root2:?canvas = false
    var Frame:int = 0

    DoIt()<suspends>:void =
        set Quests = array{quest_thing{IsLocked := false, Cur := 1}, quest_thing{Title := "Win a match", IsLocked := false, IsDone := true, Cur := 1, Goal := 1}, quest_thing{Title := "???"}}
        sync:
            block:
                Sleep(0.0)
                Rebuild()
                loop:
                    Sleep(0.5)
                    set Frame += 1
                    if (Mod[Frame, 4] = 0, Q := Quests[0]) { set Q.Cur = Min(Q.Cur + 1, Q.Goal) ; if (Q.Cur >= Q.Goal) { set Q.IsDone = true } }
                    Rebuild()
            block:
                Sleep(1.0)

    Rebuild():void =
        for (S : Box.Slots) { Box.RemoveWidget(S.Widget) }
        for (Index := 0..Quests.Length - 1):
            if (Q := Quests[Index]):
                Box.AddWidget(stack_box_slot{Padding := margin{Bottom := 8.0}, Widget := MakeRow(Q, Index)})
        if (not Root2?):
            C := canvas{}
            C.AddWidget(canvas_slot{Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}, Alignment := vector2{X := 1.0, Y := 0.0}, Offsets := margin{Left := -32.0, Top := 160.0}, SizeToContent := true, Widget := Box})
            set Root2 = option{C}

    MakeRow(Q:quest_thing, I:int):widget =
        O := overlay{}
        var Col:color = NamedColors.Black
        if (Q.IsLocked = true) { set Col = NamedColors.DimGray }
        else { if (Q.IsDone = true) { set Col = NamedColors.DarkGreen } else { set Col = NamedColors.DarkSlateBlue } }
        O.AddWidget(overlay_slot{HorizontalAlignment := horizontal_alignment.Fill, VerticalAlignment := vertical_alignment.Fill, Widget := color_block{DefaultColor := Col, DefaultDesiredSize := vector2{X := 360.0, Y := 64.0}}})
        H := stack_box{Orientation := orientation.Horizontal}
        H.AddWidget(stack_box_slot{VerticalAlignment := vertical_alignment.Center, Widget := text_block{DefaultText := msg(Q.Title), DefaultTextSize := 24.0, DefaultTextColor := NamedColors.White}})
        H.AddWidget(stack_box_slot{VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 16.0}, Widget := Pips(Q.Cur, Q.Goal, stack_box{Orientation := orientation.Horizontal})})
        O.AddWidget(overlay_slot{VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 16.0, Right := 16.0}, Widget := H})
        O

    Pips(N:int, M:int, Into:stack_box):stack_box =
        if (M <= 0):
            return Into
        Into.AddWidget(stack_box_slot{Padding := margin{Left := 4.0}, VerticalAlignment := vertical_alignment.Center, Widget := color_block{DefaultDesiredSize := vector2{X := 16.0, Y := 16.0}, DefaultColor := if (N > 0) then NamedColors.Gold else NamedColors.Gray}})
        Pips(N - 1, M - 1, Into)
