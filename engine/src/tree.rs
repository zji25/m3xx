//! the tree of runs: what would be announced at every world of S₀, not only at
//! ω*

use std::collections::BTreeSet;

use num_rational::BigRational;
use serde::{Deserialize, Serialize};

use crate::engine::{self, State};
use crate::model::Model;
use crate::ratio::Q;

/// the runs of every world of S₀ under one speaker order, joined where they
/// coincide (invented name). S₀ is the public set the run at ω* starts from,
/// and a world outside it has no run. two worlds share a node at round t when
/// every announcement up to t is the same at both. so the node of ω at round t
/// is the Sₜ of the run in which ω is the true world, and following ω through
/// the levels gives that run
///
/// the branching is the agents' uncertainty about ω, not an open future: only
/// the path of ω* happens. the tree itself is the same whichever world is true
///
/// the last level is the first round that splits no node and leaves every node
/// stable, which is where the longest of the runs ends. a shorter run stays at
/// its last node from there on, since a stable state is a fixed point
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Tree {
    /// one per round, starting with round 0, whose only node is S₀
    pub levels: Vec<Level>,
    /// per leaf, in the order of the last level's nodes: each agent's posterior
    /// there, one value for the whole leaf. empty for an agent with none
    pub settled: Vec<Vec<Vec<Q>>>,
}

/// the nodes at one round. they are disjoint and cover S₀
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Level {
    /// who announces on the way to this round, null at round 0
    pub speaker: Option<usize>,
    /// the children of one node sit together, in the order of their parents and
    /// then of their smallest world. so the worlds of the leaves, read in
    /// order, put the worlds of every node next to each other
    pub nodes: Vec<Node>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Node {
    pub worlds: Vec<String>,
    /// the index of the node it splits from, in the level before. null at round
    /// 0
    pub parent: Option<usize>,
    /// what the speaker announces at every world of the node, on the way to it.
    /// empty when it is silent there, and at round 0
    pub value: Vec<Q>,
}

/// the tree of runs from `start` = S₀ under round robin, beginning with
/// `first_speaker`
///
/// `None` when, at some node, the speaker is silent at some worlds and speaks
/// at others. its silence removes nothing, so the run of a silent world keeps
/// the worlds where it would have spoken, while their runs rule the silent
/// world out: the runs no longer split S₀ into nodes. it can't happen when
/// every Rᵢ is reflexive, since such an agent always has a posterior
pub fn tree_of_runs(model: &Model, start: &State, first_speaker: usize) -> Option<Tree> {
    let mut states = vec![start.clone()];
    let mut levels = vec![Level {
        speaker: None,
        nodes: vec![Node {
            worlds: model.labels_of(&start.public_set),
            parent: None,
            value: Vec::new(),
        }],
    }];
    let mut speaker = first_speaker;
    // within num_agents rounds a node that isn't stable splits or mixes silence
    // with speech, and there are at most |S₀| − 1 splits
    loop {
        let mut nodes = Vec::new();
        let mut next = Vec::new();
        for (parent, state) in states.iter().enumerate() {
            for (value, worlds) in split(model, state, speaker)? {
                nodes.push(Node {
                    worlds: model.labels_of(&worlds),
                    parent: Some(parent),
                    value: vector(value),
                });
                next.push(State {
                    public_set: worlds,
                    round: state.round + 1,
                });
            }
        }
        let unsplit = next.len() == states.len();
        states = next;
        levels.push(Level {
            speaker: Some(speaker),
            nodes,
        });
        if unsplit {
            if let Some(settled) = states.iter().map(|s| settled_at(model, s)).collect() {
                return Some(Tree { levels, settled });
            }
        }
        speaker = engine::round_robin(speaker, model.num_agents());
    }
}

type Posterior = Option<Vec<BigRational>>;

/// Sₜ grouped by what `agent` would announce at each world, ordered by smallest
/// world. `None` when it is silent at some worlds and speaks at others
fn split(model: &Model, state: &State, agent: usize) -> Option<Vec<(Posterior, BTreeSet<usize>)>> {
    let posteriors = engine::world_posteriors(model, state, agent);
    let mut groups: Vec<(Posterior, BTreeSet<usize>)> = Vec::new();
    for &w in &state.public_set {
        match groups.iter_mut().find(|(value, _)| *value == posteriors[w]) {
            Some((_, worlds)) => {
                worlds.insert(w);
            }
            None => groups.push((posteriors[w].clone(), BTreeSet::from([w]))),
        }
    }
    let mixed = groups.len() > 1 && groups.iter().any(|(value, _)| value.is_none());
    (!mixed).then_some(groups)
}

/// each agent's posterior on a node where all of them are constant. `None` when
/// some agent's is not, so the node isn't stable
fn settled_at(model: &Model, state: &State) -> Option<Vec<Vec<Q>>> {
    (0..model.num_agents())
        .map(|agent| {
            let mut groups = split(model, state, agent)?;
            let (value, _) = groups.pop()?;
            groups.is_empty().then(|| vector(value))
        })
        .collect()
}

fn vector(posterior: Posterior) -> Vec<Q> {
    posterior.unwrap_or_default().into_iter().map(Q).collect()
}
