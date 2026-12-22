# Minimal definitions of the Verse UI API. Every Set* writes straight to the Default* field, so a field always holds the value on screen.
widget_visibility<public> := enum{Visible, Collapsed, Hidden}
orientation<public> := enum{Horizontal, Vertical}
horizontal_alignment<public> := enum{Center, Left, Right, Fill}
vertical_alignment<public> := enum{Center, Top, Bottom, Fill}
text_justification<public> := enum{Left, Center, Right, InvariantLeft, InvariantRight}
text_overflow_policy<public> := enum{Clip, Ellipsis}
text_wrapping_policy<public> := enum{LineBreak, PerCharacter}
image_tiling<public> := enum{Stretch, Repeat}
ui_input_mode<public> := enum{None, All}

vector2<public> := struct{X:float = 0.0, Y:float = 0.0}
vector2i<public> := struct{X:int = 0, Y:int = 0}
vector3<public> := struct{X:float = 0.0, Y:float = 0.0, Z:float = 0.0, Forward:float = 0.0, Left:float = 0.0, Up:float = 0.0}
color<public> := struct{R:float = 0.0, G:float = 0.0, B:float = 0.0}
color_alpha<public> := struct{Color:color = color{}, A:float = 1.0}
anchors<public> := struct{Minimum:vector2 = vector2{}, Maximum:vector2 = vector2{}}
margin<public> := struct{Left:float = 0.0, Top:float = 0.0, Right:float = 0.0, Bottom:float = 0.0}
player_ui_slot<public> := struct{ZOrder:int = 0, InputMode:ui_input_mode = ui_input_mode.None}

widget<public> := class:
    var Visibility:widget_visibility = widget_visibility.Visible
    var Enabled:logic = true
    SetVisibility(In:widget_visibility):void = set Visibility = In
    GetVisibility():widget_visibility = Visibility
    SetEnabled(In:logic):void = set Enabled = In
    IsEnabled():logic = Enabled
    GetParentWidget()<transacts><decides>:widget = ParentWidgetOf[Self]
    GetRootWidget()<transacts><decides>:widget = RootWidgetOf[Self]

button_slot<public> := struct:
    Widget:widget
    HorizontalAlignment:horizontal_alignment = horizontal_alignment.Center
    VerticalAlignment:vertical_alignment = vertical_alignment.Center
    Padding:margin = margin{}
button<public> := class(widget):
    var Slot:button_slot
    var TriggeringInputAction:?int = false
    SetWidget(In:button_slot):void = set Slot = In

text_button_base<public> := class(widget):
    var DefaultText:message = ""
    var TriggeringInputAction:?int = false
    SetText(In:message):void = set DefaultText = In
    GetText():string = DefaultText
button_loud<public> := class(text_button_base){}
button_regular<public> := class(text_button_base){}
button_quiet<public> := class(text_button_base){}

canvas_slot<public> := struct:
    Anchors:anchors = anchors{}
    Offsets:margin = margin{}
    SizeToContent:logic = true # 実機で読み返した既定値
    Alignment:vector2 = vector2{}
    ZOrder:int = 0
    Widget:widget
canvas<public> := class(widget):
    var Slots:[]canvas_slot = array{}
    AddWidget(Slot:canvas_slot):void = set Slots += array{Slot}
    RemoveWidget(Widget:widget):void = set Slots = for (S : Slots, S.Widget <> Widget) { S }
MakeCanvasSlot<public>(Widget:widget, Position:vector2, ?Size:vector2 = vector2{X := -Inf, Y := -Inf}, ?ZOrder:int = 0, ?Alignment:vector2 = vector2{}):canvas_slot =
    # Size は、省いたときだけ SizeToContent になる。(0,0) を渡したときは大きさ 0 の枠
    canvas_slot:
        Widget := Widget
        Offsets := margin{Left := Position.X, Top := Position.Y, Right := if (Size.X = -Inf) then 0.0 else Size.X, Bottom := if (Size.Y = -Inf) then 0.0 else Size.Y}
        SizeToContent := if (Size.X = -Inf) then true else false
        ZOrder := ZOrder
        Alignment := Alignment

overlay_slot<public> := struct:
    Widget:widget
    HorizontalAlignment:horizontal_alignment = horizontal_alignment.Center
    VerticalAlignment:vertical_alignment = vertical_alignment.Center
    Padding:margin = margin{}
overlay<public> := class(widget):
    var Slots:[]overlay_slot = array{}
    AddWidget(Slot:overlay_slot):void = set Slots += array{Slot}
    RemoveWidget(Widget:widget):void = set Slots = for (S : Slots, S.Widget <> Widget) { S }

stack_box_slot<public> := struct:
    Widget:widget
    HorizontalAlignment:horizontal_alignment = horizontal_alignment.Center
    VerticalAlignment:vertical_alignment = vertical_alignment.Center
    Padding:margin = margin{}
    Distribution:?float = false
stack_box<public> := class(widget):
    var Slots:[]stack_box_slot = array{}
    Orientation:orientation
    AddWidget(Slot:stack_box_slot):void = set Slots += array{Slot}
    RemoveWidget(Widget:widget):void = set Slots = for (S : Slots, S.Widget <> Widget) { S }

color_block<public> := class(widget):
    var DefaultColor:color = NamedColors.White
    var DefaultOpacity:float = 1.0
    var DefaultDesiredSize:vector2 = vector2{X := 32.0, Y := 32.0}
    SetColor(In:color):void = set DefaultColor = In
    GetColor():color = DefaultColor
    SetOpacity(In:float):void = set DefaultOpacity = In
    GetOpacity():float = DefaultOpacity
    SetDesiredSize(In:vector2):void = set DefaultDesiredSize = In
    GetDesiredSize():vector2 = DefaultDesiredSize

image_block_base := class(widget):
    var DefaultTint:color = NamedColors.White
    var DefaultDesiredSize:vector2 = vector2{X := 32.0, Y := 32.0}
    SetTint(In:color):void = set DefaultTint = In
    GetTint():color = DefaultTint
    SetDesiredSize(In:vector2):void = set DefaultDesiredSize = In
    GetDesiredSize():vector2 = DefaultDesiredSize
texture_block<public> := class(image_block_base):
    var DefaultImage:texture
    var DefaultHorizontalTiling:image_tiling = image_tiling.Stretch
    var DefaultVerticalTiling:image_tiling = image_tiling.Stretch
    SetImage(In:texture):void = set DefaultImage = In
    GetImage():texture = DefaultImage
    SetTiling(H:image_tiling, V:image_tiling):void =
        set DefaultHorizontalTiling = H
        set DefaultVerticalTiling = V
    GetTiling():tuple(image_tiling, image_tiling) = (DefaultHorizontalTiling, DefaultVerticalTiling)
material_block<public> := class(image_block_base):
    var DefaultImage:material
    SetImage(In:material):void = set DefaultImage = In
    GetImage():material = DefaultImage

text_base<public> := class(widget):
    var DefaultText:message = ""
    # 実機で読み返した既定値: 色は黒、大きさは 32。ここの 0.0 は「指定なし」で、見た目の設定の値を使う印
    var DefaultTextColor:color = NamedColors.Black
    var DefaultTextSize:float = 0.0
    var DefaultTextOpacity:float = 1.0
    var DefaultJustification:text_justification = text_justification.Left
    var DefaultOverflowPolicy:text_overflow_policy = text_overflow_policy.Clip
    var AutoWrap:logic = false
    var WrapWidth:float = 0.0
    var WrappingPolicy:text_wrapping_policy = text_wrapping_policy.LineBreak
    SetText(In:message):void =
        PreviewNoteTextShown(Self)
        set DefaultText = In
    GetText():string = DefaultText
    SetJustification(In:text_justification):void = set DefaultJustification = In
    GetJustification():text_justification = DefaultJustification
    SetOverflowPolicy(In:text_overflow_policy):void = set DefaultOverflowPolicy = In
    GetOverflowPolicy():text_overflow_policy = DefaultOverflowPolicy
    SetTextColor(In:color):void = set DefaultTextColor = In
    GetTextColor():color = DefaultTextColor
    SetTextSize(In:float):void = set DefaultTextSize = In
    GetTextSize():float = if (DefaultTextSize = 0.0) then 32.0 else DefaultTextSize
    SetTextOpacity(In:float):void = set DefaultTextOpacity = In
    GetTextOpacity():float = DefaultTextOpacity
text_block<public> := class(text_base):
    var DefaultShadowOffset:?vector2 = false
    var DefaultShadowColor:color = NamedColors.Black
    var DefaultShadowOpacity:float = 0.0 # 実機の既定値。Offset だけ書いても影は見えない
    SetShadowOffset(In:?vector2):void = set DefaultShadowOffset = In
    GetShadowOffset():?vector2 = DefaultShadowOffset
    SetShadowColor(In:color):void = set DefaultShadowColor = In
    GetShadowColor():color = DefaultShadowColor
    SetShadowOpacity(In:float):void = set DefaultShadowOpacity = In
    GetShadowOpacity():float = DefaultShadowOpacity

slider_regular<public> := class(widget):
    var DefaultValue:float = 1.0
    var DefaultMinValue:float = 0.0
    var DefaultMaxValue:float = 1.0
    var DefaultStepSize:float = 0.01
    SetValue(In:float):void = set DefaultValue = Clamp(In, DefaultMinValue, DefaultMaxValue)
    GetValue():float = DefaultValue
    # 最小と最大を変えても、今の値はそのまま。最小が最大を超えたら最大も上がる
    SetMinValue(In:float):void =
        set DefaultMinValue = In
        if (In > DefaultMaxValue):
            set DefaultMaxValue = In
    GetMinValue():float = DefaultMinValue
    SetMaxValue(In:float):void = set DefaultMaxValue = In
    GetMaxValue():float = DefaultMaxValue
    SetStepSize(In:float):void = set DefaultStepSize = Max(In, 0.0)
    GetStepSize():float = DefaultStepSize
