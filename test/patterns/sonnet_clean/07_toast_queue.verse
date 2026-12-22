using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

toast_welcome<localizes>:message = "ようこそ / Welcome!"
toast_quest<localizes>:message = "クエスト開始 / Quest started"
toast_item<localizes>:message = "アイテム入手 / Item acquired"
toast_level<localizes>:message = "レベルアップ / Level up!"
toast_trophy<localizes>:message = "実績解除 / Achievement unlocked"
toast_line<localizes>(Text:message):message = "> {Text}"

toast_kind := enum:
    Info
    Success
    Warning

toast_message := struct<computes>:
    Text:message
    Kind:toast_kind

(Kind:toast_kind).Color()<computes>:color =
    case (Kind):
        toast_kind.Info => White
        toast_kind.Success => Green
        toast_kind.Warning => Orange

# FIFO queue with a blocking Take.
toast_queue := class:
    var Pending:[]toast_message = array{}
    Added:event() = event(){}

    Add(Toast:toast_message):void =
        set Pending += array{Toast}
        Added.Signal()

    Take()<suspends>:toast_message =
        loop:
            if (First := Pending[0]):
                if (Rest := Pending.RemoveElement[0]):
                    set Pending = Rest
                    return First
            Added.Await()

# Per-player stack of toasts that live for Lifetime seconds.
toast_center := class:
    UI:player_ui
    Queue:toast_queue = toast_queue{}
    Lifetime:float
    Gap:float
    MaxVisible:int
    Stack:stack_box = stack_box{Orientation := orientation.Vertical, Slots := array{}}
    Freed:event() = event(){}
    Closed:event() = event(){}
    var Visible:int = 0
    var Root:?canvas = false

    Open():void =
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}
                    Offsets := margin{Left := -40.0, Top := 80.0}
                    Alignment := vector2{X := 1.0, Y := 0.0}
                    SizeToContent := true
                    Widget := Stack
        set Root = option{Panel}
        UI.AddWidget(Panel)
        spawn{Pump()}

    Push(Toast:toast_message):void =
        Queue.Add(Toast)

    Pump()<suspends>:void =
        race:
            Closed.Await()
            PumpLoop()

    PumpLoop()<suspends>:void =
        loop:
            Toast := Queue.Take()
            if (Visible >= MaxVisible):
                Freed.Await()
            Display(Toast)
            Sleep(Gap)

    Display(Toast:toast_message):void =
        Line := text_block{DefaultText := toast_line(Toast.Text), DefaultTextColor := Toast.Kind.Color()}
        Stack.AddWidget(stack_box_slot{Widget := Line, Padding := margin{Bottom := 8.0}})
        set Visible += 1
        spawn{Expire(Line)}

    Expire(Line:widget)<suspends>:void =
        Sleep(Lifetime)
        Stack.RemoveWidget(Line)
        set Visible -= 1
        Freed.Signal()

    Close():void =
        Closed.Signal()
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

toast_demo_device := class(creative_device):
    @editable LifetimeSeconds:float = 3.5
    @editable GapSeconds:float = 1.0
    @editable MaxVisible:int = 3
    var Centers:[player]toast_center = map{}

    Script()<computes>:[]toast_message =
        array:
            toast_message{Text := toast_welcome, Kind := toast_kind.Info}
            toast_message{Text := toast_quest, Kind := toast_kind.Info}
            toast_message{Text := toast_item, Kind := toast_kind.Success}
            toast_message{Text := toast_level, Kind := toast_kind.Success}
            toast_message{Text := toast_trophy, Kind := toast_kind.Warning}

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (not Centers[Player], UI := GetPlayerUI[Player]):
                Center := toast_center{UI := UI, Lifetime := LifetimeSeconds, Gap := GapSeconds, MaxVisible := MaxVisible}
                if (set Centers[Player] = Center):
                    Center.Open()
        for (Toast : Script()):
            for (Center : Centers):
                Center.Push(Toast)
        Sleep(12.0)
        for (Center : Centers):
            Center.Close()
