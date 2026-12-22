using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

menu_tab := enum:
    Status
    Inventory
    Settings

tab_status<localizes>:message = "ステータス / Status"
tab_inventory<localizes>:message = "持ち物 / Items"
tab_settings<localizes>:message = "設定 / Settings"
tab_active<localizes>(Name:message):message = "[ {Name} ]"
tab_menu_title<localizes>:message = "メニュー / Menu"

status_level<localizes>:message = "レベル / Level: 12"
status_hp<localizes>:message = "体力 / HP: 340 / 500"
item_potion<localizes>:message = "ポーション / Potion x3"
item_key<localizes>:message = "古い鍵 / Old Key x1"
setting_sound_label<localizes>:message = "サウンド / Sound"
setting_on<localizes>:message = "オン / On"
setting_off<localizes>:message = "オフ / Off"

(Tab:menu_tab).Label():message =
    case (Tab):
        menu_tab.Status => tab_status
        menu_tab.Inventory => tab_inventory
        menu_tab.Settings => tab_settings

AllTabs()<computes>:[]menu_tab = array{menu_tab.Status, menu_tab.Inventory, menu_tab.Settings}

MakeLine(Text:message):widget =
    text_block{DefaultText := Text, DefaultTextColor := White}

(Items:[]widget).ToColumn():stack_box =
    stack_box:
        Orientation := orientation.Vertical
        Slots := for (Item : Items):
            stack_box_slot{Widget := Item, Padding := margin{Bottom := 8.0}}

# A tab header button that reports its tab through a function-typed callback.
tab_button := class:
    Tab:menu_tab
    Button:button_regular
    OnChosen:(menu_tab)->void

    HandleClick(Message:widget_message):void =
        OnChosen(Tab)

    SetActive(IsActive:logic):void =
        if (IsActive?):
            Button.SetText(tab_active(Tab.Label()))
        else:
            Button.SetText(Tab.Label())

tabbed_menu := class:
    Player:player
    UI:player_ui
    var Current:menu_tab = menu_tab.Status
    var SoundOn:logic = true
    var Headers:[]tab_button = array{}
    var Pages:[menu_tab]widget = map{}
    SoundButton:button_regular = button_regular{DefaultText := setting_on}
    var Root:?canvas = false

    BuildPage(Tab:menu_tab):widget =
        case (Tab):
            menu_tab.Status =>
                array{MakeLine(status_level), MakeLine(status_hp)}.ToColumn()
            menu_tab.Inventory =>
                array{MakeLine(item_potion), MakeLine(item_key)}.ToColumn()
            menu_tab.Settings =>
                array{MakeLine(setting_sound_label), SoundButton}.ToColumn()

    Show():void =
        set Headers = for (Tab : AllTabs()):
            tab_button{Tab := Tab, Button := button_regular{DefaultText := Tab.Label()}, OnChosen := SwitchTo}
        for (Header : Headers):
            Header.Button.OnClick().Subscribe(Header.HandleClick)
        SoundButton.OnClick().Subscribe(OnSoundClicked)
        for (Tab : AllTabs()):
            Page := BuildPage(Tab)
            if (set Pages[Tab] = Page) {}
        HeaderRow := stack_box:
            Orientation := orientation.Horizontal
            Slots := for (Header : Headers):
                stack_box_slot{Widget := Header.Button, Padding := margin{Right := 12.0}}
        PageSlots:[]stack_box_slot = for (Tab->Page : Pages):
            stack_box_slot{Widget := Page}
        TopSlots:[]stack_box_slot = array:
            stack_box_slot{Widget := MakeLine(tab_menu_title), Padding := margin{Bottom := 12.0}}
            stack_box_slot{Widget := HeaderRow, Padding := margin{Bottom := 16.0}}
        Body := stack_box:
            Orientation := orientation.Vertical
            Slots := TopSlots + PageSlots
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                    Alignment := vector2{X := 0.5, Y := 0.5}
                    SizeToContent := true
                    Widget := Body
        set Root = option{Panel}
        UI.AddWidget(Panel, player_ui_slot{InputMode := ui_input_mode.All})
        SwitchTo(menu_tab.Status)

    SwitchTo(Tab:menu_tab):void =
        set Current = Tab
        for (Header : Headers):
            Header.SetActive(if (Header.Tab = Tab) then true else false)
        for (Other->Page : Pages):
            Page.SetVisibility(if (Other = Tab) then widget_visibility.Visible else widget_visibility.Collapsed)

    OnSoundClicked(Message:widget_message):void =
        set SoundOn = if (SoundOn?) then false else true
        SoundButton.SetText(if (SoundOn?) then setting_on else setting_off)

    Hide():void =
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

tabbed_menu_device := class(creative_device):
    var Menus:[player]tabbed_menu = map{}

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (not Menus[Player], UI := GetPlayerUI[Player]):
                Menu := tabbed_menu{Player := Player, UI := UI}
                if (set Menus[Player] = Menu):
                    Menu.Show()
        GetPlayspace().PlayerRemovedEvent().Subscribe(OnPlayerRemoved)

    OnPlayerRemoved(Player:player):void =
        if (Menu := Menus[Player]):
            Menu.Hide()
            var Kept:[player]tabbed_menu = map{}
            for (Other->Value : Menus, Other <> Player):
                if (set Kept[Other] = Value) {}
            set Menus = Kept
