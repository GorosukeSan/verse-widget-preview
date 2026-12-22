using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t06_msg<localizes>(S:string):message = "{S}"
t06_head<localizes>:message = "スコア表 / Board"
t06_blank<localizes>:message = ""
t06_b_ann<localizes>:message = "Ann +4"
t06_b_dee<localizes>:message = "Add Dee"
t06_b_bo<localizes>:message = "Drop Bo"
t06_b_star<localizes>:message = "Star"
t06_b_reset<localizes>:message = "Reset"

t06_cell := struct<concrete><persistable>:
    X:int = 0
    Y:int = 0

t06_owner_key := class<unique>:
    Label:string = "owner"

t06_star_store := class:
    var Stars:weak_map(t06_owner_key, int) = map{}

t06_board_view := class:
    Owner:t06_owner_key
    Store:t06_star_store
    var Board:[string][]int = map{"Ann" => array{3, 5}, "Bo" => array{4}, "Cy" => array{}}
    var Grid:[t06_cell]string = map{t06_cell{X := 0, Y := 0} => "A", t06_cell{X := 1, Y := 0} => "B"}

    Rows:[]text_block = array{
        text_block{DefaultText := t06_blank, DefaultTextColor := White},
        text_block{DefaultText := t06_blank, DefaultTextColor := White},
        text_block{DefaultText := t06_blank, DefaultTextColor := White},
        text_block{DefaultText := t06_blank, DefaultTextColor := White},
        text_block{DefaultText := t06_blank, DefaultTextColor := White}}
    TotalText:text_block = text_block{DefaultTextColor := Yellow}
    TopText:text_block = text_block{DefaultTextColor := Yellow}
    GridText:text_block = text_block{DefaultTextColor := LightBlue}
    StarText:text_block = text_block{DefaultTextColor := Orange}
    BtnAnn:button_regular = button_regular{DefaultText := t06_b_ann}
    BtnDee:button_regular = button_regular{DefaultText := t06_b_dee}
    BtnBo:button_regular = button_regular{DefaultText := t06_b_bo}
    BtnStar:button_regular = button_regular{DefaultText := t06_b_star}
    BtnReset:button_loud = button_loud{DefaultText := t06_b_reset}

    Sum(Values:[]int):int =
        var Total:int = 0
        for (V : Values):
            set Total += V
        Total

    Listing(Values:[]int):string =
        var S:string = ""
        for (I -> V : Values):
            if (I = 0):
                set S = "{V}"
            else:
                set S = "{S},{V}"
        if (S = ""):
            "-"
        else:
            S

    Refresh():void =
        var Row:int = 0
        var Total:int = 0
        var TopName:string = "-"
        var TopSum:int = -1
        for (Name -> Values : Board):
            Mine := Sum(Values)
            set Total += Mine
            if (Mine > TopSum):
                set TopSum = Mine
                set TopName = Name
            if (Line := Rows[Row]):
                Line.SetText(t06_msg("{Name}: {Listing(Values)} ({Mine})"))
            set Row += 1
        loop:
            if (Row >= Rows.Length):
                break
            if (Line := Rows[Row]):
                Line.SetText(t06_blank)
            set Row += 1
        TotalText.SetText(t06_msg("Total: {Total}"))
        TopText.SetText(t06_msg("Top: {TopName}"))
        var GridS:string = ""
        for (Cell -> Letter : Grid):
            set GridS = "{GridS} ({Cell.X},{Cell.Y})={Letter}"
        GridText.SetText(t06_msg("Grid:{GridS}"))
        Stars := Store.Stars[Owner] or 0
        StarText.SetText(t06_msg("Stars: {Stars}"))

    OnAnn(W:widget_message):void =
        if (Old := Board["Ann"]):
            if (set Board["Ann"] = Old + array{4}) {}
        Refresh()

    OnDee(W:widget_message):void =
        if (set Board["Dee"] = array{9, 9}, set Grid[t06_cell{X := 2, Y := 1}] = "D") {}
        Refresh()

    OnBo(W:widget_message):void =
        var NewBoard:[string][]int = map{}
        for (Name -> Values : Board, Name <> "Bo"):
            set NewBoard = ConcatenateMaps(NewBoard, map{Name => Values})
        set Board = NewBoard
        var NewGrid:[t06_cell]string = map{}
        for (Cell -> Letter : Grid, Cell <> t06_cell{X := 1, Y := 0}):
            set NewGrid = ConcatenateMaps(NewGrid, map{Cell => Letter})
        set Grid = NewGrid
        Refresh()

    OnStar(W:widget_message):void =
        Now := Store.Stars[Owner] or 0
        if (set Store.Stars[Owner] = Now + 1) {}
        Refresh()

    OnReset(W:widget_message):void =
        set Board = map{"Ann" => array{3, 5}, "Bo" => array{4}, "Cy" => array{}}
        set Grid = map{t06_cell{X := 0, Y := 0} => "A", t06_cell{X := 1, Y := 0} => "B"}
        Refresh()

    Build():canvas =
        Refresh()
        BtnAnn.OnClick().Subscribe(OnAnn)
        BtnDee.OnClick().Subscribe(OnDee)
        BtnBo.OnClick().Subscribe(OnBo)
        BtnStar.OnClick().Subscribe(OnStar)
        BtnReset.OnClick().Subscribe(OnReset)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.5}, Maximum := vector2{X := 0.0, Y := 0.5}}
                    Alignment := vector2{X := 0.0, Y := 0.5}
                    Offsets := margin{Left := 40.0}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t06_head, DefaultTextColor := Orange}}
                            stack_box_slot{Widget := (Rows[0] or text_block{})}
                            stack_box_slot{Widget := (Rows[1] or text_block{})}
                            stack_box_slot{Widget := (Rows[2] or text_block{})}
                            stack_box_slot{Widget := (Rows[3] or text_block{})}
                            stack_box_slot{Widget := (Rows[4] or text_block{})}
                            stack_box_slot{Widget := TotalText}
                            stack_box_slot{Widget := TopText}
                            stack_box_slot{Widget := GridText}
                            stack_box_slot{Widget := StarText}
                            stack_box_slot:
                                Padding := margin{Top := 10.0}
                                Widget := stack_box:
                                    Orientation := orientation.Horizontal
                                    Slots := array:
                                        stack_box_slot{Widget := BtnAnn}
                                        stack_box_slot{Widget := BtnDee}
                                        stack_box_slot{Widget := BtnBo}
                                        stack_box_slot{Widget := BtnStar}
                                        stack_box_slot{Widget := BtnReset}

t06_device := class(creative_device):
    Shared:t06_star_store = t06_star_store{}
    var Views:[]t06_board_view = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                View := t06_board_view{Owner := t06_owner_key{}, Store := Shared}
                set Views += array{View}
                UI.AddWidget(View.Build())
