//! general-K layer: accessibility relations Rᵢ beneath the partitions. S5 stays
//! the classical core; agreement is guaranteed on S4 and S5, and checked on
//! other frames

use m3xx_engine::{
    apply, run, Engine, Flow, FrameClass, Model, ModelError, ModelInput, Round, Shift, StateInput,
    Trace, Q,
};

fn model(json: &str) -> ModelInput {
    serde_json::from_str(json).expect("valid model json")
}

fn s(x: &str) -> String {
    x.to_string()
}

fn labels(xs: &[&str]) -> Vec<String> {
    xs.iter().map(|x| x.to_string()).collect()
}

fn show(value: &[Q]) -> Vec<String> {
    value.iter().map(|q| q.to_string()).collect()
}

fn classes(input: &ModelInput) -> Vec<FrameClass> {
    Engine::new(input)
        .unwrap()
        .frames()
        .iter()
        .map(|f| f.class)
        .collect()
}

fn model_with_true(input: &ModelInput, world: &str) -> ModelInput {
    ModelInput {
        true_world: s(world),
        ..input.clone()
    }
}

/// agent 0 holds the all-singletons partition, agent 1 the relation 1 → 2,
/// 2 → 2, 3 → 3
const MIXED: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/3","1/3","1/3"],
    "partitions": [[["1"],["2"],["3"]], []],
    "relations": [null, [["1","2"],["2","2"],["3","3"]]],
    "target": [["0"],["1"],["1"]],
    "true_world": "1"
}"#;

// S5: a relation given as the equivalence of a partition runs identically to
// the partition, and is labelled S5

const PARTITIONED: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [[["1","2"],["3","4"]], [["1"],["2","3","4"]]],
    "target": [["1"],["0"],["1"],["0"]],
    "true_world": "1"
}"#;

// agent 1 as a relation: the same equivalence, written out as pairs
const RELATED: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [[["1","2"],["3","4"]], []],
    "relations": [null, [
        ["1","1"],
        ["2","2"],["2","3"],["2","4"],
        ["3","2"],["3","3"],["3","4"],
        ["4","2"],["4","3"],["4","4"]
    ]],
    "target": [["1"],["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn an_equivalence_relation_runs_like_its_partition() {
    let by_partition = run(&model(PARTITIONED)).unwrap();
    let by_relation = run(&model(RELATED)).unwrap();
    assert_eq!(by_partition.rounds.len(), by_relation.rounds.len());
    for (a, b) in by_partition.rounds.iter().zip(&by_relation.rounds) {
        assert_eq!(a.announcement, b.announcement);
        assert_eq!(a.public_set, b.public_set);
        assert_eq!(a.agreed, b.agreed);
        assert_eq!(a.posteriors_commonly_known, b.posteriors_commonly_known);
        assert_eq!(a.posteriors, b.posteriors);
        assert_eq!(a.world_posteriors, b.world_posteriors);
        assert_eq!(a.common_knowledge, b.common_knowledge);
        assert_eq!(a.info_cells, b.info_cells);
        assert_eq!(a.belief_cells, b.belief_cells);
        assert_eq!(a.knowledge_depths, b.knowledge_depths);
        assert_eq!(a.stable, b.stable);
        assert_eq!(a.previews, b.previews);
    }
    assert!(by_relation.rounds.last().unwrap().agreed);
    assert_eq!(by_relation.frames[1].class, FrameClass::S5);
}

#[test]
fn a_partition_agent_is_s5_with_every_property() {
    let trace = run(&model(PARTITIONED)).unwrap();
    for info in &trace.frames {
        assert_eq!(info.class, FrameClass::S5);
        assert!(info.frame.reflexive && info.frame.symmetric && info.frame.transitive);
        assert!(info.frame.euclidean && info.frame.serial);
    }
}

#[test]
fn a_relation_agent_has_no_cell_posteriors_but_a_world_posterior_per_world() {
    let trace = run(&model(MIXED)).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(r0.cell_posteriors[0].len(), 3);
    assert!(r0.cell_posteriors[1].is_empty());
    assert_eq!(r0.world_posteriors[1].len(), 3);
}

// labelling: each class is named by the strongest bundle its relation has

fn one_agent_relation(pairs: &str) -> ModelInput {
    model(&format!(
        r#"{{
            "worlds": ["1","2","3"],
            "prior": ["1/3","1/3","1/3"],
            "partitions": [[]],
            "relations": [{pairs}],
            "target": [["0"],["1"],["1"]],
            "true_world": "1"
        }}"#
    ))
}

#[test]
fn labels_s4_reflexive_and_transitive_but_one_way() {
    let input = one_agent_relation(r#"[["1","1"],["2","2"],["3","3"],["1","2"]]"#);
    assert_eq!(classes(&input), vec![FrameClass::S4]);
    let frame = Engine::new(&input).unwrap().frames()[0].frame;
    assert!(frame.reflexive && frame.transitive && frame.serial);
    assert!(!frame.symmetric && !frame.euclidean);
}

#[test]
fn labels_kd45_serial_transitive_euclidean_but_not_reflexive() {
    // every world points at the cluster {2,3}, which is itself closed
    let input = one_agent_relation(
        r#"[["1","2"],["1","3"],["2","2"],["2","3"],["3","2"],["3","3"]]"#,
    );
    assert_eq!(classes(&input), vec![FrameClass::KD45]);
    let frame = Engine::new(&input).unwrap().frames()[0].frame;
    assert!(!frame.reflexive && !frame.symmetric);
    assert!(frame.serial && frame.transitive && frame.euclidean);
}

#[test]
fn labels_k_when_no_bundle_holds() {
    // 1 → 2 → 3 with no shortcut 1 → 3, and 3 a dead end
    let input = one_agent_relation(r#"[["1","2"],["2","3"]]"#);
    assert_eq!(classes(&input), vec![FrameClass::K]);
    let frame = Engine::new(&input).unwrap().frames()[0].frame;
    assert!(!frame.reflexive && !frame.transitive && !frame.serial);
}

#[test]
fn an_empty_relation_is_k() {
    let input = one_agent_relation("[]");
    assert_eq!(classes(&input), vec![FrameClass::K]);
}

#[test]
fn labels_s5_when_reflexive_and_euclidean() {
    let input = one_agent_relation(
        r#"[["1","1"],["2","2"],["3","3"],["1","2"],["2","1"]]"#,
    );
    assert_eq!(classes(&input), vec![FrameClass::S5]);
    let frame = Engine::new(&input).unwrap().frames()[0].frame;
    assert!(frame.reflexive && frame.euclidean);
    assert!(frame.symmetric && frame.transitive);
}

#[test]
fn labels_k_when_reflexive_and_symmetric_but_intransitive() {
    let input = one_agent_relation(
        r#"[["1","1"],["2","2"],["3","3"],["1","2"],["2","1"],["2","3"],["3","2"]]"#,
    );
    assert_eq!(classes(&input), vec![FrameClass::K]);
    let frame = Engine::new(&input).unwrap().frames()[0].frame;
    assert!(frame.reflexive && frame.symmetric);
    assert!(!frame.transitive && !frame.euclidean);
}

// without reflexivity or transitivity agreement can fail, and the run says so

/// agent 1 only ever considers world 1 possible, so it is stuck on f(1) = 1
/// while agent 0 sees {1,2} and says 1/2: nothing is ever ruled out and the
/// two never agree
const STUCK: &str = r#"{
    "worlds": ["1","2"],
    "prior": ["1/2","1/2"],
    "partitions": [[["1","2"]], []],
    "relations": [null, [["1","1"],["2","1"]]],
    "target": [["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn persistent_disagreement_is_allowed_off_s5() {
    let trace = run(&model(STUCK)).unwrap();
    assert!(!trace.rounds.last().unwrap().agreed);
    let last = trace.rounds.last().unwrap();
    assert!(last.stable);
    assert_eq!(show(&last.posteriors[0]), ["1/2"]);
    assert_eq!(show(&last.posteriors[1]), ["1"]);
    assert_eq!(last.public_set, labels(&["1", "2"]));
}

const S4_AGREES: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/3","1/3","1/3"],
    "partitions": [[["1","2"],["3"]], []],
    "relations": [null, [["1","1"],["2","2"],["3","3"],["2","1"]]],
    "target": [["4"],["0"],["8"]],
    "true_world": "1"
}"#;

#[test]
fn an_s4_run_can_converge_to_equal_posteriors() {
    let input = model(S4_AGREES);
    assert_eq!(classes(&input)[1], FrameClass::S4);
    let trace = run(&input).unwrap();
    assert!(trace.rounds.last().unwrap().agreed);
    let last = trace.rounds.last().unwrap();
    assert!(last.stable);
    assert!(last.posteriors.iter().all(|p| !p.is_empty()));
    assert_eq!(last.posteriors[0], last.posteriors[1]);
}

#[test]
fn knowledge_can_be_false_without_reflexivity() {
    // true world 2, but agent 1 considers only world 1 possible
    let trace = run(&model_with_true(&model(STUCK), "2")).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(r0.info_cells[1], labels(&["1"]));
    assert!(!r0.info_cells[1].contains(&s("2")));
    // the posterior conditions on f(1), not on the truth f(2)
    assert_eq!(show(&r0.posteriors[1]), ["1"]);
}

/// agent 0 reveals f(ω*) = 0, ruling out worlds 2 and 3; agent 1 sees only
/// world 2 from ω* = 1, which is then gone, so agent 1 has nothing left
const SILENCED: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/3","1/3","1/3"],
    "partitions": [[["1"],["2"],["3"]], []],
    "relations": [null, [["1","2"],["2","2"],["3","3"]]],
    "target": [["0"],["1"],["1"]],
    "true_world": "1"
}"#;

#[test]
fn an_agent_with_no_possible_world_is_silent_and_cannot_agree() {
    let trace = run(&model(SILENCED)).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(show(&r0.posteriors[1]), ["1"]);

    let last = trace.rounds.last().unwrap();
    assert_eq!(last.public_set, labels(&["1"]));
    assert!(last.info_cells[1].is_empty());
    assert!(last.posteriors[1].is_empty());
    assert_eq!(last.world_posteriors[1], vec![None, None, None]);
    assert!(last.stable);
    assert!(!trace.rounds.last().unwrap().agreed);

    let silent = trace
        .rounds
        .iter()
        .filter_map(|r| r.announcement.as_ref())
        .find(|a| a.agent == 1 && a.value.is_empty())
        .expect("agent 1 falls silent");
    assert!(silent.removed.is_empty());
}

const BLIND_SPOT: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/3","1/3","1/3"],
    "partitions": [[["1","2","3"]], []],
    "relations": [null, [
        ["1","1"],["1","2"],["1","3"],
        ["2","2"],["2","3"],
        ["3","2"],["3","3"]
    ]],
    "target": [["1"],["0"],["1"]],
    "true_world": "1"
}"#;

#[test]
fn an_s4_speaker_learns_from_its_own_announcement() {
    let input = model(BLIND_SPOT);
    assert_eq!(classes(&input)[1], FrameClass::S4);
    let trace = run(&input).unwrap();

    let r0 = &trace.rounds[0];
    assert_eq!(show(&r0.posteriors[0]), ["2/3"]);
    assert_eq!(show(&r0.posteriors[1]), ["2/3"]);
    assert!(!r0.stable);

    let first = trace.rounds[1].announcement.as_ref().unwrap();
    assert_eq!(first.agent, 0);
    assert!(first.removed.is_empty());

    let own = &trace.rounds[2];
    assert_eq!(own.announcement.as_ref().unwrap().agent, 1);
    assert_eq!(own.announcement.as_ref().unwrap().removed, labels(&["2", "3"]));
    assert_eq!(trace.rounds[1].info_cells[1], labels(&["1", "2", "3"]));
    assert_eq!(own.info_cells[1], labels(&["1"]));
    assert_eq!(show(&own.posteriors[1]), ["1"]);
    assert!(trace.rounds.last().unwrap().agreed);
}

#[test]
fn an_s4_run_can_start_equal_without_common_knowledge() {
    let trace = run(&model(BLIND_SPOT)).unwrap();
    let agreed: Vec<bool> = trace.rounds.iter().map(|r| r.agreed).collect();
    assert_eq!(agreed, [true, true, true, true]);
    let known: Vec<bool> = trace.rounds.iter().map(|r| r.posteriors_commonly_known).collect();
    assert_eq!(known, [false, false, true, true]);
}

#[test]
fn posteriors_can_be_common_knowledge_and_differ_off_s4() {
    let trace = run(&model(STUCK)).unwrap();
    for round in &trace.rounds {
        assert!(round.posteriors_commonly_known);
        assert!(!round.agreed);
    }
}

#[test]
fn having_no_posterior_counts_as_a_value() {
    let silent_everywhere = one_agent_relation("[]");
    let r0 = Engine::new(&silent_everywhere).unwrap().initial();
    assert!(r0.posteriors_commonly_known);

    let silent_at_3 = one_agent_relation(r#"[["1","2"],["2","3"]]"#);
    let r0 = Engine::new(&silent_at_3).unwrap().initial();
    assert_eq!(r0.common_knowledge, labels(&["1", "2", "3"]));
    assert_eq!(show(r0.world_posteriors[0][0].as_ref().unwrap()), ["1"]);
    assert_eq!(show(r0.world_posteriors[0][1].as_ref().unwrap()), ["1"]);
    assert_eq!(r0.world_posteriors[0][2], None);
    assert!(!r0.posteriors_commonly_known);
}

const LASTING_BLIND_SPOT: &str = r#"{
    "worlds": ["1","2","3","4","5"],
    "prior": ["1/5","1/5","1/5","1/5","1/5"],
    "partitions": [[["1","4"],["2","3"],["5"]], []],
    "relations": [null, [
        ["1","1"],["1","2"],["1","3"],["1","4"],["1","5"],
        ["2","1"],["2","2"],["2","3"],["2","4"],["2","5"],
        ["3","3"],["3","4"],
        ["4","3"],["4","4"],
        ["5","1"],["5","2"],["5","3"],["5","4"],["5","5"]
    ]],
    "target": [["1"],["0"],["1"],["0"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn an_s4_agent_agrees_while_its_cells_still_overlap() {
    let input = model(LASTING_BLIND_SPOT);
    assert_eq!(classes(&input), vec![FrameClass::S5, FrameClass::S4]);
    let trace = run(&input).unwrap();

    let r0 = &trace.rounds[0];
    assert_eq!(show(&r0.posteriors[0]), ["1/2"]);
    assert_eq!(show(&r0.posteriors[1]), ["2/5"]);

    let last = trace.rounds.last().unwrap();
    assert!(last.stable);
    assert!(trace.rounds.last().unwrap().agreed);
    assert_eq!(last.public_set, labels(&["1", "2", "3", "4"]));
    assert_eq!(last.info_cells[1], labels(&["1", "2", "3", "4"]));
    for q in &last.world_posteriors[1][..4] {
        assert_eq!(show(q.as_ref().unwrap()), ["1/2"]);
    }

    let at_3 = run(&model_with_true(&input, "3")).unwrap();
    let last = at_3.rounds.last().unwrap();
    assert_eq!(last.public_set, labels(&["1", "2", "3", "4"]));
    assert_eq!(last.info_cells[1], labels(&["3", "4"]));
    assert!(last.agreed);
}

#[test]
fn cutting_one_transitive_link_makes_the_disagreement_last() {
    let mut input = model(BLIND_SPOT);
    input.relations[1]
        .as_mut()
        .unwrap()
        .retain(|pair| *pair != (s("1"), s("3")));
    let frame = Engine::new(&input).unwrap().frames()[1].frame;
    assert!(frame.reflexive && frame.serial);
    assert!(!frame.transitive && !frame.symmetric && !frame.euclidean);

    let trace = run(&input).unwrap();
    assert!(!trace.rounds.last().unwrap().agreed);
    let last = trace.rounds.last().unwrap();
    assert!(last.stable);
    assert_eq!(last.public_set, labels(&["1", "2", "3"]));
    assert_eq!(show(&last.posteriors[0]), ["2/3"]);
    assert_eq!(show(&last.posteriors[1]), ["1/2"]);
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
fn a_false_belief_is_refuted_into_silence() {
    let input = model(REFUTED_BELIEF);
    assert_eq!(classes(&input)[1], FrameClass::KD45);
    let trace = run(&input).unwrap();
    assert_eq!(show(&trace.rounds[0].posteriors[1]), ["1/2"]);
    assert_eq!(trace.rounds[0].info_cells[1], labels(&["2", "3"]));

    let last = trace.rounds.last().unwrap();
    assert_eq!(last.public_set, labels(&["1"]));
    assert_eq!(show(&last.posteriors[0]), ["0"]);
    assert!(last.posteriors[1].is_empty());
    assert!(!trace.rounds.last().unwrap().agreed);
}

#[test]
fn a_false_belief_is_harmless_where_it_happens_to_be_true() {
    for world in ["2", "3"] {
        let trace = run(&model_with_true(&model(REFUTED_BELIEF), world)).unwrap();
        assert!(trace.rounds.last().unwrap().agreed);
        assert_eq!(show(&trace.rounds.last().unwrap().posteriors[1]), ["1/2"]);
    }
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
fn a_belief_chain_and_a_false_believer_both_fall_silent() {
    let input = model(BELIEF_CHAIN);
    assert_eq!(classes(&input), vec![FrameClass::K, FrameClass::KD45]);
    let trace = run(&input).unwrap();
    assert_eq!(show(&trace.rounds[0].posteriors[0]), ["1"]);
    let last = trace.rounds.last().unwrap();
    assert_eq!(last.public_set, labels(&["1"]));
    assert!(last.posteriors.iter().all(|p| p.is_empty()));
    assert!(!trace.rounds.last().unwrap().agreed);
}

#[test]
fn silence_rules_out_the_worlds_where_the_speaker_would_have_spoken() {
    let trace = run(&model_with_true(&model(BELIEF_CHAIN), "3")).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(r0.public_set, labels(&["1", "2", "3"]));
    assert!(r0.posteriors[0].is_empty());
    assert_eq!(show(&r0.posteriors[1]), ["1/2"]);
    assert!(!r0.stable);

    let r1 = &trace.rounds[1];
    let silent = r1.announcement.as_ref().unwrap();
    assert_eq!(silent.agent, 0);
    assert!(silent.value.is_empty());
    assert_eq!(silent.removed, labels(&["1", "2"]));
    assert_eq!(r0.previews[0], *silent);
    assert_eq!(r1.public_set, labels(&["3"]));
    assert_eq!(show(&r1.posteriors[1]), ["0"]);

    let last = trace.rounds.last().unwrap();
    assert!(last.stable);
    assert!(last.posteriors[0].is_empty());
    assert!(!last.agreed);
}

#[test]
fn a_world_with_no_successors_is_ruled_out_by_the_speaker() {
    // agent 1 has no successor at world 3, so it has no posterior there and
    // its announcement at ω* = 1 (value 1) rules world 3 out
    let input = model(
        r#"{
            "worlds": ["1","2","3"],
            "prior": ["1/3","1/3","1/3"],
            "partitions": [[["1","2","3"]], []],
            "relations": [null, [["1","1"],["2","1"]]],
            "target": [["1"],["0"],["0"]],
            "true_world": "1"
        }"#,
    );
    let engine = Engine::new(&input).unwrap();
    let step = engine
        .step(
            &StateInput {
                round: 0,
                public_set: labels(&["1", "2", "3"]),
            },
            1,
        )
        .unwrap();
    let announcement = step.announcement.unwrap();
    assert_eq!(show(&announcement.value), ["1"]);
    assert_eq!(announcement.removed, labels(&["3"]));
}

// the meet becomes the directed forward cone

#[test]
fn common_knowledge_is_the_directed_cone_and_may_leave_the_true_world_out() {
    // 1 → 2 → 3, one way, no loops: the cone from 1 is {1,2,3}, but the
    // regress never reaches ω* itself
    let input = model(
        r#"{
            "worlds": ["1","2","3"],
            "prior": ["1/3","1/3","1/3"],
            "partitions": [[]],
            "relations": [[["1","2"],["2","3"]]],
            "target": [["0"],["1"],["1"]],
            "true_world": "1"
        }"#,
    );
    let r0 = Engine::new(&input).unwrap().initial();
    assert_eq!(r0.common_knowledge, labels(&["1", "2", "3"]));
    assert_eq!(r0.info_cells[0], labels(&["2"]));
    assert_eq!(r0.knowledge_depths[0], vec![None, Some(1), Some(2)]);

    // from 3 (a dead end) the cone is just {3}
    let r = Engine::new(&model_with_true(&input, "3")).unwrap().initial();
    assert_eq!(r.common_knowledge, labels(&["3"]));
    assert!(r.info_cells[0].is_empty());
    assert_eq!(r.knowledge_depths[0], vec![None, None, None]);
}

#[test]
fn belief_cells_compose_the_relations() {
    // agent 0 sees {2,3} from 1; at 2 agent 1 sees {2}, at 3 it sees nothing
    let input = model(
        r#"{
            "worlds": ["1","2","3"],
            "prior": ["1/3","1/3","1/3"],
            "partitions": [[], []],
            "relations": [
                [["1","2"],["1","3"]],
                [["2","2"]]
            ],
            "target": [["0"],["1"],["1"]],
            "true_world": "1"
        }"#,
    );
    let r0 = Engine::new(&input).unwrap().initial();
    assert_eq!(r0.belief_cells[0][1], vec![labels(&["2"]), Vec::<String>::new()]);
}

#[test]
fn mixed_runs_terminate_within_the_announcement_bound() {
    let trace = run(&model(MIXED)).unwrap();
    assert!(trace.rounds.len() <= 2 * 3 + 1);
    assert!(trace.rounds.last().unwrap().stable);
}

// validation

#[test]
fn rejects_more_relations_than_agents() {
    let mut input = model(MIXED);
    input.relations.push(Some(vec![]));
    assert_eq!(
        run(&input).unwrap_err(),
        ModelError::RelationCount { agents: 2, got: 3 }
    );
}

#[test]
fn rejects_a_relation_naming_an_unknown_world() {
    let mut input = model(MIXED);
    input.relations[1].as_mut().unwrap().push((s("1"), s("9")));
    assert_eq!(
        run(&input).unwrap_err(),
        ModelError::UnknownWorld {
            place: s("relation of agent 1"),
            world: s("9"),
        }
    );
}

#[test]
fn a_relation_agent_ignores_its_partition_entry() {
    let mut input = model(MIXED);
    input.partitions[1] = vec![vec![s("nonsense")]];
    assert!(run(&input).is_ok());
}

#[test]
fn relations_round_trip_through_the_validated_model() {
    let mut input = model(MIXED);
    // unsorted, duplicated pairs come back sorted and distinct
    input.relations[1] = Some(vec![
        (s("2"), s("2")),
        (s("1"), s("2")),
        (s("1"), s("2")),
        (s("3"), s("3")),
    ]);
    let back = Model::from_input(&input).unwrap().to_input();
    assert_eq!(
        back.relations,
        vec![
            None,
            Some(vec![(s("1"), s("2")), (s("2"), s("2")), (s("3"), s("3"))])
        ]
    );
    assert_eq!(back.partitions[1], Vec::<Vec<String>>::new());
}

#[test]
fn json_without_relations_is_unchanged() {
    let input = model(PARTITIONED);
    assert!(input.relations.is_empty());
    let json = serde_json::to_string(&input).unwrap();
    assert!(!json.contains("relations"));
}

// ground shifts keep relations coherent

#[test]
fn dropping_a_world_removes_its_relation_pairs() {
    let out = apply(
        &model(MIXED),
        &Shift::DropWorld {
            label: s("3"),
            flow: Default::default(),
            toward: None,
        },
    )
    .unwrap();
    assert_eq!(
        out.relations[1],
        Some(vec![(s("1"), s("2")), (s("2"), s("2"))])
    );
    assert!(Engine::new(&out).is_ok());
}

#[test]
fn adding_a_twin_copies_the_members_links_in_a_relation() {
    let out = apply(
        &model(MIXED),
        &Shift::AddWorld {
            label: s("4"),
            mass: "1/2".parse().unwrap(),
            flow: Flow::Spread,
            target: vec!["0".parse().unwrap()],
            join: vec![Some(s("3")), Some(s("2"))],
        },
    )
    .unwrap();
    let model = Model::from_input(&out).unwrap();
    // 2 is linked to itself, so the twin 4 and 2 see each other and themselves
    assert_eq!(model.successors(1, 3), &[1, 3]);
    assert_eq!(model.successors(1, 1), &[1, 3]);
    assert_eq!(model.successors(1, 0), &[1, 3]);
    // agent 0's partition places 4 with 3
    assert_eq!(model.successors(0, 3), &[2, 3]);
}

#[test]
fn adding_a_singleton_links_the_new_world_only_to_itself() {
    let out = apply(
        &model(MIXED),
        &Shift::AddWorld {
            label: s("4"),
            mass: "1/2".parse().unwrap(),
            flow: Flow::Spread,
            target: vec!["0".parse().unwrap()],
            join: vec![None, None],
        },
    )
    .unwrap();
    let model = Model::from_input(&out).unwrap();
    assert_eq!(model.successors(1, 3), &[3]);
}

#[test]
fn a_shifted_relation_model_still_runs() {
    let engine = Engine::new(&model(MIXED)).unwrap();
    let (next, Trace { rounds, .. }) = engine
        .resume_shifted(
            &labels(&["1", "2", "3"]),
            &[Shift::DropWorld {
                label: s("3"),
                flow: Default::default(),
                toward: None,
            }],
        )
        .unwrap();
    assert_eq!(next.worlds, labels(&["1", "2"]));
    assert!(rounds.last().unwrap().stable);
}

// random relations: the run terminates, whatever the frame

mod random {
    use super::*;
    use num_bigint::BigInt;
    use num_rational::BigRational;
    use proptest::prelude::*;

    fn int(v: u32) -> Q {
        Q(BigRational::new(BigInt::from(v), BigInt::from(1u32)))
    }

    /// two agents over n worlds: agent 0 a single-cell partition, agent 1 an
    /// arbitrary relation, so every frame class can occur
    fn strategy() -> impl Strategy<Value = ModelInput> {
        (1usize..=6)
            .prop_flat_map(|n| {
                (
                    prop::collection::vec(1u32..=5, n),
                    prop::collection::vec(prop::collection::vec(any::<bool>(), n), n),
                    prop::collection::vec(0u32..=3, n),
                    0usize..n,
                )
            })
            .prop_map(|(weights, links, target, true_world)| {
                let n = weights.len();
                let labels: Vec<String> = (1..=n).map(|i| i.to_string()).collect();
                let total: u32 = weights.iter().sum();
                let pairs = (0..n)
                    .flat_map(|a| (0..n).map(move |b| (a, b)))
                    .filter(|&(a, b)| links[a][b])
                    .map(|(a, b)| (labels[a].clone(), labels[b].clone()))
                    .collect();
                ModelInput {
                    worlds: labels.clone(),
                    prior: weights
                        .iter()
                        .map(|&w| Q(BigRational::new(BigInt::from(w), BigInt::from(total))))
                        .collect(),
                    partitions: vec![vec![labels.clone()], vec![]],
                    relations: vec![None, Some(pairs)],
                    target: target.iter().map(|&v| vec![int(v)]).collect(),
                    true_world: labels[true_world].clone(),
                }
            })
    }

    fn s4_closure(mut links: Vec<Vec<bool>>) -> Vec<Vec<bool>> {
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

    fn pairs(links: Vec<Vec<bool>>, labels: &[String]) -> Vec<(String, String)> {
        let n = links.len();
        (0..n)
            .flat_map(|a| (0..n).map(move |b| (a, b)))
            .filter(|&(a, b)| links[a][b])
            .map(|(a, b)| (labels[a].clone(), labels[b].clone()))
            .collect()
    }

    fn two_relations(
        close: fn(Vec<Vec<bool>>) -> Vec<Vec<bool>>,
    ) -> impl Strategy<Value = ModelInput> {
        strategy().prop_flat_map(move |input| {
            let n = input.worlds.len();
            let sparse = prop::collection::vec(
                prop::collection::vec(prop::bool::weighted(0.25), n),
                n,
            );
            (Just(input), sparse.clone(), sparse).prop_map(move |(input, a, b)| ModelInput {
                partitions: vec![vec![], vec![]],
                relations: vec![
                    Some(pairs(close(a), &input.worlds)),
                    Some(pairs(close(b), &input.worlds)),
                ],
                ..input
            })
        })
    }

    fn walk(input: &ModelInput, speakers: &[usize]) -> Vec<Round> {
        let engine = Engine::new(input).unwrap();
        let mut rounds = vec![engine.initial()];
        for &agent in speakers {
            let state = StateInput::from(rounds.last().unwrap());
            rounds.push(engine.step(&state, agent).unwrap());
        }
        rounds
    }

    proptest! {
        #![proptest_config(ProptestConfig::with_cases(2000))]

        #[test]
        fn s4_relations_still_agree(input in two_relations(s4_closure)) {
            let trace = run(&input).unwrap();
            for info in &trace.frames {
                prop_assert!(info.frame.reflexive && info.frame.transitive);
            }
            prop_assert!(trace.rounds.last().unwrap().agreed);
            let last = trace.rounds.last().unwrap();
            prop_assert_eq!(&last.posteriors[0], &last.posteriors[1]);
        }

        #[test]
        fn commonly_known_posteriors_are_equal_on_s4(input in two_relations(s4_closure)) {
            for round in &run(&input).unwrap().rounds {
                prop_assert!(round.agreed || !round.posteriors_commonly_known);
            }
        }

        #[test]
        fn commonly_known_posteriors_are_final(
            input in two_relations(|links| links),
            speakers in prop::collection::vec(0usize..2, 1..12),
        ) {
            for pair in walk(&input, &speakers).windows(2) {
                if pair[0].posteriors_commonly_known {
                    prop_assert!(pair[1].posteriors_commonly_known);
                    prop_assert_eq!(&pair[0].posteriors, &pair[1].posteriors);
                }
            }
        }

        #[test]
        fn posteriors_end_up_common_knowledge(input in two_relations(|links| links)) {
            prop_assert!(run(&input).unwrap().rounds.last().unwrap().posteriors_commonly_known);
        }

        #[test]
        fn a_stable_state_stays_stable(
            input in two_relations(|links| links),
            speakers in prop::collection::vec(0usize..2, 1..12),
        ) {
            for pair in walk(&input, &speakers).windows(2) {
                if pair[0].stable {
                    prop_assert!(pair[1].stable);
                    prop_assert_eq!(&pair[0].public_set, &pair[1].public_set);
                }
            }
        }

        #[test]
        fn facts_once_known_stay_known(
            input in two_relations(|links| links),
            speakers in prop::collection::vec(0usize..2, 1..12),
        ) {
            for pair in walk(&input, &speakers).windows(2) {
                for (before, after) in pair[0].info_cells.iter().zip(&pair[1].info_cells) {
                    prop_assert!(after.iter().all(|w| before.contains(w)));
                }
            }
        }
    }

    proptest! {
        #[test]
        fn runs_end_stable_within_the_bound(input in strategy()) {
            let trace = run(&input).unwrap();
            let n = input.worlds.len();
            prop_assert!(trace.rounds.len() <= 2 * n + 1);
            let last = trace.rounds.last().unwrap();
            prop_assert!(last.stable);
            prop_assert!(last.public_set.contains(&input.true_world));
            for pair in trace.rounds.windows(2) {
                prop_assert!(pair[1].public_set.iter().all(|w| pair[0].public_set.contains(w)));
            }
            if trace.rounds.last().unwrap().agreed {
                prop_assert!(last.posteriors.iter().all(|p| !p.is_empty()));
                prop_assert_eq!(&last.posteriors[0], &last.posteriors[1]);
            }
        }

        #[test]
        fn s5_relations_still_agree(input in strategy()) {
            let trace = run(&input).unwrap();
            if trace.frames[1].class == FrameClass::S5 {
                prop_assert!(trace.rounds.last().unwrap().agreed);
            }
        }
    }
}
