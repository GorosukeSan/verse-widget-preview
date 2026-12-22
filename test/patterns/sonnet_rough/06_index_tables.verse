using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

index_table_shop := class(creative_device):

    var Money : int = 100
    var ItemNames : []string = array{"ポーション Potion", "エーテル Ether", "ハイポーション Hi-Potion", "万能薬 Elixir"}
    var ItemPrices : []int = array{10, 25, 40, 90}
    var ItemStock : []int = array{3, 2, 1, 1}
    var ItemColors : []color = array{Green, Aqua, Orange, Purple}
    var Descriptions : [string]string = map{"ポーション Potion" => "HPを回復 Restores HP", "エーテル Ether" => "MPを回復 Restores MP", "ハイポーション Hi-Potion" => "HPを大きく回復 Restores a lot of HP", "万能薬 Elixir" => "全回復 Full restore"}
    var Owned : [string]int = map{}
    var RowTexts : []text_block = array{}
    var GoldText : ?text_block = false
    var OwnedText : ?text_block = false
    var MessageText : ?text_block = false

    Msg<localizes>(S : string) : message = "{S}"

    OnBegin<override>()<suspends> : void =
        if (P := GetPlayspace().GetPlayers()[0], PUI := GetPlayerUI[P]):
            var Slots : []stack_box_slot = array{}
            Gold1 := text_block{DefaultText := Msg("所持金 Gold: {Money}"), DefaultTextColor := Yellow}
            Owned1 := text_block{DefaultText := Msg("所持品 Owned: なし none"), DefaultTextColor := White}
            Message1 := text_block{DefaultText := Msg("いらっしゃい / Welcome!"), DefaultTextColor := Silver}
            set GoldText = option{Gold1}
            set OwnedText = option{Owned1}
            set MessageText = option{Message1}
            set Slots += array{stack_box_slot{Widget := text_block{DefaultText := Msg("道具屋 / ITEM SHOP"), DefaultTextColor := White}}}
            set Slots += array{stack_box_slot{Widget := Gold1}}
            for (I -> Name : ItemNames):
                if (Price := ItemPrices[I], Stock := ItemStock[I], Col := ItemColors[I]):
                    Row := text_block{DefaultText := Msg("{Name}  価格 Price: {Price}  在庫 Stock: {Stock}"), DefaultTextColor := Col}
                    Btn := button_regular{DefaultText := Msg("買う Buy {Name}")}
                    set RowTexts += array{Row}
                    set Slots += array{stack_box_slot{Widget := Row}}
                    set Slots += array{stack_box_slot{Widget := Btn}}
                    spawn{WaitBuy(Btn, I)}
            set Slots += array{stack_box_slot{Widget := Owned1}}
            set Slots += array{stack_box_slot{Widget := Message1}}
            Box := stack_box{Orientation := orientation.Vertical, Slots := Slots}
            PUI.AddWidget(canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Box}}})

    WaitBuy(B : button_regular, Index : int)<suspends> : void =
        loop:
            B.OnClick().Await()
            if (Name := ItemNames[Index], Price := ItemPrices[Index], Stock := ItemStock[Index]):
                if (Stock <= 0):
                    SetMessage("売り切れ / Sold out: {Name}")
                else if (Money < Price):
                    SetMessage("お金が足りません / Not enough gold")
                else:
                    set Money -= Price
                    if (set ItemStock[Index] = Stock - 1) {}
                    Have := Owned[Name] or 0
                    if (set Owned[Name] = Have + 1) {}
                    Desc := Descriptions[Name] or "?"
                    SetMessage("購入 Bought: {Name} - {Desc}")
                    RefreshAll()

    SetMessage(S : string) : void =
        if (T := MessageText?):
            T.SetText(Msg(S))

    RefreshAll() : void =
        if (T := GoldText?):
            T.SetText(Msg("所持金 Gold: {Money}"))
        for (I -> Name : ItemNames):
            if (Price := ItemPrices[I], Stock := ItemStock[I], Row := RowTexts[I]):
                Row.SetText(Msg("{Name}  価格 Price: {Price}  在庫 Stock: {Stock}"))
        var Line : string = "所持品 Owned:"
        var Any : logic = false
        for (Name : ItemNames):
            if (Count := Owned[Name]):
                set Line += " {Name} x{Count}"
                set Any = true
        if (Any = false):
            set Line = "所持品 Owned: なし none"
        if (T := OwnedText?):
            T.SetText(Msg(Line))
