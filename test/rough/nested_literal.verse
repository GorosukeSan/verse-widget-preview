using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }

# 1 つの式に全部入れ子・途中にコメント・1 行詰め・波かっことコロンの混在
txt<localizes>(a:string):message="{a}"
MakeEverything(Names:[]string, Prices:[]int, Sel:int, Rich:logic):canvas=
    canvas{Slots:=array{
        canvas_slot{Widget:=color_block{DefaultColor:=MakeColorFromHex("#101820"),DefaultOpacity:=0.92},Anchors:=anchors{Maximum:=vector2{X:=1.0,Y:=1.0}},Offsets:=margin{},ZOrder:=0}, <# 背景 #>
        canvas_slot{Anchors:=anchors{Minimum:=vector2{X:=0.5,Y:=0.5},Maximum:=vector2{X:=0.5,Y:=0.5}},Alignment:=vector2{X:=0.5,Y:=0.5},SizeToContent:=true,Widget:=overlay{Slots:=array{
            overlay_slot{HorizontalAlignment:=horizontal_alignment.Fill,VerticalAlignment:=vertical_alignment.Fill,Widget:=color_block{DefaultColor:=if (Rich?) then NamedColors.Gold else NamedColors.DarkSlateGray}},
            overlay_slot{Padding:=margin{Left:=24.0,Top:=24.0,Right:=24.0,Bottom:=24.0},Widget:=stack_box{Orientation:=orientation.Vertical,Slots:=array{stack_box_slot{HorizontalAlignment:=horizontal_alignment.Center,Padding:=margin{Bottom:=16.0},Widget:=text_block{DefaultText:=txt("SHOP"),DefaultTextSize:=48.0,DefaultTextColor:=NamedColors.White}}}+for (I->N:Names, P := Prices[I] or 0) {
                    stack_box_slot{Padding:=margin{Top:=4.0,Bottom:=4.0},Widget:=stack_box{Orientation:=orientation.Horizontal,Slots:=array{
                        stack_box_slot{VerticalAlignment:=vertical_alignment.Center,Widget:=color_block{DefaultDesiredSize:=vector2{X:=12.0,Y:=40.0},DefaultColor:=if(I=Sel)then NamedColors.Lime else NamedColors.Gray}},
                        stack_box_slot{Distribution:=option{1.0},Padding:=margin{Left:=12.0,Right:=80.0},VerticalAlignment:=vertical_alignment.Center,Widget:=text_block{DefaultText:=txt(N),DefaultTextSize:=26.0,DefaultTextColor:=NamedColors.White}},
                        stack_box_slot{VerticalAlignment:=vertical_alignment.Center,Widget:=text_block{DefaultText:=txt(if (P=0) then "FREE" else "{P} G"),DefaultTextSize:=26.0,DefaultTextColor:=(if (P > 500) then NamedColors.Red else NamedColors.White)}}}}}}}}}}}}}

MakeShopWrong():canvas =
    MakeEverything(array{"Sword","Shield","Potion of Very Long Name","Bow"}, array{100, 800, 0}, 1, false)
