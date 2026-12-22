using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

SettingsTitle<localizes> : message = "設定 Settings"
SettingsMusic<localizes>(Percent:int) : message = "音楽 Music: {Percent}%"
SettingsSfx<localizes>(Percent:int) : message = "効果音 SFX: {Percent}%"
SettingsSens<localizes>(Percent:int) : message = "感度 Sensitivity: {Percent}%"
SettingsSubtitlesOn<localizes> : message = "字幕 Subtitles: ON"
SettingsSubtitlesOff<localizes> : message = "字幕 Subtitles: OFF"
SettingsRumbleOn<localizes> : message = "振動 Vibration: ON"
SettingsRumbleOff<localizes> : message = "振動 Vibration: OFF"
SettingsQuietPreset<localizes> : message = "静かなプリセット"
SettingsResetLabel<localizes> : message = "初期値に戻す"
SettingsSummary<localizes>(Music:int, Sfx:int) : message = "合計音量の目安 {Music}% / {Sfx}%"
SettingsApplied<localizes> : message = "変更は自動で保存されます"

settings_state := class:
    Player : player
    Root : canvas
    MusicSlider : slider_regular
    SfxSlider : slider_regular
    SensSlider : slider_regular
    MusicLabel : text_block
    SfxLabel : text_block
    SensLabel : text_block
    SubtitleButton : button_regular
    RumbleButton : button_regular
    Note : text_block
    var Music : float = 0.8
    var Sfx : float = 0.7
    var Sens : float = 0.5
    var Subtitles : logic = true
    var Rumble : logic = false

settings_device := class(creative_device):

    var AllSettings : [player]settings_state = map{}

    OnBegin<override>()<suspends> : void =
        for (P : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[P]):
                State := Build(P)
                if:
                    set AllSettings[P] = State
                PlayerUI.AddWidget(State.Root, player_ui_slot{InputMode := ui_input_mode.All})

    ToPercent(Value : float) : int =
        return Round[Value * 100.0] or 0

    MakeSlider(Initial : float) : slider_regular =
        return slider_regular{DefaultValue := Initial, DefaultMinValue := 0.0, DefaultMaxValue := 1.0, DefaultStepSize := 0.05}

    Build(P : player) : settings_state =
        MusicS := MakeSlider(0.8)
        SfxS := MakeSlider(0.7)
        SensS := MakeSlider(0.5)
        MusicL := text_block{DefaultText := SettingsMusic(80), DefaultTextColor := White, DefaultTextSize := 24.0}
        SfxL := text_block{DefaultText := SettingsSfx(70), DefaultTextColor := White, DefaultTextSize := 24.0}
        SensL := text_block{DefaultText := SettingsSens(50), DefaultTextColor := White, DefaultTextSize := 24.0}
        SubBtn := button_regular{DefaultText := SettingsSubtitlesOn}
        RumbleBtn := button_regular{DefaultText := SettingsRumbleOff}
        QuietBtn := button_quiet{DefaultText := SettingsQuietPreset}
        ResetBtn := button_quiet{DefaultText := SettingsResetLabel}
        NoteText := text_block{DefaultText := SettingsSummary(80, 70), DefaultTextColor := LightGray, DefaultTextSize := 20.0}

        State := settings_state{Player := P, Root := canvas{}, MusicSlider := MusicS, SfxSlider := SfxS, SensSlider := SensS, MusicLabel := MusicL, SfxLabel := SfxL, SensLabel := SensL, SubtitleButton := SubBtn, RumbleButton := RumbleBtn, Note := NoteText}

        MusicS.OnValueChanged().Subscribe(OnMusicChanged)
        SfxS.OnValueChanged().Subscribe(OnSfxChanged)
        SensS.OnValueChanged().Subscribe(OnSensChanged)
        SubBtn.OnClick().Subscribe(OnSubtitleClicked)
        RumbleBtn.OnClick().Subscribe(OnRumbleClicked)
        QuietBtn.OnClick().Subscribe(OnQuietClicked)
        ResetBtn.OnClick().Subscribe(OnResetClicked)

        Column := stack_box{Orientation := orientation.Vertical}
        Column.AddWidget(stack_box_slot{Widget := text_block{DefaultText := SettingsTitle, DefaultTextColor := White, DefaultTextSize := 36.0}, Padding := margin{Bottom := 14.0}})
        Column.AddWidget(stack_box_slot{Widget := MusicL})
        Column.AddWidget(stack_box_slot{Widget := MusicS, Padding := margin{Bottom := 10.0}})
        Column.AddWidget(stack_box_slot{Widget := SfxL})
        Column.AddWidget(stack_box_slot{Widget := SfxS, Padding := margin{Bottom := 10.0}})
        Column.AddWidget(stack_box_slot{Widget := SensL})
        Column.AddWidget(stack_box_slot{Widget := SensS, Padding := margin{Bottom := 14.0}})
        Toggles := stack_box{Orientation := orientation.Horizontal}
        Toggles.AddWidget(stack_box_slot{Widget := SubBtn, Padding := margin{Right := 10.0}})
        Toggles.AddWidget(stack_box_slot{Widget := RumbleBtn})
        Column.AddWidget(stack_box_slot{Widget := Toggles, Padding := margin{Bottom := 14.0}})
        Presets := stack_box{Orientation := orientation.Horizontal}
        Presets.AddWidget(stack_box_slot{Widget := QuietBtn, Padding := margin{Right := 10.0}})
        Presets.AddWidget(stack_box_slot{Widget := ResetBtn})
        Column.AddWidget(stack_box_slot{Widget := Presets, Padding := margin{Bottom := 14.0}})
        Column.AddWidget(stack_box_slot{Widget := NoteText})
        Column.AddWidget(stack_box_slot{Widget := text_block{DefaultText := SettingsApplied, DefaultTextColor := Gray, DefaultTextSize := 18.0}, Padding := margin{Top := 6.0}})

        Back := overlay{}
        Back.AddWidget(overlay_slot{Widget := color_block{DefaultColor := Black, DefaultOpacity := 0.8, DefaultDesiredSize := vector2{X := 560.0, Y := 700.0}}})
        Back.AddWidget(overlay_slot{Widget := Column, Padding := margin{Left := 30.0, Top := 22.0, Right := 30.0, Bottom := 22.0}})
        State.Root.AddWidget(MakeCanvasSlot(Back, vector2{X := 680.0, Y := 160.0}))
        return State

    UpdateLabels(State : settings_state) : void =
        State.MusicLabel.SetText(SettingsMusic(ToPercent(State.Music)))
        State.SfxLabel.SetText(SettingsSfx(ToPercent(State.Sfx)))
        State.SensLabel.SetText(SettingsSens(ToPercent(State.Sens)))
        State.Note.SetText(SettingsSummary(ToPercent(State.Music), ToPercent(State.Sfx)))

    OnMusicChanged(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            set State.Music = State.MusicSlider.GetValue()
            UpdateLabels(State)

    OnSfxChanged(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            set State.Sfx = State.SfxSlider.GetValue()
            UpdateLabels(State)

    OnSensChanged(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            set State.Sens = State.SensSlider.GetValue()
            UpdateLabels(State)

    OnSubtitleClicked(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            if (State.Subtitles?):
                set State.Subtitles = false
                State.SubtitleButton.SetText(SettingsSubtitlesOff)
            else:
                set State.Subtitles = true
                State.SubtitleButton.SetText(SettingsSubtitlesOn)

    OnRumbleClicked(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            if (State.Rumble?):
                set State.Rumble = false
                State.RumbleButton.SetText(SettingsRumbleOff)
            else:
                set State.Rumble = true
                State.RumbleButton.SetText(SettingsRumbleOn)

    ApplyValues(State : settings_state, Music : float, Sfx : float, Sens : float) : void =
        set State.Music = Music
        set State.Sfx = Sfx
        set State.Sens = Sens
        State.MusicSlider.SetValue(Music)
        State.SfxSlider.SetValue(Sfx)
        State.SensSlider.SetValue(Sens)
        UpdateLabels(State)

    OnQuietClicked(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            ApplyValues(State, 0.2, 0.3, State.Sens)

    OnResetClicked(Msg : widget_message) : void =
        if (State := AllSettings[Msg.Player]):
            ApplyValues(State, 0.8, 0.7, 0.5)
            set State.Subtitles = true
            set State.Rumble = false
            State.SubtitleButton.SetText(SettingsSubtitlesOn)
            State.RumbleButton.SetText(SettingsRumbleOff)
