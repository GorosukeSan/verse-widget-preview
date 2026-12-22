using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

shop_device := class(creative_device):

    var Coins : int = 100
    var CoinLabel : ?text_block = false
    var NoticeLabel : ?text_block = false

    OnBegin<override>()<suspends> : void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                Heading := text_block{DefaultText := TextMessage("ショップ"), DefaultTextSize := 36.0}
                Coin := text_block{DefaultText := TextMessage("コイン: 100"), DefaultTextSize := 24.0, DefaultTextColor := NamedColors.Yellow}
                set CoinLabel = option{Coin}
                Notice := text_block{DefaultText := TextMessage(""), DefaultTextSize := 22.0, DefaultTextColor := NamedColors.Red}
                set NoticeLabel = option{Notice}

                ItemName1 := text_block{DefaultText := TextMessage("ポーション"), DefaultTextSize := 22.0}
                ItemName2 := text_block{DefaultText := TextMessage("シールド"), DefaultTextSize := 22.0}
                ItemName3 := text_block{DefaultText := TextMessage("ブーツ"), DefaultTextSize := 22.0}

                BtnLabel1 := text_block{DefaultText := TextMessage("20 購入"), DefaultTextSize := 20.0}
                BtnLabel2 := text_block{DefaultText := TextMessage("35 購入"), DefaultTextSize := 20.0}
                BtnLabel3 := text_block{DefaultText := TextMessage("50 購入"), DefaultTextSize := 20.0}
                BuyBtn1 := button{Slot := button_slot{Widget := BtnLabel1}}
                BuyBtn2 := button{Slot := button_slot{Widget := BtnLabel2}}
                BuyBtn3 := button{Slot := button_slot{Widget := BtnLabel3}}
                BuyBtn1.OnClick().Subscribe(OnBuy1)
                BuyBtn2.OnClick().Subscribe(OnBuy2)
                BuyBtn3.OnClick().Subscribe(OnBuy3)

                Canvas := canvas{}
                Canvas.AddWidget(MakeCanvasSlot(Heading, vector2{X := 80.0, Y := 30.0}))
                Canvas.AddWidget(MakeCanvasSlot(Coin, vector2{X := 80.0, Y := 90.0}))
                Canvas.AddWidget(MakeCanvasSlot(ItemName1, vector2{X := 80.0, Y := 160.0}))
                Canvas.AddWidget(MakeCanvasSlot(ItemName2, vector2{X := 80.0, Y := 220.0}))
                Canvas.AddWidget(MakeCanvasSlot(ItemName3, vector2{X := 80.0, Y := 280.0}))
                Canvas.AddWidget(MakeCanvasSlot(BuyBtn1, vector2{X := 400.0, Y := 150.0}, ?Size := vector2{X := 160.0, Y := 44.0}))
                Canvas.AddWidget(MakeCanvasSlot(BuyBtn2, vector2{X := 400.0, Y := 210.0}, ?Size := vector2{X := 160.0, Y := 44.0}))
                Canvas.AddWidget(MakeCanvasSlot(BuyBtn3, vector2{X := 400.0, Y := 270.0}, ?Size := vector2{X := 160.0, Y := 44.0}))
                Canvas.AddWidget(MakeCanvasSlot(Notice, vector2{X := 80.0, Y := 360.0}))
                PlayerUI.AddWidget(Canvas)

    Buy(Price:int):void =
        if (Coins >= Price):
            set Coins = Coins - Price
            if (Label := CoinLabel?):
                Label.SetText(TextMessage("コイン: {Coins}"))
            if (Note := NoticeLabel?):
                Note.SetText(TextMessage(""))
        else:
            if (Note := NoticeLabel?):
                Note.SetText(TextMessage("コインが足りません"))
            spawn{HideNoticeLater()}

    HideNoticeLater()<suspends>:void =
        Sleep(3.0)
        if (Note := NoticeLabel?):
            Note.SetText(TextMessage(""))

    OnBuy1(Msg:widget_message):void =
        Buy(20)

    OnBuy2(Msg:widget_message):void =
        Buy(35)

    OnBuy3(Msg:widget_message):void =
        Buy(50)
