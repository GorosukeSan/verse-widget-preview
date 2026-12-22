using { /Fortnite.com/Devices }
using { /Fortnite.com/Game }
using { /Fortnite.com/Playspaces }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

QuestHeader<localizes> : message = "クエスト Quest Log"
QuestGoalText<localizes>(Goal:int) : message = "コインを {Goal} 枚あつめよう"
QuestProgressText<localizes>(Have:int, Goal:int) : message = "進行度 {Have} / {Goal}"
QuestCollectLabel<localizes> : message = "コインを拾う +1"
QuestClaimLabel<localizes> : message = "報酬を受け取る"
QuestDoneText<localizes> : message = "クリア! Quest complete"
QuestRewardText<localizes> : message = "報酬を受け取りました (Reward claimed)"
QuestHintText<localizes> : message = "ボタンを押して進めてみよう"

quest_panel := class:
    Player : player
    Root : canvas
    Progress : text_block
    Message : text_block
    CollectButton : button_regular
    ClaimButton : button_loud
    var Have : int = 0
    var Claimed : logic = false

# 全員に同じクエストUIを出すコンポーネント
quest_tracker_component := class<final_super>(component):

    @editable
    Goal : int = 3

    var Panels : [player]quest_panel = map{}

    OnBeginSimulation<override>() : void =
        (super:)OnBeginSimulation()
        Print("quest_tracker_component: begin")

    OnSimulate<override>()<suspends> : void =
        if (Playspace := Entity.GetPlayspaceForEntity[]):
            Playspace.PlayerAddedEvent().Subscribe(OnPlayerJoined)
            for (P : Playspace.GetPlayers()):
                ShowFor(P)
        # 以後はイベント待ちなので何もしない
        Sleep(Inf)

    OnPlayerJoined(P : player) : void =
        ShowFor(P)

    ShowFor(P : player) : void =
        if (not Panels[P], PlayerUI := GetPlayerUI[P]):
            Panel := BuildPanel(P)
            if:
                set Panels[P] = Panel
            PlayerUI.AddWidget(Panel.Root, player_ui_slot{InputMode := ui_input_mode.All})

    BuildPanel(P : player) : quest_panel =
        Title := text_block{DefaultText := QuestHeader, DefaultTextColor := Yellow, DefaultTextSize := 30.0}
        Goal1 := text_block{DefaultText := QuestGoalText(Goal), DefaultTextColor := White, DefaultTextSize := 24.0}
        Progress := text_block{DefaultText := QuestProgressText(0, Goal), DefaultTextColor := White, DefaultTextSize := 24.0}
        Msg := text_block{DefaultText := QuestHintText, DefaultTextColor := LightGray, DefaultTextSize := 20.0}
        Collect := button_regular{DefaultText := QuestCollectLabel}
        Claim := button_loud{DefaultText := QuestClaimLabel}
        Claim.SetVisibility(widget_visibility.Collapsed)
        Collect.OnClick().Subscribe(OnCollect)
        Claim.OnClick().Subscribe(OnClaim)

        Result := quest_panel{Player := P, Root := canvas{}, Progress := Progress, Message := Msg, CollectButton := Collect, ClaimButton := Claim}

        Column := stack_box{Orientation := orientation.Vertical}
        Column.AddWidget(stack_box_slot{Widget := Title, Padding := margin{Bottom := 8.0}})
        Column.AddWidget(stack_box_slot{Widget := Goal1})
        Column.AddWidget(stack_box_slot{Widget := Progress, Padding := margin{Top := 4.0, Bottom := 10.0}})
        Column.AddWidget(stack_box_slot{Widget := Collect})
        Column.AddWidget(stack_box_slot{Widget := Claim, Padding := margin{Top := 6.0}})
        Column.AddWidget(stack_box_slot{Widget := Msg, Padding := margin{Top := 10.0}})

        Back := overlay{}
        Back.AddWidget(overlay_slot{Widget := color_block{DefaultColor := Navy, DefaultOpacity := 0.8, DefaultDesiredSize := vector2{X := 420.0, Y := 330.0}}})
        Back.AddWidget(overlay_slot{Widget := Column, Padding := margin{Left := 20.0, Top := 16.0, Right := 20.0, Bottom := 16.0}})
        Result.Root.AddWidget(MakeCanvasSlot(Back, vector2{X := 60.0, Y := 300.0}))
        return Result

    OnCollect(Msg : widget_message) : void =
        if (Panel := Panels[Msg.Player], Panel.Have < Goal):
            set Panel.Have += 1
            Panel.Progress.SetText(QuestProgressText(Panel.Have, Goal))
            if (Panel.Have >= Goal):
                Panel.Message.SetText(QuestDoneText)
                Panel.CollectButton.SetVisibility(widget_visibility.Collapsed)
                Panel.ClaimButton.SetVisibility(widget_visibility.Visible)

    OnClaim(Msg : widget_message) : void =
        if (Panel := Panels[Msg.Player], not Panel.Claimed?):
            set Panel.Claimed = true
            Panel.Message.SetText(QuestRewardText)
            Panel.ClaimButton.SetEnabled(false)

quest_component_device := class(creative_device):

    OnBegin<override>()<suspends> : void =
        QuestEntity := entity{}
        QuestEntity.AddComponents(array{quest_tracker_component{Entity := QuestEntity}})
        if (SimEntity := GetSimulationEntity[]):
            SimEntity.AddEntities(array{QuestEntity})
        else:
            Print("quest_component_device: no simulation entity")
