using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t02_msg<localizes>(S:string):message = "{S}"
t02_title_t<localizes>:message = "ステータス / Stats"
t02_up_t<localizes>:message = "Level Up"
t02_add_t<localizes>:message = "Add Score"
t02_reset_t<localizes>:message = "Reset"

t02_fmt<public> := module:
    numbers<public> := module:
        # Pad with Fill on the left until Width is reached.
        Pad<public>(N:int, ?Width:int = 3, ?Fill:string = "0"):string =
            var S:string = "{N}"
            loop:
                if (S.Length >= Width):
                    break
                set S = "{Fill}{S}"
            S

        Show<public>(N:int):string = "{N}"

        # Two decimals using Floor and Round, no float interpolation.
        Show<public>(F:float):string =
            Whole := Floor[F] or 0
            Part := Round[(F - (Whole * 1.0)) * 100.0] or 0
            "{Whole}.{Pad(Part, ?Width := 2)}"

        Show<public>(B:logic):string =
            if (B?) then "はい / Yes" else "いいえ / No"

        Stats<public>(A:[]int):tuple(int, int, float) =
            var Lo:int = 0
            var Hi:int = 0
            var Sum:int = 0
            for (Index -> V : A):
                if (Index = 0):
                    set Lo = V
                    set Hi = V
                if (V < Lo):
                    set Lo = V
                if (V > Hi):
                    set Hi = V
                set Sum += V
            Avg := if (A.Length > 0) then (Sum * 1.0) / (A.Length * 1.0) else 0.0
            (Lo, Hi, Avg)

(S:string).Wrap(?L:string = "[", ?R:string = "]"):string = "{L}{S}{R}"
(N:int).Doubled():int = N * 2
(N:int).IsEven()<decides><transacts>:void = Mod[N, 2] = 0

t02_card := class:
    var Level:int = 1
    var Scores:[]int = array{4, 9, 2}

    LevelText:text_block = text_block{DefaultTextColor := White}
    DoubleText:text_block = text_block{DefaultTextColor := White}
    EvenText:text_block = text_block{DefaultTextColor := LightBlue}
    AvgText:text_block = text_block{DefaultTextColor := Yellow}
    CountText:text_block = text_block{DefaultTextColor := White}
    RangeText:text_block = text_block{DefaultTextColor := White}
    BtnUp:button_regular = button_regular{DefaultText := t02_up_t}
    BtnAdd:button_regular = button_regular{DefaultText := t02_add_t}
    BtnReset:button_loud = button_loud{DefaultText := t02_reset_t}

    Refresh():void =
        Result := t02_fmt.numbers.Stats(Scores)
        LevelText.SetText(t02_msg("Lv {t02_fmt.numbers.Pad(Level)}".Wrap(?L := "<", ?R := ">")))
        DoubleText.SetText(t02_msg("Double: {Level.Doubled()}"))
        EvenText.SetText(t02_msg("Even: {t02_fmt.numbers.Show(logic{Level.IsEven[]})}"))
        AvgText.SetText(t02_msg("Avg: {t02_fmt.numbers.Show(Result(2))}"))
        CountText.SetText(t02_msg("Count: {t02_fmt.numbers.Show(Scores.Length)}"))
        RangeText.SetText(t02_msg("Range: {Result(0)}..{Result(1)}"))

    OnUp(W:widget_message):void =
        if (Level < 12):
            set Level += 1
        Refresh()

    OnAdd(W:widget_message):void =
        set Scores += array{Level * 4}
        Refresh()

    OnReset(W:widget_message):void =
        set Level = 1
        set Scores = array{4, 9, 2}
        Refresh()

    Build():canvas =
        Refresh()
        BtnUp.OnClick().Subscribe(OnUp)
        BtnAdd.OnClick().Subscribe(OnAdd)
        BtnReset.OnClick().Subscribe(OnReset)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
                    Offsets := margin{Left := 60.0, Top := 80.0}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t02_msg("ステータス / Stats".Wrap()), DefaultTextColor := Orange}}
                            stack_box_slot{Widget := LevelText}
                            stack_box_slot{Widget := DoubleText}
                            stack_box_slot{Widget := EvenText}
                            stack_box_slot{Widget := AvgText}
                            stack_box_slot{Widget := CountText}
                            stack_box_slot{Widget := RangeText}
                            stack_box_slot{Widget := BtnUp, Padding := margin{Top := 10.0}}
                            stack_box_slot{Widget := BtnAdd}
                            stack_box_slot{Widget := BtnReset}

t02_device := class(creative_device):
    var Cards:[]t02_card = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                Card := t02_card{}
                set Cards += array{Card}
                UI.AddWidget(Card.Build())
