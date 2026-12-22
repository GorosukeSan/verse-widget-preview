using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Fortnite.com/Characters }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/Diagnostics }
using { /UnrealEngine.com/Temporary/SpatialMath }

# Everything in one device: shop, HUD and popup.
god_shop_device := class(creative_device):

    var Coins : int = 100
    var Sword : int = 0
    var Shield : int = 0
    var ShopOpen : logic = false
    var PopupOpen : logic = false
    var PopupKind : int = 0
    var Cv : ?canvas = false
    var CoinText : ?text_block = false
    var StatText : ?text_block = false
    var PopupTitle : ?text_block = false
    var PopupBody : ?text_block = false
    var ShopBox : ?stack_box = false
    var PopupBox : ?stack_box = false
    var Ui : ?player_ui = false

    ToMsg<localizes>(S : string) : message = "{S}"

    OnBegin<override>()<suspends> : void =
        Players := GetPlayspace().GetPlayers()
        for (P : Players):
            if (PUI := GetPlayerUI[P]):
                set Ui = option{PUI}
                CoinT := text_block{DefaultText := ToMsg("コイン / Coins: {Coins}"), DefaultTextColor := Yellow}
                StatT := text_block{DefaultText := ToMsg("剣 Sword: {Sword}  盾 Shield: {Shield}"), DefaultTextColor := White}
                set CoinText = option{CoinT}
                set StatText = option{StatT}
                PT := text_block{DefaultText := ToMsg("確認 / Confirm"), DefaultTextColor := White}
                PB := text_block{DefaultText := ToMsg(""), DefaultTextColor := White}
                set PopupTitle = option{PT}
                set PopupBody = option{PB}

                BuyS := button_regular{DefaultText := ToMsg("剣を買う Buy Sword (30)")}
                BuyH := button_regular{DefaultText := ToMsg("盾を買う Buy Shield (50)")}
                CloseS := button_quiet{DefaultText := ToMsg("閉じる Close")}
                Ok := button_loud{DefaultText := ToMsg("OK")}
                OpenS := button_loud{DefaultText := ToMsg("ショップ Shop")}

                ShopTitle := text_block{DefaultText := ToMsg("ショップ / SHOP"), DefaultTextColor := Green}
                Shop := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := ShopTitle}, stack_box_slot{Widget := BuyS}, stack_box_slot{Widget := BuyH}, stack_box_slot{Widget := CloseS}}}
                Shop.SetVisibility(widget_visibility.Hidden)
                set ShopBox = option{Shop}

                Pop := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := PT}, stack_box_slot{Widget := PB}, stack_box_slot{Widget := Ok}}}
                Pop.SetVisibility(widget_visibility.Hidden)
                set PopupBox = option{Pop}

                Hud := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := CoinT}, stack_box_slot{Widget := StatT}, stack_box_slot{Widget := OpenS}}}
                HudSlot := canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 40.0, Top := 30.0}, SizeToContent := true, Widget := Hud}
                ShopSlot := canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Shop}
                PopSlot := canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.8}, Maximum := vector2{X := 0.5, Y := 0.8}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Pop}
                C := canvas{Slots := array{HudSlot, ShopSlot, PopSlot}}
                set Cv = option{C}
                PUI.AddWidget(C)

                spawn{WatchOpen(OpenS)}
                spawn{WatchBuyS(BuyS)}
                spawn{WatchBuyH(BuyH)}
                spawn{WatchClose(CloseS)}
                spawn{WatchOk(Ok)}

    WatchOpen(B : button_loud)<suspends> : void =
        loop:
            B.OnClick().Await()
            if (S := ShopBox?):
                if (ShopOpen = false):
                    S.SetVisibility(widget_visibility.Visible)
                    set ShopOpen = true
                else:
                    S.SetVisibility(widget_visibility.Hidden)
                    set ShopOpen = false

    WatchBuyS(B : button_regular)<suspends> : void =
        loop:
            B.OnClick().Await()
            if (ShopOpen = true):
                if (PopupOpen = false):
                    if (Coins >= 30):
                        set Coins -= 30
                        set Sword += 1
                        set PopupKind = 1
                        Refresh()
                        ShowPopup("剣を買いました / Bought a sword")
                    else:
                        set PopupKind = 3
                        ShowPopup("コインが足りません / Not enough coins")

    WatchBuyH(B : button_regular)<suspends> : void =
        loop:
            B.OnClick().Await()
            if (ShopOpen = true):
                if (PopupOpen = false):
                    if (Coins >= 50):
                        set Coins -= 50
                        set Shield += 1
                        set PopupKind = 2
                        Refresh()
                        ShowPopup("盾を買いました / Bought a shield")
                    else:
                        set PopupKind = 3
                        ShowPopup("コインが足りません / Not enough coins")

    WatchClose(B : button_quiet)<suspends> : void =
        loop:
            B.OnClick().Await()
            if (S := ShopBox?):
                S.SetVisibility(widget_visibility.Hidden)
                set ShopOpen = false

    WatchOk(B : button_loud)<suspends> : void =
        loop:
            B.OnClick().Await()
            if (P := PopupBox?):
                P.SetVisibility(widget_visibility.Hidden)
                set PopupOpen = false

    Refresh() : void =
        if (T := CoinText?):
            T.SetText(ToMsg("コイン / Coins: {Coins}"))
        if (T := StatText?):
            T.SetText(ToMsg("剣 Sword: {Sword}  盾 Shield: {Shield}"))

    ShowPopup(Body : string) : void =
        if (P := PopupBox?):
            if (B := PopupBody?):
                B.SetText(ToMsg(Body))
                P.SetVisibility(widget_visibility.Visible)
                set PopupOpen = true
