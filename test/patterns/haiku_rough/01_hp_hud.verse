using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

hp_hud_device := class(creative_device):

    @editable
    StartHp : int = 100

    var HpNow : int = 100
    var HpBar : ?text_block = false

    OnBegin<override>()<suspends> : void =
        set HpNow = StartHp
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                Title := text_block{DefaultText := TextMessage("HP"), DefaultTextSize := 28.0, DefaultTextColor := NamedColors.White}
                Bar := text_block{DefaultText := TextMessage("100 / 100"), DefaultTextSize := 40.0, DefaultTextColor := NamedColors.White}
                set HpBar = option{Bar}
                DamageLabel := text_block{DefaultText := TextMessage("ダメージ"), DefaultTextSize := 22.0}
                DamageBtn := button{Slot := button_slot{Widget := DamageLabel}}
                DamageBtn.OnClick().Subscribe(OnDamageClicked)
                HealLabel := text_block{DefaultText := TextMessage("回復"), DefaultTextSize := 22.0}
                HealBtn := button{Slot := button_slot{Widget := HealLabel}}
                HealBtn.OnClick().Subscribe(OnHealClicked)
                Canvas := canvas{}
                Canvas.AddWidget(MakeCanvasSlot(Title, vector2{X := 60.0, Y := 40.0}))
                Canvas.AddWidget(MakeCanvasSlot(Bar, vector2{X := 60.0, Y := 80.0}))
                Canvas.AddWidget(MakeCanvasSlot(DamageBtn, vector2{X := 60.0, Y := 160.0}, ?Size := vector2{X := 200.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(HealBtn, vector2{X := 280.0, Y := 160.0}, ?Size := vector2{X := 200.0, Y := 50.0}))
                PlayerUI.AddWidget(Canvas)

    OnDamageClicked(Msg:widget_message):void =
        set HpNow = HpNow - 30
        if (HpNow < 0):
            set HpNow = 0
        if (Bar := HpBar?):
            Bar.SetText(TextMessage("{HpNow} / 100"))

    OnHealClicked(Msg:widget_message):void =
        if (HpNow < 100):
            set HpNow = HpNow + 30
        if (Bar := HpBar?):
            Bar.SetText(TextMessage("{HpNow} / 100"))
