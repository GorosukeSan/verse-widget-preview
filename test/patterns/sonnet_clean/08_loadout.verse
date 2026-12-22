using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

loadout_title<localizes>:message = "ロードアウト / Loadout"
loadout_totals<localizes>(Attack:int, Defense:int):message = "攻撃 / Attack: {Attack}   防御 / Defense: {Defense}"
card_stats<localizes>(Attack:int, Defense:int):message = "攻 / ATK {Attack}   防 / DEF {Defense}"
card_equipped<localizes>:message = "装備中 / Equipped"
card_available<localizes>:message = "未装備 / Not equipped"
slot_weapon_title<localizes>:message = "武器 / Weapon"
slot_armor_title<localizes>:message = "防具 / Armor"

gear_sword<localizes>:message = "鉄の剣 / Iron Sword"
gear_staff<localizes>:message = "氷の杖 / Frost Staff"
gear_bow<localizes>:message = "短弓 / Short Bow"
gear_leather<localizes>:message = "革の鎧 / Leather Armor"
gear_steel<localizes>:message = "鋼の鎧 / Steel Armor"
gear_robe<localizes>:message = "魔導衣 / Mage Robe"

gear_slot := enum:
    Weapon
    Armor

gear := struct<computes>:
    Id:int
    Slot:gear_slot
    Name:message
    Attack:int
    Defense:int

(Slot:gear_slot).Title()<computes>:message =
    case (Slot):
        gear_slot.Weapon => slot_weapon_title
        gear_slot.Armor => slot_armor_title

GearList()<computes>:[]gear =
    array:
        gear{Id := 1, Slot := gear_slot.Weapon, Name := gear_sword, Attack := 12, Defense := 0}
        gear{Id := 2, Slot := gear_slot.Weapon, Name := gear_staff, Attack := 18, Defense := 0}
        gear{Id := 3, Slot := gear_slot.Weapon, Name := gear_bow, Attack := 9, Defense := 1}
        gear{Id := 4, Slot := gear_slot.Armor, Name := gear_leather, Attack := 0, Defense := 5}
        gear{Id := 5, Slot := gear_slot.Armor, Name := gear_steel, Attack := 0, Defense := 12}
        gear{Id := 6, Slot := gear_slot.Armor, Name := gear_robe, Attack := 4, Defense := 3}

Horizontal(Slots:[]stack_box_slot):stack_box =
    stack_box{Orientation := orientation.Horizontal, Slots := Slots}

Vertical(Slots:[]stack_box_slot):stack_box =
    stack_box{Orientation := orientation.Vertical, Slots := Slots}

# Custom widget #1: one selectable piece of gear with a highlight frame.
gear_card := class:
    Gear:gear
    OnPick:(int)->void
    Frame:color_block = color_block{DefaultColor := DarkGray, DefaultDesiredSize := vector2{X := 300.0, Y := 130.0}}
    PickButton:button_regular
    StateText:text_block = text_block{DefaultText := card_available, DefaultTextColor := LightGray}

    HandleClick(Message:widget_message):void =
        OnPick(Gear.Id)

    SetSelected(IsSelected:logic):void =
        if (IsSelected?):
            Frame.SetColor(MakeColorFromHex("B8860B"))
            StateText.SetText(card_equipped)
            StateText.SetTextColor(Yellow)
        else:
            Frame.SetColor(DarkGray)
            StateText.SetText(card_available)
            StateText.SetTextColor(LightGray)

    ToWidget():widget =
        InfoSlots:[]stack_box_slot = array:
            stack_box_slot{Widget := PickButton, Padding := margin{Bottom := 6.0}}
            stack_box_slot{Widget := text_block{DefaultText := card_stats(Gear.Attack, Gear.Defense), DefaultTextColor := White}, Padding := margin{Bottom := 4.0}}
            stack_box_slot{Widget := StateText}
        Info := Vertical(InfoSlots)
        overlay:
            Slots := array:
                overlay_slot{Widget := Frame}
                overlay_slot{Widget := Info, Padding := margin{Left := 12.0, Top := 12.0, Right := 12.0, Bottom := 12.0}}

MakeCard(Item:gear, OnPick:(int)->void):gear_card =
    gear_card{Gear := Item, OnPick := OnPick, PickButton := button_regular{DefaultText := Item.Name}}

# Custom widget #2: a titled row of cards where exactly one is selected.
gear_row := class:
    Slot:gear_slot
    OnChanged:type{_():void}
    var Cards:[]gear_card = array{}
    var SelectedId:int = 0

    Build():void =
        set Cards = for (Item : GearList(), Item.Slot = Slot):
            MakeCard(Item, Pick)
        if (First := Cards[0]):
            set SelectedId = First.Gear.Id

    Pick(Id:int):void =
        set SelectedId = Id
        Highlight()
        OnChanged()

    Highlight():void =
        for (Card : Cards):
            Card.SetSelected(if (Card.Gear.Id = SelectedId) then true else false)

    Current()<transacts><decides>:gear =
        Matches := for (Card : Cards, Card.Gear.Id = SelectedId):
            Card.Gear
        Matches[0]

    ToWidget():widget =
        CardSlots:[]stack_box_slot = for (Card : Cards):
            stack_box_slot{Widget := Card.ToWidget(), Padding := margin{Right := 16.0}}
        RowSlots:[]stack_box_slot = array:
            stack_box_slot{Widget := text_block{DefaultText := Slot.Title(), DefaultTextColor := White}, Padding := margin{Bottom := 8.0}}
            stack_box_slot{Widget := Horizontal(CardSlots)}
        Vertical(RowSlots)

loadout_view := class:
    UI:player_ui
    var Rows:[]gear_row = array{}
    TotalsText:text_block = text_block{DefaultText := card_available, DefaultTextColor := Yellow}
    var Root:?canvas = false

    RefreshTotals():void =
        var Attack:int = 0
        var Defense:int = 0
        for (Row : Rows, Item := Row.Current[]):
            set Attack += Item.Attack
            set Defense += Item.Defense
        TotalsText.SetText(loadout_totals(Attack, Defense))

    Show():void =
        set Rows = for (Slot : array{gear_slot.Weapon, gear_slot.Armor}):
            gear_row{Slot := Slot, OnChanged := RefreshTotals}
        for (Row : Rows):
            Row.Build()
            for (Card : Row.Cards):
                Card.PickButton.OnClick().Subscribe(Card.HandleClick)
            Row.Highlight()
        RefreshTotals()
        Header:[]stack_box_slot = array:
            stack_box_slot{Widget := text_block{DefaultText := loadout_title, DefaultTextColor := White}, Padding := margin{Bottom := 16.0}}
        RowSlots:[]stack_box_slot = for (Row : Rows):
            stack_box_slot{Widget := Row.ToWidget(), Padding := margin{Bottom := 20.0}}
        Footer:[]stack_box_slot = array{stack_box_slot{Widget := TotalsText}}
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                    Alignment := vector2{X := 0.5, Y := 0.5}
                    SizeToContent := true
                    Widget := Vertical(Header + RowSlots + Footer)
        set Root = option{Panel}
        UI.AddWidget(Panel, player_ui_slot{InputMode := ui_input_mode.All})

    Hide():void =
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

loadout_device := class(creative_device):
    var Views:[player]loadout_view = map{}

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (not Views[Player], UI := GetPlayerUI[Player]):
                View := loadout_view{UI := UI}
                if (set Views[Player] = View):
                    View.Show()
