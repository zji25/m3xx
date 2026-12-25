mod common;

use common::{at, model, models, rational, s4_closure, s5_closure};
use m3xx_engine::formula::{
    agree, always, and, commonly_known, event, eventually, implies, knows, next, not, or,
    posterior_is, until,
};
use m3xx_engine::{
    run, Engine, Flow, Formula, FormulaError, Model, ModelInput, Runs, Shift, Term, Trace, Tree, Q,
};
use proptest::prelude::*;

fn truth_on(input: &ModelInput, tree: &Tree, formula: &Formula) -> Vec<Vec<String>> {
    let model = Model::from_input(input).unwrap();
    let truth = Runs::new(&model, tree).evaluate(formula).unwrap();
    truth.iter().map(|worlds| model.labels_of(worlds)).collect()
}

fn truth(input: &ModelInput, formula: &Formula) -> Vec<String> {
    let tree = run(input).unwrap().tree;
    truth_on(input, &tree, formula).iter().map(|worlds| worlds.concat()).collect()
}

fn holds(input: &ModelInput, formula: &Formula, world: &str, round: usize) -> bool {
    truth(input, formula)[round].contains(world)
}

fn agreement(input: &ModelInput) -> Formula {
    agree(&Model::from_input(input).unwrap())
}

fn q(agent: usize) -> Term {
    Term::Posterior { agent, coord: 0 }
}

fn value(v: &str) -> Term {
    Term::Value(v.parse().unwrap())
}

fn is(agent: usize, v: &str) -> Formula {
    posterior_is(agent, &[v.parse().unwrap()])
}

fn settles(formula: Formula) -> Formula {
    eventually(always(formula))
}

const EXAMPLE_A: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2"],["3","4"]],
        [["1","2","3"],["4"]]
    ],
    "target": [["1"],["1"],["0"],["0"]],
    "true_world": "1"
}"#;

fn a() -> Formula {
    event(["1", "2"])
}

#[test]
fn agent_1_foresees_a_finding_that_agent_2_cannot() {
    let input = model(EXAMPLE_A);
    let finds_out = eventually(knows(1, a()));
    assert!(!holds(&input, &knows(1, a()), "1", 0));
    assert!(holds(&input, &knows(0, finds_out.clone()), "1", 0));
    assert!(!holds(&input, &knows(1, finds_out), "1", 0));
    let whether = or(knows(1, a()), knows(1, not(a())));
    assert!(holds(&input, &knows(1, eventually(whether)), "1", 0));
}

#[test]
fn knowledge_about_knowledge_can_expire() {
    let input = model(EXAMPLE_A);
    let ignorance = knows(0, not(knows(1, a())));
    assert!(holds(&input, &ignorance, "1", 0));
    assert!(!holds(&input, &always(ignorance), "1", 0));
}

#[test]
fn an_announcement_teaches() {
    let input = model(EXAMPLE_A);
    assert!(holds(&input, &eventually(knows(1, a())), "1", 0));
    assert!(!holds(&input, &implies(eventually(knows(1, a())), knows(1, a())), "1", 0));
}

const EXAMPLE_C: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2"],["3","4"]],
        [["1","2","3"],["4"]]
    ],
    "target": [["1"],["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn an_agent_can_know_that_they_will_agree_but_not_on_what() {
    let input = model(EXAMPLE_C);
    let will_agree = settles(agreement(&input));
    let on = |v| settles(and(is(0, v), is(1, v)));
    assert!(holds(&input, &knows(0, on("1/2")), "1", 0));
    assert!(holds(&input, &knows(1, will_agree), "1", 0));
    assert!(!holds(&input, &knows(1, on("1/2")), "1", 0));
    assert!(holds(&input, &knows(1, or(on("1/2"), on("1"))), "1", 0));
    assert!(holds(&input, &knows(1, on("1/2")), "1", 3));
}

#[test]
fn an_agent_can_know_what_another_cannot_foresee() {
    let input = model(EXAMPLE_C);
    let on_half = settles(and(is(0, "1/2"), is(1, "1/2")));
    assert!(holds(&input, &knows(0, not(knows(1, on_half))), "1", 0));
}

#[test]
fn each_operator_reads_the_rounds_it_names() {
    let input = model(EXAMPLE_C);
    let two_thirds = is(1, "2/3");
    assert_eq!(truth(&input, &two_thirds), ["123", "123", "123", "", ""]);
    assert_eq!(truth(&input, &next(two_thirds.clone())), ["123", "123", "", "", ""]);
    assert_eq!(truth(&input, &eventually(two_thirds.clone())), ["123", "123", "123", "", ""]);
    assert_eq!(truth(&input, &always(two_thirds.clone())), [""; 5]);
    assert_eq!(truth(&input, &always(not(two_thirds.clone()))), ["4", "4", "4", "1234", "1234"]);
    let until_one = until(two_thirds, is(1, "1"));
    assert_eq!(truth(&input, &until_one), ["3", "3", "3", "3", "3"]);
    assert_eq!(truth(&input, &Formula::Stable), ["", "", "4", "1234", "1234"]);
}

#[test]
fn until_needs_its_first_half_at_every_round_before() {
    let input = model(EXAMPLE_C);
    assert_eq!(truth(&input, &until(event(["1"]), is(1, "1/2"))), ["1", "1", "1", "12", "12"]);
}

#[test]
fn posteriors_compare_by_value() {
    let input = model(EXAMPLE_C);
    let less = |a, b| Formula::Less(a, b);
    assert_eq!(truth(&input, &less(q(0), q(1)))[0], "123");
    assert_eq!(truth(&input, &less(q(1), q(0)))[0], "4");
    assert_eq!(truth(&input, &less(value("1/2"), q(1)))[0], "123");
    assert_eq!(truth(&input, &less(value("2/3"), q(1)))[0], "");
    assert_eq!(truth(&input, &Formula::Equal(q(1), value("4/6")))[0], "123");
}

const SPLIT: &str = r#"{
    "worlds": ["1","2","3","4","5","6"],
    "prior": ["1/6","1/6","1/6","1/6","1/6","1/6"],
    "partitions": [
        [["1","2"],["3","4"],["5","6"]],
        [["1"],["2","3"],["4","5"],["6"]]
    ],
    "target": [["1"],["0"],["1"],["1"],["1"],["0"]],
    "true_world": "2"
}"#;

#[test]
fn agreement_can_be_temporary() {
    let input = model(SPLIT);
    let equal = agreement(&input);
    assert!(holds(&input, &equal, "2", 0));
    assert!(!holds(&input, &next(equal.clone()), "2", 0));
    assert!(holds(&input, &settles(equal.clone()), "2", 0));
    assert!(!holds(&input, &implies(equal.clone(), always(equal)), "2", 0));
}

const BELIEF_CHAIN: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/3","1/3","1/3"],
    "partitions": [[], []],
    "relations": [
        [["1","2"],["2","3"]],
        [["1","2"],["1","3"],["2","2"],["2","3"],["3","2"],["3","3"]]
    ],
    "target": [["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn a_silent_agent_knows_everything_and_compares_with_nothing() {
    let input = model(BELIEF_CHAIN);
    let never = event::<&str>([]);
    assert_eq!(truth(&input, &Formula::Silent(0)), ["3", "123", "123"]);
    assert_eq!(truth(&input, &knows(0, never)), ["3", "123", "123"]);
    assert_eq!(truth(&input, &Formula::Equal(q(0), q(0))), ["12", "", ""]);
    assert_eq!(truth(&input, &Formula::Less(q(0), value("5"))), ["12", "", ""]);
    assert_eq!(truth(&input, &agreement(&input)), ["", "", ""]);
}

#[test]
fn a_belief_can_be_false() {
    let input = model(BELIEF_CHAIN);
    let elsewhere = event(["2"]);
    assert!(holds(&input, &knows(0, elsewhere.clone()), "1", 0));
    assert!(!holds(&input, &elsewhere, "1", 0));
}

#[test]
fn a_world_outside_the_first_public_set_has_no_run() {
    let engine = Engine::new(&model(EXAMPLE_C)).unwrap();
    let drop = Shift::DropWorld { label: "2".to_string(), flow: Flow::Spread, toward: None };
    let public_set = ["1", "2", "3"].map(String::from);
    let (next_model, segment) = engine.resume_shifted(&public_set, &[drop]).unwrap();
    let everywhere = truth_on(&next_model, &segment.tree, &Formula::And(vec![]));
    assert!(everywhere.iter().all(|worlds| *worlds == ["1", "3"]));
    let nowhere = truth_on(&next_model, &segment.tree, &event(["4"]));
    assert!(nowhere.iter().all(|worlds| worlds.is_empty()));
    let sure = truth_on(&next_model, &segment.tree, &knows(1, event(["1", "3"])));
    assert_eq!(sure[0], ["1", "3"]);
}

#[test]
fn rejects_what_the_model_does_not_have() {
    let input = Model::from_input(&model(EXAMPLE_C)).unwrap();
    let tree = run(&model(EXAMPLE_C)).unwrap().tree;
    let runs = Runs::new(&input, &tree);
    let error = |formula: Formula| runs.evaluate(&formula).unwrap_err();
    assert_eq!(error(event(["9"])), FormulaError::UnknownWorld("9".to_string()));
    let no_agent = FormulaError::UnknownAgent { agent: 2, num_agents: 2 };
    assert_eq!(error(knows(2, a())), no_agent);
    assert_eq!(error(Formula::Silent(2)), no_agent);
    assert_eq!(error(Formula::Less(q(2), value("1"))), no_agent);
    let beyond = Term::Posterior { agent: 0, coord: 1 };
    assert_eq!(
        error(always(Formula::Equal(value("1"), beyond))),
        FormulaError::UnknownCoordinate { coord: 1, arity: 1 }
    );
}

#[test]
fn formulas_travel_as_json() {
    let formula = knows(0, eventually(and(Formula::Equal(q(1), value("1/2")), Formula::Stable)));
    let json = concat!(
        r#"{"knows":[0,{"eventually":{"and":["#,
        r#"{"equal":[{"posterior":{"agent":1,"coord":0}},{"value":"1/2"}]},"stable"]}}]}"#
    );
    assert_eq!(serde_json::to_string(&formula).unwrap(), json);
    assert_eq!(serde_json::from_str::<Formula>(json).unwrap(), formula);
}

fn everywhere(input: &ModelInput, tree: &Tree, formula: &Formula) -> bool {
    truth_on(input, tree, formula).iter().all(|worlds| worlds.len() == input.worlds.len())
}

fn vector_known(posteriors: &[Vec<Q>]) -> Formula {
    let all = posteriors.iter().enumerate();
    commonly_known(Formula::And(all.map(|(i, v)| posterior_is(i, v)).collect()))
}

#[derive(Clone, Debug)]
enum Shape {
    Event(Vec<bool>),
    Is(usize, u32),
    Below(usize, usize),
    Silent(usize),
    Stable,
    Not(Box<Shape>),
    And(Box<Shape>, Box<Shape>),
    Knows(usize, Box<Shape>),
    CommonlyKnown(Box<Shape>),
    Next(Box<Shape>),
    Always(Box<Shape>),
    Eventually(Box<Shape>),
    Until(Box<Shape>, Box<Shape>),
}

fn shapes() -> impl Strategy<Value = Shape> {
    let leaf = prop_oneof![
        prop::collection::vec(any::<bool>(), 6).prop_map(Shape::Event),
        (0usize..3, 0u32..=3).prop_map(|(i, v)| Shape::Is(i, v)),
        (0usize..3, 0usize..3).prop_map(|(i, j)| Shape::Below(i, j)),
        (0usize..3).prop_map(Shape::Silent),
        Just(Shape::Stable),
    ];
    leaf.prop_recursive(4, 16, 2, |inner| {
        let one = || inner.clone().prop_map(Box::new);
        prop_oneof![
            one().prop_map(Shape::Not),
            (one(), one()).prop_map(|(f, g)| Shape::And(f, g)),
            (0usize..3, one()).prop_map(|(i, f)| Shape::Knows(i, f)),
            one().prop_map(Shape::CommonlyKnown),
            one().prop_map(Shape::Next),
            one().prop_map(Shape::Always),
            one().prop_map(Shape::Eventually),
            (one(), one()).prop_map(|(f, g)| Shape::Until(f, g)),
        ]
    })
}

fn build(shape: &Shape, input: &ModelInput) -> Formula {
    let agent = |i: &usize| i % input.partitions.len();
    let of = |shape: &Shape| build(shape, input);
    match shape {
        Shape::Event(members) => {
            event(input.worlds.iter().zip(members).filter(|(_, &member)| member).map(|(w, _)| w))
        }
        Shape::Is(i, v) => Formula::Equal(q(agent(i)), Term::Value(rational(*v, 2))),
        Shape::Below(i, j) => Formula::Less(q(agent(i)), q(agent(j))),
        Shape::Silent(i) => Formula::Silent(agent(i)),
        Shape::Stable => Formula::Stable,
        Shape::Not(f) => not(of(f)),
        Shape::And(f, g) => and(of(f), of(g)),
        Shape::Knows(i, f) => knows(agent(i), of(f)),
        Shape::CommonlyKnown(f) => commonly_known(of(f)),
        Shape::Next(f) => next(of(f)),
        Shape::Always(f) => always(of(f)),
        Shape::Eventually(f) => eventually(of(f)),
        Shape::Until(f, g) => until(of(f), of(g)),
    }
}

fn any_frame(links: common::Links) -> common::Links {
    links
}

proptest! {
    #[test]
    fn formulas_say_what_the_runs_show(
        input in models(any_frame),
        members in prop::collection::vec(any::<bool>(), 6),
    ) {
        let tree = run(&input).unwrap().tree;
        let fact = build(&Shape::Event(members.clone()), &input);
        let will_agree = settles(agreement(&input));
        let at_every = |formula: &Formula| truth_on(&input, &tree, formula);
        let agreed = at_every(&agreement(&input));
        let stable = at_every(&Formula::Stable);
        for world in &input.worlds {
            let Trace { rounds, outcomes, .. } = run(&at(&input, world)).unwrap();
            for (t, round) in rounds.iter().enumerate() {
                prop_assert_eq!(agreed[t].contains(world), round.agreed);
                prop_assert_eq!(stable[t].contains(world), round.stable);
                let known = at_every(&vector_known(&round.posteriors));
                prop_assert_eq!(known[t].contains(world), round.posteriors_commonly_known);
                for (i, cell) in round.info_cells.iter().enumerate() {
                    let in_event = |w: &String| {
                        members[input.worlds.iter().position(|v| v == w).unwrap()]
                    };
                    let knows_fact = at_every(&knows(i, fact.clone()));
                    prop_assert_eq!(knows_fact[t].contains(world), cell.iter().all(in_event));
                    let foresees = at_every(&knows(i, will_agree.clone()));
                    let every = outcomes[t][i].iter().all(|outcome| outcome.agreed);
                    prop_assert_eq!(foresees[t].contains(world), every);
                    let silent = at_every(&Formula::Silent(i));
                    prop_assert_eq!(silent[t].contains(world), round.posteriors[i].is_empty());
                }
            }
        }
    }

    #[test]
    fn the_run_settles_and_stays_settled(input in models(any_frame)) {
        let tree = run(&input).unwrap().tree;
        let stable = Formula::Stable;
        prop_assert!(everywhere(&input, &tree, &settles(stable.clone())));
        prop_assert!(everywhere(&input, &tree, &implies(stable.clone(), always(stable))));
    }

    #[test]
    fn commonly_known_posteriors_are_final_and_come_in_the_end(input in models(any_frame)) {
        let tree = run(&input).unwrap().tree;
        for world in &input.worlds {
            let rounds = run(&at(&input, world)).unwrap().rounds;
            for round in &rounds {
                let known = vector_known(&round.posteriors);
                let lasts = implies(known.clone(), always(known));
                prop_assert!(everywhere(&input, &tree, &lasts));
            }
            let end = settles(vector_known(&rounds.last().unwrap().posteriors));
            prop_assert!(truth_on(&input, &tree, &end)[0].contains(world));
        }
    }

    #[test]
    fn it_is_common_knowledge_that_they_will_agree_on_s4(input in models(s4_closure)) {
        let tree = run(&input).unwrap().tree;
        let will_agree = settles(agreement(&input));
        prop_assert!(everywhere(&input, &tree, &commonly_known(will_agree)));
    }

    #[test]
    fn facts_once_known_stay_known(
        input in models(any_frame),
        members in prop::collection::vec(any::<bool>(), 6),
    ) {
        let tree = run(&input).unwrap().tree;
        let fact = build(&Shape::Event(members), &input);
        for i in 0..input.partitions.len() {
            let known = knows(i, fact.clone());
            prop_assert!(everywhere(&input, &tree, &implies(known.clone(), always(known))));
        }
    }

    #[test]
    fn what_is_known_of_the_next_round_is_known_then(
        input in models(any_frame),
        shape in shapes(),
    ) {
        let tree = run(&input).unwrap().tree;
        let f = build(&shape, &input);
        for i in 0..input.partitions.len() {
            let recall = implies(knows(i, next(f.clone())), next(knows(i, f.clone())));
            prop_assert!(everywhere(&input, &tree, &recall));
        }
    }

    #[test]
    fn the_operators_about_time_unfold_round_by_round(
        input in models(any_frame),
        f in shapes(),
        g in shapes(),
    ) {
        let tree = run(&input).unwrap().tree;
        let (f, g) = (build(&f, &input), build(&g, &input));
        let same = |a: Formula, b: Formula| {
            truth_on(&input, &tree, &a) == truth_on(&input, &tree, &b)
        };
        let until_g = until(f.clone(), g.clone());
        prop_assert!(same(until_g.clone(), or(g, and(f.clone(), next(until_g)))));
        prop_assert!(same(always(f.clone()), and(f.clone(), next(always(f.clone())))));
        prop_assert!(same(eventually(f.clone()), until(Formula::And(vec![]), f.clone())));
        prop_assert!(same(always(f.clone()), not(eventually(not(f)))));
    }

    #[test]
    fn common_knowledge_is_known_by_everyone_as_common_knowledge(
        input in models(any_frame),
        shape in shapes(),
    ) {
        let tree = run(&input).unwrap().tree;
        let f = build(&shape, &input);
        let common = commonly_known(f.clone());
        let everyone = (0..input.partitions.len()).map(|i| knows(i, common.clone())).collect();
        let unfolded = and(f, Formula::And(everyone));
        prop_assert_eq!(truth_on(&input, &tree, &common), truth_on(&input, &tree, &unfolded));
    }

    #[test]
    fn knowledge_is_true_and_introspective_on_s5(
        input in models(s5_closure),
        shape in shapes(),
    ) {
        let tree = run(&input).unwrap().tree;
        let f = build(&shape, &input);
        for i in 0..input.partitions.len() {
            let known = knows(i, f.clone());
            for axiom in [
                implies(known.clone(), f.clone()),
                implies(known.clone(), knows(i, known.clone())),
                implies(not(known.clone()), knows(i, not(known.clone()))),
            ] {
                prop_assert!(everywhere(&input, &tree, &axiom));
            }
        }
    }
}
