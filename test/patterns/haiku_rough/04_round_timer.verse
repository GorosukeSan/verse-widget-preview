using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

round_timer_device := class(creative_device):

    @editable
    RoundSeconds : int = 5

    var Remain : int = 5
    var Paused : logic = false
    var TimeLabel : ?text_block = false
    var ToggleLabel : ?text_block = false

    OnBegin<override>()<suspends> : void =
        set Remain = RoundSeconds
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                Heading := text_block{DefaultText := TextMessage("ROUND 1"), DefaultTextSize := 40.0}
                Time := text_block{DefaultText := TextMessage("残り 5 秒"), DefaultTextSize := 32.0, DefaultTextColor := NamedColors.Orange}
                set TimeLabel = option{Time}
                Toggle := text_block{DefaultText := TextMessage("止める"), DefaultTextSize := 22.0}
                set ToggleLabel = option{Toggle}
                ToggleBtn := button{Slot := button_slot{Widget := Toggle}}
                ToggleBtn.OnClick().Subscribe(OnToggleClicked)

                Canvas := canvas{}
                Canvas.AddWidget(MakeCanvasSlot(Heading, vector2{X := 120.0, Y := 40.0}))
                Canvas.AddWidget(MakeCanvasSlot(Time, vector2{X := 120.0, Y := 110.0}))
                Canvas.AddWidget(MakeCanvasSlot(ToggleBtn, vector2{X := 120.0, Y := 180.0}, ?Size := vector2{X := 180.0, Y := 50.0}))
                PlayerUI.AddWidget(Canvas)
        spawn{Tick()}

    Tick()<suspends>:void =
        loop:
            if (Remain <= 0):
                if (Time := TimeLabel?):
                    Time.SetText(TextMessage("終了!"))
                break
            Sleep(1.0)
            if (Paused = false):
                set Remain = Remain - 1
                if (Remain > 0):
                    if (Time := TimeLabel?):
                        Time.SetText(TextMessage("残り {Remain} 秒"))

    OnToggleClicked(Msg:widget_message):void =
        if (Paused = true):
            set Paused = false
            if (Time := TimeLabel?):
                Time.SetText(TextMessage("残り {Remain} 秒"))
            if (Toggle := ToggleLabel?):
                Toggle.SetText(TextMessage("止める"))
        else:
            set Paused = true
            if (Time := TimeLabel?):
                Time.SetText(TextMessage("一時停止中"))
            if (Toggle := ToggleLabel?):
                Toggle.SetText(TextMessage("再開"))
