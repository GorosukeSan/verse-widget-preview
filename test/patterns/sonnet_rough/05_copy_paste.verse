using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

party_picker_device := class(creative_device):

    var SelectedT : ?text_block = false
    var KnightStatus : ?text_block = false
    var MageStatus : ?text_block = false
    var ArcherStatus : ?text_block = false
    var HealerStatus : ?text_block = false
    var ThiefStatus : ?text_block = false

    Msg<localizes>(S : string) : message = "{S}"

    BuildKnightPanel() : stack_box =
        NameT := text_block{DefaultText := Msg("騎士 Knight"), DefaultTextColor := Red}
        StatT := text_block{DefaultText := Msg("HP: 120  ATK: 30"), DefaultTextColor := White}
        StatusT := text_block{DefaultText := Msg("未選択 Not picked"), DefaultTextColor := Gray}
        set KnightStatus = option{StatusT}
        PickB := button_regular{DefaultText := Msg("選ぶ Pick Knight")}
        PickB.OnClick().Subscribe(OnPickKnight)
        stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := NameT}, stack_box_slot{Widget := StatT}, stack_box_slot{Widget := StatusT}, stack_box_slot{Widget := PickB}}}

    BuildMagePanel() : stack_box =
        NameT := text_block{DefaultText := Msg("魔法使い Mage"), DefaultTextColor := Blue}
        StatT := text_block{DefaultText := Msg("HP: 60  ATK: 55"), DefaultTextColor := White}
        StatusT := text_block{DefaultText := Msg("未選択 Not picked"), DefaultTextColor := Gray}
        set MageStatus = option{StatusT}
        PickB := button_regular{DefaultText := Msg("選ぶ Pick Mage")}
        PickB.OnClick().Subscribe(OnPickMage)
        stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := NameT}, stack_box_slot{Widget := StatT}, stack_box_slot{Widget := StatusT}, stack_box_slot{Widget := PickB}}}

    BuildArcherPanel() : stack_box =
        NameT := text_block{DefaultText := Msg("弓使い Archer"), DefaultTextColor := Green}
        StatT := text_block{DefaultText := Msg("HP: 80  ATK: 40"), DefaultTextColor := White}
        StatusT := text_block{DefaultText := Msg("未選択 Not picked"), DefaultTextColor := Gray}
        set ArcherStatus = option{StatusT}
        PickB := button_regular{DefaultText := Msg("選ぶ Pick Archer")}
        PickB.OnClick().Subscribe(OnPickArcher)
        stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := NameT}, stack_box_slot{Widget := StatT}, stack_box_slot{Widget := StatusT}, stack_box_slot{Widget := PickB}}}

    BuildHealerPanel() : stack_box =
        NameT := text_block{DefaultText := Msg("僧侶 Healer"), DefaultTextColor := White}
        StatT := text_block{DefaultText := Msg("HP: 70  ATK: 15"), DefaultTextColor := White}
        StatusT := text_block{DefaultText := Msg("未選択 Not picked"), DefaultTextColor := Gray}
        set HealerStatus = option{StatusT}
        PickB := button_regular{DefaultText := Msg("選ぶ Pick Healer")}
        PickB.OnClick().Subscribe(OnPickHealer)
        stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := NameT}, stack_box_slot{Widget := StatT}, stack_box_slot{Widget := StatusT}, stack_box_slot{Widget := PickB}}}

    BuildThiefPanel() : stack_box =
        NameT := text_block{DefaultText := Msg("盗賊 Thief"), DefaultTextColor := Purple}
        StatT := text_block{DefaultText := Msg("HP: 65  ATK: 35"), DefaultTextColor := White}
        StatusT := text_block{DefaultText := Msg("未選択 Not picked"), DefaultTextColor := Gray}
        set ThiefStatus = option{StatusT}
        PickB := button_regular{DefaultText := Msg("選ぶ Pick Thief")}
        PickB.OnClick().Subscribe(OnPickThief)
        stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := NameT}, stack_box_slot{Widget := StatT}, stack_box_slot{Widget := StatusT}, stack_box_slot{Widget := PickB}}}

    OnPickKnight(Msg2 : widget_message) : void =
        if (T := SelectedT?):
            T.SetText(Msg("選択中 Selected: 騎士 Knight"))
        if (S := KnightStatus?):
            S.SetText(Msg("選択済み Picked"))
        if (S := MageStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ArcherStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := HealerStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ThiefStatus?):
            S.SetText(Msg("未選択 Not picked"))

    OnPickMage(Msg2 : widget_message) : void =
        if (T := SelectedT?):
            T.SetText(Msg("選択中 Selected: 魔法使い Mage"))
        if (S := KnightStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := MageStatus?):
            S.SetText(Msg("選択済み Picked"))
        if (S := ArcherStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := HealerStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ThiefStatus?):
            S.SetText(Msg("未選択 Not picked"))

    OnPickArcher(Msg2 : widget_message) : void =
        if (T := SelectedT?):
            T.SetText(Msg("選択中 Selected: 弓使い Archer"))
        if (S := KnightStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := MageStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ArcherStatus?):
            S.SetText(Msg("選択済み Picked"))
        if (S := HealerStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ThiefStatus?):
            S.SetText(Msg("未選択 Not picked"))

    OnPickHealer(Msg2 : widget_message) : void =
        if (T := SelectedT?):
            T.SetText(Msg("選択中 Selected: 僧侶 Healer"))
        if (S := KnightStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := MageStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ArcherStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := HealerStatus?):
            S.SetText(Msg("選択済み Picked"))
        if (S := ThiefStatus?):
            S.SetText(Msg("未選択 Not picked"))

    OnPickThief(Msg2 : widget_message) : void =
        if (T := SelectedT?):
            T.SetText(Msg("選択中 Selected: 盗賊 Thief"))
        if (S := KnightStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := MageStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ArcherStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := HealerStatus?):
            S.SetText(Msg("未選択 Not picked"))
        if (S := ThiefStatus?):
            S.SetText(Msg("選択済み Picked"))

    OnBegin<override>()<suspends> : void =
        if (P := GetPlayspace().GetPlayers()[0], PUI := GetPlayerUI[P]):
            Title := text_block{DefaultText := Msg("パーティ編成 / Pick your hero"), DefaultTextColor := Yellow}
            Sel := text_block{DefaultText := Msg("選択中 Selected: なし None"), DefaultTextColor := Orange}
            set SelectedT = option{Sel}
            Row := stack_box{Orientation := orientation.Horizontal, Slots := array{stack_box_slot{Widget := BuildKnightPanel()}, stack_box_slot{Widget := BuildMagePanel()}, stack_box_slot{Widget := BuildArcherPanel()}, stack_box_slot{Widget := BuildHealerPanel()}, stack_box_slot{Widget := BuildThiefPanel()}}}
            Col := stack_box{Orientation := orientation.Vertical, Slots := array{stack_box_slot{Widget := Title}, stack_box_slot{Widget := Row}, stack_box_slot{Widget := Sel}}}
            PUI.AddWidget(canvas{Slots := array{canvas_slot{Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.5}, Maximum := vector2{X := 0.5, Y := 0.5}}, Alignment := vector2{X := 0.5, Y := 0.5}, SizeToContent := true, Widget := Col}}})
