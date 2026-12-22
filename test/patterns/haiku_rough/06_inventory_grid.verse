using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

inventory_grid_device := class(creative_device):

    var Contents : []string = array{"剣", "盾", "薬", "地図", "矢", "鍵", "木の枝", "石"}
    var SlotLabels : []text_block = array{}
    var SelectedSlot : int = -1
    var SelectedLabel : ?text_block = false

    OnBegin<override>()<suspends> : void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                Canvas := canvas{}
                Title := text_block{DefaultText := TextMessage("インベントリ"), DefaultTextSize := 34.0}
                Canvas.AddWidget(MakeCanvasSlot(Title, vector2{X := 60.0, Y := 40.0}))

                Lbl0 := text_block{DefaultText := TextMessage("剣"), DefaultTextSize := 24.0}
                Btn0 := button{Slot := button_slot{Widget := Lbl0}}
                Btn0.OnClick().Subscribe(OnSlot0)
                set SlotLabels = SlotLabels + array{Lbl0}
                Canvas.AddWidget(MakeCanvasSlot(Btn0, vector2{X := 60.0, Y := 140.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl1 := text_block{DefaultText := TextMessage("盾"), DefaultTextSize := 24.0}
                Btn1 := button{Slot := button_slot{Widget := Lbl1}}
                Btn1.OnClick().Subscribe(OnSlot1)
                set SlotLabels = SlotLabels + array{Lbl1}
                Canvas.AddWidget(MakeCanvasSlot(Btn1, vector2{X := 210.0, Y := 140.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl2 := text_block{DefaultText := TextMessage("薬"), DefaultTextSize := 24.0}
                Btn2 := button{Slot := button_slot{Widget := Lbl2}}
                Btn2.OnClick().Subscribe(OnSlot2)
                set SlotLabels = SlotLabels + array{Lbl2}
                Canvas.AddWidget(MakeCanvasSlot(Btn2, vector2{X := 360.0, Y := 140.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl3 := text_block{DefaultText := TextMessage("地図"), DefaultTextSize := 24.0}
                Btn3 := button{Slot := button_slot{Widget := Lbl3}}
                Btn3.OnClick().Subscribe(OnSlot3)
                set SlotLabels = SlotLabels + array{Lbl3}
                Canvas.AddWidget(MakeCanvasSlot(Btn3, vector2{X := 510.0, Y := 140.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl4 := text_block{DefaultText := TextMessage("矢"), DefaultTextSize := 24.0}
                Btn4 := button{Slot := button_slot{Widget := Lbl4}}
                Btn4.OnClick().Subscribe(OnSlot4)
                set SlotLabels = SlotLabels + array{Lbl4}
                Canvas.AddWidget(MakeCanvasSlot(Btn4, vector2{X := 60.0, Y := 250.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl5 := text_block{DefaultText := TextMessage("鍵"), DefaultTextSize := 24.0}
                Btn5 := button{Slot := button_slot{Widget := Lbl5}}
                Btn5.OnClick().Subscribe(OnSlot5)
                set SlotLabels = SlotLabels + array{Lbl5}
                Canvas.AddWidget(MakeCanvasSlot(Btn5, vector2{X := 210.0, Y := 250.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl6 := text_block{DefaultText := TextMessage("木の枝"), DefaultTextSize := 24.0}
                Btn6 := button{Slot := button_slot{Widget := Lbl6}}
                Btn6.OnClick().Subscribe(OnSlot6)
                set SlotLabels = SlotLabels + array{Lbl6}
                Canvas.AddWidget(MakeCanvasSlot(Btn6, vector2{X := 360.0, Y := 250.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Lbl7 := text_block{DefaultText := TextMessage("石"), DefaultTextSize := 24.0}
                Btn7 := button{Slot := button_slot{Widget := Lbl7}}
                Btn7.OnClick().Subscribe(OnSlot7)
                set SlotLabels = SlotLabels + array{Lbl7}
                Canvas.AddWidget(MakeCanvasSlot(Btn7, vector2{X := 510.0, Y := 250.0}, ?Size := vector2{X := 130.0, Y := 90.0}))

                Sel := text_block{DefaultText := TextMessage("選択: なし"), DefaultTextSize := 26.0}
                set SelectedLabel = option{Sel}
                Canvas.AddWidget(MakeCanvasSlot(Sel, vector2{X := 60.0, Y := 390.0}))

                DiscardText := text_block{DefaultText := TextMessage("捨てる"), DefaultTextSize := 22.0}
                DiscardBtn := button{Slot := button_slot{Widget := DiscardText}}
                DiscardBtn.OnClick().Subscribe(OnDiscard)
                Canvas.AddWidget(MakeCanvasSlot(DiscardBtn, vector2{X := 360.0, Y := 380.0}, ?Size := vector2{X := 150.0, Y := 50.0}))

                PlayerUI.AddWidget(Canvas)

    PickSlot(Index:int):void =
        set SelectedSlot = Index
        if (Lbl := SelectedLabel?):
            if (Name := Contents[Index]):
                Lbl.SetText(TextMessage("選択: {Name}"))

    ClearContent(Index:int)<transacts><decides>:void =
        set Contents[Index] = "-"

    OnDiscard(Msg:widget_message):void =
        if (SelectedSlot >= 0, ClearContent[SelectedSlot], Target := SlotLabels[SelectedSlot]):
            Target.SetText(TextMessage("-"))
            set SelectedSlot = -1
            if (Lbl := SelectedLabel?):
                Lbl.SetText(TextMessage("選択: なし"))

    OnSlot0(Msg:widget_message):void =
        PickSlot(0)

    OnSlot1(Msg:widget_message):void =
        PickSlot(1)

    OnSlot2(Msg:widget_message):void =
        PickSlot(2)

    OnSlot3(Msg:widget_message):void =
        PickSlot(3)

    OnSlot4(Msg:widget_message):void =
        PickSlot(4)

    OnSlot5(Msg:widget_message):void =
        PickSlot(5)

    OnSlot6(Msg:widget_message):void =
        PickSlot(6)

    OnSlot7(Msg:widget_message):void =
        PickSlot(7)
