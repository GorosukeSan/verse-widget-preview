using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

ap_t<localizes>(S:string):message = "{S}"

# 部品の設定を読み返して文字にする
api_props_device := class(creative_device):
    Lines:stack_box = stack_box{Orientation := orientation.Vertical}

    Say(Name:string, Value:string):void =
        Lines.AddWidget(stack_box_slot{Widget := text_block{DefaultText := ap_t("{Name}={Value}"), DefaultTextColor := NamedColors.White, DefaultTextSize := 18.0}})
    Size(V:vector2):string = "{V.X},{V.Y}"
    Opt(V:?vector2):string = if (O := V?) then Size(O) else "none"
    Same(A:comparable, B:comparable):string = if (A = B) then "yes" else "no"
    On(V:logic):string = if (V?) then "on" else "off"
    Near(A:float, B:float):string = if (IsAlmostEqual[A, B, 0.001]) then "ok" else "ng {A}"

    Sizes():void =
        C := color_block{}
        Say("color default", Size(C.GetDesiredSize()))
        C.SetDesiredSize(vector2{X := 64.0, Y := 20.0})
        Say("color set", Size(C.GetDesiredSize()))
        C.SetDesiredSize(vector2{X := -5.0})
        Say("color minus", Size(C.GetDesiredSize()))
        D := color_block{DefaultDesiredSize := vector2{X := 120.0, Y := 12.5}}
        Say("color init", Size(D.GetDesiredSize()))
        C.SetDesiredSize(D.GetDesiredSize())
        Say("color copy", Size(C.GetDesiredSize()))
        C.SetOpacity(0.25)
        Say("color opacity", Near(C.GetOpacity(), 0.25))
        C.SetColor(NamedColors.Red)
        Say("color same", Same(C.GetColor(), NamedColors.Red))

    Texts():void =
        T := text_block{}
        Say("text default", "[{T.GetText()}] {T.GetTextSize()} {T.GetTextOpacity()}")
        Say("text black", Same(T.GetTextColor(), NamedColors.Black))
        Say("shadow default", "{Near(T.GetShadowOpacity(), 0.0)} {Opt(T.GetShadowOffset())}")
        T.SetText(ap_t("日本語"))
        T.SetTextSize(48.0)
        T.SetTextOpacity(0.5)
        T.SetJustification(text_justification.Right)
        T.SetOverflowPolicy(text_overflow_policy.Ellipsis)
        T.SetShadowOffset(option{vector2{X := 2.0, Y := 3.0}})
        T.SetShadowOpacity(0.75)
        Say("text set", "[{T.GetText()}] {T.GetTextSize()} {T.GetTextOpacity()}")
        Say("text enum", "{Same(T.GetJustification(), text_justification.Right)} {Same(T.GetOverflowPolicy(), text_overflow_policy.Ellipsis)}")
        Say("shadow set", Opt(T.GetShadowOffset()))
        T.SetShadowOffset(false)
        Say("shadow clear", Opt(T.GetShadowOffset()))

    Sliders():void =
        S := slider_regular{}
        Say("slider default", "{S.GetValue()} {S.GetMinValue()} {S.GetMaxValue()} {Near(S.GetStepSize(), 0.01)}")
        S.SetMaxValue(10.0)
        S.SetStepSize(2.0)
        S.SetValue(5.0)
        Say("slider set", "{S.GetValue()} {S.GetStepSize()}")
        S.SetValue(50.0)
        Say("slider over", "{S.GetValue()}")
        S.SetValue(8.0)
        S.SetMaxValue(5.0)
        Say("slider max down", "{S.GetMaxValue()} {S.GetValue()}")
        S.SetMinValue(6.0)
        Say("slider min up", "{S.GetMinValue()} {S.GetMaxValue()} {S.GetValue()}")
        S.SetStepSize(-1.0)
        Say("slider step minus", "{S.GetStepSize()}")

    Parents():void =
        A := text_block{}
        B := canvas{}
        Inner := overlay{Slots := array{overlay_slot{Widget := A}}}
        Say("parent alone", if (B.GetParentWidget[]) then "some" else "none")
        B.AddWidget(canvas_slot{Widget := Inner})
        Say("parent in", if (P := Inner.GetParentWidget[], P = B) then "same" else "none")
        Say("root off screen", if (A.GetRootWidget[]) then "some" else "none")
        B.RemoveWidget(Inner)
        Say("parent out", if (Inner.GetParentWidget[]) then "some" else "none")
        Say("vis", Same(A.GetVisibility(), widget_visibility.Visible))
        Inner.SetEnabled(false)
        Say("enabled", "{On(A.IsEnabled())} {On(Inner.IsEnabled())}")

    OnBegin<override>()<suspends>:void =
        Sizes()
        Texts()
        Sliders()
        Parents()
        Grow := color_block{DefaultColor := MakeColorFromHex("3CB44B"), DefaultDesiredSize := vector2{X := 200.0, Y := 100.0}}
        GrowFixed := color_block{DefaultColor := MakeColorFromHex("E6194B"), DefaultDesiredSize := vector2{X := 200.0, Y := 100.0}}
        Negative := color_block{DefaultColor := MakeColorFromHex("4363D8"), DefaultDesiredSize := vector2{X := 40.0, Y := 40.0}}
        Grow.SetDesiredSize(vector2{X := 400.0, Y := 50.0})
        GrowFixed.SetDesiredSize(vector2{X := 400.0, Y := 50.0})
        Root := canvas:
            Slots := array:
                MakeCanvasSlot(Lines, vector2{X := 40.0, Y := 20.0})
                MakeCanvasSlot(Grow, vector2{X := 1000.0, Y := 100.0})
                MakeCanvasSlot(GrowFixed, vector2{X := 1000.0, Y := 300.0}, ?Size := vector2{X := 60.0, Y := 70.0})
                MakeCanvasSlot(Negative, vector2{X := 1500.0, Y := 600.0}, ?Alignment := vector2{X := 1.0, Y := 0.5}, ?ZOrder := 2)
        for (P : GetPlayspace().GetPlayers(), UI := GetPlayerUI[P]):
            UI.AddWidget(Root)
            Say("root on screen", if (R := Lines.GetRootWidget[], R = Root) then "same" else "none")
