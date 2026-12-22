using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

args05_text<localizes>(S:string):message = "{S}"

Ratio05 := type{_X:float where 0.0 <= _X, _X <= 1.0}
Pct05 := type{_X:int where 0 <= _X, _X <= 100}

# Localized messages with several typed parameters, one of them a message.
HpMsg05<localizes>(Cur:int, Limit:int):message = "HP {Cur} / {Limit}"
StatMsg05<localizes>(Label:message, Value:int, Unit:string):message = "{Label}: {Value} {Unit}"
LuckMsg05<localizes>(Luck:Pct05, Who:string):message = "{Who} の運 / Luck: {Luck}%"
AttackLabel05<localizes>:message = "攻撃 / Attack"

# Archetype with many fields, all with defaults.
args05_style := class:
    TitleSize:float = 30.0
    TitleColor:color = NamedColors.White
    TitleOpacity:Ratio05 = 1.0
    BodySize:float = 24.0
    BodyColor:color = NamedColors.Gray
    Align:text_justification = text_justification.Left
    BarHex:string = "3DDC84"
    BarHeight:float = 24.0
    Shadow:?vector2 = false

# Constructor functions: one plain, one that starts from another archetype.
HeroStyle05<constructor>() := args05_style:
    TitleSize := 36.0
    TitleColor := NamedColors.Orange
    BarHex := "E4572E"
    Shadow := option{vector2{X := 2.0, Y := 2.0}}

CustomStyle05<constructor>(Accent:color, Fade:Ratio05, Align:text_justification, Hex:string) := args05_style:
    TitleSize := 32.0
    TitleColor := Accent
    TitleOpacity := Fade
    Align := Align
    BarHex := Hex

args05_card := class:
    Name:string
    MaxHp:int
    Atk:int
    Luck:Pct05
    Style:args05_style
    var Hp:int

    ChangeHp(Delta:int):void =
        set Hp = Max(0, Min(MaxHp, Hp + Delta))

# Refined number type as parameter: the amount must be 1..50.
Damage05(Card:args05_card, Amount:type{_X:int where 1 <= _X, _X <= 50}):void =
    Card.ChangeHp(0 - Amount)

Heal05(Card:args05_card, Amount:type{_X:int where 1 <= _X, _X <= 50}):void =
    Card.ChangeHp(Amount)

BarWidth05(R:Ratio05, Track:float):float = Track * R

Slot05(Child:widget, X:float, Y:float):canvas_slot =
    canvas_slot:
        Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
        Offsets := margin{Left := X, Top := Y, Right := 0.0, Bottom := 0.0}
        SizeToContent := true
        Alignment := vector2{X := 0.0, Y := 0.0}
        Widget := Child

Label05(Text:string, Size:float, Color:color):text_block =
    text_block{DefaultText := args05_text(Text), DefaultTextSize := Size, DefaultTextColor := Color}

args05_screen := class:
    Cards:[]args05_card
    NameText:text_block
    HpText:text_block
    AtkText:text_block
    LuckText:text_block
    StatusText:text_block
    Bar:color_block
    var Index:int = 0

    Refresh():void =
        if (Card := Cards[Index]):
            S := Card.Style
            NameText.SetText(args05_text(Card.Name))
            NameText.SetTextSize(S.TitleSize)
            NameText.SetTextColor(S.TitleColor)
            NameText.SetTextOpacity(S.TitleOpacity)
            NameText.SetJustification(S.Align)
            NameText.SetShadowOffset(S.Shadow)
            HpText.SetText(HpMsg05(Card.Hp, Card.MaxHp))
            HpText.SetTextSize(S.BodySize)
            AtkText.SetText(StatMsg05(AttackLabel05, Card.Atk, "pt"))
            LuckText.SetText(LuckMsg05(Card.Luck, Card.Name))
            Bar.SetColor(MakeColorFromHex(S.BarHex))
            if (R := Ratio05[(Card.Hp * 1.0) / (Card.MaxHp * 1.0)]):
                Bar.SetDesiredSize(vector2{X := BarWidth05(R, 400.0), Y := S.BarHeight})
            if (Card.Hp = 0):
                StatusText.SetText(args05_text("状態 / Status: 戦闘不能 / Down"))
            else if (Card.Hp * 2 < Card.MaxHp):
                StatusText.SetText(args05_text("状態 / Status: 危険 / Danger"))
            else:
                StatusText.SetText(args05_text("状態 / Status: 良好 / Fine"))

    OnHit(Msg:widget_message):void =
        if (Card := Cards[Index]):
            Damage05(Card, 15)
            Refresh()

    OnHeal(Msg:widget_message):void =
        if (Card := Cards[Index]):
            Heal05(Card, 10)
            Refresh()

    OnNext(Msg:widget_message):void =
        set Index = if (Cards[Index + 1]) then Index + 1 else 0
        Refresh()

    Build():canvas =
        Root := canvas{}
        Root.AddWidget(Slot05(Label05("キャラクターカード / Character Card", 40.0, NamedColors.White), 600.0, 200.0))
        Root.AddWidget(Slot05(NameText, 600.0, 280.0))
        Root.AddWidget(Slot05(HpText, 600.0, 340.0))
        Root.AddWidget(Slot05(Bar, 600.0, 390.0))
        Root.AddWidget(Slot05(AtkText, 600.0, 430.0))
        Root.AddWidget(Slot05(LuckText, 600.0, 480.0))
        Root.AddWidget(Slot05(StatusText, 600.0, 530.0))
        HitBtn := button_loud{DefaultText := args05_text("ダメージ / Hit 15")}
        HealBtn := button_regular{DefaultText := args05_text("回復 / Heal 10")}
        NextBtn := button_quiet{DefaultText := args05_text("次へ / Next")}
        HitBtn.OnClick().Subscribe(OnHit)
        HealBtn.OnClick().Subscribe(OnHeal)
        NextBtn.OnClick().Subscribe(OnNext)
        Root.AddWidget(Slot05(HitBtn, 600.0, 620.0))
        Root.AddWidget(Slot05(HealBtn, 800.0, 620.0))
        Root.AddWidget(Slot05(NextBtn, 1000.0, 620.0))
        Root

MakeScreen05():args05_screen =
    Cards := array:
        args05_card{Name := "ヒーロー / Hero", MaxHp := 100, Hp := 100, Atk := 12, Luck := 7, Style := HeroStyle05()}
        args05_card{Name := "魔法使い / Mage", MaxHp := 60, Hp := 60, Atk := 20, Luck := 30, Style := CustomStyle05(NamedColors.Cyan, 0.8, text_justification.Left, "3E92CC")}
        args05_card{Name := "盗賊 / Rogue", MaxHp := 80, Hp := 80, Atk := 15, Luck := 55, Style := CustomStyle05(NamedColors.Lime, 1.0, text_justification.Left, "F2C14E")}
    args05_screen:
        Cards := Cards
        NameText := Label05("ヒーロー / Hero", 36.0, NamedColors.Orange)
        HpText := Label05("HP 100 / 100", 24.0, NamedColors.Gray)
        AtkText := Label05("攻撃 / Attack: 12 pt", 24.0, NamedColors.White)
        LuckText := Label05("ヒーロー / Hero の運 / Luck: 7%", 24.0, NamedColors.White)
        StatusText := Label05("状態 / Status: 良好 / Fine", 24.0, NamedColors.Yellow)
        Bar := color_block{DefaultColor := MakeColorFromHex("E4572E"), DefaultOpacity := 1.0, DefaultDesiredSize := vector2{X := 400.0, Y := 24.0}}

args05_device := class(creative_device):
    var Screens:[]args05_screen = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                S := MakeScreen05()
                UI.AddWidget(S.Build())
                set Screens += array{S}
