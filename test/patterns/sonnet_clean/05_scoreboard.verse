using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

board_title<localizes>:message = "スコアボード / Scoreboard"
board_rank_name<localizes>(Rank:int, Name:message):message = "{Rank}. {Name}"
board_points<localizes>(Score:int):message = "{Score} pt"
board_blank<localizes>:message = "-"

name_you<localizes>:message = "あなた / You"
name_akira<localizes>:message = "アキラ / Akira"
name_hana<localizes>:message = "ハナ / Hana"
name_ken<localizes>:message = "Ken"
name_mei<localizes>:message = "Mei"

score_entry := struct<computes>:
    Id:int
    Name:message
    Score:int

score_bonus := struct<computes>:
    Id:int
    Points:int

BonusScript()<computes>:[]score_bonus =
    array:
        score_bonus{Id := 0, Points := 70}
        score_bonus{Id := 2, Points := 50}
        score_bonus{Id := 3, Points := 10}

# Insertion sort, highest key first. Stable for equal keys.
SortDescending(Items:[]t, KeyOf:type{_(:t)<computes>:int} where t:type)<transacts>:[]t =
    var Sorted:[]t = array{}
    for (Item : Items):
        var Index:int = Sorted.Length
        loop:
            if (Previous := Sorted[Index - 1], KeyOf(Previous) < KeyOf(Item)):
                set Index -= 1
            else:
                break
        if (Next := Sorted.Insert[Index, array{Item}]):
            set Sorted = Next
    Sorted

EntryScore(Entry:score_entry)<computes>:int = Entry.Score

score_model := class:
    var Entries:[]score_entry = array:
        score_entry{Id := 0, Name := name_you, Score := 30}
        score_entry{Id := 1, Name := name_akira, Score := 80}
        score_entry{Id := 2, Name := name_hana, Score := 60}
        score_entry{Id := 3, Name := name_ken, Score := 40}
        score_entry{Id := 4, Name := name_mei, Score := 20}
    Changed:event() = event(){}

    Ranked()<transacts>:[]score_entry =
        SortDescending(Entries, EntryScore)

    AddPoints(Id:int, Points:int):void =
        set Entries = for (Entry : Entries):
            if (Entry.Id = Id) then score_entry{Id := Entry.Id, Name := Entry.Name, Score := Entry.Score + Points} else Entry
        Changed.Signal()

# Two text blocks that are rewritten when the ranking changes.
score_row := class:
    NameText:text_block = text_block{DefaultText := board_blank, DefaultTextColor := White}
    ScoreText:text_block = text_block{DefaultText := board_blank, DefaultTextColor := Yellow}

    Fill(Rank:int, Entry:score_entry):void =
        NameText.SetText(board_rank_name(Rank, Entry.Name))
        ScoreText.SetText(board_points(Entry.Score))

    ToWidget():widget =
        stack_box:
            Orientation := orientation.Horizontal
            Slots := array:
                stack_box_slot{Widget := NameText, Padding := margin{Right := 40.0}}
                stack_box_slot{Widget := ScoreText}

scoreboard_view := class:
    UI:player_ui
    Model:score_model
    Rows:[]score_row = for (Slot := 0..4):
        score_row{}
    var Root:?canvas = false
    Closed:event() = event(){}

    Show():void =
        Title:[]stack_box_slot = array:
            stack_box_slot{Widget := text_block{DefaultText := board_title, DefaultTextColor := White}, Padding := margin{Bottom := 12.0}}
        RowSlots:[]stack_box_slot = for (Row : Rows):
            stack_box_slot{Widget := Row.ToWidget(), Padding := margin{Bottom := 6.0}}
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 1.0, Y := 0.0}, Maximum := vector2{X := 1.0, Y := 0.0}}
                    Offsets := margin{Left := -40.0, Top := 120.0}
                    Alignment := vector2{X := 1.0, Y := 0.0}
                    SizeToContent := true
                    Widget := stack_box{Orientation := orientation.Vertical, Slots := Title + RowSlots}
        set Root = option{Panel}
        UI.AddWidget(Panel)
        Refresh()
        spawn{Follow()}

    Follow()<suspends>:void =
        race:
            Closed.Await()
            loop:
                Model.Changed.Await()
                Refresh()

    Refresh():void =
        Ranked := Model.Ranked()
        for (Index->Row : Rows, Entry := Ranked[Index]):
            Row.Fill(Index + 1, Entry)

    Hide():void =
        Closed.Signal()
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

scoreboard_device := class(creative_device):
    @editable StepSeconds:float = 2.0
    Model:score_model = score_model{}

    OnBegin<override>()<suspends>:void =
        var Views:[]scoreboard_view = array{}
        for (Player : GetPlayspace().GetPlayers(), UI := GetPlayerUI[Player]):
            View := scoreboard_view{UI := UI, Model := Model}
            View.Show()
            set Views += array{View}
        for (Bonus : BonusScript()):
            Sleep(StepSeconds)
            Model.AddPoints(Bonus.Id, Bonus.Points)
        Sleep(StepSeconds * 2.0)
        for (View : Views):
            View.Hide()
