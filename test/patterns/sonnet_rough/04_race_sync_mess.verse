using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /Verse.org/Concurrency }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

race_ui_device := class(creative_device):

    var Elapsed : int = 0
    var Score : int = 0
    var Counted : logic = false
    var StatusT : ?text_block = false
    var TimerT : ?text_block = false
    var PartAT : ?text_block = false
    var PartBT : ?text_block = false
    var ScoreT : ?text_block = false
    var HintT : ?text_block = false
    var StartB : ?button_loud = false
    var CancelB : ?button_quiet = false

    ScoreEvent : event(int) = event(int){}

    Msg<localizes>(S : string) : message = "{S}"

    OnBegin<override>()<suspends> : void =
        if (P := GetPlayspace().GetPlayers()[0], PUI := GetPlayerUI[P]):
            Status := text_block{DefaultText := Msg("読込中 / Loading..."), DefaultTextColor := White}
            Timer := text_block{DefaultText := Msg("経過 Time: 0 s"), DefaultTextColor := Gray}
            PartA := text_block{DefaultText := Msg("A: 待機 waiting"), DefaultTextColor := Silver}
            PartB := text_block{DefaultText := Msg("B: 待機 waiting"), DefaultTextColor := Silver}
            ScoreText := text_block{DefaultText := Msg("スコア Score: 0"), DefaultTextColor := Yellow}
            Hint := text_block{DefaultText := Msg("ヒント: 準備中に深呼吸 / Hint: take a breath"), DefaultTextColor := Aqua}
            Start := button_loud{DefaultText := Msg("開始 Start")}
            Cancel := button_quiet{DefaultText := Msg("キャンセル Cancel")}
            Start.SetVisibility(widget_visibility.Collapsed)
            Cancel.SetVisibility(widget_visibility.Collapsed)
            set StatusT = option{Status}
            set TimerT = option{Timer}
            set PartAT = option{PartA}
            set PartBT = option{PartB}
            set ScoreT = option{ScoreText}
            set HintT = option{Hint}
            set StartB = option{Start}
            set CancelB = option{Cancel}
            Box := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Timer}, stack_box_slot{Widget := Status}, stack_box_slot{Widget := PartA}, stack_box_slot{Widget := PartB}, stack_box_slot{Widget := ScoreText}, stack_box_slot{Widget := Hint}, stack_box_slot{Widget := Start}, stack_box_slot{Widget := Cancel}}}
            PUI.AddWidget(canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.4}, Maximum := vector2{X := 0.5, Y := 0.4}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Box}}})

            spawn{Ticker()}
            spawn{ScoreListener()}
            branch:
                BlinkHint()

            sync:
                LoadPart(PartA, "A", 1.0)
                LoadPart(PartB, "B", 2.0)
            Status.SetText(Msg("準備完了 / Ready"))
            Start.SetVisibility(widget_visibility.Visible)

            loop:
                Start.OnClick().Await()
                Start.SetVisibility(widget_visibility.Collapsed)
                Cancel.SetVisibility(widget_visibility.Visible)
                set Counted = false
                race:
                    Countdown()
                    Cancel.OnClick().Await()
                Cancel.SetVisibility(widget_visibility.Collapsed)
                if (Counted?):
                    Status.SetText(Msg("GO! ゲーム開始 / Game on!"))
                    set Score = 0
                    ScoreText.SetText(Msg("スコア Score: 0"))
                    PlayRound()
                    Status.SetText(Msg("終了 / Finished! 合計 Total: {Score}"))
                else:
                    Status.SetText(Msg("キャンセル / Cancelled"))
                Start.SetVisibility(widget_visibility.Visible)

    LoadPart(T : text_block, Name : string, Seconds : float)<suspends> : void =
        Sleep(Seconds)
        T.SetText(Msg("{Name}: 完了 loaded"))

    Countdown()<suspends> : void =
        if (S := StatusT?):
            S.SetText(Msg("開始まで 3 / Starting in 3"))
            Sleep(1.0)
            S.SetText(Msg("開始まで 2 / Starting in 2"))
            Sleep(1.0)
            S.SetText(Msg("開始まで 1 / Starting in 1"))
            Sleep(1.0)
        set Counted = true

    PlayRound()<suspends> : void =
        for (I := 1..3):
            Sleep(1.0)
            ScoreEvent.Signal(10)
        Sleep(0.1)

    ScoreListener()<suspends> : void =
        loop:
            Gained := ScoreEvent.Await()
            set Score += Gained
            if (T := ScoreT?):
                T.SetText(Msg("スコア Score: {Score}"))

    Ticker()<suspends> : void =
        loop:
            Sleep(1.0)
            set Elapsed += 1
            if (T := TimerT?):
                T.SetText(Msg("経過 Time: {Elapsed} s"))

    BlinkHint()<suspends> : void =
        loop:
            if (H := HintT?):
                H.SetVisibility(widget_visibility.Collapsed)
            Sleep(1.5)
            if (H := HintT?):
                H.SetVisibility(widget_visibility.Visible)
            Sleep(1.5)
