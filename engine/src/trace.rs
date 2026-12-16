//! the json output: everything the ui needs, so it never recomputes anything

use serde::{Deserialize, Serialize};

use crate::engine::{self, RawAnnouncement, Step};
use crate::model::Model;
use crate::ratio::Q;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Trace {
    pub rounds: Vec<Round>,
    /// all agents' posteriors at the true world are equal in the last round
    pub agreed: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Round {
    pub round: usize,
    pub announcement: Option<Announcement>,
    pub public_set: Vec<String>,
    /// one vector per agent, at the true world (one coordinate per fⱼ)
    pub posteriors: Vec<Vec<Q>>,
    /// per agent, per cell (in partition order): that agent's conditional
    /// expectation vector of f on the cell restricted to Sₜ, or null when the
    /// cell has no world left in Sₜ. a coordinate fⱼ = 1_A is the posterior
    /// for that A
    pub cell_posteriors: Vec<Vec<Option<Vec<Q>>>>,
    /// common-knowledge component of the true world
    pub common_knowledge: Vec<String>,
    /// one per agent: Pi(ω*) ∩ Sₜ, the worlds agent i still considers possible.
    /// the single cell of the diagonal `belief_cells[i][i]`
    pub info_cells: Vec<Vec<String>>,
    /// `belief_cells[i][j]` = the distinct cells of j, restricted to Sₜ, that
    /// agent i considers possible at ω*: i's belief about j's information,
    /// each cell a list of worlds. the diagonal i == j is i's own cell
    pub belief_cells: Vec<Vec<Vec<Vec<String>>>>,
    /// `knowledge_depths[i][w]` = the depth at which world w (in model order)
    /// enters agent i's knowledge regress at ω*, or null when it never does.
    /// the reached worlds are `common_knowledge`
    pub knowledge_depths: Vec<Vec<Option<usize>>>,
    /// no announcement by any agent can remove a world any more
    pub stable: bool,
    /// one per agent: what it would announce next and what that would remove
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
    Round {
        round: state.round,
        announcement: step.announcement.as_ref().map(|a| announcement(model, a)),
        public_set: model.labels_of(&state.public_set),
        posteriors: (0..model.num_agents())
            .map(|agent| {
                engine::posterior(model, state, agent, model.true_world)
                    .into_iter()
                    .map(Q)
                    .collect()
            })
            .collect(),
        cell_posteriors: (0..model.num_agents())
            .map(|agent| {
                engine::cell_posteriors(model, state, agent)
                    .into_iter()
                    .map(|cell| cell.map(|vector| vector.into_iter().map(Q).collect()))
                    .collect()
            })
            .collect(),
        common_knowledge: model.labels_of(&engine::common_knowledge_component(
            model,
            state,
            model.true_world,
        )),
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
        stable: engine::is_stable(model, state),
        previews: (0..model.num_agents())
            .map(|agent| announcement(model, &engine::preview(model, state, agent)))
            .collect(),
    }
}

pub fn build_trace(model: &Model, steps: &[Step]) -> Trace {
    let rounds: Vec<Round> = steps.iter().map(|step| build_round(model, step)).collect();
    let agreed = rounds
        .last()
        .is_some_and(|r| r.posteriors.windows(2).all(|p| p[0] == p[1]));
    Trace { rounds, agreed }
}
