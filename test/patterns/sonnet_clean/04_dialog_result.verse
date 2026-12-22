using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

quest_answer := enum:
    Accept
    Decline
    Postpone

quest_prompt<localizes>:message = "依頼を受けますか？ / Accept the quest?"
rematch_prompt<localizes>:message = "もう一度挑戦しますか？ / Try again?"
answer_accept<localizes>:message = "受ける / Accept"
answer_decline<localizes>:message = "断る / Decline"
answer_postpone<localizes>:message = "あとで / Later"
answer_yes<localizes>:message = "はい / Yes"
answer_no<localizes>:message = "いいえ / No"
dialog_chosen<localizes>(Label:message):message = "選んだ答え / You chose: {Label}"

(Answer:quest_answer).Label()<computes>:message =
    case (Answer):
        quest_answer.Accept => answer_accept
        quest_answer.Decline => answer_decline
        quest_answer.Postpone => answer_postpone

dialog_option(t:type) := struct<computes>:
    Value:t
    Label:message

# One button of a dialog; every button of the same dialog signals the same event.
dialog_button(t:type) := class:
    Option:dialog_option(t)
    Chosen:event(t)
    Button:button_regular

    HandleClick(Message:widget_message):void =
        Chosen.Signal(Option.Value)

MakeDialogButton(Option:dialog_option(t), Chosen:event(t) where t:type):dialog_button(t) =
    dialog_button(t):
        Option := Option
        Chosen := Chosen
        Button := button_regular{DefaultText := Option.Label}

CenteredCanvas(Content:widget):canvas =
    canvas:
        Slots := array:
            canvas_slot:
                Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                Alignment := vector2{X := 0.5, Y := 0.5}
                SizeToContent := true
                Widget := Content

# Shows Prompt with one button per option, waits for a click, removes the dialog and returns the value.
ShowChoice(UI:player_ui, Prompt:message, Options:[]dialog_option(t) where t:type)<suspends>:t =
    Chosen := event(t){}
    Buttons := for (Option : Options):
        MakeDialogButton(Option, Chosen)
    for (Entry : Buttons):
        Entry.Button.OnClick().Subscribe(Entry.HandleClick)
    ButtonSlots:[]stack_box_slot = for (Entry : Buttons):
        stack_box_slot{Widget := Entry.Button, Padding := margin{Right := 16.0}}
    Content := stack_box:
        Orientation := orientation.Vertical
        Slots := array:
            stack_box_slot:
                Widget := text_block{DefaultText := Prompt, DefaultTextColor := White}
                Padding := margin{Bottom := 20.0}
            stack_box_slot:
                Widget := stack_box{Orientation := orientation.Horizontal, Slots := ButtonSlots}
    Dialog := CenteredCanvas(Content)
    UI.AddWidget(Dialog, player_ui_slot{InputMode := ui_input_mode.All})
    defer:
        UI.RemoveWidget(Dialog)
    Chosen.Await()

# Shows a line of text for Seconds and then removes it.
ShowNotice(UI:player_ui, Text:message, Seconds:float)<suspends>:void =
    Notice := CenteredCanvas(text_block{DefaultText := Text, DefaultTextColor := Yellow})
    UI.AddWidget(Notice)
    defer:
        UI.RemoveWidget(Notice)
    Sleep(Seconds)

QuestOptions()<computes>:[]dialog_option(quest_answer) =
    for (Answer : array{quest_answer.Accept, quest_answer.Decline, quest_answer.Postpone}):
        dialog_option(quest_answer){Value := Answer, Label := Answer.Label()}

YesNoOptions()<computes>:[]dialog_option(logic) =
    array:
        dialog_option(logic){Value := true, Label := answer_yes}
        dialog_option(logic){Value := false, Label := answer_no}

dialog_demo_device := class(creative_device):
    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            spawn{RunFor(Player)}

    RunFor(Player:player)<suspends>:void =
        if (UI := GetPlayerUI[Player]):
            Answer := ShowChoice(UI, quest_prompt, QuestOptions())
            ShowNotice(UI, dialog_chosen(Answer.Label()), 3.0)
            Again := ShowChoice(UI, rematch_prompt, YesNoOptions())
            Text := if (Again?) then answer_yes else answer_no
            ShowNotice(UI, dialog_chosen(Text), 3.0)
