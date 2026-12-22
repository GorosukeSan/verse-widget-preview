using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

args06_text<localizes>(S:string):message = "{S}"

Ratio06 := type{_X:float where 0.0 <= _X, _X <= 1.0}

JustName06(J:text_justification):string =
    case (J):
        text_justification.Left => "Left"
        text_justification.Center => "Center"
        text_justification.Right => "Right"
        text_justification.InvariantLeft => "InvariantLeft"
        text_justification.InvariantRight => "InvariantRight"

VisName06(V:widget_visibility):string =
    case (V):
        widget_visibility.Visible => "Visible"
        widget_visibility.Collapsed => "Collapsed"
        widget_visibility.Hidden => "Hidden"

OverflowName06(O:text_overflow_policy):string =
    case (O):
        text_overflow_policy.Clip => "Clip"
        text_overflow_policy.Ellipsis => "Ellipsis"

OnOff06(Flag:logic):string = if (Flag?) then "ON" else "OFF"

Whole06(X:float):int = if (N := Floor[X]) then N else 0

Label06(Text:string, Size:float, Color:color):text_block =
    text_block{DefaultText := args06_text(Text), DefaultTextSize := Size, DefaultTextColor := Color}

StackSlot06(Child:widget, Gap:float):stack_box_slot =
    stack_box_slot:
        Widget := Child
        Padding := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := Gap}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top

Place06(Child:widget, X:float, Y:float):canvas_slot =
    canvas_slot:
        Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
        Offsets := margin{Left := X, Top := Y, Right := 0.0, Bottom := 0.0}
        SizeToContent := true
        Alignment := vector2{X := 0.0, Y := 0.0}
        Widget := Child

args06_screen := class:
    Sample:text_block
    Slider:slider_regular
    Target:button_regular
    SizeLine:text_block
    ColorLine:text_block
    OpacityLine:text_block
    AlignLine:text_block
    ShadowLine:text_block
    OverflowLine:text_block
    ValueLine:text_block
    EnabledLine:text_block
    VisibleLine:text_block
    LabelLine:text_block
    PressLine:text_block
    Colors:[]tuple(string, color) = array{("白 / White", NamedColors.White), ("赤 / Red", NamedColors.Red), ("緑 / Green", NamedColors.Green), ("青 / Blue", NamedColors.Blue)}
    Opacities:[]Ratio06 = array{1.0, 0.75, 0.5, 0.25}
    Aligns:[]text_justification = array{text_justification.Left, text_justification.Center, text_justification.Right}
    var ColorIndex:int = 0
    var OpacityIndex:int = 0
    var AlignIndex:int = 0
    var Presses:int = 0
    var Renamed:logic = false

    Refresh():void =
        SizeLine.SetText(args06_text("サイズ / Size: {Whole06(Sample.GetTextSize())}"))
        if (Entry := Colors[ColorIndex]):
            ColorLine.SetText(args06_text("色 / Color: {Entry(0)}"))
        OpacityLine.SetText(args06_text("不透明度 / Opacity: {Whole06(Sample.GetTextOpacity() * 100.0)}%"))
        AlignLine.SetText(args06_text("揃え / Align: {JustName06(Sample.GetJustification())}"))
        ShadowNow := Sample.GetShadowOffset()
        ShadowLine.SetText(args06_text("影 / Shadow: {OnOff06(if (ShadowNow?) then true else false)}"))
        OverflowLine.SetText(args06_text("はみ出し / Overflow: {OverflowName06(Sample.GetOverflowPolicy())}"))
        ValueLine.SetText(args06_text("値 / Value: {Whole06(Slider.GetValue())} ({Whole06(Slider.GetMinValue())}-{Whole06(Slider.GetMaxValue())})"))
        EnabledLine.SetText(args06_text("有効 / Enabled: {OnOff06(Target.IsEnabled())}"))
        VisibleLine.SetText(args06_text("表示 / Visibility: {VisName06(Sample.GetVisibility())}"))
        LabelLine.SetText(args06_text("ボタン文言 / Button label: {Target.GetText()}"))
        PressLine.SetText(args06_text("押下 / Presses: {Presses}"))

    Resize(Delta:float):void =
        Sample.SetTextSize(Max(12.0, Sample.GetTextSize() + Delta))
        Refresh()

    SetRange(Lo:float, Hi:float, Step:float):void =
        Slider.SetMinValue(Lo)
        Slider.SetMaxValue(Hi)
        Slider.SetStepSize(Step)
        Slider.SetValue((Lo + Hi) / 2.0)
        Refresh()

    OnSizeUp(Msg:widget_message):void = Resize(4.0)
    OnSizeDown(Msg:widget_message):void = Resize(-4.0)

    OnColor(Msg:widget_message):void =
        set ColorIndex = if (Colors[ColorIndex + 1]) then ColorIndex + 1 else 0
        if (Entry := Colors[ColorIndex]):
            Sample.SetTextColor(Entry(1))
        Refresh()

    OnOpacity(Msg:widget_message):void =
        set OpacityIndex = if (Opacities[OpacityIndex + 1]) then OpacityIndex + 1 else 0
        if (O := Opacities[OpacityIndex]):
            Sample.SetTextOpacity(O)
        Refresh()

    OnAlign(Msg:widget_message):void =
        set AlignIndex = if (Aligns[AlignIndex + 1]) then AlignIndex + 1 else 0
        if (J := Aligns[AlignIndex]):
            Sample.SetJustification(J)
        Refresh()

    OnShadow(Msg:widget_message):void =
        ShadowNow := Sample.GetShadowOffset()
        if (ShadowNow?):
            Sample.SetShadowOffset(false)
        else:
            Sample.SetShadowOffset(option{vector2{X := 3.0, Y := 3.0}})
            Sample.SetShadowColor(NamedColors.Red)
            Sample.SetShadowOpacity(0.8)
        Refresh()

    OnOverflow(Msg:widget_message):void =
        PolicyNow := Sample.GetOverflowPolicy()
        if (PolicyNow = text_overflow_policy.Clip):
            Sample.SetOverflowPolicy(text_overflow_policy.Ellipsis)
        else:
            Sample.SetOverflowPolicy(text_overflow_policy.Clip)
        Refresh()

    OnRange10(Msg:widget_message):void = SetRange(0.0, 10.0, 1.0)
    OnRange100(Msg:widget_message):void = SetRange(0.0, 100.0, 5.0)

    OnValueUp(Msg:widget_message):void =
        Slider.SetValue(Min(Slider.GetValue() + Slider.GetStepSize(), Slider.GetMaxValue()))
        Refresh()

    OnSlider(Msg:widget_message):void = Refresh()

    OnEnable(Msg:widget_message):void =
        EnabledNow := Target.IsEnabled()
        Target.SetEnabled(if (EnabledNow?) then false else true)
        Refresh()

    OnVisibility(Msg:widget_message):void =
        Current := Sample.GetVisibility()
        if (Current = widget_visibility.Visible):
            Sample.SetVisibility(widget_visibility.Hidden)
        else if (Current = widget_visibility.Hidden):
            Sample.SetVisibility(widget_visibility.Collapsed)
        else:
            Sample.SetVisibility(widget_visibility.Visible)
        Refresh()

    OnRename(Msg:widget_message):void =
        if (Renamed?):
            set Renamed = false
            Target.SetText(args06_text("ターゲット / Target"))
        else:
            set Renamed = true
            Target.SetText(args06_text("押して / Press me"))
        Refresh()

    OnTarget(Msg:widget_message):void =
        set Presses += 1
        Refresh()

    Build():canvas =
        Root := canvas{}
        Sample.SetVisibility(widget_visibility.Visible)
        Target.SetEnabled(true)
        Root.AddWidget(Place06(Label06("ウィジェット操作盤 / Widget Control Panel", 38.0, NamedColors.White), 200.0, 100.0))
        Root.AddWidget(Place06(Sample, 200.0, 190.0))
        Root.AddWidget(Place06(Slider, 200.0, 260.0))
        Root.AddWidget(Place06(Target, 200.0, 320.0))
        Lines := stack_box{Orientation := orientation.Vertical}
        for (Line : array{SizeLine, ColorLine, OpacityLine, AlignLine, ShadowLine, OverflowLine, ValueLine, EnabledLine, VisibleLine, LabelLine, PressLine}):
            Lines.AddWidget(StackSlot06(Line, 4.0))
        Root.AddWidget(Place06(Lines, 200.0, 400.0))
        Col1 := stack_box{Orientation := orientation.Vertical}
        Col2 := stack_box{Orientation := orientation.Vertical}
        SizeUpBtn := button_regular{DefaultText := args06_text("サイズ+4 / Size +4")}
        SizeDownBtn := button_regular{DefaultText := args06_text("サイズ-4 / Size -4")}
        ColorBtn := button_regular{DefaultText := args06_text("色 / Color")}
        OpacityBtn := button_regular{DefaultText := args06_text("透明度 / Opacity")}
        AlignBtn := button_regular{DefaultText := args06_text("揃え / Align")}
        ShadowBtn := button_regular{DefaultText := args06_text("影 / Shadow")}
        OverflowBtn := button_regular{DefaultText := args06_text("はみ出し / Overflow")}
        Range10Btn := button_quiet{DefaultText := args06_text("範囲 0-10 / Range 0-10")}
        Range100Btn := button_quiet{DefaultText := args06_text("範囲 0-100 / Range 0-100")}
        ValueBtn := button_quiet{DefaultText := args06_text("値+1 / Value +1")}
        EnableBtn := button_loud{DefaultText := args06_text("有効切替 / Enable")}
        VisBtn := button_loud{DefaultText := args06_text("表示切替 / Visibility")}
        RenameBtn := button_loud{DefaultText := args06_text("名前変更 / Rename")}
        SizeUpBtn.OnClick().Subscribe(OnSizeUp)
        SizeDownBtn.OnClick().Subscribe(OnSizeDown)
        ColorBtn.OnClick().Subscribe(OnColor)
        OpacityBtn.OnClick().Subscribe(OnOpacity)
        AlignBtn.OnClick().Subscribe(OnAlign)
        ShadowBtn.OnClick().Subscribe(OnShadow)
        OverflowBtn.OnClick().Subscribe(OnOverflow)
        Range10Btn.OnClick().Subscribe(OnRange10)
        Range100Btn.OnClick().Subscribe(OnRange100)
        ValueBtn.OnClick().Subscribe(OnValueUp)
        EnableBtn.OnClick().Subscribe(OnEnable)
        VisBtn.OnClick().Subscribe(OnVisibility)
        RenameBtn.OnClick().Subscribe(OnRename)
        Target.OnClick().Subscribe(OnTarget)
        Slider.OnValueChanged().Subscribe(OnSlider)
        for (B : array{SizeUpBtn, SizeDownBtn, ColorBtn, OpacityBtn, AlignBtn, ShadowBtn, OverflowBtn}):
            Col1.AddWidget(StackSlot06(B, 10.0))
        for (B : array{Range10Btn, Range100Btn, ValueBtn, EnableBtn, VisBtn, RenameBtn}):
            Col2.AddWidget(StackSlot06(B, 10.0))
        Root.AddWidget(Place06(Col1, 1000.0, 190.0))
        Root.AddWidget(Place06(Col2, 1350.0, 190.0))
        Refresh()
        Root

MakeScreen06():args06_screen =
    args06_screen:
        Sample := text_block:
            DefaultText := args06_text("サンプル / Sample Text")
            DefaultTextSize := 24.0
            DefaultTextColor := NamedColors.White
            DefaultTextOpacity := 1.0
            DefaultJustification := text_justification.Left
            DefaultOverflowPolicy := text_overflow_policy.Clip
        Slider := slider_regular{DefaultValue := 5.0, DefaultMinValue := 0.0, DefaultMaxValue := 10.0, DefaultStepSize := 1.0}
        Target := button_regular{DefaultText := args06_text("ターゲット / Target")}
        SizeLine := Label06("-", 22.0, NamedColors.Yellow)
        ColorLine := Label06("-", 22.0, NamedColors.Yellow)
        OpacityLine := Label06("-", 22.0, NamedColors.Yellow)
        AlignLine := Label06("-", 22.0, NamedColors.Yellow)
        ShadowLine := Label06("-", 22.0, NamedColors.Yellow)
        OverflowLine := Label06("-", 22.0, NamedColors.Yellow)
        ValueLine := Label06("-", 22.0, NamedColors.Yellow)
        EnabledLine := Label06("-", 22.0, NamedColors.Yellow)
        VisibleLine := Label06("-", 22.0, NamedColors.Yellow)
        LabelLine := Label06("-", 22.0, NamedColors.Yellow)
        PressLine := Label06("-", 22.0, NamedColors.Yellow)

args06_device := class(creative_device):
    var Screens:[]args06_screen = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                S := MakeScreen06()
                UI.AddWidget(S.Build())
                set Screens += array{S}
