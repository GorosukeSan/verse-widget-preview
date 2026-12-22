using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }

skill_title<localizes>:message = "スキルツリー / Skill Tree"
skill_points_label<localizes>(Points:int):message = "スキルポイント / Skill points: {Points}"
skill_state_locked<localizes>:message = "ロック中 / Locked"
skill_state_available<localizes>(Cost:int):message = "習得可能 / Available: {Cost} SP"
skill_state_learned<localizes>:message = "習得済み / Learned"
skill_feedback_none<localizes>:message = ""
skill_feedback_locked<localizes>:message = "まだ習得できません / Not learnable yet"
skill_feedback_poor<localizes>:message = "ポイント不足 / Not enough points"
skill_feedback_done<localizes>(Name:message):message = "習得 / Learned: {Name}"

skill_slash<localizes>:message = "斬撃 / Slash"
skill_dash<localizes>:message = "ダッシュ / Dash"
skill_whirl<localizes>:message = "回転斬り / Whirlwind"
skill_blink<localizes>:message = "瞬間移動 / Blink"
skill_final<localizes>:message = "奥義 / Ultimate"

node_state := enum:
    Locked
    Available
    Learned

skill_node := struct<computes>:
    Id:int
    Tier:int
    Name:message
    Cost:int
    Requires:[]int

SkillNodes()<computes>:[]skill_node =
    array:
        skill_node{Id := 1, Tier := 0, Name := skill_slash, Cost := 1, Requires := array{}}
        skill_node{Id := 2, Tier := 0, Name := skill_dash, Cost := 1, Requires := array{}}
        skill_node{Id := 3, Tier := 1, Name := skill_whirl, Cost := 2, Requires := array{1}}
        skill_node{Id := 4, Tier := 1, Name := skill_blink, Cost := 2, Requires := array{2}}
        skill_node{Id := 5, Tier := 2, Name := skill_final, Cost := 3, Requires := array{3, 4}}

# Succeeds only if Test succeeds for every item.
AllOf(Items:[]t, Test:type{_(:t)<transacts><decides>:void} where t:type)<transacts><decides>:void =
    for (Item : Items):
        Test[Item]

# Keeps the items whose Test succeeds.
Filter(Items:[]t, Test:type{_(:t)<transacts><decides>:void} where t:type)<transacts>:[]t =
    for (Item : Items, Test[Item]):
        Item

tier_test := class:
    Tier:int

    Matches(View:skill_node_view)<transacts><decides>:void =
        View.Node.Tier = Tier

skill_node_view := class:
    Node:skill_node
    OnPick:(int)->void
    Button:button_regular
    StateText:text_block = text_block{DefaultText := skill_state_locked, DefaultTextColor := Gray}

    HandleClick(Message:widget_message):void =
        OnPick(Node.Id)

    ShowState(State:node_state):void =
        case (State):
            node_state.Locked =>
                StateText.SetText(skill_state_locked)
                StateText.SetTextColor(Gray)
            node_state.Available =>
                StateText.SetText(skill_state_available(Node.Cost))
                StateText.SetTextColor(Yellow)
            node_state.Learned =>
                StateText.SetText(skill_state_learned)
                StateText.SetTextColor(Green)

    ToWidget():widget =
        stack_box:
            Orientation := orientation.Vertical
            Slots := array:
                stack_box_slot{Widget := Button}
                stack_box_slot{Widget := StateText, Padding := margin{Top := 4.0}}

skill_tree_view := class:
    UI:player_ui
    var Points:int
    var Learned:[int]logic = map{}
    var Views:[]skill_node_view = array{}
    PointsText:text_block = text_block{DefaultText := skill_feedback_none, DefaultTextColor := Yellow}
    FeedbackText:text_block = text_block{DefaultText := skill_feedback_none, DefaultTextColor := Red}
    var Root:?canvas = false

    IsLearned(Id:int)<transacts><decides>:void =
        Learned[Id]?

    StateOf(Node:skill_node)<transacts>:node_state =
        if (IsLearned[Node.Id]):
            node_state.Learned
        else if (AllOf[Node.Requires, IsLearned]):
            node_state.Available
        else:
            node_state.Locked

    ViewsInTier(Tier:int)<transacts>:[]skill_node_view =
        Filter(Views, tier_test{Tier := Tier}.Matches)

    Show():void =
        set Views = for (Node : SkillNodes()):
            skill_node_view{Node := Node, OnPick := Pick, Button := button_regular{DefaultText := Node.Name}}
        for (View : Views):
            View.Button.OnClick().Subscribe(View.HandleClick)
        Columns:[]stack_box_slot = for (Tier := 0..2):
            stack_box_slot:
                Padding := margin{Right := 32.0}
                VerticalAlignment := vertical_alignment.Top
                Widget := stack_box:
                    Orientation := orientation.Vertical
                    Slots := for (View : ViewsInTier(Tier)):
                        stack_box_slot{Widget := View.ToWidget(), Padding := margin{Bottom := 16.0}}
        Header:[]stack_box_slot = array:
            stack_box_slot{Widget := text_block{DefaultText := skill_title, DefaultTextColor := White}, Padding := margin{Bottom := 8.0}}
            stack_box_slot{Widget := PointsText, Padding := margin{Bottom := 16.0}}
        Footer:[]stack_box_slot = array{stack_box_slot{Widget := FeedbackText, Padding := margin{Top := 8.0}}}
        Body := stack_box:
            Orientation := orientation.Vertical
            Slots := Header + array{stack_box_slot{Widget := stack_box{Orientation := orientation.Horizontal, Slots := Columns}}} + Footer
        Panel := canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}
                    Alignment := vector2{X := 0.5, Y := 0.5}
                    SizeToContent := true
                    Widget := Body
        set Root = option{Panel}
        UI.AddWidget(Panel, player_ui_slot{InputMode := ui_input_mode.All})
        Refresh()

    Pick(Id:int):void =
        for (View : Views, View.Node.Id = Id):
            Node := View.Node
            State := StateOf(Node)
            if (State = node_state.Locked):
                FeedbackText.SetText(skill_feedback_locked)
            else if (State = node_state.Available):
                if (Points >= Node.Cost, set Points -= Node.Cost, set Learned[Id] = true):
                    FeedbackText.SetText(skill_feedback_done(Node.Name))
                else:
                    FeedbackText.SetText(skill_feedback_poor)
        Refresh()

    Refresh():void =
        PointsText.SetText(skill_points_label(Points))
        for (View : Views):
            View.ShowState(StateOf(View.Node))

    Hide():void =
        if (Panel := Root?):
            UI.RemoveWidget(Panel)
        set Root = false

skill_tree_device := class(creative_device):
    @editable StartingPoints:int = 4
    var Trees:[player]skill_tree_view = map{}

    OnBegin<override>()<suspends>:void =
        for (Player : GetPlayspace().GetPlayers()):
            if (not Trees[Player], UI := GetPlayerUI[Player]):
                Tree := skill_tree_view{UI := UI, Points := StartingPoints}
                if (set Trees[Player] = Tree):
                    Tree.Show()
