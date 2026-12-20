//! ground shifts: a rewrite of the shared model (Ω, p, every Pᵢ, f) between
//! runs. p stays common — a per-agent reprice is example c, not agreement.
//! Shift and its variants are names invented for this project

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

/// how a drop redistributes the dropped world's mass: vanish evaporates it and
/// renormalizes survivors proportionally (preserving ratios); absorb moves it
/// to the dropped world's nearest survivor(s) by d over f. a km update choice,
/// part of god's declaration of what kind of change happened
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Carry {
    #[default]
    Vanish,
    Absorb,
}

/// one ground shift: plain data `web` can author and send as json
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Shift {
    /// drop a world (not ω*); mass redistributes per `carry`
    DropWorld {
        label: String,
        #[serde(default)]
        carry: Carry,
    },
    /// replace the shared p: (label, weight) pairs covering every world once
    Reprice { prior: Vec<(String, Q)> },
    /// add a world at mass `mass` in (0, 1), scaling the rest by (1 − mass)
    /// (ratios preserved)
    AddWorld {
        label: String,
        mass: Q,
        /// `target` is the new world's f vector, which must match the model's
        /// arity
        target: Vec<Q>,
        /// `join[agent]` is Some(member) to share that member's cell, or None
        /// for a new singleton; one entry per agent. for an agent given a
        /// relation, Some(member) makes the new world a twin of member in Rᵢ
        /// and None links it only to itself
        join: Vec<Option<String>>,
    },
}

/// apply a shift to a model. pure; the result is validated later by
/// `Model::from_input` (positivity, sum-to-1), so only shift-specific errors
/// are raised here
pub fn apply(input: &ModelInput, shift: &Shift) -> Result<ModelInput, ModelError> {
    match shift {
        Shift::DropWorld { label, carry } => drop_world(input, label, *carry),
        Shift::Reprice { prior } => reprice(input, prior),
        Shift::AddWorld {
            label,
            mass,
            target,
            join,
        } => add_world(input, label, mass, target, join),
    }
}

/// the starting Sₜ for the next segment, carried from the previous terminal Sₜ
/// per the locked per-shift policy. `next` is the shifted model. round resets
/// to 0: each segment is its own run. every branch keeps ω* (a terminal Sₜ
/// holds it), so the next `run_from` can't hit `TrueWorldMissing`
pub fn carry(shift: &Shift, prev_public_set: &[String], next: &ModelInput) -> StateInput {
    let public_set = match shift {
        // only shrinks Sₜ, like an "ω is impossible" announcement
        Shift::DropWorld { label, .. } => prev_public_set
            .iter()
            .filter(|w| w.as_str() != label)
            .cloned()
            .collect(),
        // old removals aren't justified under the new p; reset to Ω
        Shift::Reprice { .. } => next.worlds.clone(),
        // awareness grew: inject the new world so the meet can reconnect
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

/// remove `label` and apply `carry` to the surviving prior; drop any cell it
/// emptied, and leave survivors' f untouched (not renormalized)
fn drop_world(input: &ModelInput, label: &str, carry: Carry) -> Result<ModelInput, ModelError> {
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
    // survivors in order, with raw weights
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
    let prior = match carry {
        // kept sum is positive — every weight is, and ω* survives — so the
        // division is defined
        Carry::Vanish => {
            let kept_sum: BigRational =
                weights.iter().fold(BigRational::zero(), |acc, w| acc + w);
            weights.iter().map(|w| Q(w / &kept_sum)).collect()
        }
        // split the dropped mass equally across tied winners; kept sum +
        // dropped mass = 1 already, so no renormalize
        Carry::Absorb => {
            let winners = nearest(&input.target[dropped], &target);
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

/// swap in a new shared prior given as (label, weight) pairs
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
    // no duplicates + all known + equal counts ⇒ exact cover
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

/// append `label` at `mass`, scale the rest by (1 − mass), place it per `join`
fn add_world(
    input: &ModelInput,
    label: &str,
    mass: &Q,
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
    let scale = BigRational::one() - &mass.0;
    let mut worlds = input.worlds.clone();
    worlds.push(label.to_string());
    let mut prior: Vec<Q> = input
        .prior
        .iter()
        .map(|weight| Q(&weight.0 * &scale))
        .collect();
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

/// place `label` in one agent's relation: a twin of `member`, linked to and
/// from exactly what `member` is (and to `member` and itself when `member`
/// is linked to itself), or only to itself for a new singleton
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

/// place `label` in one agent's partition: `member`'s cell, or a singleton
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
