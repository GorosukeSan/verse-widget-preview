using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

pyramid_notice_device := class(creative_device):

    var Current : int = 0
    var ReadFlags : []logic = array{false, false, false}
    var Titles : []string = array{"メンテナンスのお知らせ / Maintenance", "新アイテム追加 / New items", "イベント開催 / Event"}
    var Bodies : []string = array{"今夜 2:00 に停止します / Servers stop at 2:00 tonight", "ショップを確認! / Check the shop!", "週末はボーナス2倍 / Double bonus this weekend"}
    var Details : []string = array{"所要時間 約1時間 / About 1 hour", "期間限定 / Limited time", "金曜 18:00 から / From Friday 18:00"}
    var TitleW : ?widget = false
    var BodyW : ?widget = false
    var BadgeW : ?widget = false
    var DetailW : ?widget = false
    var NextW : ?widget = false
    var ReadW : ?widget = false
    var DetailBtnW : ?widget = false

    Msg<localizes>(S : string) : message = "{S}"

    OnBegin<override>()<suspends> : void =
        Players := GetPlayspace().GetPlayers()
        if (P := Players[0]):
            if (PUI := GetPlayerUI[P]):
                Title := text_block{DefaultText := Msg("メンテナンスのお知らせ / Maintenance"), DefaultTextColor := White}
                Body := text_block{DefaultText := Msg("今夜 2:00 に停止します / Servers stop at 2:00 tonight"), DefaultTextColor := Silver}
                Badge := text_block{DefaultText := Msg("未読 NEW"), DefaultTextColor := Red}
                Detail := text_block{DefaultText := Msg("所要時間 約1時間 / About 1 hour"), DefaultTextColor := Aqua}
                Detail.SetVisibility(widget_visibility.Collapsed)
                NextB := button_regular{DefaultText := Msg("次へ Next")}
                ReadB := button_regular{DefaultText := Msg("既読 Mark read")}
                DetB := button_quiet{DefaultText := Msg("詳細 Details")}
                set TitleW = option{Title}
                set BodyW = option{Body}
                set BadgeW = option{Badge}
                set DetailW = option{Detail}
                set NextW = option{NextB}
                set ReadW = option{ReadB}
                set DetailBtnW = option{DetB}
                if (N := NextW?):
                    if (NB := button_regular[N]):
                        NB.OnClick().Subscribe(OnNext)
                if (R := ReadW?):
                    if (RB := button_regular[R]):
                        RB.OnClick().Subscribe(OnRead)
                if (D := DetailBtnW?):
                    if (DB := button_quiet[D]):
                        DB.OnClick().Subscribe(OnDetail)
                Buttons := stack_box{Orientation := orientation.Horizontal, Slots := array{stack_box_slot{Widget := NextB}, stack_box_slot{Widget := ReadB}, stack_box_slot{Widget := DetB}}}
                Box := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Badge}, stack_box_slot{Widget := Title}, stack_box_slot{Widget := Body}, stack_box_slot{Widget := Detail}, stack_box_slot{Widget := Buttons}}}
                PUI.AddWidget(canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}, Offsets := margin{Left := -60.0, Top := 60.0}, Alignment := vector2{X := 1.0, Y := 0.0}, SizeToContent := true, Widget := Box}}})

    OnNext(Click : widget_message) : void =
        if (NextIndex := Mod[Current + 1, 3]):
            set Current = NextIndex
            if (T := TitleW?):
                if (TB := text_block[T]):
                    if (S := Titles[Current]):
                        TB.SetText(Msg(S))
            if (B := BodyW?):
                if (BB := text_block[B]):
                    if (S := Bodies[Current]):
                        BB.SetText(Msg(S))
            if (D := DetailW?):
                if (DB := text_block[D]):
                    if (S := Details[Current]):
                        DB.SetText(Msg(S))
            ApplyBadge()

    OnRead(Click : widget_message) : void =
        if (set ReadFlags[Current] = true):
            ApplyBadge()

    OnDetail(Click : widget_message) : void =
        if (D := DetailW?):
            Now := D.GetVisibility()
            if (Now = widget_visibility.Visible):
                D.SetVisibility(widget_visibility.Collapsed)
            else:
                D.SetVisibility(widget_visibility.Visible)

    ApplyBadge() : void =
        if (B := BadgeW?):
            if (Flag := ReadFlags[Current]):
                if (Flag = true):
                    B.SetVisibility(widget_visibility.Collapsed)
                else:
                    B.SetVisibility(widget_visibility.Visible)
