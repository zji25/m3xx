//! the state of the dynamics and its transitions under public announcements:
//! posteriors, level sets, announcements, stability and common knowledge.
//! all functions are pure. who speaks is always an input: protocols such as
//! round robin, or a user clicking an agent, live outside these functions

use std::collections::BTreeSet;

use num_rational::BigRational;

use crate::model::Model;

#[derive(Clone, Debug, PartialEq)]
pub struct State {
    /// S: worlds not yet ruled out by announcements
    pub public_set: BTreeSet<usize>,
    pub round: usize,
}

#[derive(Clone, Debug, PartialEq)]
pub struct RawAnnouncement {
    pub agent: usize,
    pub value: BigRational,
    pub removed: BTreeSet<usize>,
}

/// one entry of the history: the state after a round, and the announcement
/// that produced it (`None` for round 0)
#[derive(Clone, Debug, PartialEq)]
pub struct Step {
    pub state: State,
    pub announcement: Option<RawAnnouncement>,
}

pub fn initial_state(model: &Model) -> State {
    State {
        public_set: (0..model.num_worlds()).collect(),
        round: 0,
    }
}

/// the default protocol: agents take turns in index order
pub fn round_robin(previous_speaker: usize, num_agents: usize) -> usize {
    (previous_speaker + 1) % num_agents
}

/// qi(ω) = μ(E ∩ Πi(ω) ∩ S) / μ(Πi(ω) ∩ S).
/// `world` must be in S, so the denominator is never zero
pub fn posterior(model: &Model, state: &State, agent: usize, world: usize) -> BigRational {
    todo!("posterior of the event for `agent` at `world`, given the public set")
}

/// posterior of `agent` on each of its cells, indexed like
/// `model.cells[agent]`, or `None` for cells with no world in S. computes
/// each cell once, so `level_set` and `is_stable` should build on this
/// instead of calling `posterior` per world
pub fn cell_posteriors(
    model: &Model,
    state: &State,
    agent: usize,
) -> Vec<Option<BigRational>> {
    todo!("one posterior per cell of `agent` that still meets S")
}

/// L = { ω in S : q_agent(ω) = value }
pub fn level_set(
    model: &Model,
    state: &State,
    agent: usize,
    value: &BigRational,
) -> BTreeSet<usize> {
    todo!("worlds in S where `agent` would announce `value`")
}

/// what `agent` would publicly announce now (its posterior at the true world)
/// and which worlds of S that would rule out, without applying it
pub fn preview(model: &Model, state: &State, agent: usize) -> RawAnnouncement {
    todo!("value at the true world, and S minus its level set")
}

/// `agent` publicly announces its posterior at the true world. returns the
/// next state (S minus the removed worlds, round + 1) and the record, which
/// equals `preview` for the same inputs
pub fn announce(model: &Model, state: &State, agent: usize) -> (State, RawAnnouncement) {
    todo!("apply preview to the state")
}

/// true when, for each agent separately, its posterior takes a single value
/// on S, so no further announcement can remove anything. the agents' values
/// may differ from each other
pub fn is_stable(model: &Model, state: &State) -> bool {
    todo!("check every agent's posterior is constant on S")
}

/// worlds of S connected to `world` through chains of "some agent can't tell
/// these apart" (same cell, restricted to S). this is the meet cell of the
/// two partitions within S
pub fn common_knowledge_component(
    model: &Model,
    state: &State,
    world: usize,
) -> BTreeSet<usize> {
    todo!("connected component of `world` in the indistinguishability graph on S")
}

/// the steps after `start` under round robin, beginning with `first_speaker`.
/// `start` itself is not included. there is always at least one announcement.
/// stop right after an announcement that removed nothing when the resulting
/// state is stable. must end within 2 × |S| announcements
pub fn run_from(model: &Model, start: &State, first_speaker: usize) -> Vec<Step> {
    todo!("announce in round-robin order until the stop rule holds")
}

/// full history starting with round 0, with agent 0 speaking first
pub fn run_to_end(model: &Model) -> Vec<Step> {
    let start = initial_state(model);
    let mut steps = vec![Step {
        state: start.clone(),
        announcement: None,
    }];
    steps.extend(run_from(model, &start, 0));
    steps
}
