use m3xx_engine::{run, ModelError, ModelInput};

fn valid() -> ModelInput {
    serde_json::from_str(
        r#"{
            "worlds": ["1","2","3","4"],
            "prior": ["1/4","1/4","1/4","1/4"],
            "partitions": [
                [["1","2"],["3","4"]],
                [["1"],["2","3","4"]]
            ],
            "event": ["1","3"],
            "true_world": "1"
        }"#,
    )
    .unwrap()
}

fn s(x: &str) -> String {
    x.to_string()
}

#[test]
fn valid_model_is_accepted() {
    assert!(run(&valid()).is_ok());
}

#[test]
fn empty_event_is_accepted() {
    let mut m = valid();
    m.event.clear();
    assert!(run(&m).is_ok());
}

#[test]
fn rejects_no_worlds() {
    let m = ModelInput {
        worlds: vec![],
        prior: vec![],
        partitions: vec![vec![], vec![]],
        event: vec![],
        true_world: s("1"),
    };
    assert_eq!(run(&m).unwrap_err(), ModelError::NoWorlds);
}

#[test]
fn rejects_duplicate_world() {
    let mut m = valid();
    m.worlds[3] = s("1");
    assert_eq!(run(&m).unwrap_err(), ModelError::DuplicateWorld(s("1")));
}

#[test]
fn rejects_prior_length_mismatch() {
    let mut m = valid();
    m.prior.pop();
    assert_eq!(run(&m).unwrap_err(), ModelError::PriorLength { expected: 4, got: 3 });
}

#[test]
fn rejects_zero_weight() {
    let mut m = valid();
    m.prior = ["0", "1/3", "1/3", "1/3"].iter().map(|x| x.parse().unwrap()).collect();
    assert_eq!(run(&m).unwrap_err(), ModelError::NonPositiveWeight(s("1")));
}

#[test]
fn rejects_prior_not_summing_to_one() {
    let mut m = valid();
    m.prior[0] = "1/2".parse().unwrap();
    assert_eq!(run(&m).unwrap_err(), ModelError::PriorSum(s("5/4")));
}

#[test]
fn rejects_wrong_agent_count() {
    let mut m = valid();
    m.partitions.pop();
    assert_eq!(run(&m).unwrap_err(), ModelError::AgentCount { expected: 2, got: 1 });
}

#[test]
fn rejects_unknown_world_in_partition() {
    let mut m = valid();
    m.partitions[0][0].push(s("9"));
    assert!(matches!(run(&m).unwrap_err(), ModelError::UnknownWorld { world, .. } if world == "9"));
}

#[test]
fn rejects_unknown_world_in_event() {
    let mut m = valid();
    m.event.push(s("9"));
    assert!(matches!(run(&m).unwrap_err(), ModelError::UnknownWorld { world, .. } if world == "9"));
}

#[test]
fn rejects_unknown_true_world() {
    let mut m = valid();
    m.true_world = s("9");
    assert!(matches!(run(&m).unwrap_err(), ModelError::UnknownWorld { world, .. } if world == "9"));
}

#[test]
fn rejects_empty_cell() {
    let mut m = valid();
    m.partitions[1].push(vec![]);
    assert_eq!(run(&m).unwrap_err(), ModelError::EmptyCell { agent: 1 });
}

#[test]
fn rejects_overlapping_cells() {
    let mut m = valid();
    m.partitions[0][1].push(s("1"));
    assert_eq!(
        run(&m).unwrap_err(),
        ModelError::OverlappingCells { agent: 0, world: s("1") }
    );
}

#[test]
fn rejects_world_repeated_in_one_cell() {
    let mut m = valid();
    m.partitions[0][0].push(s("1"));
    assert_eq!(
        run(&m).unwrap_err(),
        ModelError::OverlappingCells { agent: 0, world: s("1") }
    );
}

#[test]
fn rejects_uncovered_world() {
    let mut m = valid();
    m.partitions[1][1].retain(|w| w != "4");
    assert_eq!(
        run(&m).unwrap_err(),
        ModelError::UncoveredWorld { agent: 1, world: s("4") }
    );
}
