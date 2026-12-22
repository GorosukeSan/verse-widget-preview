using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Fortnite.com/Characters }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

shop_title<localizes>:message = "ショップ / Shop"
shop_gold<localizes>(Amount:int):message = "所持金 / Gold: {Amount}"
shop_price<localizes>(Price:int):message = "{Price} G"
shop_buy_label<localizes>:message = "購入 / Buy"
shop_owned_label<localizes>:message = "購入済み / Owned"
shop_short_label<localizes>:message = "お金が足りません / Not enough gold"
shop_empty_label<localizes>:message = ""

shop_item := struct<computes>:
    Id:int
    Name:message
    Price:int

shop_name_sword<localizes>:message = "鉄の剣 / Iron Sword"
shop_name_shield<localizes>:message = "木の盾 / Wooden Shield"
shop_name_potion<localizes>:message = "回復薬 / Potion"
shop_name_boots<localizes>:message = "疾風のブーツ / Swift Boots"

ShopCatalog()<computes>:[]shop_item =
    array:
        shop_item{Id := 1, Name := shop_name_sword, Price := 120}
        shop_item{Id := 2, Name := shop_name_shield, Price := 80}
        shop_item{Id := 3, Name := shop_name_potion, Price := 30}
        shop_item{Id := 4, Name := shop_name_boots, Price := 250}

shop_row_state := enum:
    Available
    Owned

# One row of the shop: owns its button and label and reports purchases upward.
shop_row := class:
    Item:shop_item
    Button:button_regular
    PriceText:text_block
    var State:shop_row_state = shop_row_state.Available
    BuyRequested:event(shop_item) = event(shop_item){}

    Widget():widget =
        stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := text_block{DefaultText := Item.Name, DefaultTextColor := White}, Padding := margin{Right := 24.0}}
                stack_box_slot{Widget := PriceText, Padding := margin{Right := 24.0}}
                stack_box_slot{Widget := Button}

    MarkOwned():void =
        set State = shop_row_state.Owned
        Button.SetText(shop_owned_label)
        Button.SetEnabled(false)

    OnClicked(Message:widget_message):void =
        if (State = shop_row_state.Available):
            BuyRequested.Signal(Item)

MakeShopRow(Item:shop_item):shop_row =
    shop_row:
        Item := Item
        Button := button_regular{DefaultText := shop_buy_label}
        PriceText := text_block{DefaultText := shop_price(Item.Price), DefaultTextColor := Yellow}

# Per-player shop view with its own gold and owned set.
shop_screen := class:
    Player:player
    UI:player_ui
    var Coins:int
    var Owned:[int]logic = map{}
    CoinsText:text_block = text_block{DefaultText := shop_empty_label, DefaultTextColor := Yellow}
    MessageText:text_block = text_block{DefaultText := shop_empty_label, DefaultTextColor := Red}
    var Rows:[]shop_row = array{}
    var Root:?canvas = false

    Show():void =
        set Rows = for (Item : ShopCatalog()):
            MakeShopRow(Item)
        RefreshCoins()
        Header:[]stack_box_slot = array:
            stack_box_slot{Widget := text_block{DefaultText := shop_title, DefaultTextColor := White}, Padding := margin{Bottom := 16.0}}
            stack_box_slot{Widget := CoinsText, Padding := margin{Bottom := 16.0}}
        RowSlots:[]stack_box_slot = for (Row : Rows):
            stack_box_slot{Widget := Row.Widget(), Padding := margin{Bottom := 8.0}}
        Footer:[]stack_box_slot = array{stack_box_slot{Widget := MessageText}}
        Layout := stack_box:
            Orientation := orientation.Vertical
            Slots := Header + RowSlots + Footer
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                    Alignment := vector2{X := 0.5, Y := 0.5}
                    SizeToContent := true
                    Widget := Layout
        set Root = option{Panel}
        UI.AddWidget(Panel)
        for (Row : Rows):
            Row.Button.OnClick().Subscribe(Row.OnClicked)
        for (Row : Rows):
            spawn{WatchRow(Row)}

    WatchRow(Row:shop_row)<suspends>:void =
        loop:
            Item := Row.BuyRequested.Await()
            TryBuy(Row, Item)

    TryBuy(Row:shop_row, Item:shop_item):void =
        if (Coins >= Item.Price, set Coins -= Item.Price, set Owned[Item.Id] = true):
            Row.MarkOwned()
            MessageText.SetText(shop_empty_label)
            RefreshCoins()
        else:
            MessageText.SetText(shop_short_label)

    RefreshCoins():void =
        CoinsText.SetText(shop_gold(Coins))

    Hide():void =
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

(Source:[player]t where t:type).Without(Key:player):[player]t =
    var Result:[player]t = map{}
    for (Other->Value : Source, Other <> Key):
        if (set Result[Other] = Value) {}
    Result

shop_demo_device := class(creative_device):
    @editable StartingCoins:int = 200
    var Screens:[player]shop_screen = map{}

    OnBegin<override>()<suspends>:void =
        Playspace := GetPlayspace()
        for (Player : Playspace.GetPlayers()):
            OpenFor(Player)
        Playspace.PlayerRemovedEvent().Subscribe(OnPlayerRemoved)

    OpenFor(Player:player):void =
        if (not Screens[Player], UI := GetPlayerUI[Player]):
            Screen := shop_screen{Player := Player, UI := UI, Coins := StartingCoins}
            if (set Screens[Player] = Screen):
                Screen.Show()

    OnPlayerRemoved(Player:player):void =
        if (Screen := Screens[Player]):
            Screen.Hide()
            set Screens = Screens.Without(Player)
