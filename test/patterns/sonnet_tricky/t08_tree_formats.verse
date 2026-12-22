using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t08_msg<localizes>(S:string):message = "{S}"
t08_head<localizes>:message = "プロジェクト / Tree"
t08_b_units<localizes>:message = "Units"
t08_b_src<localizes>:message = "Toggle src"
t08_b_docs<localizes>:message = "Toggle docs"

t08_kind := enum:
    Folder
    File
    Locked

t08_units := enum:
    Auto
    Bytes
    KB

t08_node := class:
    Label:string
    Kind:t08_kind
    Size:int = 0
    var Open:logic = true
    Children:[]t08_node = array{}

t08_fmt_bytes(N:int):string = "{N} B"

# Rounds to one decimal place by working in tenths.
t08_fmt_kb(N:int):string =
    Tenths := Floor[((N * 10.0) / 1024.0) + 0.5] or 0
    "{Quotient[Tenths, 10] or 0}.{Mod[Tenths, 10] or 0} KB"

t08_fmt_auto(N:int):string =
    if (N < 1024):
        return t08_fmt_bytes(N)
    t08_fmt_kb(N)

t08_tree_view := class:
    Src<final>:t08_node = t08_node{Label := "src", Kind := t08_kind.Folder, Children := array{
        t08_node{Label := "main.verse", Kind := t08_kind.File, Size := 1536},
        t08_node{Label := "util.verse", Kind := t08_kind.File, Size := 20480}}}
    Docs<final>:t08_node = t08_node{Label := "docs", Kind := t08_kind.Folder, Children := array{
        t08_node{Label := "readme", Kind := t08_kind.File, Size := 900}}}
    Root:t08_node = t08_node{Label := "Project", Kind := t08_kind.Folder, Children := array{
        Src, Docs, t08_node{Label := "secret", Kind := t08_kind.Locked}}}

    var Mode:t08_units = t08_units.Auto
    var Fmt:type{_(:int):string} = t08_fmt_auto
    var Current:?stack_box = false

    Host:stack_box = stack_box{Orientation := orientation.Vertical}
    UnitsText:text_block = text_block{DefaultTextColor := Yellow}
    FilesText:text_block = text_block{DefaultTextColor := White}
    TotalText:text_block = text_block{DefaultTextColor := White}
    LargestText:text_block = text_block{DefaultTextColor := White}
    BtnUnits:button_regular = button_regular{DefaultText := t08_b_units}
    BtnSrc:button_regular = button_regular{DefaultText := t08_b_src}
    BtnDocs:button_regular = button_regular{DefaultText := t08_b_docs}

    NextUnits(U:t08_units):t08_units =
        case (U):
            t08_units.Auto => t08_units.Bytes
            t08_units.Bytes => t08_units.KB
            t08_units.KB => t08_units.Auto

    UnitsName(U:t08_units):string =
        case (U):
            t08_units.Auto => "Auto"
            t08_units.Bytes => "Bytes"
            t08_units.KB => "KB"

    RowText(N:t08_node):string =
        case (N.Kind):
            t08_kind.Folder =>
                Mark := if (N.Open?) then "▼" else "▶"
                "{Mark} {N.Label}"
            t08_kind.File => "• {N.Label} ({Fmt(N.Size)})"
            t08_kind.Locked => "× {N.Label} (locked / 権限なし)"

    ColorOf(K:t08_kind):color =
        case (K):
            t08_kind.Folder => Orange
            t08_kind.File => White
            t08_kind.Locked => Gray

    BuildNode(N:t08_node, Depth:int):stack_box =
        Box := stack_box{Orientation := orientation.Vertical}
        Row := text_block{DefaultText := t08_msg(RowText(N)), DefaultTextColor := ColorOf(N.Kind)}
        Box.AddWidget(stack_box_slot{Widget := Row, Padding := margin{Left := (Depth * 1.0) * 28.0}})
        if (N.Open = false):
            return Box
        for (Child : N.Children):
            Box.AddWidget(stack_box_slot{Widget := BuildNode(Child, Depth + 1)})
        Box

    FileCount(N:t08_node):int =
        var Count:int = 0
        if (N.Kind = t08_kind.File):
            set Count = 1
        for (Child : N.Children):
            set Count += FileCount(Child)
        Count

    SizeOf(N:t08_node):int =
        var Total:int = N.Size
        for (Child : N.Children):
            set Total += SizeOf(Child)
        Total

    Biggest(N:t08_node):t08_node =
        var Best:t08_node = N
        for (Child : N.Children):
            Sub := Biggest(Child)
            if (Sub.Size > Best.Size):
                set Best = Sub
        return Best

    Rebuild():void =
        if (Old := Current?):
            Host.RemoveWidget(Old)
        Fresh := BuildNode(Root, 0)
        Host.AddWidget(stack_box_slot{Widget := Fresh})
        set Current = option{Fresh}
        UnitsText.SetText(t08_msg("Units: {UnitsName(Mode)}"))
        FilesText.SetText(t08_msg("Files: {FileCount(Root)}"))
        TotalText.SetText(t08_msg("Total: {Fmt(SizeOf(Root))}"))
        LargestText.SetText(t08_msg("Largest: {Biggest(Root).Label}"))

    OnUnits(W:widget_message):void =
        set Mode = NextUnits(Mode)
        set Fmt = case (Mode):
            t08_units.Auto => t08_fmt_auto
            t08_units.Bytes => t08_fmt_bytes
            t08_units.KB => t08_fmt_kb
        Rebuild()

    OnSrc(W:widget_message):void =
        set Src.Open = if (Src.Open?) then false else true
        Rebuild()

    OnDocs(W:widget_message):void =
        set Docs.Open = if (Docs.Open?) then false else true
        Rebuild()

    Build():canvas =
        BtnUnits.OnClick().Subscribe(OnUnits)
        BtnSrc.OnClick().Subscribe(OnSrc)
        BtnDocs.OnClick().Subscribe(OnDocs)
        Rebuild()
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 1.0}, Maximum := vector2{X := 0.5, Y := 1.0}}
                    Alignment := vector2{X := 0.5, Y := 1.0}
                    Offsets := margin{Bottom := 60.0}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t08_head, DefaultTextColor := Orange}}
                            stack_box_slot{Widget := UnitsText}
                            stack_box_slot{Widget := Host}
                            stack_box_slot{Widget := FilesText}
                            stack_box_slot{Widget := TotalText}
                            stack_box_slot{Widget := LargestText}
                            stack_box_slot:
                                Padding := margin{Top := 10.0}
                                Widget := stack_box:
                                    Orientation := orientation.Horizontal
                                    Slots := array:
                                        stack_box_slot{Widget := BtnUnits}
                                        stack_box_slot{Widget := BtnSrc}
                                        stack_box_slot{Widget := BtnDocs}

t08_device := class(creative_device):
    var Views:[]t08_tree_view = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                View := t08_tree_view{}
                set Views += array{View}
                UI.AddWidget(View.Build())
