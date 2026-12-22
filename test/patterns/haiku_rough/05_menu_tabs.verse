using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

menu_tabs_device := class(creative_device):

    var PanelHome : ?stack_box = false
    var PanelStatus : ?stack_box = false
    var PanelSettings : ?stack_box = false

    OnBegin<override>()<suspends> : void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                TabHomeText := text_block{DefaultText := TextMessage("ホーム"), DefaultTextSize := 22.0}
                TabStatusText := text_block{DefaultText := TextMessage("ステータス"), DefaultTextSize := 22.0}
                TabSettingsText := text_block{DefaultText := TextMessage("設定"), DefaultTextSize := 22.0}
                TabHomeBtn := button{Slot := button_slot{Widget := TabHomeText}}
                TabStatusBtn := button{Slot := button_slot{Widget := TabStatusText}}
                TabSettingsBtn := button{Slot := button_slot{Widget := TabSettingsText}}
                TabHomeBtn.OnClick().Subscribe(OnHomeTab)
                TabStatusBtn.OnClick().Subscribe(OnStatusTab)
                TabSettingsBtn.OnClick().Subscribe(OnSettingsTab)

                HomeBox := stack_box{Orientation := orientation.Vertical}
                HomeBox.AddWidget(stack_box_slot{Widget := text_block{DefaultText := TextMessage("ようこそ、冒険者さん"), DefaultTextSize := 30.0}})
                set PanelHome = option{HomeBox}

                StatusBox := stack_box{Orientation := orientation.Vertical}
                StatusBox.AddWidget(stack_box_slot{Widget := text_block{DefaultText := TextMessage("レベル: 3"), DefaultTextSize := 30.0}})
                StatusBox.AddWidget(stack_box_slot{Widget := text_block{DefaultText := TextMessage("攻撃力: 12"), DefaultTextSize := 30.0}})
                StatusBox.SetVisibility(widget_visibility.Collapsed)
                set PanelStatus = option{StatusBox}

                SettingsBox := stack_box{Orientation := orientation.Vertical}
                SettingsBox.AddWidget(stack_box_slot{Widget := text_block{DefaultText := TextMessage("音量: 80"), DefaultTextSize := 30.0}})
                SettingsBox.AddWidget(stack_box_slot{Widget := text_block{DefaultText := TextMessage("言語: 日本語"), DefaultTextSize := 30.0}})
                SettingsBox.SetVisibility(widget_visibility.Collapsed)
                set PanelSettings = option{SettingsBox}

                Canvas := canvas{}
                Canvas.AddWidget(MakeCanvasSlot(TabHomeBtn, vector2{X := 40.0, Y := 40.0}, ?Size := vector2{X := 180.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(TabStatusBtn, vector2{X := 240.0, Y := 40.0}, ?Size := vector2{X := 180.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(TabSettingsBtn, vector2{X := 440.0, Y := 40.0}, ?Size := vector2{X := 180.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(HomeBox, vector2{X := 40.0, Y := 140.0}))
                Canvas.AddWidget(MakeCanvasSlot(StatusBox, vector2{X := 40.0, Y := 140.0}))
                Canvas.AddWidget(MakeCanvasSlot(SettingsBox, vector2{X := 40.0, Y := 140.0}))
                PlayerUI.AddWidget(Canvas)

    OnHomeTab(Msg:widget_message):void =
        if (P := PanelHome?):
            P.SetVisibility(widget_visibility.Visible)
        if (P := PanelStatus?):
            P.SetVisibility(widget_visibility.Collapsed)
        if (P := PanelSettings?):
            P.SetVisibility(widget_visibility.Collapsed)

    OnStatusTab(Msg:widget_message):void =
        if (P := PanelHome?):
            P.SetVisibility(widget_visibility.Collapsed)
        if (P := PanelStatus?):
            P.SetVisibility(widget_visibility.Visible)
        if (P := PanelSettings?):
            P.SetVisibility(widget_visibility.Collapsed)

    OnSettingsTab(Msg:widget_message):void =
        if (P := PanelHome?):
            P.SetVisibility(widget_visibility.Collapsed)
        if (P := PanelStatus?):
            P.SetVisibility(widget_visibility.Collapsed)
        if (P := PanelSettings?):
            P.SetVisibility(widget_visibility.Visible)
