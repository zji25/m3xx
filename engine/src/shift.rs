//! ground shifts (invented name): a rewrite of the shared model (Ω, p, every Pᵢ
//! or Rᵢ, f) between runs, beyond both papers. p stays common to every agent,
//! since a per-agent reprice is persistent disagreement, not agreement

use std::collections::HashMap;

use num_bigint::BigInt;
use num_rational::BigRational;
use num_traits::{One, Zero};
use serde::{Deserialize, Serialize};

use crate::error::ModelError;
use crate::metric::nearest;
use crate::model::ModelInput;
use crate::ratio::Q;
use crate::session::StateInput;

/// how an update edit (drop or add) moves mass, part of god's declaration of
/// what kind of change happened. invented names:
/// - spread: redistributes proportionally, preserving ratios. this is plain
///   conditioning, within gp
/// - morph: moves mass between the edited world and a counterpart by d over f,
///   the nearest or, for a drop, a chosen one. this is a lossy update
///   (winslett), beyond gp, so agreement is re-checked rather than assumed
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Flow {
    #[default]
    Spread,
    Morph,
}

/// one edit of the shared model. in json, an object tagged by `kind`:
/// `dropWorld`, `reprice` or `addWorld`
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Shift {
    /// removes a world other than ω*; its mass moves per `flow`
    DropWorld {
        label: String,
        #[serde(default)]
        flow: Flow,
        /// the survivor a morph drop sends the mass to; a spread ignores it.
        /// `None` is the nearest by d over f, split equally across ties
        #[serde(default)]
        toward: Option<String>,
    },
    /// replaces the shared p: (label, weight) pairs covering every world once
    Reprice { prior: Vec<(String, Q)> },
    /// adds a world at mass `mass` in (0, 1), drawn from the others per `flow`
    AddWorld {
        label: String,
        mass: Q,
        #[serde(default)]
        flow: Flow,
        /// the new world's f vector, which must match the model's arity
        target: Vec<Q>,
        /// one entry per agent: `Some(member)` to share that member's cell,
        /// `None` for a new singleton. for an agent given a relation,
        /// `Some(member)` makes the new world a twin of member in Rᵢ and `None`
        /// links it only to itself
        join: Vec<Option<String>>,
    },
}

/// applies a shift to a model. raises only shift-specific errors; the result
/// must still pass `Model::from_input`, which checks positivity and the sum
pub fn apply(input: &ModelInput, shift: &Shift) -> Result<ModelInput, ModelError> {
    match shift {
        Shift::DropWorld { label, flow, toward } => {
            drop_world(input, label, *flow, toward.as_deref())
        }
        Shift::Reprice { prior } => reprice(input, prior),
        Shift::AddWorld {
            label,
            mass,
            flow,
            target,
            join,
        } => add_world(input, label, mass, *flow, target, join),
    }
}

/// the starting Sₜ of the next segment, at round 0. the edit decides it, as
/// katsuno and mendelzon distinguish: a reprice is a revision, so Sₜ resets to
/// Ω; drop and add are updates, so Sₜ carries across
///
/// `prev` is the model before the shift and `next` the one after. ω* stays in
/// Sₜ as long as `prev_public_set` contains it, which a finished run guarantees
pub fn carry(
    shift: &Shift,
    prev: &ModelInput,
    prev_public_set: &[String],
    next: &ModelInput,
) -> StateInput {
    let public_set = match shift {
        // only shrinks Sₜ, like an "ω is impossible" announcement
        Shift::DropWorld { label, flow, toward } => {
            let mut set: Vec<String> = prev_public_set
                .iter()
                .filter(|w| w.as_str() != label)
                .cloned()
                .collect();
            // the revive: a morph drop of a still-live world sends its mass to
            // a counterpart, so the agents' information follows and the
            // counterpart rejoins Sₜ even where an announcement had ruled it
            // out
            if *flow == Flow::Morph && prev_public_set.iter().any(|w| w == label) {
                let winners = match toward {
                    Some(w) => vec![w.clone()],
                    None => morph_drop_winners(prev, label),
                };
                for winner in winners {
                    if !set.contains(&winner) {
                        set.push(winner);
                    }
                }
            }
            set
        }
        // earlier removals are level sets under the old p, so they are not
        // sound under the new one
        Shift::Reprice { .. } => next.worlds.clone(),
        // awareness grew: the new world enters Sₜ, where it can reconnect the
        // meet
        Shift::AddWorld { label, .. } => {
            let mut set = prev_public_set.to_vec();
            set.push(label.clone());
            set
        }
    };
    StateInput {
        round: 0,
        public_set,
    }
}

/// the counterparts a morph drop of `label` sends mass to when none is chosen.
/// must match the choice in `drop_world`, so that exactly the worlds that gain
/// mass are revived. empty if `label` is not in `prev`
fn morph_drop_winners(prev: &ModelInput, label: &str) -> Vec<String> {
    let dropped = match prev.worlds.iter().position(|w| w == label) {
        Some(i) => i,
        None => return Vec::new(),
    };
    let mut survivors: Vec<String> = Vec::new();
    let mut survivor_targets: Vec<Vec<Q>> = Vec::new();
    for (w, t) in prev.worlds.iter().zip(&prev.target) {
        if w != label {
            survivors.push(w.clone());
            survivor_targets.push(t.clone());
        }
    }
    nearest(&prev.target[dropped], &survivor_targets)
        .into_iter()
        .map(|i| survivors[i].clone())
        .collect()
}

/// removes `label` and moves its mass per `flow`. a cell it empties disappears,
/// and the survivors' f is not renormalized
fn drop_world(
    input: &ModelInput,
    label: &str,
    flow: Flow,
    toward: Option<&str>,
) -> Result<ModelInput, ModelError> {
    let dropped = match input.worlds.iter().position(|w| w == label) {
        Some(i) => i,
        None => {
            return Err(ModelError::UnknownWorld {
                place: "dropped world".to_string(),
                world: label.to_string(),
            });
        }
    };
    if input.true_world == label {
        return Err(ModelError::CannotDropTrueWorld(label.to_string()));
    }
    let mut worlds: Vec<String> = Vec::new();
    let mut weights: Vec<BigRational> = Vec::new();
    let mut target: Vec<Vec<Q>> = Vec::new();
    for ((w, weight), t) in input.worlds.iter().zip(&input.prior).zip(&input.target) {
        if w == label {
            continue;
        }
        worlds.push(w.clone());
        weights.push(weight.0.clone());
        target.push(t.clone());
    }
    let dropped_weight = &input.prior[dropped].0;
    let prior = match flow {
        // the kept sum is positive: every weight is, and ω* survives
        Flow::Spread => {
            let kept_sum: BigRational =
                weights.iter().fold(BigRational::zero(), |acc, w| acc + w);
            weights.iter().map(|w| Q(w / &kept_sum)).collect()
        }
        // kept sum + dropped mass = 1 already, so nothing to renormalize
        Flow::Morph => {
            let winners = match toward {
                Some(chosen) => vec![worlds.iter().position(|w| w == chosen).ok_or_else(
                    || ModelError::UnknownWorld {
                        place: "morph target".to_string(),
                        world: chosen.to_string(),
                    },
                )?],
                None => nearest(&input.target[dropped], &target),
            };
            let share = dropped_weight / BigRational::from_integer(BigInt::from(winners.len()));
            for &i in &winners {
                weights[i] += &share;
            }
            weights.into_iter().map(Q).collect()
        }
    };
    let partitions = input
        .partitions
        .iter()
        .map(|partition| {
            partition
                .iter()
                .filter_map(|cell| {
                    let kept: Vec<String> =
                        cell.iter().filter(|w| w.as_str() != label).cloned().collect();
                    (!kept.is_empty()).then_some(kept)
                })
                .collect()
        })
        .collect();
    let relations = input
        .relations
        .iter()
        .map(|relation| {
            relation.as_ref().map(|pairs| {
                pairs
                    .iter()
                    .filter(|(from, to)| from != label && to != label)
                    .cloned()
                    .collect()
            })
        })
        .collect();
    Ok(ModelInput {
        worlds,
        prior,
        partitions,
        relations,
        target,
        true_world: input.true_world.clone(),
    })
}

fn reprice(input: &ModelInput, prior: &[(String, Q)]) -> Result<ModelInput, ModelError> {
    let mut by_label: HashMap<&str, &Q> = HashMap::new();
    for (label, weight) in prior {
        if by_label.insert(label.as_str(), weight).is_some() {
            return Err(ModelError::DuplicateWorld(label.clone()));
        }
        if !input.worlds.iter().any(|w| w == label) {
            return Err(ModelError::UnknownWorld {
                place: "reprice".to_string(),
                world: label.clone(),
            });
        }
    }
    if prior.len() != input.worlds.len() {
        return Err(ModelError::PriorLength {
            expected: input.worlds.len(),
            got: prior.len(),
        });
    }
    // no duplicates, all known and equal counts make this an exact cover
    let prior = input
        .worlds
        .iter()
        .map(|w| by_label[w.as_str()].clone())
        .collect();
    Ok(ModelInput {
        prior,
        ..input.clone()
    })
}

/// appends `label` at `mass`. spread scales every other weight by 1 − mass,
/// preserving ratios (reverse bayesianism); morph takes the mass off the new
/// world's nearest counterparts, split equally across ties, and leaves every
/// other weight untouched
fn add_world(
    input: &ModelInput,
    label: &str,
    mass: &Q,
    flow: Flow,
    target: &[Q],
    join: &[Option<String>],
) -> Result<ModelInput, ModelError> {
    if input.worlds.iter().any(|w| w == label) {
        return Err(ModelError::DuplicateWorld(label.to_string()));
    }
    if mass.0 <= BigRational::zero() || mass.0 >= BigRational::one() {
        return Err(ModelError::MassOutOfRange(mass.to_string()));
    }
    if join.len() != input.partitions.len() {
        return Err(ModelError::JoinLength {
            expected: input.partitions.len(),
            got: join.len(),
        });
    }
    let mut worlds = input.worlds.clone();
    worlds.push(label.to_string());
    let mut prior: Vec<Q> = match flow {
        Flow::Spread => {
            let scale = BigRational::one() - &mass.0;
            input.prior.iter().map(|weight| Q(&weight.0 * &scale)).collect()
        }
        // a counterpart left without positive weight cannot spare its share
        Flow::Morph => {
            let mut weights: Vec<BigRational> =
                input.prior.iter().map(|w| w.0.clone()).collect();
            let winners = nearest(target, &input.target);
            let share = &mass.0 / BigRational::from_integer(BigInt::from(winners.len()));
            for &i in &winners {
                if share >= weights[i] {
                    return Err(ModelError::MassExceedsCounterpart {
                        world: input.worlds[i].clone(),
                        share: Q(share.clone()).to_string(),
                        weight: input.prior[i].to_string(),
                    });
                }
                weights[i] -= &share;
            }
            weights.into_iter().map(Q).collect()
        }
    };
    prior.push(mass.clone());
    let mut targets = input.target.clone();
    targets.push(target.to_vec());
    let is_relation = |agent: usize| matches!(input.relations.get(agent), Some(Some(_)));
    let partitions = input
        .partitions
        .iter()
        .zip(join)
        .enumerate()
        .map(|(agent, (partition, member))| {
            if is_relation(agent) {
                Ok(partition.clone())
            } else {
                place_world(partition, label, member)
            }
        })
        .collect::<Result<Vec<_>, _>>()?;
    let relations = input
        .relations
        .iter()
        .zip(join)
        .map(|(relation, member)| {
            relation
                .as_ref()
                .map(|pairs| relate_world(&input.worlds, pairs, label, member))
                .transpose()
        })
        .collect::<Result<Vec<_>, _>>()?;
    Ok(ModelInput {
        worlds,
        prior,
        partitions,
        relations,
        target: targets,
        true_world: input.true_world.clone(),
    })
}

/// places `label` in one agent's relation. joining `member` makes it a twin:
/// linked to and from exactly what `member` is, and to `member` and itself when
/// `member` is linked to itself
fn relate_world(
    worlds: &[String],
    pairs: &[(String, String)],
    label: &str,
    member: &Option<String>,
) -> Result<Vec<(String, String)>, ModelError> {
    let mut pairs = pairs.to_vec();
    let own = (label.to_string(), label.to_string());
    match member {
        None => pairs.push(own),
        Some(member) => {
            if !worlds.contains(member) {
                return Err(ModelError::UnknownWorld {
                    place: "join".to_string(),
                    world: member.clone(),
                });
            }
            let twin = |w: &String| if w == member { label.to_string() } else { w.clone() };
            let added: Vec<(String, String)> = pairs
                .iter()
                .filter(|(from, to)| from == member || to == member)
                .flat_map(|(from, to)| {
                    let mut out = vec![(twin(from), to.clone()), (from.clone(), twin(to))];
                    if from == member && to == member {
                        out.push((label.to_string(), label.to_string()));
                    }
                    out
                })
                .collect();
            pairs.extend(added);
        }
    }
    Ok(pairs)
}

fn place_world(
    partition: &[Vec<String>],
    label: &str,
    member: &Option<String>,
) -> Result<Vec<Vec<String>>, ModelError> {
    let mut partition: Vec<Vec<String>> = partition.to_vec();
    match member {
        None => partition.push(vec![label.to_string()]),
        Some(member) => {
            let cell = partition
                .iter_mut()
                .find(|cell| cell.iter().any(|w| w == member))
                .ok_or_else(|| ModelError::UnknownWorld {
                    place: "join".to_string(),
                    world: member.clone(),
                })?;
            cell.push(label.to_string());
        }
    }
    Ok(partition)
}
