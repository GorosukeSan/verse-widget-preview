using { /Fortnite.com/Devices }
using { /Fortnite.com/Characters }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

ShopTitle<localizes> : message = "ショップ / Item Shop"
ShopGold<localizes>(Coins:int) : message = "所持金: {Coins} G"
ShopItemLine<localizes>(Name:string, Price:int) : message = "{Name}  -  {Price} G"
ShopCloseLabel<localizes> : message = "閉じる"
ShopBuyLabel<localizes>(Price:int) : message = "購入 {Price}G"
ShopStatusReady<localizes> : message = "アイテムを選んでください"
ShopStatusBought<localizes>(Name:string) : message = "{Name} を購入しました!"
ShopStatusNoGold<localizes> : message = "ゴールドが足りません (Not enough gold)"

shop_item := class:
    Name : string
    Price : int

shop_ui_state := class:
    Agent : agent
    Canvas : canvas
    CoinText : text_block
    StatusText : text_block
    var Coins : int = 300

shop_buy_handler := class:
    Shop : shop_device
    Item : shop_item

    OnClick(Msg : widget_message) : void =
        Shop.OnBuyClicked(Msg, Item)

shop_device := class(creative_device):

    @editable
    OpenTrigger : trigger_device = trigger_device{}

    @editable
    ExtraOpenButton : button_device = button_device{}

    @editable
    StartingGold : int = 300

    var OpenShops : [agent]shop_ui_state = map{}

    Items : []shop_item = array{
        shop_item{Name := "ポーション", Price := 50},
        shop_item{Name := "Iron Sword", Price := 120},
        shop_item{Name := "シールド", Price := 90}}

    OnBegin<override>()<suspends> : void =
        OpenTrigger.TriggeredEvent.Subscribe(OnTriggered)
        ExtraOpenButton.InteractedWithEvent.Subscribe(OnButtonPressed)

    OnTriggered(MaybeAgent : ?agent) : void =
        if (TheAgent := MaybeAgent?):
            OpenShop(TheAgent)

    OnButtonPressed(TheAgent : agent) : void =
        OpenShop(TheAgent)

    OpenShop(TheAgent : agent) : void =
        if (not OpenShops[TheAgent]):
            if (PlayerUI := GetPlayerUI[player[TheAgent]]):
                State := BuildShop(TheAgent)
                if:
                    set OpenShops[TheAgent] = State
                PlayerUI.AddWidget(State.Canvas, player_ui_slot{InputMode := ui_input_mode.All})

    BuildShop(TheAgent : agent) : shop_ui_state =
        TitleText := text_block{DefaultText := ShopTitle, DefaultTextColor := White, DefaultTextSize := 36.0}
        CoinLabel := text_block{DefaultText := ShopGold(StartingGold), DefaultTextColor := Yellow, DefaultTextSize := 26.0}
        Status := text_block{DefaultText := ShopStatusReady, DefaultTextColor := LightGray, DefaultTextSize := 22.0}
        State := shop_ui_state{Agent := TheAgent, Canvas := canvas{}, CoinText := CoinLabel, StatusText := Status, Coins := StartingGold}

        ItemList := stack_box{Orientation := orientation.Vertical}
        for (Item : Items):
            ItemList.AddWidget(stack_box_slot{Widget := MakeItemRow(State, Item), Padding := margin{Top := 6.0, Bottom := 6.0}})

        CloseButton := button_regular{DefaultText := ShopCloseLabel}
        CloseButton.OnClick().Subscribe(OnCloseClicked)

        Panel := stack_box{Orientation := orientation.Vertical}
        Panel.AddWidget(stack_box_slot{Widget := TitleText, Padding := margin{Bottom := 10.0}})
        Panel.AddWidget(stack_box_slot{Widget := CoinLabel, Padding := margin{Bottom := 16.0}})
        Panel.AddWidget(stack_box_slot{Widget := ItemList})
        Panel.AddWidget(stack_box_slot{Widget := Status, Padding := margin{Top := 14.0, Bottom := 14.0}})
        Panel.AddWidget(stack_box_slot{Widget := CloseButton, HorizontalAlignment := horizontal_alignment.Right})

        Back := overlay{}
        Back.AddWidget(overlay_slot{Widget := color_block{DefaultColor := color{R := 0.05, G := 0.07, B := 0.15}, DefaultOpacity := 0.9, DefaultDesiredSize := vector2{X := 640.0, Y := 560.0}}})
        Back.AddWidget(overlay_slot{Widget := Panel, Padding := margin{Left := 30.0, Top := 24.0, Right := 30.0, Bottom := 24.0}})

        State.Canvas.AddWidget(MakeCanvasSlot(Back, vector2{X := 640.0, Y := 260.0}))
        return State

    MakeItemRow(State : shop_ui_state, Item : shop_item) : widget =
        Label := text_block{DefaultText := ShopItemLine(Item.Name, Item.Price), DefaultTextColor := White, DefaultTextSize := 24.0}
        Buy := button_regular{DefaultText := ShopBuyLabel(Item.Price)}
        Handler := shop_buy_handler{Shop := Self, Item := Item}
        Buy.OnClick().Subscribe(Handler.OnClick)
        Row := stack_box{Orientation := orientation.Horizontal}
        Row.AddWidget(stack_box_slot{Widget := Label, Distribution := option{1.0}, VerticalAlignment := vertical_alignment.Center})
        Row.AddWidget(stack_box_slot{Widget := Buy})
        return Row

    OnBuyClicked(Msg : widget_message, Item : shop_item) : void =
        if (State := OpenShops[Msg.Player]):
            if (State.Coins >= Item.Price):
                NewGold := State.Coins - Item.Price
                set State.Coins = NewGold
                State.CoinText.SetText(ShopGold(NewGold))
                State.StatusText.SetText(ShopStatusBought(Item.Name))
            else:
                State.StatusText.SetText(ShopStatusNoGold)

    OnCloseClicked(Msg : widget_message) : void =
        if (State := OpenShops[Msg.Player], PlayerUI := GetPlayerUI[Msg.Player]):
            PlayerUI.RemoveWidget(State.Canvas)
            var Remaining : [agent]shop_ui_state = map{}
            for (Other->OtherState : OpenShops):
                if (Other <> State.Agent):
                    if:
                        set Remaining[Other] = OtherState
            set OpenShops = Remaining
