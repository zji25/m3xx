//! the model: json input format, and the validated index-based form the
//! engine works on

use std::collections::HashMap;

use num_rational::BigRational;
use num_traits::{One, Zero};
use serde::{Deserialize, Serialize};

use crate::error::ModelError;
use crate::ratio::Q;

/// the dynamics need at least one agent
pub const MIN_AGENTS: usize = 1;

/// the model as it arrives from json. worlds are referred to by label.
/// agents are indexed from 0: index 0 is agent 1 in mathematical notation
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ModelInput {
    pub worlds: Vec<String>,
    /// one weight per world, in the same order as `worlds`
    pub prior: Vec<Q>,
    /// one partition per agent; each partition is a list of cells; each cell
    /// is a list of world labels
    pub partitions: Vec<Vec<Vec<String>>>,
    /// optional per-agent accessibility relations Rᵢ, the general-K layer
    /// beneath the partitions. entry i is `Some(pairs)` where each pair
    /// (ω, ω′) reads "at ω, agent i considers ω′ possible", or `None` to keep
    /// agent i's partition. an agent given a relation ignores its entry in
    /// `partitions` (give it `[]`); a missing trailing entry is `None`.
    /// the relation need not be reflexive, symmetric, transitive or serial,
    /// so off S5 the papers' guarantees are not assumed (see `Frame`)
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub relations: Vec<Option<Vec<(String, String)>>>,
    /// the target f: Ω → ℚᵏ, one vector per world in `worlds` order, every
    /// vector the same length k ≥ 1 (k = 1 is the scalar f: Ω → ℚ). agents
    /// announce the conditional expectation of f coordinate by coordinate;
    /// for a coordinate fⱼ = 1_A the event A is the case fⱼ = 1. announcing
    /// the whole vector at once and ruling a world out on a mismatch in any
    /// coordinate is invented for this project. unlike `prior`, f has no
    /// positivity or sum constraint
    pub target: Vec<Vec<Q>>,
    pub true_world: String,
}

/// the validated model. worlds are indices `0..num_worlds()` into `labels`
#[derive(Clone, Debug, PartialEq)]
pub struct Model {
    pub labels: Vec<String>,
    pub prior: Vec<BigRational>,
    /// `cells[agent]` = the cells of a partition agent, in input order (the
    /// order the trace's `cell_posteriors` follows); `None` for an agent
    /// given a relation
    pub cells: Vec<Option<Vec<Vec<usize>>>>,
    /// `successors[agent][world]` = Rᵢ(ω) for every agent, sorted and
    /// distinct. a partition agent's successors are its cell
    pub successors: Vec<Vec<Vec<usize>>>,
    /// f(ω) per world, `target[world][coord]`; every vector has length
    /// `arity()`
    pub target: Vec<Vec<BigRational>>,
    pub true_world: usize,
}

impl Model {
    /// checks the input and builds the index-based model. must reject, with
    /// the matching `ModelError` and checked in this order: no worlds;
    /// duplicate labels; prior length mismatch; non-positive weights; weights
    /// not summing to exactly 1; target length mismatch; a target vector of
    /// length 0; target vectors of unequal length; fewer than
    /// `MIN_AGENTS` partitions; unknown labels in partitions or true world;
    /// empty cells; a world listed more than once in one agent's partition
    /// (same or different cells); a world in no cell of some agent; more
    /// relations than agents; a relation naming an unknown world. the
    /// partition checks skip agents given a relation
    pub fn from_input(input: &ModelInput) -> Result<Self, ModelError> {
        if input.worlds.is_empty() {
            return Err(ModelError::NoWorlds);
        }
        let mut index: HashMap<&str, usize> = HashMap::new();
        for (i, label) in input.worlds.iter().enumerate() {
            if index.insert(label.as_str(), i).is_some() {
                return Err(ModelError::DuplicateWorld(label.clone()));
            }
        }
        let n = input.worlds.len();

        if input.prior.len() != n {
            return Err(ModelError::PriorLength {
                expected: n,
                got: input.prior.len(),
            });
        }
        // every world must have strictly positive prior. this is intentional
        // and stronger than the theorem needs: aumann only requires the join
        // cells (intersections Pi ∩ Pj) to be nonnull. requiring every world
        // positive is simpler and buys two things:
        // - a world that can never be the truth is dropped from S rather than
        //   kept at weight 0
        // - every posterior denominator p(Pi(ω) ∩ Sₜ) is guaranteed nonzero
        for (label, weight) in input.worlds.iter().zip(&input.prior) {
            if weight.0 <= BigRational::zero() {
                return Err(ModelError::NonPositiveWeight(label.clone()));
            }
        }
        let sum = input
            .prior
            .iter()
            .fold(BigRational::zero(), |acc, weight| acc + &weight.0);
        if !sum.is_one() {
            return Err(ModelError::PriorSum(sum.to_string()));
        }

        // f takes any rational, so no positivity or sum check. shape only:
        // one vector per world, all of the same length k ≥ 1
        if input.target.len() != n {
            return Err(ModelError::TargetLength {
                expected: n,
                got: input.target.len(),
            });
        }
        // n ≥ 1 here, so `target` has a first vector; its length fixes k
        let arity = input.target[0].len();
        if arity == 0 {
            return Err(ModelError::TargetEmpty);
        }
        for (label, vector) in input.worlds.iter().zip(&input.target) {
            if vector.len() != arity {
                return Err(ModelError::TargetArity {
                    world: label.clone(),
                    expected: arity,
                    got: vector.len(),
                });
            }
        }

        if input.partitions.len() < MIN_AGENTS {
            return Err(ModelError::AgentCount {
                expected: MIN_AGENTS,
                got: input.partitions.len(),
            });
        }

        let lookup = |place: &str, label: &String| {
            index
                .get(label.as_str())
                .copied()
                .ok_or_else(|| ModelError::UnknownWorld {
                    place: place.to_string(),
                    world: label.clone(),
                })
        };
        let is_relation = |agent: usize| matches!(input.relations.get(agent), Some(Some(_)));
        let cells = input
            .partitions
            .iter()
            .enumerate()
            .map(|(agent, partition)| {
                if is_relation(agent) {
                    return Ok(None);
                }
                let place = format!("partition of agent {agent}");
                partition
                    .iter()
                    .map(|cell| {
                        cell.iter()
                            .map(|label| lookup(&place, label))
                            .collect::<Result<Vec<usize>, _>>()
                    })
                    .collect::<Result<Vec<_>, _>>()
                    .map(Some)
            })
            .collect::<Result<Vec<_>, _>>()?;
        let true_world = lookup("true world", &input.true_world)?;

        for (agent, partition) in cells.iter().enumerate() {
            if partition.iter().flatten().any(|cell| cell.is_empty()) {
                return Err(ModelError::EmptyCell { agent });
            }
        }

        // `owners[agent][world]` = index of the cell holding `world`, for each
        // partition agent
        let mut owners: Vec<Option<Vec<usize>>> = vec![None; input.partitions.len()];
        for (agent, partition) in cells.iter().enumerate() {
            let Some(partition) = partition else { continue };
            let mut owner = vec![usize::MAX; n];
            for (c, cell) in partition.iter().enumerate() {
                for &world in cell {
                    if owner[world] != usize::MAX {
                        return Err(ModelError::OverlappingCells {
                            agent,
                            world: input.worlds[world].clone(),
                        });
                    }
                    owner[world] = c;
                }
            }
            owners[agent] = Some(owner);
        }
        for (agent, owner) in owners.iter().enumerate() {
            let Some(owner) = owner else { continue };
            if let Some(world) = owner.iter().position(|&c| c == usize::MAX) {
                return Err(ModelError::UncoveredWorld {
                    agent,
                    world: input.worlds[world].clone(),
                });
            }
        }

        if input.relations.len() > input.partitions.len() {
            return Err(ModelError::RelationCount {
                agents: input.partitions.len(),
                got: input.relations.len(),
            });
        }
        let successors = cells
            .iter()
            .enumerate()
            .map(|(agent, partition)| match partition {
                Some(partition) => Ok(cell_successors(partition, n)),
                None => {
                    let place = format!("relation of agent {agent}");
                    let pairs = input.relations[agent]
                        .as_ref()
                        .expect("an agent without cells has a relation");
                    let mut successors = vec![Vec::new(); n];
                    for (from, to) in pairs {
                        successors[lookup(&place, from)?].push(lookup(&place, to)?);
                    }
                    for targets in &mut successors {
                        targets.sort_unstable();
                        targets.dedup();
                    }
                    Ok(successors)
                }
            })
            .collect::<Result<Vec<_>, ModelError>>()?;

        Ok(Model {
            labels: input.worlds.clone(),
            prior: input.prior.iter().map(|q| q.0.clone()).collect(),
            cells,
            successors,
            target: input
                .target
                .iter()
                .map(|vector| vector.iter().map(|q| q.0.clone()).collect())
                .collect(),
            true_world,
        })
    }

    pub fn num_worlds(&self) -> usize {
        self.labels.len()
    }

    pub fn num_agents(&self) -> usize {
        self.successors.len()
    }

    /// k ≥ 1, the number of coordinates of f: Ω → ℚᵏ
    pub fn arity(&self) -> usize {
        self.target[0].len()
    }

    /// Rᵢ(ω), the worlds `agent` considers possible at `world`, ignoring
    /// announcements: the cell Pᵢ(ω) for a partition agent, which always
    /// contains `world`. for a relation agent it may be empty and need not
    /// contain `world`. the successor set (invented name) is what the
    /// posterior conditions on, once cut down to Sₜ
    pub fn successors(&self, agent: usize, world: usize) -> &[usize] {
        &self.successors[agent][world]
    }

    pub fn labels_of<'a>(&self, worlds: impl IntoIterator<Item = &'a usize>) -> Vec<String> {
        worlds.into_iter().map(|&w| self.labels[w].clone()).collect()
    }

    /// the label-based input this model was built from; a shift applies to it
    pub fn to_input(&self) -> ModelInput {
        let any_relation = self.cells.iter().any(Option::is_none);
        ModelInput {
            worlds: self.labels.clone(),
            prior: self.prior.iter().map(|w| Q(w.clone())).collect(),
            partitions: self
                .cells
                .iter()
                .map(|cells| {
                    cells.as_ref().map_or_else(Vec::new, |cells| {
                        cells.iter().map(|cell| self.labels_of(cell)).collect()
                    })
                })
                .collect(),
            relations: if any_relation {
                self.cells
                    .iter()
                    .enumerate()
                    .map(|(agent, cells)| cells.is_none().then(|| self.pairs_of(agent)))
                    .collect()
            } else {
                Vec::new()
            },
            target: self
                .target
                .iter()
                .map(|vector| vector.iter().map(|v| Q(v.clone())).collect())
                .collect(),
            true_world: self.labels[self.true_world].clone(),
        }
    }

    /// `agent`'s successor sets as (ω, ω′) label pairs, in world order
    fn pairs_of(&self, agent: usize) -> Vec<(String, String)> {
        self.successors[agent]
            .iter()
            .enumerate()
            .flat_map(|(from, targets)| {
                targets
                    .iter()
                    .map(move |&to| (self.labels[from].clone(), self.labels[to].clone()))
            })
            .collect()
    }
}

/// the successor set of each world under a partition: its own cell, sorted
fn cell_successors(partition: &[Vec<usize>], n: usize) -> Vec<Vec<usize>> {
    let mut successors = vec![Vec::new(); n];
    for cell in partition {
        let mut sorted = cell.clone();
        sorted.sort_unstable();
        for &world in cell {
            successors[world] = sorted.clone();
        }
    }
    successors
}
