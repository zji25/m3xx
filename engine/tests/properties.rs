//! invariants of the dynamics, checked on random valid models

use std::collections::BTreeSet;

use m3xx_engine::{run, Engine, ModelInput, Q, Round, StateInput};
use num_bigint::BigInt;
use num_rational::BigRational;
use proptest::prelude::*;

fn model_strategy() -> impl Strategy<Value = ModelInput> {
    (1usize..=8, 1usize..=3)
        .prop_flat_map(|(n, k)| {
            (
                prop::collection::vec(1u32..=5, n),
                prop::collection::vec(0usize..n, n),
                prop::collection::vec(0usize..n, n),
                prop::collection::vec(prop::collection::vec(0u32..=4, k), n),
                0usize..n,
                1usize..=2,
            )
        })
        .prop_map(|(weights, cells_0, cells_1, target_vals, true_world, num_agents)| {
            let n = weights.len();
            let labels: Vec<String> = (1..=n).map(|i| i.to_string()).collect();
            let total: u32 = weights.iter().sum();
            let prior = weights
                .iter()
                .map(|&w| Q(BigRational::new(BigInt::from(w), BigInt::from(total))))
                .collect();
            let target = target_vals
                .iter()
                .map(|coords| {
                    coords
                        .iter()
                        .map(|&v| Q(BigRational::new(BigInt::from(v), BigInt::from(1u32))))
                        .collect()
                })
                .collect();
            let partition = |cell_ids: &[usize]| -> Vec<Vec<String>> {
                let mut cells: Vec<Vec<String>> = vec![Vec::new(); n];
                for (world, &cell) in cell_ids.iter().enumerate() {
                    cells[cell].push(labels[world].clone());
                }
                cells.into_iter().filter(|c| !c.is_empty()).collect()
            };
            ModelInput {
                worlds: labels.clone(),
                prior,
                partitions: [partition(&cells_0), partition(&cells_1)]
                    .into_iter()
                    .take(num_agents)
                    .collect(),
                relations: vec![],
                target,
                true_world: labels[true_world].clone(),
            }
        })
}

proptest! {
    #[test]
    fn public_set_never_grows(input in model_strategy()) {
        let trace = run(&input).unwrap();
        for pair in trace.rounds.windows(2) {
            let before: BTreeSet<&String> = pair[0].public_set.iter().collect();
            let after: BTreeSet<&String> = pair[1].public_set.iter().collect();
            prop_assert!(after.is_subset(&before));
        }
    }

    #[test]
    fn true_world_is_never_ruled_out(input in model_strategy()) {
        let trace = run(&input).unwrap();
        for round in &trace.rounds {
            prop_assert!(round.public_set.contains(&input.true_world));
        }
    }

    #[test]
    fn terminates_within_bound(input in model_strategy()) {
        let trace = run(&input).unwrap();
        prop_assert!(trace.rounds.len() <= 2 * input.worlds.len() + 1);
    }

    #[test]
    fn agents_agree_at_the_end(input in model_strategy()) {
        let trace = run(&input).unwrap();
        prop_assert!(trace.rounds.last().unwrap().agreed);
    }

    #[test]
    fn common_knowledge_is_inside_public_set(input in model_strategy()) {
        let trace = run(&input).unwrap();
        for round in &trace.rounds {
            let s: BTreeSet<&String> = round.public_set.iter().collect();
            prop_assert!(round.common_knowledge.iter().all(|w| s.contains(w)));
            prop_assert!(round.common_knowledge.contains(&input.true_world));
        }
    }

    #[test]
    fn knowledge_depths_climb_from_info_cell_to_common_knowledge(
        input in model_strategy(),
    ) {
        let trace = run(&input).unwrap();
        let worlds_where = |depths: &[Option<usize>], keep: &dyn Fn(Option<usize>) -> bool| {
            input
                .worlds
                .iter()
                .zip(depths)
                .filter(|(_, d)| keep(**d))
                .map(|(w, _)| w.clone())
                .collect::<Vec<String>>()
        };
        for round in &trace.rounds {
            for (i, depths) in round.knowledge_depths.iter().enumerate() {
                prop_assert_eq!(
                    &worlds_where(depths, &|d| d.is_some()),
                    &round.common_knowledge
                );
                prop_assert_eq!(
                    &worlds_where(depths, &|d| d == Some(1)),
                    &round.info_cells[i]
                );
                let max = depths.iter().flatten().max().copied().unwrap_or(0);
                for k in 1..=max {
                    prop_assert!(depths.contains(&Some(k)));
                }
            }
        }
    }

    #[test]
    fn any_speaker_order_keeps_invariants(
        input in model_strategy(),
        speakers in prop::collection::vec(0usize..2, 0..12),
    ) {
        let engine = Engine::new(&input).unwrap();
        let mut rounds: Vec<Round> = vec![engine.initial()];
        let num_agents = input.partitions.len();
        for &agent in &speakers {
            let next = engine.step(&StateInput::from(rounds.last().unwrap()), agent % num_agents).unwrap();
            rounds.push(next);
        }
        for pair in rounds.windows(2) {
            let before: BTreeSet<&String> = pair[0].public_set.iter().collect();
            let after: BTreeSet<&String> = pair[1].public_set.iter().collect();
            prop_assert!(after.is_subset(&before));
            prop_assert_eq!(pair[1].round, pair[0].round + 1);
            let said = pair[1].announcement.as_ref().unwrap();
            prop_assert_eq!(said, &pair[0].previews[said.agent]);
        }
        for round in &rounds {
            prop_assert!(round.public_set.contains(&input.true_world));
        }
    }

    #[test]
    fn stable_exactly_when_no_preview_removes_anything(
        input in model_strategy(),
        speakers in prop::collection::vec(0usize..2, 0..6),
    ) {
        let engine = Engine::new(&input).unwrap();
        let mut round = engine.initial();
        let num_agents = input.partitions.len();
        for &agent in &speakers {
            round = engine.step(&StateInput::from(&round), agent % num_agents).unwrap();
        }
        let nothing_removable = round.previews.iter().all(|p| p.removed.is_empty());
        prop_assert_eq!(round.stable, nothing_removable);
    }
}
