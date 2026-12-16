//! ground shifts: a rewrite of the shared model (Ω, p, every Pᵢ, f) between
//! runs. p stays common — a per-agent reprice is example c, not agreement.
//! Shift and its variants are names invented for this project

use std::collections::HashMap;

use num_rational::BigRational;
use num_traits::{One, Zero};
use serde::{Deserialize, Serialize};

use crate::error::ModelError;
use crate::model::ModelInput;
use crate::ratio::Q;
use crate::session::StateInput;

/// one ground shift: plain data `web` can author and send as json
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Shift {
    /// drop a world (not ω*); p renormalizes over the rest
    DropWorld { label: String },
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
        /// for a new singleton; one entry per agent
        join: Vec<Option<String>>,
    },
}

/// apply a shift to a model. pure; the result is validated later by
/// `Model::from_input` (positivity, sum-to-1), so only shift-specific errors
/// are raised here
pub fn apply(input: &ModelInput, shift: &Shift) -> Result<ModelInput, ModelError> {
    match shift {
        Shift::DropWorld { label } => drop_world(input, label),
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
        Shift::DropWorld { label } => prev_public_set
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

/// remove `label`, renormalize p over the rest, drop any emptied cell
fn drop_world(input: &ModelInput, label: &str) -> Result<ModelInput, ModelError> {
    if !input.worlds.iter().any(|w| w == label) {
        return Err(ModelError::UnknownWorld {
            place: "dropped world".to_string(),
            world: label.to_string(),
        });
    }
    if input.true_world == label {
        return Err(ModelError::CannotDropTrueWorld(label.to_string()));
    }
    // kept mass is positive: every weight is positive and ω* stays
    let kept_sum: BigRational = input
        .worlds
        .iter()
        .zip(&input.prior)
        .filter(|(w, _)| w.as_str() != label)
        .fold(BigRational::zero(), |acc, (_, weight)| acc + &weight.0);
    let (worlds, prior) = input
        .worlds
        .iter()
        .zip(&input.prior)
        .filter(|(w, _)| w.as_str() != label)
        .map(|(w, weight)| (w.clone(), Q(weight.0.clone() / kept_sum.clone())))
        .unzip();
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
    // drop the entry; f is not renormalized
    let target = input
        .worlds
        .iter()
        .zip(&input.target)
        .filter(|(w, _)| w.as_str() != label)
        .map(|(_, t)| t.clone())
        .collect();
    Ok(ModelInput {
        worlds,
        prior,
        partitions,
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
    let partitions = input
        .partitions
        .iter()
        .zip(join)
        .map(|(partition, member)| place_world(partition, label, member))
        .collect::<Result<Vec<_>, _>>()?;
    Ok(ModelInput {
        worlds,
        prior,
        partitions,
        target: targets,
        true_world: input.true_world.clone(),
    })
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
