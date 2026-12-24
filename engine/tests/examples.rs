use m3xx_engine::{run, ModelInput, Trace};
use num_rational::BigRational;
use num_traits::Zero;

fn model(json: &str) -> ModelInput {
    serde_json::from_str(json).expect("valid model json")
}

fn labels(xs: &[&str]) -> Vec<String> {
    xs.iter().map(|s| s.to_string()).collect()
}

fn vshow(value: &[m3xx_engine::Q]) -> String {
    value.iter().map(|q| q.to_string()).collect::<Vec<_>>().join(",")
}

fn announcements(trace: &Trace) -> Vec<(usize, String, Vec<String>)> {
    trace
        .rounds
        .iter()
        .filter_map(|r| r.announcement.as_ref())
        .map(|a| (a.agent, vshow(&a.value), a.removed.clone()))
        .collect()
}

fn posteriors(trace: &Trace) -> Vec<Vec<String>> {
    trace
        .rounds
        .iter()
        .map(|r| r.posteriors.iter().map(|q| vshow(q)).collect())
        .collect()
}

fn cell_posteriors(trace: &Trace) -> Vec<Vec<Vec<Option<String>>>> {
    trace
        .rounds
        .iter()
        .map(|r| {
            r.cell_posteriors
                .iter()
                .map(|agent| agent.iter().map(|q| q.as_ref().map(|v| vshow(v))).collect())
                .collect()
        })
        .collect()
}

fn some(s: &str) -> Option<String> {
    Some(s.to_string())
}

const EXAMPLE_A: &str = r#"{
    "worlds": ["1","2","3","4","5","6","7","8","9"],
    "prior": ["1/9","1/9","1/9","1/9","1/9","1/9","1/9","1/9","1/9"],
    "partitions": [
        [["1","2","3"],["4","5","6"],["7","8","9"]],
        [["1","2","3","4"],["5","6","7","8"],["9"]]
    ],
    "target": [["0"],["0"],["1"],["1"],["0"],["0"],["0"],["0"],["0"]],
    "true_world": "1"
}"#;

const EXAMPLE_B: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2"],["3","4"]],
        [["1","2"],["3","4"]]
    ],
    "target": [["1"],["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn example_a_announcements() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    assert_eq!(
        announcements(&trace),
        vec![
            (0, "1/3".to_string(), labels(&["7", "8", "9"])),
            (1, "1/2".to_string(), labels(&["5", "6"])),
            (0, "1/3".to_string(), labels(&["4"])),
            (1, "1/3".to_string(), labels(&[])),
        ]
    );
}

#[test]
fn example_a_public_sets_and_posteriors() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    let sets: Vec<Vec<String>> = trace.rounds.iter().map(|r| r.public_set.clone()).collect();
    assert_eq!(
        sets,
        vec![
            labels(&["1", "2", "3", "4", "5", "6", "7", "8", "9"]),
            labels(&["1", "2", "3", "4", "5", "6"]),
            labels(&["1", "2", "3", "4"]),
            labels(&["1", "2", "3"]),
            labels(&["1", "2", "3"]),
        ]
    );
    assert_eq!(
        posteriors(&trace),
        vec![
            labels(&["1/3", "1/2"]),
            labels(&["1/3", "1/2"]),
            labels(&["1/3", "1/2"]),
            labels(&["1/3", "1/3"]),
            labels(&["1/3", "1/3"]),
        ]
    );
    assert!(trace.rounds.last().unwrap().agreed);
}

#[test]
fn example_a_cell_posteriors() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    let cells = cell_posteriors(&trace);
    assert_eq!(
        cells.first().unwrap(),
        &vec![
            vec![some("1/3"), some("1/3"), some("0")],
            vec![some("1/2"), some("0"), some("0")],
        ]
    );
    assert_eq!(
        cells.last().unwrap(),
        &vec![
            vec![some("1/3"), None, None],
            vec![some("1/3"), None, None],
        ]
    );
}

#[test]
fn example_a_common_knowledge_is_whole_public_set() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    for round in &trace.rounds {
        assert_eq!(round.common_knowledge, round.public_set, "round {}", round.round);
    }
}

#[test]
fn example_a_belief_cells_sharpen_as_public_set_shrinks() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(r0.belief_cells[0][1], vec![labels(&["1", "2", "3", "4"])]);
    assert_eq!(
        r0.belief_cells[1][0],
        vec![labels(&["1", "2", "3"]), labels(&["4", "5", "6"])]
    );
    let last = trace.rounds.last().unwrap();
    assert_eq!(last.belief_cells[0][1], vec![labels(&["1", "2", "3"])]);
    assert_eq!(last.belief_cells[1][0], vec![labels(&["1", "2", "3"])]);
}

#[test]
fn example_a_info_cells_shrink_with_public_set() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(r0.info_cells[0], labels(&["1", "2", "3"]));
    assert_eq!(r0.info_cells[1], labels(&["1", "2", "3", "4"]));
    let last = trace.rounds.last().unwrap();
    assert_eq!(last.public_set, labels(&["1", "2", "3"]));
    assert_eq!(last.info_cells[0], labels(&["1", "2", "3"]));
    assert_eq!(last.info_cells[1], labels(&["1", "2", "3"]));
    for round in &trace.rounds {
        for (i, cell) in round.info_cells.iter().enumerate() {
            assert_eq!(vec![cell.clone()], round.belief_cells[i][i], "round {}", round.round);
        }
    }
}

#[test]
fn example_b_instant_agreement() {
    let trace = run(&model(EXAMPLE_B)).unwrap();
    assert_eq!(announcements(&trace), vec![(0, "1/2".to_string(), labels(&[]))]);
    assert_eq!(posteriors(&trace).last().unwrap(), &labels(&["1/2", "1/2"]));
    assert_eq!(trace.rounds.last().unwrap().common_knowledge, labels(&["1", "2"]));
    assert!(trace.rounds.last().unwrap().agreed);
}

const SINGLE: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2"],["3","4"]]
    ],
    "target": [["1"],["1"],["0"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn single_agent_settles_after_one_announcement() {
    let trace = run(&model(SINGLE)).unwrap();
    assert_eq!(
        announcements(&trace),
        vec![
            (0, "1".to_string(), labels(&["3", "4"])),
            (0, "1".to_string(), labels(&[])),
        ]
    );
    let last = trace.rounds.last().unwrap();
    assert_eq!(last.public_set, labels(&["1", "2"]));
    assert!(last.stable);
    assert!(trace.rounds.last().unwrap().agreed);
    for round in &trace.rounds {
        assert_eq!(round.common_knowledge, round.info_cells[0], "round {}", round.round);
        assert_eq!(round.belief_cells[0][0], vec![labels(&["1", "2"])]);
    }
}

#[test]
fn common_knowledge_does_not_chain_through_ruled_out_worlds() {
    let trace = run(&model(
        r#"{
            "worlds": ["1","2","3","4"],
            "prior": ["1/4","1/4","1/4","1/4"],
            "partitions": [
                [["4"],["1","3"],["2"]],
                [["1","4"],["2","3"]]
            ],
            "target": [["0"],["1"],["1"],["1"]],
            "true_world": "2"
        }"#,
    ))
    .unwrap();
    let r1 = &trace.rounds[1];
    assert_eq!(r1.public_set, labels(&["2", "4"]));
    assert_eq!(r1.common_knowledge, labels(&["2"]));
}

const SPLIT: &str = r#"{
    "worlds": ["1","2","3","4","5","6"],
    "prior": ["1/6","1/6","1/6","1/6","1/6","1/6"],
    "partitions": [
        [["1","2"],["3","4"],["5","6"]],
        [["1"],["2","3"],["4","5"],["6"]]
    ],
    "target": [["1"],["0"],["1"],["1"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn split_announcement_cuts_common_knowledge_out_of_public_set() {
    let trace = run(&model(SPLIT)).unwrap();
    assert_eq!(
        announcements(&trace),
        vec![
            (0, "1/2".to_string(), labels(&["3", "4"])),
            (1, "1".to_string(), labels(&["2", "6"])),
            (0, "1".to_string(), labels(&[])),
        ]
    );
    let r1 = &trace.rounds[1];
    assert_eq!(r1.public_set, labels(&["1", "2", "5", "6"]));
    assert_eq!(r1.common_knowledge, labels(&["1", "2"]));
    let r2 = &trace.rounds[2];
    assert_eq!(r2.public_set, labels(&["1", "5"]));
    assert_eq!(r2.common_knowledge, labels(&["1"]));
    assert!(trace.rounds.last().unwrap().agreed);
}

#[test]
fn equal_posteriors_can_come_apart_until_they_are_common_knowledge() {
    let trace = run(&ModelInput {
        true_world: "2".to_string(),
        ..model(SPLIT)
    })
    .unwrap();
    assert_eq!(
        posteriors(&trace),
        vec![
            labels(&["1/2", "1/2"]),
            labels(&["1/2", "0"]),
            labels(&["0", "0"]),
            labels(&["0", "0"]),
        ]
    );
    let agreed: Vec<bool> = trace.rounds.iter().map(|r| r.agreed).collect();
    assert_eq!(agreed, [true, false, true, true]);
    let known: Vec<bool> = trace.rounds.iter().map(|r| r.posteriors_commonly_known).collect();
    assert_eq!(known, [false, false, true, true]);
}

#[test]
fn posteriors_can_be_common_knowledge_before_the_run_is_stable() {
    let trace = run(&model(SINGLE)).unwrap();
    assert!(trace.rounds[0].posteriors_commonly_known);
    assert!(!trace.rounds[0].stable);
}

#[test]
fn split_knowledge_depths_walk_the_chain() {
    let trace = run(&model(SPLIT)).unwrap();
    let r0 = &trace.rounds[0];
    assert_eq!(
        r0.knowledge_depths[1],
        vec![Some(1), Some(2), Some(3), Some(4), Some(5), Some(6)]
    );
    assert_eq!(
        r0.knowledge_depths[0],
        vec![Some(1), Some(1), Some(2), Some(3), Some(4), Some(5)]
    );
    let r1 = &trace.rounds[1];
    assert_eq!(
        r1.knowledge_depths[1],
        vec![Some(1), Some(2), None, None, None, None]
    );
    assert_eq!(
        r1.knowledge_depths[0],
        vec![Some(1), Some(1), None, None, None, None]
    );
}

#[test]
fn trace_round_trips_through_json() {
    let trace = run(&model(EXAMPLE_A)).unwrap();
    let json = serde_json::to_string(&trace).unwrap();
    assert!(json.contains(r#""value":["1/3"]"#));
    let back: Trace = serde_json::from_str(&json).unwrap();
    assert_eq!(back, trace);
}


const THREE_VALUES: &str = r#"{
    "worlds": ["1","2","3","4","5","6","7","8","9"],
    "prior": ["1/9","1/9","1/9","1/9","1/9","1/9","1/9","1/9","1/9"],
    "partitions": [
        [["1","2","3"],["4","5","6"],["7","8","9"]],
        [["1","2","3","4"],["5","6","7","8"],["9"]]
    ],
    "target": [["2"],["2"],["5"],["2"],["8"],["8"],["5"],["5"],["8"]],
    "true_world": "1"
}"#;

/// E[f | Sₜ] over `public_set`, read straight off the model input
fn expectation(input: &ModelInput, public_set: &[String]) -> BigRational {
    let mut num = BigRational::zero();
    let mut den = BigRational::zero();
    for ((w, p), f) in input.worlds.iter().zip(&input.prior).zip(&input.target) {
        if public_set.contains(w) {
            num += &p.0 * &f[0].0;
            den += &p.0;
        }
    }
    num / den
}

#[test]
fn three_valued_target_converges_to_its_expectation() {
    let input = model(THREE_VALUES);
    let trace = run(&input).unwrap();
    assert!(trace.rounds.last().unwrap().agreed);
    let last = trace.rounds.last().unwrap();
    let value = expectation(&input, &last.public_set);
    for q in &last.posteriors {
        assert_eq!(q[0].0, value, "agent posterior equals E[f | Sₜ]");
    }
    let distinct: std::collections::BTreeSet<String> = trace
        .rounds
        .iter()
        .flat_map(|r| r.cell_posteriors.iter().flatten().flatten())
        .map(|v| vshow(v))
        .collect();
    assert!(distinct.len() > 2, "saw {distinct:?}");
}
