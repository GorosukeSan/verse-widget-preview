using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

args04_text<localizes>(S:string):message = "{S}"

# Two renderers that can be passed as arguments.
Plain04<localizes>(N:int):message = "受注 / Accepted: {N}"
Stars04<localizes>(N:int):message = "★ x{N}"

Show04(Target:text_block, Value:int, Render:type{_(:int):message}):void =
    Target.SetText(Render(Value))

# Parametric helpers.
FirstOr04(Items:[]t, Fallback:t where t:type):t =
    if (First := Items[0]):
        First
    else:
        Fallback

Attach04(Parent:stack_box, Child:t, Gap:float where t:subtype(widget)):t =
    Parent.AddWidget(stack_box_slot:
        Widget := Child
        Padding := margin{Left := 0.0, Top := 0.0, Right := 0.0, Bottom := Gap}
        HorizontalAlignment := horizontal_alignment.Left
        VerticalAlignment := vertical_alignment.Top
    )
    Child

# Overridable method: the base class decides nothing about the format.
args04_fmt := class:
    Format(Amount:int):string = "{Amount}G"

args04_fmt_long := class(args04_fmt):
    Format<override>(Amount:int):string = "{Amount} ゴールド / gold"

# A handler that carries extra data: the quest it belongs to and who to tell.
args04_choice := class:
    Name:string
    Reward:int
    Notify:type{_(:args04_choice):void}

    OnPick(Msg:widget_message):void =
        Notify(Self)

args04_screen := class:
    SelText:text_block
    RewardText:text_block
    CountText:text_block
    TotalText:text_block
    var Selected:?args04_choice = false
    var Count:int = 0
    var Total:int = 0
    var Fmt:args04_fmt = args04_fmt{}
    var Renderer:type{_(:int):message} = Plain04
    var Fancy:logic = false

    Refresh():void =
        Names:[]string = if (C := Selected?) then array{C.Name} else array{}
        SelText.SetText(args04_text("選択 / Selected: {FirstOr04(Names, "なし / None")}"))
        if (C := Selected?):
            RewardText.SetText(args04_text("報酬 / Reward: {Fmt.Format(C.Reward)}"))
        else:
            RewardText.SetText(args04_text("報酬 / Reward: -"))
        Show04(CountText, Count, Renderer)
        TotalText.SetText(args04_text("合計 / Total: {Fmt.Format(Total)}"))

    Select(C:args04_choice):void =
        set Selected = option{C}
        Refresh()

    OnAccept(Msg:widget_message):void =
        if (C := Selected?):
            set Count += 1
            set Total += C.Reward
            Refresh()

    OnStyle(Msg:widget_message):void =
        if (Fancy?):
            set Fancy = false
            set Fmt = args04_fmt{}
            set Renderer = Plain04
        else:
            set Fancy = true
            set Fmt = args04_fmt_long{}
            set Renderer = Stars04
        Refresh()

    Build():canvas =
        Root := canvas{}
        List := stack_box{Orientation := orientation.Vertical}
        Attach04(List, text_block{DefaultText := args04_text("クエスト掲示板 / Quest Board"), DefaultTextSize := 40.0, DefaultTextColor := NamedColors.White}, 24.0)
        Quests := array:
            args04_choice{Name := "薬草集め / Herbs", Reward := 100, Notify := Select}
            args04_choice{Name := "ゴブリン退治 / Goblins", Reward := 250, Notify := Select}
            args04_choice{Name := "護衛 / Escort", Reward := 400, Notify := Select}
        for (Q : Quests):
            Btn := Attach04(List, button_regular{DefaultText := args04_text(Q.Name)}, 10.0)
            Btn.OnClick().Subscribe(Q.OnPick)
        Attach04(List, SelText, 6.0)
        Attach04(List, RewardText, 6.0)
        Attach04(List, CountText, 6.0)
        Attach04(List, TotalText, 18.0)
        AcceptBtn := Attach04(List, button_loud{DefaultText := args04_text("受ける / Accept")}, 10.0)
        StyleBtn := Attach04(List, button_quiet{DefaultText := args04_text("表示切替 / Style")}, 0.0)
        AcceptBtn.OnClick().Subscribe(OnAccept)
        StyleBtn.OnClick().Subscribe(OnStyle)
        Root.AddWidget(canvas_slot:
            Anchors := anchors{Minimum := vector2{X := 0.0, Y := 0.0}, Maximum := vector2{X := 0.0, Y := 0.0}}
            Offsets := margin{Left := 700.0, Top := 160.0, Right := 0.0, Bottom := 0.0}
            SizeToContent := true
            Alignment := vector2{X := 0.0, Y := 0.0}
            Widget := List
        )
        Root

Label04(Text:string, Size:float, Color:color):text_block =
    text_block{DefaultText := args04_text(Text), DefaultTextSize := Size, DefaultTextColor := Color}

MakeScreen04():args04_screen =
    args04_screen:
        SelText := Label04("選択 / Selected: なし / None", 26.0, NamedColors.Yellow)
        RewardText := Label04("報酬 / Reward: -", 26.0, NamedColors.White)
        CountText := Label04("受注 / Accepted: 0", 26.0, NamedColors.Cyan)
        TotalText := Label04("合計 / Total: 0G", 26.0, NamedColors.Lime)

args04_device := class(creative_device):
    var Screens:[]args04_screen = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                S := MakeScreen04()
                UI.AddWidget(S.Build())
                set Screens += array{S}
