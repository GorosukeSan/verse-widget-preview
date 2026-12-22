using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /UnrealEngine.com/Temporary/UI }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }

TextMessage<localizes>(Text:string):message = "{Text}"

quiz_device := class(creative_device):

    var QIndex : int = 0
    var Score : int = 0
    var Answered : logic = false
    var Answers : []int = array{0, 1, 1}

    var QuestionLabel : ?text_block = false
    var ChoiceLabelA : ?text_block = false
    var ChoiceLabelB : ?text_block = false
    var ChoiceLabelC : ?text_block = false
    var FeedbackLabel : ?text_block = false
    var ScoreLabel : ?text_block = false

    OnBegin<override>()<suspends> : void =
        for (Player : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[Player]):
                Q := text_block{DefaultText := TextMessage("Q1: 日本の首都はどこ？"), DefaultTextSize := 30.0}
                set QuestionLabel = option{Q}
                CA := text_block{DefaultText := TextMessage("A 東京"), DefaultTextSize := 22.0}
                set ChoiceLabelA = option{CA}
                CB := text_block{DefaultText := TextMessage("B 大阪"), DefaultTextSize := 22.0}
                set ChoiceLabelB = option{CB}
                CC := text_block{DefaultText := TextMessage("C 京都"), DefaultTextSize := 22.0}
                set ChoiceLabelC = option{CC}
                FB := text_block{DefaultText := TextMessage(""), DefaultTextSize := 26.0, DefaultTextColor := NamedColors.Yellow}
                set FeedbackLabel = option{FB}
                SC := text_block{DefaultText := TextMessage("スコア: 0 / 3"), DefaultTextSize := 20.0}
                set ScoreLabel = option{SC}

                ButtonA := button{Slot := button_slot{Widget := CA}}
                ButtonB := button{Slot := button_slot{Widget := CB}}
                ButtonC := button{Slot := button_slot{Widget := CC}}
                ButtonA.OnClick().Subscribe(OnPickA)
                ButtonB.OnClick().Subscribe(OnPickB)
                ButtonC.OnClick().Subscribe(OnPickC)
                NextText := text_block{DefaultText := TextMessage("次へ"), DefaultTextSize := 22.0}
                NextBtn := button{Slot := button_slot{Widget := NextText}}
                NextBtn.OnClick().Subscribe(OnNext)

                Canvas := canvas{}
                Canvas.AddWidget(MakeCanvasSlot(Q, vector2{X := 100.0, Y := 60.0}))
                Canvas.AddWidget(MakeCanvasSlot(ButtonA, vector2{X := 100.0, Y := 180.0}, ?Size := vector2{X := 300.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(ButtonB, vector2{X := 100.0, Y := 240.0}, ?Size := vector2{X := 300.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(ButtonC, vector2{X := 100.0, Y := 300.0}, ?Size := vector2{X := 300.0, Y := 50.0}))
                Canvas.AddWidget(MakeCanvasSlot(FB, vector2{X := 100.0, Y := 380.0}))
                Canvas.AddWidget(MakeCanvasSlot(NextBtn, vector2{X := 100.0, Y := 440.0}, ?Size := vector2{X := 160.0, Y := 44.0}))
                Canvas.AddWidget(MakeCanvasSlot(SC, vector2{X := 100.0, Y := 510.0}))
                PlayerUI.AddWidget(Canvas)

    ShowQuestion():void =
        set Answered = false
        if (Q := QuestionLabel?):
            if (QIndex = 0):
                Q.SetText(TextMessage("Q1: 日本の首都はどこ？"))
            else if (QIndex = 1):
                Q.SetText(TextMessage("Q2: 1 + 1 は？"))
            else:
                Q.SetText(TextMessage("Q3: 猫の英語は？"))
        if (FB := FeedbackLabel?):
            FB.SetText(TextMessage(""))
        if (A := ChoiceLabelA?, B := ChoiceLabelB?, C := ChoiceLabelC?):
            if (QIndex = 0):
                A.SetText(TextMessage("A 東京"))
                B.SetText(TextMessage("B 大阪"))
                C.SetText(TextMessage("C 京都"))
            else if (QIndex = 1):
                A.SetText(TextMessage("A 1"))
                B.SetText(TextMessage("B 2"))
                C.SetText(TextMessage("C 3"))
            else:
                A.SetText(TextMessage("A dog"))
                B.SetText(TextMessage("B cat"))
                C.SetText(TextMessage("C bird"))

    Pick(Choice:int):void =
        if (Answered = false):
            set Answered = true
            if (Answers[QIndex] = Choice):
                set Score = Score + 1
                if (FB := FeedbackLabel?):
                    FB.SetText(TextMessage("正解!"))
            else:
                if (FB := FeedbackLabel?):
                    FB.SetText(TextMessage("はずれ"))
            if (SC := ScoreLabel?):
                SC.SetText(TextMessage("スコア: {Score} / 3"))

    OnPickA(Msg:widget_message):void =
        Pick(0)

    OnPickB(Msg:widget_message):void =
        Pick(1)

    OnPickC(Msg:widget_message):void =
        Pick(2)

    OnNext(Msg:widget_message):void =
        if (QIndex < 2):
            set QIndex = QIndex + 1
            ShowQuestion()
