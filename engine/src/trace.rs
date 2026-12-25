//! the json output: a run as rounds, each carrying every quantity the model
//! defines at that round

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

use crate::engine::{self, RawAnnouncement, State, Step};
use crate::frame::{Frame, FrameClass};
use crate::model::Model;
use crate::ratio::Q;
use crate::tree::{tree_of_runs, Tree};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Trace {
    pub rounds: Vec<Round>,
    /// one per agent, in agent order
    pub frames: Vec<FrameInfo>,
    /// the runs of every world of this run's S₀, under the same speaker order
    pub tree: Tree,
    /// `outcomes[t][i]` = the outcomes agent i considers possible at (ω*, t),
    /// in the order of the tree's leaves
    pub outcomes: Vec<Vec<Vec<Outcome>>>,
}

/// how a run can end, as an agent foresees it (invented name). agent i
/// considers an outcome possible at (ω*, t) when the run at some world of
/// Rᵢ(ω*) ∩ Sₜ settles on it. so i knows that the run will end a certain way
/// iff every one of its outcomes does, and with a single outcome it knows every
/// final posterior. runs that settle on the same posteriors are one outcome,
/// even where they leave different worlds
///
/// an agent with Rᵢ(ω*) ∩ Sₜ empty has no outcomes. off reflexive frames the
/// outcome of the run at ω* may be missing from the list
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Outcome {
    /// each agent's final posterior, empty for an agent with none
    pub posteriors: Vec<Vec<Q>>,
    /// every agent has one and they are all equal
    pub agreed: bool,
}

/// an agent's relation Rᵢ, its properties and the class they name. in json the
/// properties sit beside `class`. a run is guaranteed to end in agreement when
/// every Rᵢ is reflexive and transitive (S4 or S5). on other frames it may
/// not, which the last round's `agreed` tells
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct FrameInfo {
    pub class: FrameClass,
    #[serde(flatten)]
    pub frame: Frame,
    /// Rᵢ(ω) for every ω, in model order, as world labels
    pub successors: Vec<Vec<String>>,
}

fn agreed(posteriors: &[Vec<Q>]) -> bool {
    posteriors.iter().all(|p| !p.is_empty()) && posteriors.windows(2).all(|p| p[0] == p[1])
}

pub fn frames(model: &Model) -> Vec<FrameInfo> {
    (0..model.num_agents())
        .map(|agent| {
            let successors = &model.successors[agent];
            let frame = Frame::of(successors);
            FrameInfo {
                class: frame.class(),
                frame,
                successors: successors.iter().map(|t| model.labels_of(t)).collect(),
            }
        })
        .collect()
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Round {
    pub round: usize,
    pub announcement: Option<Announcement>,
    pub public_set: Vec<String>,
    /// every agent has a posterior at ω* and they are all equal. an agent with
    /// no posterior cannot agree. a run's outcome is its last round's value
    pub agreed: bool,
    /// the posteriors are common knowledge at ω*: every agent's is constant on
    /// Mₜ(ω*)
    pub posteriors_commonly_known: bool,
    /// per agent, its posterior at ω*. empty for an agent with none there
    pub posteriors: Vec<Vec<Q>>,
    /// per agent, its posterior on each of its cells, in partition order: null
    /// when the cell has no world left in Sₜ. empty for an agent given a
    /// relation, which has no cells
    pub cell_posteriors: Vec<Vec<Option<Vec<Q>>>>,
    /// per agent, its posterior at each world, in model order: null when the
    /// world is out of Sₜ or Rᵢ(ω) ∩ Sₜ is empty
    pub world_posteriors: Vec<Vec<Option<Vec<Q>>>>,
    /// Mₜ(ω*), the common-knowledge component of the true world
    pub common_knowledge: Vec<String>,
    /// per agent, Rᵢ(ω*) ∩ Sₜ: the worlds it still considers possible at ω*
    pub info_cells: Vec<Vec<String>>,
    /// `belief_cells[i][j]` = the distinct information sets of j that agent i
    /// considers possible at ω*, each a list of worlds
    pub belief_cells: Vec<Vec<Vec<Vec<String>>>>,
    /// `knowledge_depths[i][w]` = the depth at which world w (in model order)
    /// enters agent i's knowledge regress at ω*, or null when it never does.
    /// the reached worlds are `common_knowledge` (off S5, minus ω* itself when
    /// no chain leads back to it)
    pub knowledge_depths: Vec<Vec<Option<usize>>>,
    /// no announcement by any agent can remove a world any more
    pub stable: bool,
    /// per agent, what it would announce next and what that would remove
    pub previews: Vec<Announcement>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Announcement {
    pub agent: usize,
    pub value: Vec<Q>,
    pub removed: Vec<String>,
}

fn announcement(model: &Model, raw: &RawAnnouncement) -> Announcement {
    Announcement {
        agent: raw.agent,
        value: raw.value.iter().map(|v| Q(v.clone())).collect(),
        removed: model.labels_of(&raw.removed),
    }
}

pub fn build_round(model: &Model, step: &Step) -> Round {
    let state = &step.state;
    let world_posteriors: Vec<_> = (0..model.num_agents())
        .map(|agent| engine::world_posteriors(model, state, agent))
        .collect();
    let previews: Vec<RawAnnouncement> = world_posteriors
        .iter()
        .enumerate()
        .map(|(agent, posteriors)| engine::preview_from(model, state, agent, posteriors))
        .collect();
    let posteriors: Vec<Vec<Q>> = world_posteriors
        .iter()
        .map(|posteriors| {
            posteriors[model.true_world]
                .clone()
                .unwrap_or_default()
                .into_iter()
                .map(Q)
                .collect()
        })
        .collect();
    let common_knowledge =
        engine::common_knowledge_component(model, state, model.true_world);
    Round {
        round: state.round,
        announcement: step.announcement.as_ref().map(|a| announcement(model, a)),
        public_set: model.labels_of(&state.public_set),
        agreed: agreed(&posteriors),
        posteriors_commonly_known: engine::posteriors_commonly_known(
            &common_knowledge,
            &world_posteriors,
        ),
        posteriors,
        cell_posteriors: (0..model.num_agents())
            .map(|agent| {
                engine::cell_posteriors(model, state, agent)
                    .into_iter()
                    .map(|cell| cell.map(|vector| vector.into_iter().map(Q).collect()))
                    .collect()
            })
            .collect(),
        world_posteriors: world_posteriors
            .into_iter()
            .map(|posteriors| {
                posteriors
                    .into_iter()
                    .map(|vector| vector.map(|v| v.into_iter().map(Q).collect()))
                    .collect()
            })
            .collect(),
        common_knowledge: model.labels_of(&common_knowledge),
        info_cells: (0..model.num_agents())
            .map(|agent| model.labels_of(&engine::info_cell(model, state, agent, model.true_world)))
            .collect(),
        belief_cells: (0..model.num_agents())
            .map(|i| {
                (0..model.num_agents())
                    .map(|j| {
                        engine::belief_cells(model, state, i, j, model.true_world)
                            .iter()
                            .map(|cell| model.labels_of(cell))
                            .collect()
                    })
                    .collect()
            })
            .collect(),
        knowledge_depths: (0..model.num_agents())
            .map(|agent| engine::knowledge_depths(model, state, agent, model.true_world))
            .collect(),
        stable: previews.iter().all(|p| p.removed.is_empty()),
        previews: previews.iter().map(|p| announcement(model, p)).collect(),
    }
}

/// the outcomes `agent` considers possible at ω* in `state`, a round of the run
/// at ω* in `tree`
fn outcomes(model: &Model, tree: &Tree, state: &State, agent: usize) -> Vec<Outcome> {
    let possible: BTreeSet<&String> = engine::info_cell(model, state, agent, model.true_world)
        .into_iter()
        .map(|w| &model.labels[w])
        .collect();
    let leaves = tree.levels.last().map_or(&[][..], |level| &level.nodes);
    let mut out: Vec<Outcome> = Vec::new();
    for (leaf, settled) in leaves.iter().zip(&tree.settled) {
        if leaf.worlds.iter().any(|w| possible.contains(w))
            && out.iter().all(|outcome| outcome.posteriors != *settled)
        {
            out.push(Outcome {
                posteriors: settled.clone(),
                agreed: agreed(settled),
            });
        }
    }
    out
}

/// the run from `start` = S₀ under round robin, beginning with `first_speaker`
pub fn build_trace(model: &Model, start: &State, first_speaker: usize) -> Trace {
    let steps = engine::run_to_end(model, start, first_speaker);
    let tree = tree_of_runs(model, start, first_speaker);
    Trace {
        rounds: steps.iter().map(|step| build_round(model, step)).collect(),
        frames: frames(model),
        outcomes: steps
            .iter()
            .map(|step| {
                (0..model.num_agents())
                    .map(|agent| outcomes(model, &tree, &step.state, agent))
                    .collect()
            })
            .collect(),
        tree,
    }
}
