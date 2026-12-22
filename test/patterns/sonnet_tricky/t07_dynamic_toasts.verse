using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t07_msg<localizes>(S:string):message = "{S}"
t07_note<localizes>(N:int):message = "Note {N} / ノート {N}"
t07_head<localizes>:message = "通知 / Notices"
t07_notes0<localizes>:message = "Notes: 0"
t07_pinned0<localizes>:message = "Pinned: 0"
t07_target_h<localizes>:message = "Target H"
t07_target_c<localizes>:message = "Target C"
t07_footer<localizes>:message = "Footer / フッター"
t07_badge<localizes>:message = "NEW / 新着"
t07_b_add<localizes>:message = "Add Note"
t07_b_rem<localizes>:message = "Remove Newest"
t07_b_pin<localizes>:message = "Pin Newest"
t07_b_h<localizes>:message = "Toggle H"
t07_b_c<localizes>:message = "Toggle C"
t07_b_lock<localizes>:message = "Lock Add"
t07_b_color<localizes>:message = "Recolor"

# A toast is composed from a bar, a label and a root row; nothing here inherits from a widget.
t07_toast := class:
    Id:int
    Bar:color_block
    Label:text_block
    Root:stack_box

MakeToast(Id:int):t07_toast =
    Bar := color_block{DefaultColor := Green, DefaultDesiredSize := vector2{X := 8.0, Y := 28.0}}
    Label := text_block{DefaultText := t07_note(Id), DefaultTextColor := White}
    Root := stack_box:
        Orientation := orientation.Horizontal
        Slots := array:
            stack_box_slot{Widget := Bar}
            stack_box_slot{Widget := Label, Padding := margin{Left := 8.0}}
    t07_toast{Id := Id, Bar := Bar, Label := Label, Root := Root}

t07_panel := class:
    var NextId:int = 1
    var Notes:[]t07_toast = array{}
    var Pinned:[]t07_toast = array{}
    var HHidden:logic = false
    var CCollapsed:logic = false
    var Locked:logic = false
    var Tinted:logic = false

    ListBox:stack_box = stack_box{Orientation := orientation.Vertical}
    PinBox:stack_box = stack_box{Orientation := orientation.Vertical}
    NotesText:text_block = text_block{DefaultText := t07_notes0, DefaultTextColor := Yellow}
    PinnedText:text_block = text_block{DefaultText := t07_pinned0, DefaultTextColor := Yellow}
    TargetH:text_block = text_block{DefaultText := t07_target_h, DefaultTextColor := LightBlue}
    TargetC:text_block = text_block{DefaultText := t07_target_c, DefaultTextColor := LightBlue}
    Badge:text_block = text_block{DefaultText := t07_badge, DefaultTextColor := Red}
    BtnAdd:button_loud = button_loud{DefaultText := t07_b_add}
    BtnRem:button_regular = button_regular{DefaultText := t07_b_rem}
    BtnPin:button_regular = button_regular{DefaultText := t07_b_pin}
    BtnH:button_regular = button_regular{DefaultText := t07_b_h}
    BtnC:button_regular = button_regular{DefaultText := t07_b_c}
    BtnLock:button_regular = button_regular{DefaultText := t07_b_lock}
    BtnColor:button_regular = button_regular{DefaultText := t07_b_color}

    Refresh():void =
        NotesText.SetText(t07_msg("Notes: {Notes.Length}"))
        PinnedText.SetText(t07_msg("Pinned: {Pinned.Length}"))
        if (Notes.Length + Pinned.Length > 0):
            Badge.SetVisibility(widget_visibility.Visible)
        else:
            Badge.SetVisibility(widget_visibility.Hidden)

    OnAdd(W:widget_message):void =
        Toast := MakeToast(NextId)
        set NextId += 1
        if (Tinted?):
            Toast.Bar.SetColor(Orange)
            Toast.Label.SetTextColor(Yellow)
        ListBox.AddWidget(stack_box_slot{Widget := Toast.Root})
        set Notes += array{Toast}
        Refresh()

    OnRemove(W:widget_message):void =
        if (Newest := Notes[Notes.Length - 1], Rest := Notes.RemoveElement[Notes.Length - 1]):
            ListBox.RemoveWidget(Newest.Root)
            set Notes = Rest
        Refresh()

    # Takes the same widget out of one parent and puts it into another.
    OnPin(W:widget_message):void =
        if (Newest := Notes[Notes.Length - 1], Rest := Notes.RemoveElement[Notes.Length - 1]):
            ListBox.RemoveWidget(Newest.Root)
            PinBox.AddWidget(stack_box_slot{Widget := Newest.Root})
            set Notes = Rest
            set Pinned += array{Newest}
        Refresh()

    OnToggleH(W:widget_message):void =
        if (HHidden?):
            set HHidden = false
            TargetH.SetVisibility(widget_visibility.Visible)
        else:
            set HHidden = true
            TargetH.SetVisibility(widget_visibility.Hidden)

    OnToggleC(W:widget_message):void =
        if (CCollapsed?):
            set CCollapsed = false
            TargetC.SetVisibility(widget_visibility.Visible)
        else:
            set CCollapsed = true
            TargetC.SetVisibility(widget_visibility.Collapsed)

    OnLock(W:widget_message):void =
        if (Locked?):
            set Locked = false
            BtnAdd.SetEnabled(true)
        else:
            set Locked = true
            BtnAdd.SetEnabled(false)

    OnColor(W:widget_message):void =
        set Tinted = true
        for (Toast : Notes + Pinned):
            Toast.Bar.SetColor(Orange)
            Toast.Label.SetTextColor(Yellow)

    Build():canvas =
        Badge.SetVisibility(widget_visibility.Hidden)
        BtnAdd.OnClick().Subscribe(OnAdd)
        BtnRem.OnClick().Subscribe(OnRemove)
        BtnPin.OnClick().Subscribe(OnPin)
        BtnH.OnClick().Subscribe(OnToggleH)
        BtnC.OnClick().Subscribe(OnToggleC)
        BtnLock.OnClick().Subscribe(OnLock)
        BtnColor.OnClick().Subscribe(OnColor)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.5}, Maximum := vector2{X := 1.0, Y := 0.5}}
                    Alignment := vector2{X := 1.0, Y := 0.5}
                    Offsets := margin{Right := 40.0}
                    SizeToContent := true
                    Widget := overlay:
                        Slots := array:
                            overlay_slot:
                                Widget := color_block{DefaultColor := MakeColorFromHex("202830"), DefaultOpacity := 0.8, DefaultDesiredSize := vector2{X := 460.0, Y := 620.0}}
                            overlay_slot:
                                Padding := margin{Left := 16.0, Top := 12.0}
                                Widget := stack_box:
                                    Orientation := orientation.Vertical
                                    Slots := array:
                                        stack_box_slot{Widget := text_block{DefaultText := t07_head, DefaultTextColor := Orange}}
                                        stack_box_slot{Widget := NotesText}
                                        stack_box_slot{Widget := ListBox}
                                        stack_box_slot{Widget := PinnedText}
                                        stack_box_slot{Widget := PinBox}
                                        stack_box_slot{Widget := TargetH}
                                        stack_box_slot{Widget := TargetC}
                                        stack_box_slot{Widget := text_block{DefaultText := t07_footer, DefaultTextColor := Gray}}
                                        stack_box_slot{Widget := BtnAdd, Padding := margin{Top := 10.0}}
                                        stack_box_slot{Widget := BtnRem}
                                        stack_box_slot{Widget := BtnPin}
                                        stack_box_slot{Widget := BtnH}
                                        stack_box_slot{Widget := BtnC}
                                        stack_box_slot{Widget := BtnLock}
                                        stack_box_slot{Widget := BtnColor}
                            overlay_slot:
                                HorizontalAlignment := horizontal_alignment.Right
                                VerticalAlignment := vertical_alignment.Top
                                Padding := margin{Right := 12.0, Top := 8.0}
                                Widget := Badge

t07_device := class(creative_device):
    var Panels:[]t07_panel = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                Panel := t07_panel{}
                set Panels += array{Panel}
                UI.AddWidget(Panel.Build())
