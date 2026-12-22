using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Concurrency }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

vote_title<localizes>:message = "次のマップを投票 / Vote for the next map"
vote_row<localizes>(Label:message, Count:int):message = "{Label}: {Count} 票 / votes"
vote_hint<localizes>:message = "ひとつ選んでください / Pick one"
vote_thanks<localizes>(Label:message):message = "投票ありがとう / You voted: {Label}"
vote_total<localizes>(Total:int):message = "合計 / Total: {Total}"
vote_button_suffix<localizes>:message = "選ぶ / Pick"

vote_map_forest<localizes>:message = "森 / Forest"
vote_map_desert<localizes>:message = "砂漠 / Desert"
vote_map_castle<localizes>:message = "城 / Castle"

vote_option := struct<computes>:
    Id:int
    Label:message

VoteOptions()<computes>:[]vote_option =
    array:
        vote_option{Id := 0, Label := vote_map_forest}
        vote_option{Id := 1, Label := vote_map_desert}
        vote_option{Id := 2, Label := vote_map_castle}

# Shared tally. Views listen to Changed and refresh themselves.
vote_tally := class:
    var Counts:[int]int = map{}
    Changed:event() = event(){}

    Count(Id:int)<transacts>:int =
        if (Value := Counts[Id]) then Value else 0

    Total()<transacts>:int =
        var Sum:int = 0
        for (Value : Counts):
            set Sum += Value
        Sum

    AddVote(Id:int):void =
        if (set Counts[Id] = Count(Id) + 1):
            Changed.Signal()

# A button bound to one option, forwarding the click as the option.
vote_choice := class:
    Option:vote_option
    Button:button_regular
    Picked:event(vote_option) = event(vote_option){}

    OnClick(Message:widget_message):void =
        Picked.Signal(Option)

MakeVoteChoice(Option:vote_option):vote_choice =
    vote_choice{Option := Option, Button := button_regular{DefaultText := vote_button_suffix}}

vote_view := class:
    Player:player
    UI:player_ui
    Tally:vote_tally
    Choices:[]vote_choice
    HintText:text_block = text_block{DefaultText := vote_hint, DefaultTextColor := LightGray}
    TotalText:text_block = text_block{DefaultText := vote_hint, DefaultTextColor := Yellow}
    ResultTexts:[]text_block
    var Root:?canvas = false
    Closed:event() = event(){}

    Show():void =
        Header:[]stack_box_slot = array:
            stack_box_slot{Widget := text_block{DefaultText := vote_title, DefaultTextColor := White}, Padding := margin{Bottom := 16.0}}
            stack_box_slot{Widget := HintText, Padding := margin{Bottom := 12.0}}
        Lines:[]stack_box_slot = for (Index->Choice : Choices, Result := ResultTexts[Index]):
            stack_box_slot:
                Padding := margin{Bottom := 8.0}
                Widget := stack_box:
                    Orientation := orientation.Horizontal
                    Slots := array:
                        stack_box_slot{Widget := Result, Padding := margin{Right := 20.0}}
                        stack_box_slot{Widget := Choice.Button}
        Footer:[]stack_box_slot = array{stack_box_slot{Widget := TotalText, Padding := margin{Top := 8.0}}}
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                    Alignment := vector2{X := 0.5, Y := 0.5}
                    SizeToContent := true
                    Widget := stack_box{Orientation := orientation.Vertical, Slots := Header + Lines + Footer}
        set Root = option{Panel}
        UI.AddWidget(Panel, player_ui_slot{InputMode := ui_input_mode.All})
        Refresh()
        for (Choice : Choices):
            Choice.Button.OnClick().Subscribe(Choice.OnClick)
            spawn{AwaitPick(Choice)}
        spawn{FollowTally()}

    AwaitPick(Choice:vote_choice)<suspends>:void =
        race:
            Closed.Await()
            PickFlow(Choice)

    PickFlow(Choice:vote_choice)<suspends>:void =
        Picked := Choice.Picked.Await()
        Tally.AddVote(Picked.Id)
        HintText.SetText(vote_thanks(Picked.Label))
        for (Other : Choices):
            Other.Button.SetEnabled(false)

    FollowTally()<suspends>:void =
        race:
            Closed.Await()
            TallyLoop()

    TallyLoop()<suspends>:void =
        loop:
            Tally.Changed.Await()
            Refresh()

    Refresh():void =
        for (Index->Choice : Choices, Result := ResultTexts[Index]):
            Result.SetText(vote_row(Choice.Option.Label, Tally.Count(Choice.Option.Id)))
        TotalText.SetText(vote_total(Tally.Total()))

    Hide():void =
        Closed.Signal()
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

MakeVoteView(Player:player, UI:player_ui, Tally:vote_tally):vote_view =
    Options := VoteOptions()
    vote_view:
        Player := Player
        UI := UI
        Tally := Tally
        Choices := for (Option : Options):
            MakeVoteChoice(Option)
        ResultTexts := for (Option : Options):
            text_block{DefaultText := vote_row(Option.Label, 0), DefaultTextColor := White}

vote_demo_device := class(creative_device):
    @editable VoteSeconds:float = 30.0
    Tally:vote_tally = vote_tally{}
    var Views:[player]vote_view = map{}

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (not Views[Player], UI := GetPlayerUI[Player]):
                View := MakeVoteView(Player, UI, Tally)
                if (set Views[Player] = View):
                    View.Show()
        Sleep(VoteSeconds)
        CloseAll()

    CloseAll():void =
        for (Player->View : Views):
            View.Hide()
        set Views = map{}
