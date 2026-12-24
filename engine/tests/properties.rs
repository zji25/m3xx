//! invariants of the dynamics, checked on random valid models

use std::collections::BTreeSet;

use m3xx_engine::{run, Engine, Flow, ModelInput, Q, Round, Shift, StateInput};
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

fn cell_of<'a>(input: &'a ModelInput, agent: usize, world: &String) -> &'a Vec<String> {
    input.partitions[agent].iter().find(|cell| cell.contains(world)).unwrap()
}

fn without(worlds: &[String], dropped: &String) -> Vec<String> {
    worlds.iter().filter(|w| *w != dropped).cloned().collect()
}

fn is_subset(a: &[String], b: &[String]) -> bool {
    a.iter().all(|w| b.contains(w))
}

fn across(input: &ModelInput, shift: Shift) -> (Round, Round) {
    let engine = Engine::new(input).unwrap();
    let end = engine.run().rounds.pop().unwrap();
    let (_, segment) = engine.resume_shifted(&end.public_set, &[shift]).unwrap();
    (end, segment.rounds.into_iter().next().unwrap())
}

fn add_world(join: Vec<Option<String>>, arity: usize) -> Shift {
    Shift::AddWorld {
        label: "new".to_string(),
        mass: "1/10".parse().unwrap(),
        flow: Flow::Spread,
        target: vec!["1".parse().unwrap(); arity],
        join,
    }
}

fn model_and_droppable() -> impl Strategy<Value = (ModelInput, String)> {
    (model_strategy(), any::<prop::sample::Index>())
        .prop_filter("needs a world besides the true one", |(input, _)| input.worlds.len() > 1)
        .prop_map(|(input, index)| {
            let others = without(&input.worlds, &input.true_world);
            let dropped = index.get(&others).clone();
            (input, dropped)
        })
}

proptest! {
    #[test]
    fn a_spread_drop_keeps_what_was_known((input, dropped) in model_and_droppable()) {
        let shift = Shift::DropWorld { label: dropped.clone(), flow: Flow::Spread, toward: None };
        let (end, start) = across(&input, shift);
        for (before, after) in end.info_cells.iter().zip(&start.info_cells) {
            prop_assert_eq!(after, &without(before, &dropped));
        }
    }

    #[test]
    fn a_morph_drop_loses_knowledge_only_where_a_ruled_out_world_returns(
        (input, dropped) in model_and_droppable(),
    ) {
        let shift = Shift::DropWorld { label: dropped, flow: Flow::Morph, toward: None };
        let (end, start) = across(&input, shift);
        for (agent, (before, after)) in end.info_cells.iter().zip(&start.info_cells).enumerate() {
            let returns = cell_of(&input, agent, &input.true_world)
                .iter()
                .any(|w| start.public_set.contains(w) && !end.public_set.contains(w));
            prop_assert_eq!(is_subset(after, before), !returns);
        }
    }

    #[test]
    fn a_reprice_leaves_each_agent_only_its_own_cell(input in model_strategy()) {
        let prior = input.worlds.iter().cloned().zip(input.prior.iter().cloned()).collect();
        let (_, start) = across(&input, Shift::Reprice { prior });
        for (agent, after) in start.info_cells.iter().enumerate() {
            let cell = cell_of(&input, agent, &input.true_world);
            prop_assert_eq!(after.len(), cell.len());
            prop_assert!(is_subset(after, cell));
        }
    }

    #[test]
    fn a_world_added_to_the_true_cell_is_lost_knowledge_for_everyone(input in model_strategy()) {
        let join = vec![Some(input.true_world.clone()); input.partitions.len()];
        let (end, start) = across(&input, add_world(join, input.target[0].len()));
        for (before, after) in end.info_cells.iter().zip(&start.info_cells) {
            prop_assert!(!is_subset(after, before));
        }
    }

    #[test]
    fn a_world_added_as_a_singleton_keeps_what_was_known(input in model_strategy()) {
        let join = vec![None; input.partitions.len()];
        let (end, start) = across(&input, add_world(join, input.target[0].len()));
        prop_assert_eq!(end.info_cells, start.info_cells);
    }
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
    fn commonly_known_posteriors_are_equal(input in model_strategy()) {
        let trace = run(&input).unwrap();
        for round in &trace.rounds {
            prop_assert!(round.agreed || !round.posteriors_commonly_known);
        }
        prop_assert!(trace.rounds.last().unwrap().posteriors_commonly_known);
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
