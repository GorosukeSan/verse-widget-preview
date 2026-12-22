using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

quest_row := class:
    Name : string
    var Cleared : logic = false

rebuild_quest_device := class(creative_device):

    var Rows : []quest_row = array{}
    var Added : int = 0
    var CurrentUI : ?player_ui = false
    var CurrentCanvas : ?canvas = false

    Msg<localizes>(S : string) : message = "{S}"

    OnBegin<override>()<suspends> : void =
        set Rows = array{quest_row{Name := "薬草を集める Gather herbs"}, quest_row{Name := "スライムを倒す Defeat slimes"}, quest_row{Name := "村へ手紙を届ける Deliver the letter"}}
        Players := GetPlayspace().GetPlayers()
        if (P := Players[0], PUI := GetPlayerUI[P]):
            set CurrentUI = option{PUI}
            RebuildAll()

    # Throws everything away and creates it all again, whatever changed.
    RebuildAll() : void =
        if (PUI := CurrentUI?):
            if (Old := CurrentCanvas?):
                PUI.RemoveWidget(Old)
            var Slots : []stack_box_slot = array{}
            set Slots += array{stack_box_slot{Widget := text_block{DefaultText := Msg("クエスト一覧 / Quest Board"), DefaultTextColor := Yellow}}}
            var DoneCount : int = 0
            for (Index -> Row : Rows):
                if (Row.Cleared?):
                    set DoneCount += 1
                    set Slots += array{stack_box_slot{Widget := text_block{DefaultText := Msg("{Row.Name} (済 Cleared)"), DefaultTextColor := Gray}}}
                else:
                    Btn := button_regular{DefaultText := Msg("完了 Done")}
                    set Slots += array{stack_box_slot{Widget := text_block{DefaultText := Msg(Row.Name), DefaultTextColor := White}}}
                    set Slots += array{stack_box_slot{Widget := Btn}}
                    spawn{WaitDone(Btn, Index)}
            set Slots += array{stack_box_slot{Widget := text_block{DefaultText := Msg("達成 Progress: {DoneCount} / {Rows.Length}"), DefaultTextColor := Green}}}
            if (DoneCount = Rows.Length):
                set Slots += array{stack_box_slot{Widget := text_block{DefaultText := Msg("全部クリア! / All cleared!"), DefaultTextColor := Orange}}}
            AddB := button_loud{DefaultText := Msg("クエスト追加 Add quest")}
            ResetB := button_quiet{DefaultText := Msg("リセット Reset")}
            set Slots += array{stack_box_slot{Widget := AddB}}
            set Slots += array{stack_box_slot{Widget := ResetB}}
            spawn{WaitAdd(AddB)}
            spawn{WaitReset(ResetB)}
            Box := stack_box{Orientation := orientation.Vertical, Slots := Slots}
            NewCanvas := canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Box}}}
            PUI.AddWidget(NewCanvas)
            set CurrentCanvas = option{NewCanvas}

    WaitDone(B : button_regular, Index : int)<suspends> : void =
        B.OnClick().Await()
        if (Row := Rows[Index]):
            set Row.Cleared = true
        RebuildAll()

    WaitAdd(B : button_loud)<suspends> : void =
        B.OnClick().Await()
        set Added += 1
        set Rows += array{quest_row{Name := "宝を探す Find treasure #{Added}"}}
        RebuildAll()

    WaitReset(B : button_quiet)<suspends> : void =
        B.OnClick().Await()
        for (Row : Rows):
            set Row.Cleared = false
        RebuildAll()
