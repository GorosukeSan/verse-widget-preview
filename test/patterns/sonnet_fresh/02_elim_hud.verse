using { /Fortnite.com/Devices }
using { /Fortnite.com/Characters }
using { /Fortnite.com/Game }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

HudKillsText<localizes>(Kills:int) : message = "撃破 Kills: {Kills}"
HudDeathsText<localizes>(Deaths:int) : message = "被撃破 Deaths: {Deaths}"
HudTimeText<localizes>(Minutes:int, Seconds:int) : message = "経過時間 {Minutes}:{Seconds}"
HudTimeTextPadded<localizes>(Minutes:int, Seconds:int) : message = "経過時間 {Minutes}:0{Seconds}"
HudBannerElim<localizes> : message = "ELIMINATED! 撃破!"
HudBannerDown<localizes> : message = "やられた… You were eliminated"
HudTip<localizes> : message = "ヒント: 敵を倒してスコアを稼ごう"
HudTipToggleHide<localizes> : message = "ヒントを隠す"
HudTipToggleShow<localizes> : message = "ヒントを表示"
HudEmpty<localizes> : message = ""

player_hud := class:
    Player : player
    Root : canvas
    KillsText : text_block
    DeathsText : text_block
    TimeText : text_block
    BannerText : text_block
    TipText : text_block
    TipButton : button_quiet
    var Kills : int = 0
    var Deaths : int = 0
    var TipsVisible : logic = true
    var BannerSerial : int = 0

elim_hud_device := class(creative_device):

    @editable
    BannerSeconds : float = 3.0

    var Huds : [player]player_hud = map{}

    OnBegin<override>()<suspends> : void =
        Playspace := GetPlayspace()
        Playspace.PlayerAddedEvent().Subscribe(OnPlayerAdded)
        for (P : Playspace.GetPlayers()):
            OnPlayerAdded(P)
        var Elapsed : int = 0
        loop:
            Sleep(1.0)
            set Elapsed += 1
            Mins := Quotient[Elapsed, 60] or 0
            Secs := Mod[Elapsed, 60] or 0
            for (Hud : Huds):
                if (Secs < 10):
                    Hud.TimeText.SetText(HudTimeTextPadded(Mins, Secs))
                else:
                    Hud.TimeText.SetText(HudTimeText(Mins, Secs))

    OnPlayerAdded(P : player) : void =
        if (not Huds[P], PlayerUI := GetPlayerUI[P]):
            Hud := MakeHud(P)
            if:
                set Huds[P] = Hud
            PlayerUI.AddWidget(Hud.Root, player_ui_slot{InputMode := ui_input_mode.All})
            if (Character := P.GetFortCharacter[]):
                Character.EliminatedEvent().Subscribe(OnEliminated)

    MakeHud(P : player) : player_hud =
        Kills := text_block{DefaultText := HudKillsText(0), DefaultTextColor := White, DefaultTextSize := 30.0}
        Deaths := text_block{DefaultText := HudDeathsText(0), DefaultTextColor := LightGray, DefaultTextSize := 24.0}
        Time := text_block{DefaultText := HudTimeTextPadded(0, 0), DefaultTextColor := White, DefaultTextSize := 24.0}
        Banner := text_block{DefaultText := HudEmpty, DefaultTextColor := Orange, DefaultTextSize := 52.0, DefaultJustification := text_justification.Center}
        Tip := text_block{DefaultText := HudTip, DefaultTextColor := LightGray, DefaultTextSize := 20.0}
        TipButton := button_quiet{DefaultText := HudTipToggleHide}
        TipButton.OnClick().Subscribe(OnTipClicked)

        Hud := player_hud{Player := P, Root := canvas{}, KillsText := Kills, DeathsText := Deaths, TimeText := Time, BannerText := Banner, TipText := Tip, TipButton := TipButton}

        Stats := stack_box{Orientation := orientation.Vertical}
        Stats.AddWidget(stack_box_slot{Widget := Kills})
        Stats.AddWidget(stack_box_slot{Widget := Deaths, Padding := margin{Top := 4.0}})
        Stats.AddWidget(stack_box_slot{Widget := Time, Padding := margin{Top := 4.0}})
        Stats.AddWidget(stack_box_slot{Widget := Tip, Padding := margin{Top := 12.0}})
        Stats.AddWidget(stack_box_slot{Widget := TipButton, Padding := margin{Top := 6.0}, HorizontalAlignment := horizontal_alignment.Left})

        Panel := overlay{}
        Panel.AddWidget(overlay_slot{Widget := color_block{DefaultColor := Black, DefaultOpacity := 0.55, DefaultDesiredSize := vector2{X := 380.0, Y := 230.0}}})
        Panel.AddWidget(overlay_slot{Widget := Stats, Padding := margin{Left := 16.0, Top := 12.0, Right := 16.0, Bottom := 12.0}})

        Hud.Root.AddWidget(MakeCanvasSlot(Panel, vector2{X := 1500.0, Y := 40.0}))
        Hud.Root.AddWidget(MakeCanvasSlot(Banner, vector2{X := 560.0, Y := 180.0}, ?Size := vector2{X := 800.0, Y := 80.0}))
        return Hud

    OnTipClicked(Msg : widget_message) : void =
        if (Hud := Huds[Msg.Player]):
            if (Hud.TipsVisible?):
                set Hud.TipsVisible = false
                Hud.TipText.SetVisibility(widget_visibility.Collapsed)
                Hud.TipButton.SetText(HudTipToggleShow)
            else:
                set Hud.TipsVisible = true
                Hud.TipText.SetVisibility(widget_visibility.Visible)
                Hud.TipButton.SetText(HudTipToggleHide)

    OnEliminated(Result : elimination_result) : void =
        if (VictimAgent := Result.EliminatedCharacter.GetAgent[], VictimPlayer := player[VictimAgent], VictimHud := Huds[VictimPlayer]):
            set VictimHud.Deaths += 1
            VictimHud.DeathsText.SetText(HudDeathsText(VictimHud.Deaths))
            ShowBanner(VictimHud, HudBannerDown)
        if (Killer := Result.EliminatingCharacter?, KillerAgent := Killer.GetAgent[], KillerPlayer := player[KillerAgent], KillerHud := Huds[KillerPlayer]):
            set KillerHud.Kills += 1
            KillerHud.KillsText.SetText(HudKillsText(KillerHud.Kills))
            ShowBanner(KillerHud, HudBannerElim)

    ShowBanner(Hud : player_hud, Text : message) : void =
        set Hud.BannerSerial += 1
        Hud.BannerText.SetText(Text)
        spawn{HideBannerLater(Hud, Hud.BannerSerial)}

    HideBannerLater(Hud : player_hud, Serial : int)<suspends> : void =
        Sleep(BannerSeconds)
        if (Hud.BannerSerial = Serial):
            Hud.BannerText.SetText(HudEmpty)
