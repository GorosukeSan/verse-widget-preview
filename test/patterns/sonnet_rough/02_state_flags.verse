using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

flags_menu_device := class(creative_device):

    var Screen : int = 0
    var SoundOn : logic = true
    var HardMode : logic = false
    var ShowHint : logic = true
    var Started : logic = false
    var Visited : logic = false
    var CameFromGame : logic = false
    var Dirty : logic = false

    var TitleBox : ?stack_box = false
    var SettingsBox : ?stack_box = false
    var CreditsBox : ?stack_box = false
    var PlayBox : ?stack_box = false
    var HintLabel : ?text_block = false
    var NewLabel : ?text_block = false
    var SoundBtn : ?button_regular = false
    var HardBtn : ?button_regular = false
    var HintBtn : ?button_regular = false
    var PlayLabel : ?text_block = false

    M<localizes>(S : string) : message = "{S}"

    OnBegin<override>()<suspends> : void =
        for (P : GetPlayspace().GetPlayers()):
            if (PUI := GetPlayerUI[P]):
                Hint := text_block{DefaultText := M("ヒント: 設定で難易度を変えられます / Hint: change difficulty in Settings"), DefaultTextColor := Yellow}
                NewL := text_block{DefaultText := M("はじめての方へ / New here? Welcome!"), DefaultTextColor := Aqua}
                set HintLabel = option{Hint}
                set NewLabel = option{NewL}

                StartB := button_loud{DefaultText := M("スタート Start")}
                SetB := button_regular{DefaultText := M("設定 Settings")}
                CredB := button_quiet{DefaultText := M("クレジット Credits")}
                StartB.OnClick().Subscribe(OnStart)
                SetB.OnClick().Subscribe(OnSettings)
                CredB.OnClick().Subscribe(OnCredits)
                Title := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := text_block{DefaultText := M("星のパズル / STAR PUZZLE"), DefaultTextColor := White}}, stack_box_slot{Widget := StartB}, stack_box_slot{Widget := SetB}, stack_box_slot{Widget := CredB}}}
                set TitleBox = option{Title}

                SndB := button_regular{DefaultText := M("サウンド: オン Sound: ON")}
                HrdB := button_regular{DefaultText := M("難易度: ふつう Normal")}
                HntB := button_regular{DefaultText := M("ヒント: オン Hint: ON")}
                BackB := button_quiet{DefaultText := M("戻る Back")}
                SndB.OnClick().Subscribe(OnSound)
                HrdB.OnClick().Subscribe(OnHard)
                HntB.OnClick().Subscribe(OnHint)
                BackB.OnClick().Subscribe(OnBack)
                set SoundBtn = option{SndB}
                set HardBtn = option{HrdB}
                set HintBtn = option{HntB}
                Sett := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := text_block{DefaultText := M("設定 / SETTINGS"), DefaultTextColor := White}}, stack_box_slot{Widget := SndB}, stack_box_slot{Widget := HrdB}, stack_box_slot{Widget := HntB}, stack_box_slot{Widget := BackB}}}
                set SettingsBox = option{Sett}

                BackC := button_quiet{DefaultText := M("戻る Back")}
                BackC.OnClick().Subscribe(OnBack)
                Cred := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := text_block{DefaultText := M("制作 / Credits"), DefaultTextColor := White}}, stack_box_slot{Widget := text_block{DefaultText := M("プログラム: ゴロー / Code: Goro"), DefaultTextColor := White}}, stack_box_slot{Widget := BackC}}}
                set CreditsBox = option{Cred}

                PlayL := text_block{DefaultText := M("プレイ中 / Playing: ふつう Normal"), DefaultTextColor := Green}
                set PlayLabel = option{PlayL}
                MenuB := button_regular{DefaultText := M("メニューへ Menu")}
                MenuB.OnClick().Subscribe(OnMenu)
                Play := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := PlayL}, stack_box_slot{Widget := MenuB}}}
                set PlayBox = option{Play}

                Cv := canvas{Slots := array{
                    canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.4}, Maximum := vector2{X := 0.5, Y := 0.4}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Title},
                    canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.4}, Maximum := vector2{X := 0.5, Y := 0.4}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Sett},
                    canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.4}, Maximum := vector2{X := 0.5, Y := 0.4}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Cred},
                    canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.4}, Maximum := vector2{X := 0.5, Y := 0.4}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Play},
                    canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.85}, Maximum := vector2{X := 0.5, Y := 0.85}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Hint},
                    canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.15}, Maximum := vector2{X := 0.5, Y := 0.15}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := NewL}}}
                PUI.AddWidget(Cv)
                UpdateAll()

    OnStart(Msg : widget_message) : void =
        set Started = true
        set Screen = 3
        set CameFromGame = true
        UpdateAll()

    OnSettings(Msg : widget_message) : void =
        set Visited = true
        set Screen = 1
        UpdateAll()

    OnCredits(Msg : widget_message) : void =
        set Screen = 2
        UpdateAll()

    OnBack(Msg : widget_message) : void =
        if (Screen = 1, Started?):
            set Screen = 3
        else if (Screen = 1, not Started?):
            set Screen = 0
        else:
            set Screen = 0
        UpdateAll()

    OnMenu(Msg : widget_message) : void =
        set Screen = 0
        UpdateAll()

    OnSound(Msg : widget_message) : void =
        if (SoundOn?):
            set SoundOn = false
        else:
            set SoundOn = true
        set Dirty = true
        UpdateAll()

    OnHard(Msg : widget_message) : void =
        if (HardMode?):
            set HardMode = false
        else:
            set HardMode = true
        set Dirty = true
        UpdateAll()

    OnHint(Msg : widget_message) : void =
        if (ShowHint?):
            set ShowHint = false
        else:
            set ShowHint = true
        set Dirty = true
        UpdateAll()

    Vis(On : logic) : widget_visibility =
        if (On?):
            widget_visibility.Visible
        else:
            widget_visibility.Collapsed

    UpdateAll() : void =
        if (T := TitleBox?):
            T.SetVisibility(Vis(if (Screen = 0) then true else false))
        if (S := SettingsBox?):
            S.SetVisibility(Vis(if (Screen = 1) then true else false))
        if (C := CreditsBox?):
            C.SetVisibility(Vis(if (Screen = 2) then true else false))
        if (P := PlayBox?):
            P.SetVisibility(Vis(if (Screen = 3, Started?) then true else false))
        if (H := HintLabel?):
            if (ShowHint?, Screen = 0, not Started?):
                H.SetVisibility(widget_visibility.Visible)
            else if (ShowHint?, Screen = 1, not HardMode?):
                H.SetVisibility(widget_visibility.Visible)
            else if (ShowHint?, Screen = 3, not HardMode?, CameFromGame?):
                H.SetVisibility(widget_visibility.Visible)
            else:
                H.SetVisibility(widget_visibility.Collapsed)
        if (N := NewLabel?):
            if (Screen = 0, not Visited?, not Started?):
                N.SetVisibility(widget_visibility.Visible)
            else:
                N.SetVisibility(widget_visibility.Collapsed)
        if (B := SoundBtn?):
            if (SoundOn?):
                B.SetText(M("サウンド: オン Sound: ON"))
            else:
                B.SetText(M("サウンド: オフ Sound: OFF"))
        if (B := HardBtn?):
            if (HardMode?):
                B.SetText(M("難易度: むずかしい Hard"))
            else:
                B.SetText(M("難易度: ふつう Normal"))
        if (B := HintBtn?):
            if (ShowHint?):
                B.SetText(M("ヒント: オン Hint: ON"))
            else:
                B.SetText(M("ヒント: オフ Hint: OFF"))
        if (L := PlayLabel?):
            if (HardMode?):
                L.SetText(M("プレイ中 / Playing: むずかしい Hard"))
            else:
                L.SetText(M("プレイ中 / Playing: ふつう Normal"))
