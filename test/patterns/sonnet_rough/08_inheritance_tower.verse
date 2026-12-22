using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

tower_msg<localizes>(S : string) : message = "{S}"

# Level 1
tower_panel := class:
    var HostUI : ?player_ui = false
    var Root : ?canvas = false

    GetTitle() : string = "確認 / Dialog"

    GetSlots() : []stack_box_slot =
        array{stack_box_slot{Widget := text_block{DefaultText := tower_msg(GetTitle()), DefaultTextColor := White}}}

    OnOpen() : void = {}

    Open(PUI : player_ui) : void =
        set HostUI = option{PUI}
        Box := stack_box{Orientation := orientation.Vertical, Slots := GetSlots()}
        C := canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Box}}}
        set Root = option{C}
        PUI.AddWidget(C)
        OnOpen()

    Close() : void =
        if (PUI := HostUI?, C := Root?):
            PUI.RemoveWidget(C)
        set Root = false

# Level 2
tower_dialog := class(tower_panel):

    GetMessage() : string = "よろしいですか? / Are you sure?"

    GetSlots<override>() : []stack_box_slot =
        (super:)GetSlots() + array{stack_box_slot{Widget := text_block{DefaultText := tower_msg(GetMessage()), DefaultTextColor := Silver}}}

# Level 3
tower_confirm := class(tower_dialog):
    Answer : event(logic) = event(logic){}
    var YesB : ?button_regular = false
    var NoB : ?button_quiet = false

    GetSlots<override>() : []stack_box_slot =
        Yes := button_regular{DefaultText := tower_msg("はい Yes")}
        No := button_quiet{DefaultText := tower_msg("いいえ No")}
        set YesB = option{Yes}
        set NoB = option{No}
        (super:)GetSlots() + array{stack_box_slot{Widget := Yes}, stack_box_slot{Widget := No}}

    OnOpen<override>() : void =
        (super:)OnOpen()
        if (Y := YesB?):
            Y.OnClick().Subscribe(OnYes)
        if (N := NoB?):
            N.OnClick().Subscribe(OnNo)

    OnYes(Click : widget_message) : void =
        Answer.Signal(true)

    OnNo(Click : widget_message) : void =
        Answer.Signal(false)

# Level 4
tower_danger := class(tower_confirm):

    GetTitle<override>() : string = "警告 / WARNING"

    GetMessage<override>() : string = "セーブデータを削除しますか? / Delete the save data?"

    GetSlots<override>() : []stack_box_slot =
        array{stack_box_slot{Widget := text_block{DefaultText := tower_msg("この操作は取り消せません / This cannot be undone"), DefaultTextColor := Red}}} + (super:)GetSlots()

tower_device := class(creative_device):

    Dialog : tower_danger = tower_danger{}

    OnBegin<override>()<suspends> : void =
        if (P := GetPlayspace().GetPlayers()[0], PUI := GetPlayerUI[P]):
            Status := text_block{DefaultText := tower_msg("状態 Status: 未実行 idle"), DefaultTextColor := Yellow}
            Launch := button_loud{DefaultText := tower_msg("データ削除 Delete data")}
            Box := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Status}, stack_box_slot{Widget := Launch}}}
            PUI.AddWidget(canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}, Offsets := margin{Left := 40.0, Top := 40.0}, SizeToContent := true, Widget := Box}}})
            loop:
                Launch.OnClick().Await()
                Dialog.Open(PUI)
                Result := Dialog.Answer.Await()
                Dialog.Close()
                if (Result = true):
                    Status.SetText(tower_msg("状態 Status: 削除しました deleted"))
                else:
                    Status.SetText(tower_msg("状態 Status: キャンセル cancelled"))
