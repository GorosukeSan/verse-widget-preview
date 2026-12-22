using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Concurrency }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t05_msg<localizes>(S:string):message = "{S}"
t05_head<localizes>:message = "並行処理 / Concurrency"
t05_ready<localizes>:message = "Status: Ready / 準備"
t05_ticks0<localizes>:message = "Ticks: 0"
t05_idle<localizes>:message = "Ticker: idle / 待機"
t05_race0<localizes>:message = "Race: ..."
t05_sync0<localizes>:message = "Sync: ..."
t05_rush0<localizes>:message = "Rush: ..."
t05_late0<localizes>:message = "Late: ..."
t05_hint0<localizes>:message = "Hint: ..."
t05_b_start<localizes>:message = "Start"
t05_b_stop<localizes>:message = "Stop"

t05_view := class:
    var Ticks:int = 0
    StartEvt:event() = event(){}
    StopEvt:event(string) = event(string){}

    StatusText:text_block = text_block{DefaultText := t05_ready, DefaultTextColor := White}
    TicksText:text_block = text_block{DefaultText := t05_ticks0, DefaultTextColor := Yellow}
    TickerText:text_block = text_block{DefaultText := t05_idle, DefaultTextColor := Yellow}
    RaceText:text_block = text_block{DefaultText := t05_race0, DefaultTextColor := LightBlue}
    SyncText:text_block = text_block{DefaultText := t05_sync0, DefaultTextColor := LightBlue}
    RushText:text_block = text_block{DefaultText := t05_rush0, DefaultTextColor := LightBlue}
    LateText:text_block = text_block{DefaultText := t05_late0, DefaultTextColor := LightBlue}
    HintText:text_block = text_block{DefaultText := t05_hint0, DefaultTextColor := Gray}
    BtnStart:button_loud = button_loud{DefaultText := t05_b_start}
    BtnStop:button_regular = button_regular{DefaultText := t05_b_stop}

    OnStart(W:widget_message):void = StartEvt.Signal()
    OnStop(W:widget_message):void = StopEvt.Signal("user")

    Ticker()<suspends>:void =
        defer:
            TickerText.SetText(t05_msg("Ticker: stopped / 停止"))
        TickerText.SetText(t05_msg("Ticker: running / 動作中"))
        loop:
            Sleep(1.0)
            set Ticks += 1
            TicksText.SetText(t05_msg("Ticks: {Ticks}"))
            if (Ticks >= 99):
                break

    ShowHint()<suspends>:void =
        Sleep(4.2)
        HintText.SetText(t05_msg("Hint: Stop で止まる / Stop halts it"))

    Farewell()<suspends>:void =
        Sleep(1.0)
        HintText.SetText(t05_msg("Hint: またね / bye"))

    Workflow()<suspends>:string =
        branch:
            Ticker()
        Winner := race:
            block:
                Sleep(1.5)
                "slow"
            block:
                Sleep(0.5)
                "fast"
        RaceText.SetText(t05_msg("Race: {Winner}"))
        Both := sync:
            block:
                Sleep(1.0)
                4
            block:
                Sleep(2.0)
                6
        SyncText.SetText(t05_msg("Sync: {Both(0)}+{Both(1)}={Both(0) + Both(1)}"))
        First := rush:
            block:
                Sleep(0.5)
                "R1"
            block:
                Sleep(2.0)
                LateText.SetText(t05_msg("Late: R2 / 遅れて完了"))
                "R2"
        RushText.SetText(t05_msg("Rush: {First}"))
        StatusText.SetText(t05_msg("Status: Done / 完了"))
        Sleep(Inf)
        "never"

    Run()<suspends>:void =
        StartEvt.Await()
        StatusText.SetText(t05_msg("Status: Running / 実行中"))
        spawn{ShowHint()}
        Reason := race:
            Workflow()
            StopEvt.Await()
        StatusText.SetText(t05_msg("Status: Stopped: {Reason}"))
        spawn{Farewell()}

    Build():canvas =
        BtnStart.OnClick().Subscribe(OnStart)
        BtnStop.OnClick().Subscribe(OnStop)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.0}, Maximum := vector2{X := 0.5, Y := 0.0}}
                    Alignment := vector2{X := 0.5, Y := 0.0}
                    Offsets := margin{Top := 100.0}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t05_head, DefaultTextColor := Orange}}
                            stack_box_slot{Widget := StatusText}
                            stack_box_slot{Widget := TicksText}
                            stack_box_slot{Widget := TickerText}
                            stack_box_slot{Widget := RaceText}
                            stack_box_slot{Widget := SyncText}
                            stack_box_slot{Widget := RushText}
                            stack_box_slot{Widget := LateText}
                            stack_box_slot{Widget := HintText}
                            stack_box_slot:
                                Padding := margin{Top := 10.0}
                                Widget := stack_box:
                                    Orientation := orientation.Horizontal
                                    Slots := array:
                                        stack_box_slot{Widget := BtnStart}
                                        stack_box_slot{Widget := BtnStop}

t05_device := class(creative_device):
    var Views:[]t05_view = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                View := t05_view{}
                set Views += array{View}
                UI.AddWidget(View.Build())
                spawn{View.Run()}
