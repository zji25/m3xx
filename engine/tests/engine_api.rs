//! the pure functions in `engine`, called directly on example a

use std::collections::BTreeSet;

use m3xx_engine::engine::{belief_cells, info_cell, initial_state, level_set};
use m3xx_engine::{Model, ModelInput};
use num_bigint::BigInt;
use num_rational::BigRational;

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

fn model() -> Model {
    let input: ModelInput = serde_json::from_str(EXAMPLE_A).unwrap();
    Model::from_input(&input).unwrap()
}

fn q(n: i64, d: i64) -> BigRational {
    BigRational::new(BigInt::from(n), BigInt::from(d))
}

fn level_labels(model: &Model, agent: usize, value: &[BigRational]) -> Vec<String> {
    let set: BTreeSet<usize> = level_set(model, &initial_state(model), agent, value);
    model.labels_of(&set)
}

fn labels(xs: &[&str]) -> Vec<String> {
    xs.iter().map(|s| s.to_string()).collect()
}

fn belief_labels(model: &Model, i: usize, j: usize) -> Vec<Vec<String>> {
    belief_cells(model, &initial_state(model), i, j, model.true_world)
        .iter()
        .map(|cell| model.labels_of(cell))
        .collect()
}

#[test]
fn level_sets_of_agent_one() {
    let m = model();
    assert_eq!(level_labels(&m, 0, &[q(1, 3)]), labels(&["1", "2", "3", "4", "5", "6"]));
    assert_eq!(level_labels(&m, 0, &[q(0, 1)]), labels(&["7", "8", "9"]));
    assert_eq!(level_labels(&m, 0, &[q(1, 2)]), labels(&[]));
}

#[test]
fn level_sets_of_agent_two() {
    let m = model();
    assert_eq!(level_labels(&m, 1, &[q(1, 2)]), labels(&["1", "2", "3", "4"]));
    assert_eq!(level_labels(&m, 1, &[q(0, 1)]), labels(&["5", "6", "7", "8", "9"]));
}

#[test]
fn belief_cells_at_true_world() {
    let m = model();
    assert_eq!(belief_labels(&m, 0, 1), vec![labels(&["1", "2", "3", "4"])]);
    assert_eq!(
        belief_labels(&m, 1, 0),
        vec![labels(&["1", "2", "3"]), labels(&["4", "5", "6"])]
    );
    assert_eq!(belief_labels(&m, 0, 0), vec![labels(&["1", "2", "3"])]);
}

fn info_labels(model: &Model, agent: usize) -> Vec<String> {
    let set = info_cell(model, &initial_state(model), agent, model.true_world);
    model.labels_of(&set)
}

#[test]
fn info_cells_at_true_world() {
    let m = model();
    assert_eq!(info_labels(&m, 0), labels(&["1", "2", "3"]));
    assert_eq!(info_labels(&m, 1), labels(&["1", "2", "3", "4"]));
    assert_eq!(vec![info_labels(&m, 0)], belief_labels(&m, 0, 0));
}
