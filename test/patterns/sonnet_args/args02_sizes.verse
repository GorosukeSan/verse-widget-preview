using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

args02_text<localizes>(S:string):message = "{S}"

Rect02(Hex:string, W:float, H:float):color_block =
    color_block:
        DefaultColor := MakeColorFromHex(Hex)
        DefaultOpacity := 1.0
        DefaultDesiredSize := vector2{X := W, Y := H}

Slot02(Child:widget, X:float, Y:float):canvas_slot =
    canvas_slot:
        Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
        Offsets := margin{Left := X, Top := Y, Right := 0.0, Bottom := 0.0}
        SizeToContent := true
        Alignment := vector2{X := 0.0, Y := 0.0}
        Widget := Child

Label02(Text:string, Size:float, Color:color):text_block =
    text_block{DefaultText := args02_text(Text), DefaultTextSize := Size, DefaultTextColor := Color}

BarMax02<public>:float = 600.0

# Width of a bar is a ratio of the track width passed in as an argument.
BarSize02(Ratio:float, Track:float, Height:float):vector2 =
    vector2{X := Track * Ratio, Y := Height}

args02_screen := class:
    Fill:color_block
    Mirror:color_block
    Box:color_block
    Echo:color_block
    Load:color_block
    PercentText:text_block
    WidthText:text_block
    BoxText:text_block
    LoadText:text_block
    var Percent:int = 50

    ApplyPercent():void =
        Ratio := (Percent * 1.0) / 100.0
        Fill.SetDesiredSize(BarSize02(Ratio, BarMax02, 40.0))
        # Mirror is derived from the size just read back from Fill.
        FillSize := Fill.GetDesiredSize()
        Mirror.SetDesiredSize(vector2{X := FillSize.X + 20.0, Y := 10.0})
        PercentText.SetText(args02_text("スタミナ / Stamina {Percent}%"))
        if (W := Floor[FillSize.X]):
            WidthText.SetText(args02_text("幅 / Width: {W}"))

    ApplyBox(NewSize:vector2):void =
        Box.SetDesiredSize(NewSize)
        Echo.SetDesiredSize(vector2{X := Box.GetDesiredSize().X + 40.0, Y := 10.0})
        if (W := Floor[NewSize.X], H := Floor[NewSize.Y]):
            BoxText.SetText(args02_text("Box {W} x {H}"))

    OnMinus(Msg:widget_message):void =
        set Percent = Max(Percent - 25, 25)
        ApplyPercent()

    OnPlus(Msg:widget_message):void =
        set Percent = Min(Percent + 25, 100)
        ApplyPercent()

    OnBigger(Msg:widget_message):void =
        Cur := Box.GetDesiredSize()
        ApplyBox(vector2{X := Min(Cur.X + 40.0, 280.0), Y := Min(Cur.Y + 20.0, 180.0)})

    OnSmaller(Msg:widget_message):void =
        Cur := Box.GetDesiredSize()
        ApplyBox(vector2{X := Max(Cur.X - 40.0, 40.0), Y := Max(Cur.Y - 20.0, 20.0)})

    SetLoad(Step:int):void =
        Pct := Step * 20
        Load.SetDesiredSize(BarSize02((Pct * 1.0) / 100.0, BarMax02, 24.0))
        if (Step < 5):
            LoadText.SetText(args02_text("読込 / Loading {Pct}%"))
        else:
            LoadText.SetText(args02_text("読込完了 / Loaded"))

    Build():canvas =
        Root := canvas{}
        Root.AddWidget(Slot02(Rect02("14141C", 900.0, 640.0), 600.0, 220.0))
        Root.AddWidget(Slot02(Label02("ステータス / Status Bars", 36.0, NamedColors.White), 660.0, 235.0))
        Root.AddWidget(Slot02(PercentText, 660.0, 290.0))
        Root.AddWidget(Slot02(Rect02("2C2C34", 600.0, 40.0), 660.0, 340.0))
        Root.AddWidget(Slot02(Fill, 660.0, 340.0))
        Root.AddWidget(Slot02(Mirror, 660.0, 390.0))
        Root.AddWidget(Slot02(WidthText, 660.0, 410.0))
        Root.AddWidget(Slot02(Box, 660.0, 470.0))
        Root.AddWidget(Slot02(BoxText, 820.0, 470.0))
        Root.AddWidget(Slot02(Echo, 660.0, 570.0))
        Root.AddWidget(Slot02(LoadText, 660.0, 640.0))
        Root.AddWidget(Slot02(Load, 660.0, 690.0))
        MinusBtn := button_regular{DefaultText := args02_text("- 25%")}
        PlusBtn := button_regular{DefaultText := args02_text("+ 25%")}
        BigBtn := button_loud{DefaultText := args02_text("Box 大きく / Bigger")}
        SmallBtn := button_quiet{DefaultText := args02_text("Box 小さく / Smaller")}
        MinusBtn.OnClick().Subscribe(OnMinus)
        PlusBtn.OnClick().Subscribe(OnPlus)
        BigBtn.OnClick().Subscribe(OnBigger)
        SmallBtn.OnClick().Subscribe(OnSmaller)
        Root.AddWidget(Slot02(MinusBtn, 1290.0, 335.0))
        Root.AddWidget(Slot02(PlusBtn, 1390.0, 335.0))
        Root.AddWidget(Slot02(BigBtn, 820.0, 520.0))
        Root.AddWidget(Slot02(SmallBtn, 1080.0, 520.0))
        Root

MakeScreen02():args02_screen =
    args02_screen:
        Fill := color_block{DefaultColor := MakeColorFromHex("3DDC84"), DefaultOpacity := 1.0, DefaultDesiredSize := vector2{X := 300.0, Y := 40.0}}
        Mirror := color_block{DefaultColor := MakeColorFromHex("7A5C99"), DefaultOpacity := 1.0, DefaultDesiredSize := vector2{X := 320.0, Y := 10.0}}
        Box := color_block{DefaultColor := MakeColorFromHex("E4572E"), DefaultOpacity := 1.0, DefaultDesiredSize := vector2{X := 120.0, Y := 80.0}}
        Echo := color_block{DefaultColor := MakeColorFromHex("F2C14E"), DefaultOpacity := 1.0, DefaultDesiredSize := vector2{X := 160.0, Y := 10.0}}
        Load := color_block{DefaultColor := MakeColorFromHex("3E92CC"), DefaultOpacity := 1.0, DefaultDesiredSize := vector2{X := 120.0, Y := 24.0}}
        PercentText := Label02("スタミナ / Stamina 50%", 28.0, NamedColors.Lime)
        WidthText := Label02("幅 / Width: 300", 22.0, NamedColors.White)
        BoxText := Label02("Box 120 x 80", 22.0, NamedColors.White)
        LoadText := Label02("読込 / Loading 20%", 24.0, NamedColors.Cyan)

args02_device := class(creative_device):
    var Screens:[]args02_screen = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                S := MakeScreen02()
                UI.AddWidget(S.Build())
                set Screens += array{S}
        for (Step := 1..5):
            for (S : Screens):
                S.SetLoad(Step)
            if (Step < 5):
                Sleep(1.0)
