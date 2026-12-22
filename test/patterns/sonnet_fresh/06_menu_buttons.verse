using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

MenuTitle<localizes> : message = "ステージ選択 Stage Select"
MenuHoverIdle<localizes> : message = "ステージにカーソルを合わせてください"
MenuHoverInfo<localizes>(Name:string, Desc:string) : message = "{Name} - {Desc}"
MenuPlain<localizes>(Name:string) : message = "{Name}"
MenuChosen<localizes>(Name:string) : message = "✔ {Name}"
MenuSelectedInfo<localizes>(Name:string) : message = "選択中 Selected: {Name}"
MenuNothingSelected<localizes> : message = "選択中 Selected: なし"
MenuStartLabel<localizes> : message = "出発 Start"
MenuStarting<localizes>(Name:string) : message = "{Name} へ出発します!"

stage_entry := class:
    Name : string
    Desc : string

# 一覧で使い回す自作ボタン
menu_button := class:
    Menu : stage_menu
    Entry : stage_entry
    Index : int
    Fill : color_block
    Label : text_block
    Button : button
    var Selected : logic = false

    NormalColor : color = color{R := 0.15, G := 0.17, B := 0.25}
    HoverColor : color = color{R := 0.3, G := 0.4, B := 0.7}
    SelectedColor : color = color{R := 0.1, G := 0.5, B := 0.3}

    OnClicked(Msg : widget_message) : void =
        Menu.Select(Index)

    OnHover(Msg : widget_message) : void =
        if (not Selected?):
            Fill.SetColor(HoverColor)
        Menu.ShowHover(Entry)

    OnUnhover(Msg : widget_message) : void =
        ApplyBaseColor()
        Menu.ClearHover()

    ApplyBaseColor() : void =
        if (Selected?):
            Fill.SetColor(SelectedColor)
        else:
            Fill.SetColor(NormalColor)

    SetSelected(Value : logic) : void =
        set Selected = Value
        ApplyBaseColor()
        if (Value?):
            Label.SetText(MenuChosen(Entry.Name))
        else:
            Label.SetText(MenuPlain(Entry.Name))

MakeMenuButton(Menu : stage_menu, Entry : stage_entry, Index : int) : menu_button =
    Fill := color_block{DefaultColor := color{R := 0.15, G := 0.17, B := 0.25}, DefaultDesiredSize := vector2{X := 360.0, Y := 56.0}}
    Label := text_block{DefaultText := MenuPlain(Entry.Name), DefaultTextColor := White, DefaultTextSize := 26.0}
    Content := overlay{}
    Content.AddWidget(overlay_slot{Widget := Fill})
    Content.AddWidget(overlay_slot{Widget := Label, HorizontalAlignment := horizontal_alignment.Left, VerticalAlignment := vertical_alignment.Center, Padding := margin{Left := 16.0}})
    Button := button{Slot := button_slot{Widget := Content}}
    Result := menu_button{Menu := Menu, Entry := Entry, Index := Index, Fill := Fill, Label := Label, Button := Button}
    Button.OnClick().Subscribe(Result.OnClicked)
    Button.HighlightEvent().Subscribe(Result.OnHover)
    Button.UnhighlightEvent().Subscribe(Result.OnUnhover)
    return Result

stage_menu := class:
    Root : canvas
    HoverText : text_block
    SelectedText : text_block
    StartButton : button_loud
    StatusText : text_block
    var Buttons : []menu_button = array{}
    var Chosen : ?int = false

    Select(Index : int) : void =
        set Chosen = option{Index}
        for (B : Buttons):
            B.SetSelected(if (B.Index = Index) then true else false)
        if (B := Buttons[Index]):
            SelectedText.SetText(MenuSelectedInfo(B.Entry.Name))

    ShowHover(Entry : stage_entry) : void =
        HoverText.SetText(MenuHoverInfo(Entry.Name, Entry.Desc))

    ClearHover() : void =
        HoverText.SetText(MenuHoverIdle)

    OnStart(Msg : widget_message) : void =
        if (Index := Chosen?, B := Buttons[Index]):
            StatusText.SetText(MenuStarting(B.Entry.Name))

stage_menu_device := class(creative_device):

    Entries : []stage_entry = array{
        stage_entry{Name := "草原 Plains", Desc := "のんびり進める初心者向け"},
        stage_entry{Name := "砂漠 Desert", Desc := "暑さと流砂に注意"},
        stage_entry{Name := "氷山 Glacier", Desc := "足元がよく滑る"},
        stage_entry{Name := "火山 Volcano", Desc := "上級者向けのステージ"}}

    OnBegin<override>()<suspends> : void =
        for (P : GetPlayspace().GetPlayers()):
            if (PlayerUI := GetPlayerUI[P]):
                PlayerUI.AddWidget(BuildMenu(), player_ui_slot{InputMode := ui_input_mode.All})

    BuildMenu() : canvas =
        Hover := text_block{DefaultText := MenuHoverIdle, DefaultTextColor := LightGray, DefaultTextSize := 22.0}
        Selected := text_block{DefaultText := MenuNothingSelected, DefaultTextColor := Yellow, DefaultTextSize := 24.0}
        Status := text_block{DefaultText := MenuPlain(""), DefaultTextColor := LimeGreen, DefaultTextSize := 24.0}
        Start := button_loud{DefaultText := MenuStartLabel}
        Menu := stage_menu{Root := canvas{}, HoverText := Hover, SelectedText := Selected, StartButton := Start, StatusText := Status}
        Start.OnClick().Subscribe(Menu.OnStart)

        List := stack_box{Orientation := orientation.Vertical}
        for (Index -> Entry : Entries):
            B := MakeMenuButton(Menu, Entry, Index)
            set Menu.Buttons += array{B}
            List.AddWidget(stack_box_slot{Widget := B.Button, Padding := margin{Bottom := 8.0}})

        Column := stack_box{Orientation := orientation.Vertical}
        Column.AddWidget(stack_box_slot{Widget := text_block{DefaultText := MenuTitle, DefaultTextColor := White, DefaultTextSize := 36.0}, Padding := margin{Bottom := 12.0}})
        Column.AddWidget(stack_box_slot{Widget := List})
        Column.AddWidget(stack_box_slot{Widget := Hover, Padding := margin{Top := 8.0}})
        Column.AddWidget(stack_box_slot{Widget := Selected, Padding := margin{Top := 8.0, Bottom := 8.0}})
        Column.AddWidget(stack_box_slot{Widget := Start, HorizontalAlignment := horizontal_alignment.Left})
        Column.AddWidget(stack_box_slot{Widget := Status, Padding := margin{Top := 8.0}})

        Back := overlay{}
        Back.AddWidget(overlay_slot{Widget := color_block{DefaultColor := Black, DefaultOpacity := 0.75, DefaultDesiredSize := vector2{X := 700.0, Y := 700.0}}})
        Back.AddWidget(overlay_slot{Widget := Column, Padding := margin{Left := 28.0, Top := 20.0, Right := 28.0, Bottom := 20.0}})
        Menu.Root.AddWidget(MakeCanvasSlot(Back, vector2{X := 610.0, Y := 150.0}))
        return Menu.Root
