using { /Fortnite.com/Devices }
using { /Fortnite.com/UI }
using { /Verse.org/Simulation }
using { /Verse.org/Colors }
using { /Verse.org/Colors/NamedColors }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

t04_msg<localizes>(S:string):message = "{S}"
t04_head<localizes>:message = "どうぶつ図鑑 / Zoo"
t04_b_next<localizes>:message = "Next"
t04_b_cat<localizes>:message = "Add Cat"

t04_scorable := interface:
    Points():int

t04_animal := class<abstract>:
    Name:string
    var Mood:string = "calm"

    block:
        set Mood = "init:{Name}"

    Sound():string

    Describe():string = "{Name} says {Sound()}"

t04_cat := class(t04_animal, t04_scorable):
    Lives:int

    Sound<override>():string = "Meow"

    Points<override>():int = Lives

t04_dog := class(t04_animal):
    Sound<override>():string = "ワン"

    Describe<override>():string = "{(super:)Describe()} (loyal)"

t04_bird := class(t04_animal):
    Sound<override>():string = "Tweet"

    Describe<override>():string = "{(super:)Describe()}!"

MakeCat<constructor>(N:string, L:int) := t04_cat:
    Name := N
    Lives := L

MakeDog<constructor>(N:string) := t04_dog:
    Name := N

MakeBird<constructor>(N:string) := t04_bird:
    Name := N

t04_box(t:type) := class:
    var Items:[]t = array{}

    Add(X:t)<transacts>:void =
        set Items += array{X}

    Count()<transacts>:int = Items.Length

    At(I:int)<decides><transacts>:t = Items[I]

t04_pair(a:type, b:type) := class:
    Left:a
    Right:b

t04_first(Xs:[]t where t:type)<decides><transacts>:t = Xs[0]

t04_zoo_view := class:
    Zoo:t04_box(t04_animal) = t04_box(t04_animal){}
    var Index:int = 0

    NameText:text_block = text_block{DefaultTextColor := White}
    SaysText:text_block = text_block{DefaultTextColor := Yellow}
    MoodText:text_block = text_block{DefaultTextColor := White}
    KindText:text_block = text_block{DefaultTextColor := LightBlue}
    PointsText:text_block = text_block{DefaultTextColor := LightBlue}
    BoxText:text_block = text_block{DefaultTextColor := White}
    PairText:text_block = text_block{DefaultTextColor := White}
    BtnNext:button_regular = button_regular{DefaultText := t04_b_next}
    BtnCat:button_regular = button_regular{DefaultText := t04_b_cat}

    Seed():void =
        Zoo.Add(MakeCat("Tama", 9))
        Zoo.Add(MakeDog("Pochi"))
        Zoo.Add(MakeBird("Piyo"))

    Refresh():void =
        if (A := Zoo.At[Index]):
            NameText.SetText(t04_msg("Name: {A.Name}"))
            SaysText.SetText(t04_msg(A.Describe()))
            MoodText.SetText(t04_msg("Mood: {A.Mood}"))
            Kind := if (t04_cat[A]) then "cat / ネコ" else if (t04_dog[A]) then "dog / イヌ" else "other / その他"
            KindText.SetText(t04_msg("Kind: {Kind}"))
            Points := if (S := t04_scorable[A]) then "{S.Points()}" else "-"
            PointsText.SetText(t04_msg("Points: {Points}"))
        BoxText.SetText(t04_msg("Box: {Zoo.Count()} items"))
        if (Head := t04_first[Zoo.Items]):
            Pair := t04_pair(string, int){Left := Head.Name, Right := Zoo.Count()}
            PairText.SetText(t04_msg("Pair: {Pair.Left}={Pair.Right}"))

    OnNext(W:widget_message):void =
        if (Next := Mod[Index + 1, Zoo.Count()]):
            set Index = Next
        Refresh()

    OnCat(W:widget_message):void =
        Zoo.Add(MakeCat("Cat{Zoo.Count() + 1}", 10 - Zoo.Count()))
        Refresh()

    Build():canvas =
        Seed()
        Refresh()
        BtnNext.OnClick().Subscribe(OnNext)
        BtnCat.OnClick().Subscribe(OnCat)
        canvas:
            Slots := array:
                canvas_slot:
                    Anchors := anchors{Minimum := vector2{X := 0.0, Y := 1.0}, Maximum := vector2{X := 0.0, Y := 1.0}}
                    Alignment := vector2{X := 0.0, Y := 1.0}
                    Offsets := margin{Left := 50.0, Bottom := 80.0}
                    SizeToContent := true
                    Widget := stack_box:
                        Orientation := orientation.Vertical
                        Slots := array:
                            stack_box_slot{Widget := text_block{DefaultText := t04_head, DefaultTextColor := Orange}}
                            stack_box_slot{Widget := NameText}
                            stack_box_slot{Widget := SaysText}
                            stack_box_slot{Widget := MoodText}
                            stack_box_slot{Widget := KindText}
                            stack_box_slot{Widget := PointsText}
                            stack_box_slot{Widget := BoxText}
                            stack_box_slot{Widget := PairText}
                            stack_box_slot:
                                Padding := margin{Top := 10.0}
                                Widget := stack_box:
                                    Orientation := orientation.Horizontal
                                    Slots := array:
                                        stack_box_slot{Widget := BtnNext}
                                        stack_box_slot{Widget := BtnCat}

t04_device := class(creative_device):
    var Views:[]t04_zoo_view = array{}

    OnBegin<override>()<suspends>:void =
        for (P : GetPlayspace().GetPlayers()):
            if (UI := GetPlayerUI[P]):
                View := t04_zoo_view{}
                set Views += array{View}
                UI.AddWidget(View.Build())
