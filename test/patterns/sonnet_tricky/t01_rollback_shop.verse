using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t01_msg<localizes>(S:string):message = "{S}"
t01_coins_init<localizes>:message = "Coins: 10"
t01_items_init<localizes>:message = "Items: (none)"
t01_welcome<localizes>:message = "ようこそ / Welcome"
t01_b_sword<localizes>:message = "Buy Sword 6"
t01_b_shield<localizes>:message = "Buy Shield 5"
t01_b_potion<localizes>:message = "Buy Potion 3"
t01_b_reset<localizes>:message = "Reset"
t01_title<localizes>:message = "ショップ / Shop"

t01_prices<public> := module:
    Table<public>:[string]int = map{"Sword" => 6, "Shield" => 5, "Potion" => 3}

t01_shop_view := class:
    var Coins:int = 10
    var Items:[]string = array{}
    var Bought:int = 0

    CoinText:text_block = text_block{DefaultText := t01_coins_init, DefaultTextColor := Yellow}
    ItemText:text_block = text_block{DefaultText := t01_items_init, DefaultTextColor := White}
    StatusText:text_block = text_block{DefaultText := t01_welcome, DefaultTextColor := LightBlue}
    BtnSword:button_regular = button_regular{DefaultText := t01_b_sword}
    BtnShield:button_regular = button_regular{DefaultText := t01_b_shield}
    BtnPotion:button_regular = button_regular{DefaultText := t01_b_potion}
    BtnReset:button_loud = button_loud{DefaultText := t01_b_reset}

    JoinNames(Names:[]string):string =
        var Out:string = ""
        for (Index -> Name : Names):
            if (Index = 0):
                set Out = Name
            else:
                set Out = "{Out}, {Name}"
        Out

    # Rolls back every mutation when any condition after it fails.
    TryBuy(Name:string):string =
        if:
            Price := t01_prices.Table[Name]
            not Items.Find[Name]
            set Coins -= Price
            set Items += array{Name}
            set Bought += 1
            Coins >= 0
            Items.Length <= 3
        then:
            "Bought {Name} / 購入"
        else:
            if (Items.Find[Name]):
                "Already owned / 所持済み"
            else if (Price := t01_prices.Table[Name], Coins < Price or Items.Length >= 3):
                "Not enough coins / コイン不足"
            else:
                "Unknown"

    Refresh(Message:string):void =
        CoinText.SetText(t01_msg("Coins: {Coins}"))
        ItemText.SetText(t01_msg(if (Items.Length > 0) then "Items: {JoinNames(Items)}" else "Items: (none)"))
        StatusText.SetText(t01_msg(Message))

    OnSword(W:widget_message):void = Refresh(TryBuy("Sword"))
    OnShield(W:widget_message):void = Refresh(TryBuy("Shield"))
    OnPotion(W:widget_message):void = Refresh(TryBuy("Potion"))
    OnReset(W:widget_message):void =
        set Coins = 10
        set Items = array{}
        set Bought = 0
        Refresh("Reset / リセット")

    Build():canvas =
        BtnSword.OnClick().Subscribe(OnSword)
        BtnShield.OnClick().Subscribe(OnShield)
        BtnPotion.OnClick().Subscribe(OnPotion)
        BtnReset.OnClick().Subscribe(OnReset)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                    Alignment := vector2{X := 0.5, Y := 0.5}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t01_title, DefaultTextColor := Orange}}
                            stack_box_slot{Widget := CoinText}
                            stack_box_slot{Widget := ItemText}
                            stack_box_slot{Widget := StatusText, Padding := margin{Top := 8.0, Bottom := 8.0}}
                            stack_box_slot{Widget := BtnSword}
                            stack_box_slot{Widget := BtnShield}
                            stack_box_slot{Widget := BtnPotion}
                            stack_box_slot{Widget := BtnReset, Padding := margin{Top := 8.0}}

t01_device := class(creative_device):
    var Views:[]t01_shop_view = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                View := t01_shop_view{}
                set Views += array{View}
                UI.AddWidget(View.Build())
