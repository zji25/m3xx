use m3xx_engine::{apply, carry, Flow, Model, ModelError, ModelInput, Q, Shift, StateInput, Trace};

fn model(json: &str) -> ModelInput {
    serde_json::from_str(json).expect("valid model json")
}

fn q(x: &str) -> Q {
    x.parse().unwrap()
}

fn s(x: &str) -> String {
    x.to_string()
}

fn prior(xs: &[&str]) -> Vec<Q> {
    xs.iter().map(|x| q(x)).collect()
}

fn targets(xs: &[&str]) -> Vec<Vec<Q>> {
    xs.iter().map(|x| vec![q(x)]).collect()
}

const BASE: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2"],["3","4"]],
        [["1"],["2","3","4"]]
    ],
    "target": [["1"],["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn drop_world_renormalizes_and_still_validates() {
    let out = apply(&model(BASE), &Shift::DropWorld { label: s("4"), flow: Flow::Spread, toward: None }).unwrap();
    assert_eq!(out.worlds, vec![s("1"), s("2"), s("3")]);
    assert_eq!(out.prior, prior(&["1/3", "1/3", "1/3"]));
    assert_eq!(
        out.partitions,
        vec![
            vec![vec![s("1"), s("2")], vec![s("3")]],
            vec![vec![s("1")], vec![s("2"), s("3")]],
        ]
    );
    // f values are not renormalized
    assert_eq!(out.target, targets(&["1", "0", "1"]));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn drop_world_removes_emptied_cells() {
    let out = apply(
        &model(
            r#"{
                "worlds": ["1","2","3"],
                "prior": ["1/3","1/3","1/3"],
                "partitions": [
                    [["1"],["2"],["3"]],
                    [["1","2","3"]]
                ],
                "target": [["0"],["0"],["1"]],
                "true_world": "1"
            }"#,
        ),
        &Shift::DropWorld { label: s("3"), flow: Flow::Spread, toward: None },
    )
    .unwrap();
    assert_eq!(out.worlds, vec![s("1"), s("2")]);
    assert_eq!(
        out.partitions,
        vec![vec![vec![s("1")], vec![s("2")]], vec![vec![s("1"), s("2")]]]
    );
    assert_eq!(out.target, targets(&["0", "0"]));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn drop_world_rejects_the_true_world() {
    let err = apply(&model(BASE), &Shift::DropWorld { label: s("1"), flow: Flow::Spread, toward: None }).unwrap_err();
    assert_eq!(err, ModelError::CannotDropTrueWorld(s("1")));
}

#[test]
fn drop_world_rejects_unknown_label() {
    let err = apply(&model(BASE), &Shift::DropWorld { label: s("9"), flow: Flow::Spread, toward: None }).unwrap_err();
    assert!(matches!(err, ModelError::UnknownWorld { world, .. } if world == "9"));
}

#[test]
fn morph_drop_moves_mass_to_the_nearest_survivor() {
    let out = apply(
        &model(BASE),
        &Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: None },
    )
    .unwrap();
    assert_eq!(out.worlds, vec![s("1"), s("2"), s("3")]);
    assert_eq!(out.prior, prior(&["1/4", "1/2", "1/4"]));
    assert_eq!(out.target, targets(&["1", "0", "1"]));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn morph_drop_splits_mass_across_ties() {
    let out = apply(
        &model(
            r#"{
                "worlds": ["1","2","3"],
                "prior": ["1/2","1/4","1/4"],
                "partitions": [
                    [["1","2","3"]],
                    [["1","2","3"]]
                ],
                "target": [["0"],["2"],["1"]],
                "true_world": "1"
            }"#,
        ),
        &Shift::DropWorld { label: s("3"), flow: Flow::Morph, toward: None },
    )
    .unwrap();
    assert_eq!(out.worlds, vec![s("1"), s("2")]);
    assert_eq!(out.prior, prior(&["5/8", "3/8"]));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn morph_drop_sends_all_mass_to_the_chosen_target_over_a_tie() {
    let out = apply(
        &model(TIED),
        &Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: Some(s("2")) },
    )
    .unwrap();
    assert_eq!(out.worlds, vec![s("1"), s("2"), s("3")]);
    assert_eq!(out.prior, prior(&["1/4", "1/2", "1/4"]));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn morph_drop_chosen_target_can_differ_from_the_nearest() {
    let out = apply(
        &model(TIED),
        &Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: Some(s("1")) },
    )
    .unwrap();
    assert_eq!(out.prior, prior(&["1/2", "1/4", "1/4"]));
}

#[test]
fn morph_drop_rejects_an_unknown_target() {
    let err = apply(
        &model(TIED),
        &Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: Some(s("9")) },
    )
    .unwrap_err();
    assert!(matches!(err, ModelError::UnknownWorld { world, .. } if world == "9"));
}

#[test]
fn morph_drop_rejects_the_dropped_world_as_its_own_target() {
    let err = apply(
        &model(TIED),
        &Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: Some(s("4")) },
    )
    .unwrap_err();
    assert!(matches!(err, ModelError::UnknownWorld { world, .. } if world == "4"));
}

#[test]
fn morph_drop_keeps_a_valid_prior() {
    let out = apply(
        &model(BASE),
        &Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: None },
    )
    .unwrap();
    let sum = out.prior.iter().fold(q("0"), |acc, p| Q(acc.0 + &p.0));
    assert_eq!(sum, q("1"));
    assert!(out.prior.iter().all(|p| *p > q("0")));
}

#[test]
fn morph_drop_terminates_in_agreement_keeping_the_true_world() {
    let engine = m3xx_engine::Engine::new(&model(BASE)).unwrap();
    let (_, Trace { rounds, .. }) = engine
        .resume_shifted(
            &set(&["1", "2", "3", "4"]),
            &[Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: None }],
        )
        .unwrap();
    let last = rounds.last().expect("at least one round");
    assert!(last.stable);
    assert!(last.posteriors.iter().all(|p| !p.is_empty()));
    assert!(last.posteriors.windows(2).all(|p| p[0] == p[1]));
    assert!(last.public_set.contains(&s("1")));
    assert!(!last.public_set.contains(&s("4")));
}

#[test]
fn morph_drop_drifts_from_the_spread_baseline() {
    let coarse = r#"{
        "worlds": ["1","2","3","4"],
        "prior": ["1/4","1/4","1/4","1/4"],
        "partitions": [
            [["1","2","3","4"]],
            [["1","2","3","4"]]
        ],
        "target": [["0"],["3"],["9"],["10"]],
        "true_world": "1"
    }"#;
    let engine = m3xx_engine::Engine::new(&model(coarse)).unwrap();
    let agreed = |flow| {
        let (_, Trace { rounds, .. }) = engine
            .resume_shifted(&set(&["1", "2", "3", "4"]), &[Shift::DropWorld { label: s("4"), flow, toward: None }])
            .unwrap();
        rounds.last().unwrap().posteriors[0].clone()
    };
    assert_eq!(agreed(Flow::Spread), vec![q("4")]);
    assert_eq!(agreed(Flow::Morph), vec![q("21/4")]);
}

#[test]
fn reprice_swaps_the_shared_prior_and_stays_common() {
    let shift = Shift::Reprice {
        prior: vec![
            (s("1"), q("1/2")),
            (s("2"), q("1/6")),
            (s("3"), q("1/6")),
            (s("4"), q("1/6")),
        ],
    };
    let base = model(BASE);
    let out = apply(&base, &shift).unwrap();
    assert_eq!(out.prior, prior(&["1/2", "1/6", "1/6", "1/6"]));
    assert_eq!(out.worlds, base.worlds);
    assert_eq!(out.partitions, base.partitions);
    assert_eq!(out.target, base.target);
    assert_eq!(out.true_world, base.true_world);
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn reprice_pairs_may_be_given_in_any_order() {
    let shift = Shift::Reprice {
        prior: vec![
            (s("3"), q("1/6")),
            (s("1"), q("1/2")),
            (s("4"), q("1/6")),
            (s("2"), q("1/6")),
        ],
    };
    let out = apply(&model(BASE), &shift).unwrap();
    assert_eq!(out.prior, prior(&["1/2", "1/6", "1/6", "1/6"]));
}

#[test]
fn reprice_not_summing_to_one_is_caught_downstream() {
    let shift = Shift::Reprice {
        prior: vec![
            (s("1"), q("1/2")),
            (s("2"), q("1/2")),
            (s("3"), q("1/2")),
            (s("4"), q("1/2")),
        ],
    };
    let out = apply(&model(BASE), &shift).unwrap();
    assert_eq!(Model::from_input(&out).unwrap_err(), ModelError::PriorSum(s("2")));
}

#[test]
fn reprice_rejects_unknown_label() {
    let shift = Shift::Reprice {
        prior: vec![
            (s("1"), q("1/4")),
            (s("2"), q("1/4")),
            (s("3"), q("1/4")),
            (s("9"), q("1/4")),
        ],
    };
    let err = apply(&model(BASE), &shift).unwrap_err();
    assert!(matches!(err, ModelError::UnknownWorld { world, .. } if world == "9"));
}

#[test]
fn reprice_rejects_missing_a_world() {
    let shift = Shift::Reprice {
        prior: vec![(s("1"), q("1/2")), (s("2"), q("1/4")), (s("3"), q("1/4"))],
    };
    let err = apply(&model(BASE), &shift).unwrap_err();
    assert_eq!(err, ModelError::PriorLength { expected: 4, got: 3 });
}

const RATIO: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/2","1/4","1/8","1/8"],
    "partitions": [
        [["1","2"],["3","4"]],
        [["1"],["2","3","4"]]
    ],
    "target": [["1"],["0"],["1"],["0"]],
    "true_world": "1"
}"#;

#[test]
fn add_world_preserves_old_ratios_and_validates() {
    let shift = Shift::AddWorld {
        label: s("5"),
        mass: q("1/5"),
        flow: Flow::Spread,
        target: vec![q("7")],
        join: vec![Some(s("1")), None],
    };
    let out = apply(&model(RATIO), &shift).unwrap();
    assert_eq!(out.worlds, vec![s("1"), s("2"), s("3"), s("4"), s("5")]);
    assert_eq!(
        out.prior,
        prior(&["2/5", "1/5", "1/10", "1/10", "1/5"])
    );
    assert_eq!(out.target, targets(&["1", "0", "1", "0", "7"]));
    assert_eq!(
        out.partitions,
        vec![
            vec![vec![s("1"), s("2"), s("5")], vec![s("3"), s("4")]],
            vec![vec![s("1")], vec![s("2"), s("3"), s("4")], vec![s("5")]],
        ]
    );
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn add_world_rejects_duplicate_label() {
    let shift = Shift::AddWorld {
        label: s("1"),
        mass: q("1/5"),
        flow: Flow::Spread,
        target: vec![q("1")],
        join: vec![None, None],
    };
    assert_eq!(
        apply(&model(BASE), &shift).unwrap_err(),
        ModelError::DuplicateWorld(s("1"))
    );
}

#[test]
fn add_world_rejects_mass_outside_the_open_unit_interval() {
    for bad in ["0", "1", "3/2", "-1/5"] {
        let shift = Shift::AddWorld {
            label: s("5"),
            mass: q(bad),
            flow: Flow::Spread,
            target: vec![q("1")],
            join: vec![None, None],
        };
        assert_eq!(
            apply(&model(BASE), &shift).unwrap_err(),
            ModelError::MassOutOfRange(s(bad))
        );
    }
}

#[test]
fn add_world_rejects_join_of_the_wrong_length() {
    let shift = Shift::AddWorld {
        label: s("5"),
        mass: q("1/5"),
        flow: Flow::Spread,
        target: vec![q("1")],
        join: vec![None],
    };
    assert_eq!(
        apply(&model(BASE), &shift).unwrap_err(),
        ModelError::JoinLength { expected: 2, got: 1 }
    );
}

#[test]
fn add_world_rejects_unknown_join_member() {
    let shift = Shift::AddWorld {
        label: s("5"),
        mass: q("1/5"),
        flow: Flow::Spread,
        target: vec![q("1")],
        join: vec![Some(s("9")), None],
    };
    let err = apply(&model(BASE), &shift).unwrap_err();
    assert!(matches!(err, ModelError::UnknownWorld { world, .. } if world == "9"));
}

const SPACED: &str = r#"{
    "worlds": ["1","2","3"],
    "prior": ["1/2","1/4","1/4"],
    "partitions": [
        [["1","2","3"]],
        [["1","2","3"]]
    ],
    "target": [["0"],["3"],["9"]],
    "true_world": "1"
}"#;

#[test]
fn morph_add_draws_its_mass_from_the_nearest_counterpart() {
    let shift = Shift::AddWorld {
        label: s("4"),
        mass: q("1/8"),
        flow: Flow::Morph,
        target: vec![q("10")],
        join: vec![None, None],
    };
    let out = apply(&model(SPACED), &shift).unwrap();
    assert_eq!(out.prior, prior(&["1/2", "1/4", "1/8", "1/8"]));
    assert_eq!(out.target, targets(&["0", "3", "9", "10"]));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn morph_add_splits_the_draw_across_ties() {
    let shift = Shift::AddWorld {
        label: s("5"),
        mass: q("1/8"),
        flow: Flow::Morph,
        target: vec![q("1")],
        join: vec![None, None],
    };
    let out = apply(&model(RATIO), &shift).unwrap();
    assert_eq!(out.prior, prior(&["7/16", "1/4", "1/16", "1/8", "1/8"]));
    let sum = out.prior.iter().fold(q("0"), |acc, p| Q(acc.0 + &p.0));
    assert_eq!(sum, q("1"));
    assert!(out.prior.iter().all(|p| *p > q("0")));
    assert!(Model::from_input(&out).is_ok());
}

#[test]
fn morph_add_rejects_a_counterpart_that_cannot_spare_its_share() {
    let shift = Shift::AddWorld {
        label: s("4"),
        mass: q("1/2"),
        flow: Flow::Morph,
        target: vec![q("10")],
        join: vec![None, None],
    };
    assert_eq!(
        apply(&model(SPACED), &shift).unwrap_err(),
        ModelError::MassExceedsCounterpart {
            world: s("3"),
            share: s("1/2"),
            weight: s("1/4"),
        }
    );
}

#[test]
fn morph_add_terminates_in_agreement_keeping_the_true_world() {
    let fine = r#"{
        "worlds": ["1","2","3","4"],
        "prior": ["1/4","1/4","1/4","1/4"],
        "partitions": [
            [["1","2"],["3","4"]],
            [["1","3"],["2","4"]]
        ],
        "target": [["0"],["3"],["9"],["12"]],
        "true_world": "1"
    }"#;
    let engine = m3xx_engine::Engine::new(&model(fine)).unwrap();
    let (_, Trace { rounds, .. }) = engine
        .resume_shifted(
            &set(&["1", "2", "3", "4"]),
            &[Shift::AddWorld {
                label: s("5"),
                mass: q("1/8"),
                flow: Flow::Morph,
                target: vec![q("10")],
                join: vec![Some(s("3")), Some(s("3"))],
            }],
        )
        .unwrap();
    let last = rounds.last().expect("at least one round");
    assert!(last.stable);
    assert!(last.posteriors.iter().all(|p| !p.is_empty()));
    assert!(last.posteriors.windows(2).all(|p| p[0] == p[1]));
    assert!(last.public_set.contains(&s("1")));
}

#[test]
fn morph_add_drifts_from_the_spread_baseline() {
    let engine = m3xx_engine::Engine::new(&model(SPACED)).unwrap();
    let agreed = |flow| {
        let (_, Trace { rounds, .. }) = engine
            .resume_shifted(
                &set(&["1", "2", "3"]),
                &[Shift::AddWorld {
                    label: s("4"),
                    mass: q("1/8"),
                    flow,
                    target: vec![q("10")],
                    join: vec![Some(s("1")), Some(s("1"))],
                }],
            )
            .unwrap();
        rounds.last().unwrap().posteriors[0].clone()
    };
    assert_eq!(agreed(Flow::Spread), vec![q("31/8")]);
    assert_eq!(agreed(Flow::Morph), vec![q("25/8")]);
}

fn set(xs: &[&str]) -> Vec<String> {
    xs.iter().map(|x| s(x)).collect()
}

#[test]
fn carry_after_drop_removes_the_dropped_label() {
    let shift = Shift::DropWorld { label: s("3"), flow: Flow::Spread, toward: None };
    let next = apply(&model(BASE), &shift).unwrap();
    let start = carry(&shift, &model(BASE), &set(&["1", "3"]), &next);
    assert_eq!(start.round, 0);
    assert_eq!(start.public_set, set(&["1"]));
}

#[test]
fn carry_after_reprice_resets_to_all_worlds() {
    let shift = Shift::Reprice {
        prior: vec![
            (s("1"), q("1/2")),
            (s("2"), q("1/6")),
            (s("3"), q("1/6")),
            (s("4"), q("1/6")),
        ],
    };
    let next = apply(&model(BASE), &shift).unwrap();
    let start = carry(&shift, &model(BASE), &set(&["1", "3"]), &next);
    assert_eq!(start.round, 0);
    assert_eq!(start.public_set, set(&["1", "2", "3", "4"]));
}

#[test]
fn carry_after_add_injects_the_new_world() {
    let shift = Shift::AddWorld {
        label: s("5"),
        mass: q("1/5"),
        flow: Flow::Spread,
        target: vec![q("1")],
        join: vec![Some(s("1")), None],
    };
    let next = apply(&model(RATIO), &shift).unwrap();
    let start = carry(&shift, &model(RATIO), &set(&["1", "3"]), &next);
    assert_eq!(start.round, 0);
    assert_eq!(start.public_set, set(&["1", "3", "5"]));
}

fn carry_drop(prev: &str, flow: Flow, live: &[&str]) -> StateInput {
    let shift = Shift::DropWorld { label: s("3"), flow, toward: None };
    let next = apply(&model(prev), &shift).unwrap();
    carry(&shift, &model(prev), &set(live), &next)
}

#[test]
fn morph_drop_revives_a_ruled_out_counterpart_back_into_the_set() {
    let start = carry_drop(SPACED, Flow::Morph, &["1", "3"]);
    assert_eq!(start.public_set, set(&["1", "2"]));
}

#[test]
fn spread_drop_leaves_a_ruled_out_counterpart_out() {
    let start = carry_drop(SPACED, Flow::Spread, &["1", "3"]);
    assert_eq!(start.public_set, set(&["1"]));
}

#[test]
fn morph_drop_of_a_dead_world_does_not_revive() {
    let start = carry_drop(SPACED, Flow::Morph, &["1"]);
    assert_eq!(start.public_set, set(&["1"]));
}

#[test]
fn morph_drop_does_not_duplicate_a_still_live_counterpart() {
    let start = carry_drop(SPACED, Flow::Morph, &["1", "2", "3"]);
    assert_eq!(start.public_set, set(&["1", "2"]));
}

const TIED: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2","3","4"]],
        [["1","2","3","4"]]
    ],
    "target": [["0"],["5"],["15"],["10"]],
    "true_world": "1"
}"#;

#[test]
fn morph_drop_revives_tied_survivors_back_into_the_set() {
    let shift = Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: None };
    let next = apply(&model(TIED), &shift).unwrap();
    assert_eq!(next.prior, prior(&["1/4", "3/8", "3/8"]));
    let start = carry(&shift, &model(TIED), &set(&["1", "4"]), &next);
    assert_eq!(start.public_set, set(&["1", "2", "3"]));
}

#[test]
fn morph_drop_revives_only_the_chosen_target() {
    let shift = Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: Some(s("2")) };
    let next = apply(&model(TIED), &shift).unwrap();
    let start = carry(&shift, &model(TIED), &set(&["1", "4"]), &next);
    assert_eq!(start.public_set, set(&["1", "2"]));
}

#[test]
fn morph_drop_resume_revives_and_still_agrees() {
    let engine = m3xx_engine::Engine::new(&model(SPACED)).unwrap();
    let (_, Trace { rounds, .. }) = engine
        .resume_shifted(
            &set(&["1", "3"]),
            &[Shift::DropWorld { label: s("3"), flow: Flow::Morph, toward: None }],
        )
        .unwrap();
    assert_eq!(rounds[0].public_set, set(&["1", "2"]));
    let last = rounds.last().expect("at least one round");
    assert!(last.stable);
    assert!(last.posteriors.iter().all(|p| !p.is_empty()));
    assert!(last.posteriors.windows(2).all(|p| p[0] == p[1]));
    assert!(last.public_set.contains(&s("1")));
}

const CROSSED: &str = r#"{
    "worlds": ["1","2","3","4"],
    "prior": ["1/4","1/4","1/4","1/4"],
    "partitions": [
        [["1","2","3"],["4"]],
        [["1","2","3","4"]]
    ],
    "target": [["0"],["0"],["1"],["1"]],
    "true_world": "1"
}"#;

#[test]
fn a_morph_drop_or_a_reprice_can_make_an_agent_forget() {
    let engine = m3xx_engine::Engine::new(&model(CROSSED)).unwrap();
    let end = engine.run().rounds.pop().unwrap();
    assert_eq!(end.info_cells, vec![set(&["1", "2", "3"]), set(&["1", "2", "3"])]);
    let start = |shift| {
        let (_, segment) = engine.resume_shifted(&end.public_set, &[shift]).unwrap();
        segment.rounds[0].info_cells.clone()
    };
    let drop = Shift::DropWorld { label: s("3"), flow: Flow::Morph, toward: None };
    assert_eq!(start(drop), vec![set(&["1", "2"]), set(&["1", "2", "4"])]);
    let reprice = Shift::Reprice {
        prior: ["1", "2", "3", "4"].iter().map(|w| (s(w), q("1/4"))).collect(),
    };
    assert_eq!(start(reprice), vec![set(&["1", "2", "3"]), set(&["1", "2", "3", "4"])]);
}

#[test]
fn carry_always_keeps_the_true_world() {
    // ω* is in a terminal Sₜ; every shift keeps it
    let prev_set = set(&["1", "3"]);
    let drop = Shift::DropWorld { label: s("3"), flow: Flow::Spread, toward: None };
    let reprice = Shift::Reprice {
        prior: vec![
            (s("1"), q("1/2")),
            (s("2"), q("1/6")),
            (s("3"), q("1/6")),
            (s("4"), q("1/6")),
        ],
    };
    let add = Shift::AddWorld {
        label: s("5"),
        mass: q("1/5"),
        flow: Flow::Spread,
        target: vec![q("1")],
        join: vec![None, None],
    };
    for shift in [&drop, &reprice, &add] {
        let next = apply(&model(BASE), shift).unwrap();
        let start = carry(shift, &model(BASE), &prev_set, &next);
        assert!(start.public_set.contains(&s("1")));
    }
}

#[test]
fn carried_set_lets_run_from_resume_without_error() {
    let shift = Shift::DropWorld { label: s("4"), flow: Flow::Spread, toward: None };
    let next = apply(&model(BASE), &shift).unwrap();
    let engine = m3xx_engine::Engine::new(&next).unwrap();
    let start = carry(&shift, &model(BASE), &set(&["1", "2", "3", "4"]), &next);
    assert_eq!(start.public_set, set(&["1", "2", "3"]));
    let _: StateInput = start.clone();
    engine.run_from(&start, 0).expect("resume from carried set");
}

#[test]
fn resume_shifted_returns_the_new_model_and_an_agreeing_segment() {
    let engine = m3xx_engine::Engine::new(&model(BASE)).unwrap();
    let shift = Shift::DropWorld { label: s("4"), flow: Flow::Spread, toward: None };
    let (next, Trace { rounds, .. }) = engine
        .resume_shifted(&set(&["1", "2", "3", "4"]), &[shift])
        .unwrap();
    // the returned model is the shifted one, so web can render it
    assert_eq!(next.worlds, set(&["1", "2", "3"]));
    // round 0 is the carried Sₜ before any announcement in the new segment
    assert_eq!(rounds[0].round, 0);
    assert!(rounds[0].announcement.is_none());
    assert_eq!(rounds[0].public_set, set(&["1", "2", "3"]));
    // the segment runs to a stable, agreed terminal round
    let last = rounds.last().expect("at least one round");
    assert!(last.stable);
    assert!(last.posteriors.iter().all(|p| !p.is_empty()));
    assert!(last.posteriors.windows(2).all(|p| p[0] == p[1]));
    assert!(!last.public_set.contains(&s("4")));
}

#[test]
fn resume_shifted_folds_a_batch_of_drops_into_one_segment() {
    let engine = m3xx_engine::Engine::new(&model(BASE)).unwrap();
    let (next, Trace { rounds, .. }) = engine
        .resume_shifted(
            &set(&["1", "2", "3", "4"]),
            &[
                Shift::DropWorld { label: s("4"), flow: Flow::Spread, toward: None },
                Shift::DropWorld { label: s("3"), flow: Flow::Spread, toward: None },
            ],
        )
        .unwrap();
    assert_eq!(next.worlds, set(&["1", "2"]));
    assert_eq!(next.prior, prior(&["1/2", "1/2"]));
    assert_eq!(rounds[0].round, 0);
    assert_eq!(rounds[0].public_set, set(&["1", "2"]));
    let last = rounds.last().expect("at least one round");
    assert!(last.stable);
    assert!(last.posteriors.iter().all(|p| !p.is_empty()));
    assert!(last.posteriors.windows(2).all(|p| p[0] == p[1]));
    assert!(last.public_set.contains(&s("1")));
}

#[test]
fn drop_world_without_flow_defaults_to_spread() {
    let back: Shift = serde_json::from_str(r#"{"kind":"dropWorld","label":"4"}"#).unwrap();
    assert_eq!(back, Shift::DropWorld { label: s("4"), flow: Flow::Spread, toward: None });
}

#[test]
fn drop_world_reads_a_chosen_morph_target() {
    let back: Shift =
        serde_json::from_str(r#"{"kind":"dropWorld","label":"4","flow":"morph","toward":"2"}"#)
            .unwrap();
    assert_eq!(back, Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: Some(s("2")) });
}

#[test]
fn drop_world_flow_round_trips_through_json() {
    let shift = Shift::DropWorld { label: s("4"), flow: Flow::Morph, toward: None };
    let json = serde_json::to_string(&shift).unwrap();
    assert!(json.contains(r#""flow":"morph""#));
    assert_eq!(serde_json::from_str::<Shift>(&json).unwrap(), shift);
}

#[test]
fn shift_round_trips_through_json() {
    let shift = Shift::AddWorld {
        label: s("5"),
        mass: q("1/5"),
        flow: Flow::Morph,
        target: vec![q("7")],
        join: vec![Some(s("1")), None],
    };
    let json = serde_json::to_string(&shift).unwrap();
    let back: Shift = serde_json::from_str(&json).unwrap();
    assert_eq!(back, shift);
}