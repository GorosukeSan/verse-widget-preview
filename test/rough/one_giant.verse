using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Fortnite.com/Characters }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Assets }

# 全部 OnBegin に書いてある・同じ形のコピペ・魔法の数字・役に立たない名前
game_manager2_new := class(creative_device):
    @editable
    Btn:button_device = button_device{}
    var a:int = 0
    var b : float = 100.0
    var t:?text_block = false
    var t2:?text_block = false
    var hp:?color_block = false
    var uis:[agent]canvas = map{}
    S2M<localizes>(s:string):message = "{s}"

    OnBegin<override>()<suspends>:void=
        Btn.InteractedWithEvent.Subscribe(Hit)
        for (p:GetPlayspace().GetPlayers()) { if (ui:=GetPlayerUI[p]) {
                c := canvas{}
                x1 := color_block{DefaultColor:=color{R:=0.02,G:=0.02,B:=0.05},DefaultOpacity:=0.8,DefaultDesiredSize:=vector2{X:=420.0,Y:=130.0}}
                c.AddWidget(canvas_slot{Anchors:=anchors{Minimum:=vector2{X:=0.0,Y:=0.0},Maximum:=vector2{X:=0.0,Y:=0.0}},Offsets:=margin{Left:=40.0,Top:=40.0,Right:=420.0,Bottom:=130.0},Widget:=x1})
                x2 := color_block{DefaultColor:=color{R:=0.2,G:=0.0,B:=0.0},DefaultDesiredSize:=vector2{X:=380.0,Y:=24.0}}
                c.AddWidget(canvas_slot{Anchors:=anchors{Minimum:=vector2{X:=0.0,Y:=0.0},Maximum:=vector2{X:=0.0,Y:=0.0}},Offsets:=margin{Left:=60.0,Top:=120.0,Right:=380.0,Bottom:=24.0},Widget:=x2})
                x3 := color_block{DefaultColor:=color{R:=0.9,G:=0.1,B:=0.1},DefaultDesiredSize:=vector2{X:=380.0 * (b / 100.0),Y:=24.0}}
                c.AddWidget(canvas_slot{Anchors:=anchors{Minimum:=vector2{X:=0.0,Y:=0.0},Maximum:=vector2{X:=0.0,Y:=0.0}},Offsets:=margin{Left:=60.0,Top:=120.0,Right:=0.0,Bottom:=0.0},SizeToContent:=true,ZOrder:=5,Widget:=x3})
                set hp = option{x3}
                tt := text_block{DefaultText:=S2M("SCORE 0"),DefaultTextColor:=NamedColors.White,DefaultTextSize:=30.0}
                c.AddWidget(canvas_slot{Anchors:=anchors{Minimum:=vector2{X:=0.0,Y:=0.0},Maximum:=vector2{X:=0.0,Y:=0.0}},Offsets:=margin{Left:=60.0,Top:=60.0},SizeToContent:=true,Widget:=tt})
                set t = option{tt}
                tt2 := text_block{DefaultText:=S2M("HP 100"),DefaultTextColor:=NamedColors.Yellow,DefaultTextSize:=20.0}
                c.AddWidget(canvas_slot{Anchors:=anchors{Minimum:=vector2{X:=0.0,Y:=0.0},Maximum:=vector2{X:=0.0,Y:=0.0}},Offsets:=margin{Left:=360.0,Top:=68.0},SizeToContent:=true,Widget:=tt2})
                set t2 = option{tt2}
                ui.AddWidget(c)
                if (set uis[p] = c) {}
        }}
        loop:
            Sleep(1.0)
            set a += 10
            if (x := t?):
                x.SetText(S2M("SCORE {a}"))

    Hit(Ag:agent):void=
        set b -= 25.0
        if (b <= 0.0) then set b = 100.0
        if (h := hp?, u := t2?):
            h.SetDesiredSize(vector2{X:=380.0*(b/100.0), Y:=24.0})
            if (b < 30.0):
                h.SetColor(NamedColors.Orange)
                u.SetText(S2M("DANGER"))
            else if (b < 60.0):
                u.SetText(S2M("HP HALF"))
            else:
                u.SetText(S2M("HP OK"))
