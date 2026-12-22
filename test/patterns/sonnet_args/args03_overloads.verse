using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

args03_text<localizes>(S:string):message = "{S}"

# Overloads by parameter type.
Describe03(Count:int):string = "{Count} 個 / pcs"
Describe03(Rate:float):string =
    if (Pct := Floor[Rate * 100.0]):
        "{Pct}%"
    else:
        "-"
Describe03(Name:string):string = "[{Name}]"
Describe03(R:tuple(int, int)):string = "{R(0)}-{R(1)}"

OnOff03(On:logic):string = if (On?) then "ON" else "OFF"

# Option argument: false means "no discount".
Price03(Base:int, ?Discount:?int = false):int =
    if (D := Discount?, Cut := Quotient[Base * D, 100]):
        Base - Cut
    else:
        Base

# Array argument, tuple result.
MinMax03(Values:[]int):tuple(int, int) =
    var Lo:int = if (First := Values[0]) then First else 0
    var Hi:int = Lo
    for (V : Values):
        if (V < Lo):
            set Lo = V
        if (V > Hi):
            set Hi = V
    (Lo, Hi)

SumOf03(Values:[]int):int =
    var Total:int = 0
    for (V : Values):
        set Total += V
    Total

# Extension method with named arguments.
(Content:widget).InCard03(?Title:string = "", ?Width:float = 520.0, ?Height:float = 110.0, ?Hex:string = "2B2D42"):widget =
    Back := color_block:
        DefaultColor := MakeColorFromHex(Hex)
        DefaultOpacity := 1.0
        DefaultDesiredSize := vector2{X := Width, Y := Height}
    Inner := stack_box{Orientation := orientation.Vertical}
    Inner.AddWidget(stack_box_slot:
        Widget := text_block{DefaultText := args03_text(Title), DefaultTextSize := 20.0, DefaultTextColor := NamedColors.Gray}
        Padding := margin{Left := 14.0, Top := 8.0, Right := 14.0, Bottom := 2.0}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
    )
    Inner.AddWidget(stack_box_slot:
        Widget := Content
        Padding := margin{Left := 14.0, Top := 2.0, Right := 14.0, Bottom := 8.0}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
    )
    Card := overlay{}
    Card.AddWidget(overlay_slot:
        Widget := Back
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
        Padding := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := 0.0}
    )
    Card.AddWidget(overlay_slot:
        Widget := Inner
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
        Padding := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := 0.0}
    )
    Card

Label03(Text:string, Size:float, Color:color):text_block =
    text_block{DefaultText := args03_text(Text), DefaultTextSize := Size, DefaultTextColor := Color}

StackSlot03(Child:widget, Gap:float):stack_box_slot =
    stack_box_slot:
        Widget := Child
        Padding := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := Gap}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top

args03_screen := class:
    Items:[]tuple(string, int)
    Stocks:[]int
    NameText:text_block
    PriceText:text_block
    StockText:text_block
    DiscText:text_block
    StatLines:[]text_block
    var Index:int = 0
    var DiscountOn:logic = false

    Refresh():void =
        if (Item := Items[Index], Stock := Stocks[Index]):
            # Same call shape, two different argument values for the option.
            Offer:?int = if (DiscountOn?) then option{20} else false
            Final := Price03(Item(1), ?Discount := Offer)
            NameText.SetText(args03_text(Describe03(Item(0))))
            if (DiscountOn?):
                PriceText.SetText(args03_text("価格 / Price: {Final} (-20%)"))
            else:
                PriceText.SetText(args03_text("価格 / Price: {Final}"))
            StockText.SetText(args03_text("在庫 / Stock: {Describe03(Stock)}"))
            DiscText.SetText(args03_text("割引 / Discount: {OnOff03(DiscountOn)}"))

    OnNext(Msg:widget_message):void =
        set Index = if (Items[Index + 1]) then Index + 1 else 0
        Refresh()

    OnDiscount(Msg:widget_message):void =
        set DiscountOn = if (DiscountOn?) then false else true
        Refresh()

    Build():canvas =
        Root := canvas{}
        Left := stack_box{Orientation := orientation.Vertical}
        Left.AddWidget(StackSlot03(NameText.InCard03(?Title := "アイテム / Item", ?Width := 520.0, ?Height := 110.0, ?Hex := "2B2D42"), 16.0))
        Left.AddWidget(StackSlot03(PriceText.InCard03(?Hex := "3A506B", ?Title := "価格 / Price", ?Width := 520.0, ?Height := 110.0), 16.0))
        Stock := stack_box{Orientation := orientation.Vertical}
        Stock.AddWidget(StackSlot03(StockText, 4.0))
        Stock.AddWidget(StackSlot03(DiscText, 0.0))
        Left.AddWidget(StackSlot03(Stock.InCard03(?Title := "状態 / State", ?Width := 520.0, ?Height := 130.0, ?Hex := "5BC0BE"), 16.0))
        StatBox := stack_box{Orientation := orientation.Vertical}
        for (Line : StatLines):
            StatBox.AddWidget(StackSlot03(Line, 2.0))
        Left.AddWidget(StackSlot03(StatBox.InCard03(?Hex := "1C2541", ?Title := "統計 / Stats", ?Height := 180.0, ?Width := 520.0), 0.0))
        Root.AddWidget(canvas_slot:
            Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
            Offsets := margin{Left := 700.0, Top := 300.0, Right := 0.0, Bottom := 0.0}
            SizeToContent := true
            Alignment := vector2{X := 0.0, Y := 0.0}
            Widget := Left
        )
        NextBtn := button_regular{DefaultText := args03_text("次へ / Next")}
        DiscBtn := button_loud{DefaultText := args03_text("割引 / Discount")}
        NextBtn.OnClick().Subscribe(OnNext)
        DiscBtn.OnClick().Subscribe(OnDiscount)
        Root.AddWidget(canvas_slot:
            Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
            Offsets := margin{Left := 1300.0, Top := 300.0, Right := 0.0, Bottom := 0.0}
            SizeToContent := true
            Alignment := vector2{X := 0.0, Y := 0.0}
            Widget := NextBtn
        )
        Root.AddWidget(canvas_slot:
            Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
            Offsets := margin{Left := 1300.0, Top := 380.0, Right := 0.0, Bottom := 0.0}
            SizeToContent := true
            Alignment := vector2{X := 0.0, Y := 0.0}
            Widget := DiscBtn
        )
        Root.AddWidget(canvas_slot:
            Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
            Offsets := margin{Left := 700.0, Top := 230.0, Right := 0.0, Bottom := 0.0}
            SizeToContent := true
            Alignment := vector2{X := 0.0, Y := 0.0}
            Widget := Label03("インベントリ / Inventory", 40.0, NamedColors.White)
        )
        Root

MakeScreen03():args03_screen =
    Items := array{("ポーション / Potion", 500), ("ソード / Sword", 1200), ("盾 / Shield", 800)}
    Prices := for (Item : Items):
        Item(1)
    Span := MinMax03(Prices)
    LineA := "最小 / Min: {Span(0)}  最大 / Max: {Span(1)}"
    LineB := "範囲 / Range: {Describe03(Span)}  合計 / Total: {SumOf03(Prices)}"
    LineC := "税 / Tax: {Describe03(0.25)}"
    args03_screen:
        Items := Items
        Stocks := array{5, 2, 9}
        NameText := Label03("[ポーション / Potion]", 30.0, NamedColors.White)
        PriceText := Label03("価格 / Price: 500", 30.0, NamedColors.Yellow)
        StockText := Label03("在庫 / Stock: 5 個 / pcs", 24.0, NamedColors.White)
        DiscText := Label03("割引 / Discount: OFF", 24.0, NamedColors.White)
        StatLines := array{Label03(LineA, 22.0, NamedColors.White), Label03(LineB, 22.0, NamedColors.White), Label03(LineC, 22.0, NamedColors.Yellow)}

args03_device := class(creative_device):
    var Screens:[]args03_screen = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                S := MakeScreen03()
                UI.AddWidget(S.Build())
                set Screens += array{S}
