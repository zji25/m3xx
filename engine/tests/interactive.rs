use m3xx_engine::{run, Engine, ModelInput, Round, StateInput, StepError};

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

fn input() -> ModelInput {
    serde_json::from_str(EXAMPLE_A).unwrap()
}

fn engine() -> Engine {
    Engine::new(&input()).unwrap()
}

fn labels(xs: &[&str]) -> Vec<String> {
    xs.iter().map(|s| s.to_string()).collect()
}

fn vshow(value: &[m3xx_engine::Q]) -> String {
    value.iter().map(|q| q.to_string()).collect::<Vec<_>>().join(",")
}

fn said(round: &Round) -> (usize, String, Vec<String>) {
    let a = round.announcement.as_ref().unwrap();
    (a.agent, vshow(&a.value), a.removed.clone())
}

fn previews(round: &Round) -> Vec<(usize, String, Vec<String>)> {
    round
        .previews
        .iter()
        .map(|p| (p.agent, vshow(&p.value), p.removed.clone()))
        .collect()
}

#[test]
fn initial_round_has_previews_for_both_agents() {
    let r0 = engine().initial();
    assert_eq!(r0.round, 0);
    assert!(r0.announcement.is_none());
    assert!(!r0.stable);
    assert_eq!(
        previews(&r0),
        vec![
            (0, "1/3".to_string(), labels(&["7", "8", "9"])),
            (1, "1/2".to_string(), labels(&["5", "6", "7", "8", "9"])),
        ]
    );
}

#[test]
fn agent_two_speaking_first_changes_the_story() {
    let e = engine();
    let r0 = e.initial();
    let r1 = e.step(&StateInput::from(&r0), 1).unwrap();
    assert_eq!(said(&r1), (1, "1/2".to_string(), labels(&["5", "6", "7", "8", "9"])));
    assert_eq!(r1.round, 1);
    assert_eq!(r1.public_set, labels(&["1", "2", "3", "4"]));
    assert!(!r1.stable);

    let r2 = e.step(&StateInput::from(&r1), 0).unwrap();
    assert_eq!(said(&r2), (0, "1/3".to_string(), labels(&["4"])));
    assert_eq!(r2.public_set, labels(&["1", "2", "3"]));
    assert_eq!(r2.posteriors[0], r2.posteriors[1]);
    assert!(r2.stable);
}

#[test]
fn preview_matches_the_announcement_it_predicts() {
    let e = engine();
    let r0 = e.initial();
    for agent in 0..2 {
        let next = e.step(&StateInput::from(&r0), agent).unwrap();
        assert_eq!(next.announcement.as_ref(), Some(&r0.previews[agent]));
    }
}

#[test]
fn same_agent_twice_learns_nothing_new() {
    let e = engine();
    let r1 = e.step(&StateInput::from(&e.initial()), 0).unwrap();
    let r2 = e.step(&StateInput::from(&r1), 0).unwrap();
    assert_eq!(said(&r2), (0, "1/3".to_string(), labels(&[])));
    assert_eq!(r2.public_set, r1.public_set);
}

#[test]
fn run_from_finishes_after_manual_steps() {
    let e = engine();
    let r1 = e.step(&StateInput::from(&e.initial()), 1).unwrap();
    let rest = e.run_from(&StateInput::from(&r1), 0).unwrap();
    let said_rest: Vec<_> = rest.iter().map(said).collect();
    assert_eq!(
        said_rest,
        vec![
            (0, "1/3".to_string(), labels(&["4"])),
            (1, "1/3".to_string(), labels(&[])),
        ]
    );
    assert_eq!(rest.iter().map(|r| r.round).collect::<Vec<_>>(), vec![2, 3]);
}

#[test]
fn run_from_respects_first_speaker() {
    let e = engine();
    let rest = e.run_from(&StateInput::from(&e.initial()), 1).unwrap();
    let said_rest: Vec<_> = rest.iter().map(said).collect();
    assert_eq!(
        said_rest,
        vec![
            (1, "1/2".to_string(), labels(&["5", "6", "7", "8", "9"])),
            (0, "1/3".to_string(), labels(&["4"])),
            (1, "1/3".to_string(), labels(&[])),
        ]
    );
    assert_eq!(rest.iter().map(|r| r.round).collect::<Vec<_>>(), vec![1, 2, 3]);
}

#[test]
fn engine_run_matches_run() {
    assert_eq!(engine().run(), run(&input()).unwrap());
}

#[test]
fn serialized_round_works_as_state() {
    let e = engine();
    let r1 = e.step(&StateInput::from(&e.initial()), 0).unwrap();
    let json = serde_json::to_string(&r1).unwrap();
    let state: StateInput = serde_json::from_str(&json).unwrap();
    assert_eq!(state, StateInput::from(&r1));
}

#[test]
fn rejects_unknown_agent() {
    let e = engine();
    let err = e.step(&StateInput::from(&e.initial()), 2).unwrap_err();
    assert_eq!(err, StepError::UnknownAgent { agent: 2, num_agents: 2 });
    let err = e.run_from(&StateInput::from(&e.initial()), 5).unwrap_err();
    assert_eq!(err, StepError::UnknownAgent { agent: 5, num_agents: 2 });
}

#[test]
fn single_agent_rejects_a_second_agent() {
    let mut m = input();
    m.partitions.pop();
    let e = Engine::new(&m).unwrap();
    let err = e.step(&StateInput::from(&e.initial()), 1).unwrap_err();
    assert_eq!(err, StepError::UnknownAgent { agent: 1, num_agents: 1 });
}

#[test]
fn rejects_unknown_world_in_state() {
    let state = StateInput { round: 0, public_set: labels(&["1", "10"]) };
    assert_eq!(engine().step(&state, 0).unwrap_err(), StepError::UnknownWorld("10".to_string()));
}

#[test]
fn rejects_round_too_large() {
    let state = StateInput { round: usize::MAX, public_set: labels(&["1", "2"]) };
    assert_eq!(engine().step(&state, 0).unwrap_err(), StepError::RoundTooLarge(usize::MAX));
    assert_eq!(engine().run_from(&state, 0).unwrap_err(), StepError::RoundTooLarge(usize::MAX));
}

#[test]
fn rejects_state_without_true_world() {
    let state = StateInput { round: 0, public_set: labels(&["2", "3"]) };
    assert_eq!(engine().step(&state, 0).unwrap_err(), StepError::TrueWorldMissing("1".to_string()));
}
