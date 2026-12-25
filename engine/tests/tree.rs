use m3xx_engine::{
    run, Engine, Flow, ModelInput, Outcome, Round, Shift, StateInput, Trace, Tree, Q,
};
use num_bigint::BigInt;
use num_rational::BigRational;
use proptest::prelude::*;

fn model(json: &str) -> ModelInput {
    serde_json::from_str(json).expect("valid model json")
}

fn show(value: &[Q]) -> String {
    value.iter().map(|q| q.to_string()).collect::<Vec<_>>().join(",")
}

fn at(input: &ModelInput, world: &str) -> ModelInput {
    ModelInput {
        true_world: world.to_string(),
        ..input.clone()
    }
}

fn levels(tree: &Tree) -> Vec<Vec<(String, String)>> {
    tree.levels
        .iter()
        .map(|level| level.nodes.iter().map(|n| (n.worlds.concat(), show(&n.value))).collect())
        .collect()
}

fn settled(tree: &Tree) -> Vec<Vec<String>> {
    tree.settled
        .iter()
        .map(|leaf| leaf.iter().map(|q| show(q)).collect())
        .collect()
}

fn pairs(xs: &[(&str, &str)]) -> Vec<(String, String)> {
    xs.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect()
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
fn example_c_branches_where_an_announcement_tells_worlds_apart() {
    let tree = run(&model(EXAMPLE_C)).unwrap().tree;
    assert_eq!(
        levels(&tree),
        vec![
            pairs(&[("1234", "")]),
            pairs(&[("1234", "1/2")]),
            pairs(&[("123", "2/3"), ("4", "0")]),
            pairs(&[("12", "1/2"), ("3", "1"), ("4", "0")]),
            pairs(&[("12", "1/2"), ("3", "1"), ("4", "0")]),
        ]
    );
    let speakers: Vec<Option<usize>> = tree.levels.iter().map(|l| l.speaker).collect();
    assert_eq!(speakers, [None, Some(0), Some(1), Some(0), Some(1)]);
    let parents: Vec<Vec<Option<usize>>> = tree
        .levels
        .iter()
        .map(|l| l.nodes.iter().map(|n| n.parent).collect())
        .collect();
    assert_eq!(
        parents,
        vec![
            vec![None],
            vec![Some(0)],
            vec![Some(0), Some(0)],
            vec![Some(0), Some(0), Some(1)],
            vec![Some(0), Some(1), Some(2)],
        ]
    );
    assert_eq!(settled(&tree), vec![vec!["1/2"; 2], vec!["1"; 2], vec!["0"; 2]]);
}

#[test]
fn children_sit_together_even_when_their_worlds_interleave() {
    let tree = run(&model(
        r#"{
            "worlds": ["1","2","3","4"],
            "prior": ["1/4","1/4","1/4","1/4"],
            "partitions": [
                [["1","3"],["2","4"]],
                [["1"],["2"],["3"],["4"]]
            ],
            "target": [["0"],["1"],["2"],["3"]],
            "true_world": "1"
        }"#,
    ))
    .unwrap()
    .tree;
    assert_eq!(levels(&tree)[1], pairs(&[("13", "1"), ("24", "2")]));
    assert_eq!(
        levels(&tree)[2],
        pairs(&[("1", "0"), ("3", "2"), ("2", "1"), ("4", "3")])
    );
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
fn silence_at_some_worlds_of_a_node_splits_it() {
    let tree = run(&model(BELIEF_CHAIN)).unwrap().tree;
    assert_eq!(
        levels(&tree),
        vec![
            pairs(&[("123", "")]),
            pairs(&[("1", "1"), ("2", "0"), ("3", "")]),
            pairs(&[("1", ""), ("2", "1"), ("3", "0")]),
        ]
    );
    assert_eq!(settled(&tree), vec![vec!["", ""], vec!["", "1"], vec!["", "0"]]);
    for world in ["2", "3"] {
        assert_eq!(run(&at(&model(BELIEF_CHAIN), world)).unwrap().tree, tree);
    }
}

const REFUTED_BELIEF: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/3","1/3","1/3"],
    "partitions": [[["1"],["2","3"]], []],
    "relations": [null, [
        ["1","2"],["1","3"],["2","2"],["2","3"],["3","2"],["3","3"]
    ]],
    "target": [["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn silence_at_every_world_of_a_node_does_not_split_it() {
    let tree = run(&model(REFUTED_BELIEF)).unwrap().tree;
    assert_eq!(
        levels(&tree),
        vec![
            pairs(&[("123", "")]),
            pairs(&[("1", "0"), ("23", "1/2")]),
            pairs(&[("1", ""), ("23", "1/2")]),
        ]
    );
    assert_eq!(settled(&tree), vec![vec!["0", ""], vec!["1/2", "1/2"]]);
}

fn outcomes(trace: &Trace, round: usize, agent: usize) -> Vec<(Vec<String>, bool)> {
    trace.outcomes[round][agent]
        .iter()
        .map(|o| (o.posteriors.iter().map(|q| show(q)).collect(), o.agreed))
        .collect()
}

fn outcome(posteriors: &[&str], agreed: bool) -> (Vec<String>, bool) {
    (posteriors.iter().map(|q| q.to_string()).collect(), agreed)
}

#[test]
fn an_agent_can_know_that_they_will_agree_but_not_on_what() {
    let trace = run(&model(EXAMPLE_C)).unwrap();
    assert_eq!(outcomes(&trace, 0, 0), [outcome(&["1/2", "1/2"], true)]);
    let open = [outcome(&["1/2", "1/2"], true), outcome(&["1", "1"], true)];
    assert_eq!(outcomes(&trace, 0, 1), open);
    assert_eq!(outcomes(&trace, 2, 1), open);
    assert_eq!(outcomes(&trace, 3, 1), [outcome(&["1/2", "1/2"], true)]);
}

const ONE_ANNOUNCEMENT: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2"],["3","4"]],
        [["1","2","3"],["4"]]
    ],
    "target": [["1"],["1"],["0"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn an_agent_can_know_that_another_will_find_out_what_the_other_cannot_foresee() {
    let trace = run(&model(ONE_ANNOUNCEMENT)).unwrap();
    assert_eq!(show(&trace.rounds[0].posteriors[1]), "2/3");
    assert_eq!(outcomes(&trace, 0, 0), [outcome(&["1", "1"], true)]);
    assert_eq!(
        outcomes(&trace, 0, 1),
        [outcome(&["1", "1"], true), outcome(&["0", "0"], true)]
    );
}

const IRREGULAR: &str = r#"{
    "worlds": ["1","2","3","4","5","6","7","8","9"],
    "prior": ["1/9","1/9","1/9","1/9","1/9","1/9","1/9","1/9","1/9"],
    "partitions": [
        [["1","4","7"],["2","5","8"],["3","6","9"]],
        [["1","4","6","9"],["2","3","5","7","8"]],
        [["1","3","8"],["2","4","6","9"],["5","7"]]
    ],
    "target": [["0"],["1"],["1"],["0"],["0"],["1"],["1"],["0"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn runs_that_settle_on_the_same_posteriors_are_one_outcome() {
    let trace = run(&model(IRREGULAR)).unwrap();
    let possible = &trace.rounds[1].info_cells[2];
    let leaves = trace.tree.levels.last().unwrap().nodes.iter();
    assert_eq!(leaves.filter(|n| n.worlds.iter().any(|w| possible.contains(w))).count(), 2);
    assert_eq!(trace.outcomes[1][2].len(), 1);
}

#[test]
fn a_false_belief_can_foresee_an_agreement_that_never_comes() {
    let trace = run(&model(REFUTED_BELIEF)).unwrap();
    assert_eq!(outcomes(&trace, 0, 0), [outcome(&["0", ""], false)]);
    assert_eq!(outcomes(&trace, 0, 1), [outcome(&["1/2", "1/2"], true)]);
    assert_eq!(outcomes(&trace, 1, 1), []);
}

#[test]
fn an_agent_can_foresee_silence() {
    let trace = run(&model(BELIEF_CHAIN)).unwrap();
    assert_eq!(outcomes(&trace, 0, 0), [outcome(&["", "1"], false)]);
    assert_eq!(
        outcomes(&trace, 0, 1),
        [outcome(&["", "1"], false), outcome(&["", "0"], false)]
    );
}

type Links = Vec<Vec<bool>>;

fn s4_closure(mut links: Links) -> Links {
    let n = links.len();
    for w in 0..n {
        links[w][w] = true;
    }
    for via in 0..n {
        for a in 0..n {
            for b in 0..n {
                links[a][b] |= links[a][via] && links[via][b];
            }
        }
    }
    links
}

fn s5_closure(mut links: Links) -> Links {
    let n = links.len();
    for a in 0..n {
        for b in 0..n {
            links[a][b] |= links[b][a];
        }
    }
    s4_closure(links)
}

fn rational(num: u32, den: u32) -> Q {
    Q(BigRational::new(BigInt::from(num), BigInt::from(den)))
}

fn models(close: fn(Links) -> Links) -> impl Strategy<Value = ModelInput> {
    (1usize..=6, 1usize..=3, 1usize..=2)
        .prop_flat_map(|(n, num_agents, k)| {
            let row = prop::collection::vec(prop::bool::weighted(0.25), n);
            let links = prop::collection::vec(row, n);
            (
                prop::collection::vec(1u32..=5, n),
                prop::collection::vec(links, num_agents),
                prop::collection::vec(prop::collection::vec(0u32..=3, k), n),
                0..n,
            )
        })
        .prop_map(move |(weights, agents, target, true_world)| {
            let n = weights.len();
            let worlds: Vec<String> = (1..=n).map(|i| i.to_string()).collect();
            let total = weights.iter().sum();
            let relation = |links: Links| {
                let links = close(links);
                (0..n)
                    .flat_map(|a| (0..n).map(move |b| (a, b)))
                    .filter(|&(a, b)| links[a][b])
                    .map(|(a, b)| (worlds[a].clone(), worlds[b].clone()))
                    .collect()
            };
            ModelInput {
                prior: weights.iter().map(|&w| rational(w, total)).collect(),
                partitions: vec![vec![]; agents.len()],
                relations: agents.into_iter().map(|links| Some(relation(links))).collect(),
                target: target
                    .iter()
                    .map(|vector| vector.iter().map(|&v| rational(v, 1)).collect())
                    .collect(),
                true_world: worlds[true_world].clone(),
                worlds,
            }
        })
}

fn shifts(input: &ModelInput, pick: prop::sample::Index) -> Vec<Shift> {
    let n = input.worlds.len();
    let member = pick.get(&input.worlds).clone();
    let add = |flow, join| Shift::AddWorld {
        label: "new".to_string(),
        mass: rational(1, 50),
        flow,
        target: vec![rational(1, 1); input.target[0].len()],
        join: vec![join; input.partitions.len()],
    };
    let total = (n * (n + 1) / 2) as u32;
    let mut shifts = vec![
        Shift::Reprice {
            prior: input
                .worlds
                .iter()
                .enumerate()
                .map(|(i, w)| (w.clone(), rational(i as u32 + 1, total)))
                .collect(),
        },
        add(Flow::Spread, None),
        add(Flow::Morph, Some(member.clone())),
    ];
    if member != input.true_world {
        for flow in [Flow::Spread, Flow::Morph] {
            shifts.push(Shift::DropWorld { label: member.clone(), flow, toward: None });
        }
    }
    shifts
}

fn run_at(input: &ModelInput, start: &[String], world: &str) -> Vec<Round> {
    let state = StateInput { round: 0, public_set: start.to_vec() };
    Engine::new(&at(input, world)).unwrap().run_from(&state, 0).unwrap()
}

fn public_set_after<'a>(start: &'a [String], run: &'a [Round], round: usize) -> &'a [String] {
    match round.min(run.len()) {
        0 => start,
        t => &run[t - 1].public_set,
    }
}

fn check_against_runs(
    input: &ModelInput,
    start: &[String],
    trace: &Trace,
) -> Result<(), TestCaseError> {
    let tree = &trace.tree;
    let runs: Vec<(&String, Vec<Round>)> =
        start.iter().map(|w| (w, run_at(input, start, w))).collect();
    let longest = runs.iter().map(|(_, run)| run.len()).max().unwrap();

    prop_assert_eq!(tree.levels.len(), longest + 1);
    let last = tree.levels.last().unwrap();
    prop_assert_eq!(tree.settled.len(), last.nodes.len());
    for (world, run) in &runs {
        let path: Vec<usize> = tree
            .levels
            .iter()
            .map(|level| level.nodes.iter().position(|n| n.worlds.contains(world)).unwrap())
            .collect();
        for (t, level) in tree.levels.iter().enumerate() {
            let node = &level.nodes[path[t]];
            prop_assert_eq!(&node.worlds, public_set_after(start, run, t));
            prop_assert_eq!(node.parent, t.checked_sub(1).map(|before| path[before]));
            if let Some(round) = t.checked_sub(1).and_then(|i| run.get(i)) {
                let said = round.announcement.as_ref().unwrap();
                prop_assert_eq!(level.speaker, Some(said.agent));
                prop_assert_eq!(&node.value, &said.value);
            }
        }
        prop_assert_eq!(&tree.settled[path[longest]], &run.last().unwrap().posteriors);
    }

    let order: Vec<&String> = last.nodes.iter().flat_map(|n| &n.worlds).collect();
    for level in &tree.levels {
        let mut rest = order.as_slice();
        for node in &level.nodes {
            let (here, after) = rest.split_at(node.worlds.len());
            prop_assert!(here.iter().all(|w| node.worlds.contains(w)));
            rest = after;
        }
        prop_assert!(rest.is_empty());
    }

    prop_assert_eq!(trace.outcomes.len(), trace.rounds.len());
    for (round, by_agent) in trace.rounds.iter().zip(&trace.outcomes) {
        prop_assert_eq!(by_agent.len(), round.info_cells.len());
        for (cell, possible) in round.info_cells.iter().zip(by_agent) {
            let mut expected: Vec<Outcome> = Vec::new();
            for world in order.iter().filter(|w| cell.contains(w)) {
                let (_, run) = runs.iter().find(|(w, _)| w == world).unwrap();
                let end = run.last().unwrap();
                let outcome = Outcome { posteriors: end.posteriors.clone(), agreed: end.agreed };
                if !expected.contains(&outcome) {
                    expected.push(outcome);
                }
            }
            prop_assert_eq!(possible, &expected);
        }
    }
    Ok(())
}

fn check_every_segment(
    input: &ModelInput,
    pick: prop::sample::Index,
) -> Result<(), TestCaseError> {
    let engine = Engine::new(input).unwrap();
    let trace = engine.run();
    check_against_runs(input, &input.worlds, &trace)?;
    for world in &input.worlds {
        prop_assert_eq!(&run(&at(input, world)).unwrap().tree, &trace.tree);
    }
    let public_set = &pick.get(&trace.rounds).public_set;
    for shift in shifts(input, pick) {
        let (next, segment) = engine.resume_shifted(public_set, &[shift]).unwrap();
        check_against_runs(&next, &segment.rounds[0].public_set, &segment)?;
    }
    Ok(())
}

proptest! {
    #[test]
    fn every_path_is_a_run_on_s5(
        input in models(s5_closure),
        pick in any::<prop::sample::Index>(),
    ) {
        check_every_segment(&input, pick)?;
    }

    #[test]
    fn every_path_is_a_run_on_s4(
        input in models(s4_closure),
        pick in any::<prop::sample::Index>(),
    ) {
        check_every_segment(&input, pick)?;
    }

    #[test]
    fn every_path_is_a_run_on_any_frame(
        input in models(|links| links),
        pick in any::<prop::sample::Index>(),
    ) {
        check_every_segment(&input, pick)?;
    }
}
