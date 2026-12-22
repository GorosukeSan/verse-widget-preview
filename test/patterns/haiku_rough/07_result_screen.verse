using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

result_screen_device := class(creative_device):

    @editable
    ResultTrigger : trigger_device = trigger_device{}

    var OpenUI : ?player_ui = false
    var OpenPanel : ?canvas = false

    OnBegin<override>()<suspends> : void =
        ResultTrigger.TriggeredEvent.Subscribe(OnResultTriggered)

    OnResultTriggered(Agent:?agent):void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                TitleText := text_block{DefaultText := TextMessage("結果発表"), DefaultTextSize := 40.0, DefaultTextColor := NamedColors.Yellow}
                First := text_block{DefaultText := TextMessage("1位: 3000 点"), DefaultTextSize := 28.0}
                Second := text_block{DefaultText := TextMessage("2位: 2100 点"), DefaultTextSize := 28.0}
                Third := text_block{DefaultText := TextMessage("3位: 1500 点"), DefaultTextSize := 28.0}

                AgainText := text_block{DefaultText := TextMessage("もう一回"), DefaultTextSize := 22.0}
                AgainBtn := button{Slot := button_slot{Widget := AgainText}}
                AgainBtn.OnClick().Subscribe(OnAgain)
                CloseText := text_block{DefaultText := TextMessage("閉じる"), DefaultTextSize := 22.0}
                CloseBtn := button{Slot := button_slot{Widget := CloseText}}
                CloseBtn.OnClick().Subscribe(OnClose)

                Column := stack_box{Orientation := orientation.Vertical}
                Column.AddWidget(stack_box_slot{Widget := TitleText})
                Column.AddWidget(stack_box_slot{Widget := First})
                Column.AddWidget(stack_box_slot{Widget := Second})
                Column.AddWidget(stack_box_slot{Widget := Third})

                Row := stack_box{Orientation := orientation.Horizontal}
                Row.AddWidget(stack_box_slot{Widget := AgainBtn})
                Row.AddWidget(stack_box_slot{Widget := CloseBtn})
                Column.AddWidget(stack_box_slot{Widget := Row})

                Panel := canvas{}
                Panel.AddWidget(MakeCanvasSlot(Column, vector2{X := 520.0, Y := 260.0}))
                PlayerUI.AddWidget(Panel)
                set OpenUI = option{PlayerUI}
                set OpenPanel = option{Panel}

    ClosePanel(ToastMessage:string):void =
        if (UI := OpenUI?, Panel := OpenPanel?):
            UI.RemoveWidget(Panel)
            set OpenPanel = false
            Toast := text_block{DefaultText := TextMessage(ToastMessage), DefaultTextSize := 28.0}
            UI.AddWidget(Toast)
            spawn{HideToastLater(UI, Toast)}

    HideToastLater(UI:player_ui, Toast:text_block)<suspends>:void =
        Sleep(3.0)
        UI.RemoveWidget(Toast)

    OnClose(Msg:widget_message):void =
        ClosePanel("おつかれさま!")

    OnAgain(Msg:widget_message):void =
        ClosePanel("準備中...")
