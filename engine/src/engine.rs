//! the state of the dynamics and its transitions under public announcements:
//! posteriors, level sets, announcements, stability and common knowledge.
//! all functions are pure. who speaks is always an input: protocols such as
//! round robin, or a user clicking an agent, live outside these functions

use std::collections::{BTreeSet, VecDeque};

use std::collections::HashMap;

use num_rational::BigRational;
use num_traits::Zero;

use crate::model::Model;

#[derive(Clone, Debug, PartialEq)]
pub struct State {
    /// Sₜ: worlds not yet ruled out by announcements
    pub public_set: BTreeSet<usize>,
    pub round: usize,
}

#[derive(Clone, Debug, PartialEq)]
pub struct RawAnnouncement {
    pub agent: usize,
    /// the whole vector ⟨E[f₁ | K], …, E[f_k | K]⟩ announced at once
    pub value: Vec<BigRational>,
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

/// qi(ω) = E[f | Rᵢ(ω) ∩ Sₜ], the whole vector (one coordinate per fⱼ). for
/// a partition agent Rᵢ(ω) is the cell Pᵢ(ω), and for a coordinate fⱼ = 1_A
/// that coordinate is the probability p(A | Pi(ω) ∩ Sₜ). `world` must be in
/// Sₜ. a partition agent always has a posterior there, since ω ∈ Pᵢ(ω); a
/// relation agent has none (`None`) when Rᵢ(ω) ∩ Sₜ is empty.
/// note: aumann's static posterior conditions on Pi(ω) alone, with no Sₜ.
/// intersecting with Sₜ is intentional and is what makes this the dynamic
/// (announce-and-revise) version: Sₜ is public, so each agent conditions on
/// its own information AND on everything the announcements have ruled out
pub fn posterior(
    model: &Model,
    state: &State,
    agent: usize,
    world: usize,
) -> Option<Vec<BigRational>> {
    debug_assert!(state.public_set.contains(&world));
    conditional(model, state, model.successors(agent, world))
}

/// E[f | worlds ∩ Sₜ] per coordinate = (Σ p·fⱼ) / (Σ p) over worlds ∩ Sₜ, in
/// one pass: the k numerators share the one denominator p(worlds ∩ Sₜ). `None`
/// when the set misses Sₜ
fn conditional(model: &Model, state: &State, worlds: &[usize]) -> Option<Vec<BigRational>> {
    let mut weighted = vec![BigRational::zero(); model.arity()];
    let mut total = BigRational::zero();
    for &w in worlds.iter().filter(|w| state.public_set.contains(w)) {
        total += &model.prior[w];
        for (sum, f) in weighted.iter_mut().zip(&model.target[w]) {
            *sum += &model.prior[w] * f;
        }
    }
    (!total.is_zero()).then(|| weighted.into_iter().map(|sum| sum / &total).collect())
}

/// qi(ω) of a partition `agent` on each of its cells, indexed like
/// `model.cells[agent]`, or `None` for cells with no world in Sₜ. empty for a
/// relation agent (has no cells); see `world_posteriors`
pub fn cell_posteriors(
    model: &Model,
    state: &State,
    agent: usize,
) -> Vec<Option<Vec<BigRational>>> {
    match &model.cells[agent] {
        Some(cells) => cells
            .iter()
            .map(|cell| conditional(model, state, cell))
            .collect(),
        None => Vec::new(),
    }
}

/// qi(ω) for every world, indexed by world: `None` for a world outside Sₜ and
/// for one whose Rᵢ(ω) ∩ Sₜ is empty. worlds with the same successor set
/// share one computation, so a partition's cell is computed once. `level_set`
/// and `is_stable` build on this
pub fn world_posteriors(
    model: &Model,
    state: &State,
    agent: usize,
) -> Vec<Option<Vec<BigRational>>> {
    let mut by_successors: HashMap<&[usize], Option<Vec<BigRational>>> = HashMap::new();
    (0..model.num_worlds())
        .map(|w| {
            if !state.public_set.contains(&w) {
                return None;
            }
            let worlds = model.successors(agent, w);
            by_successors
                .entry(worlds)
                .or_insert_with(|| conditional(model, state, worlds))
                .clone()
        })
        .collect()
}

fn level_set_of(
    state: &State,
    // must come from `world_posteriors` for the same state and agent
    posteriors: &[Option<Vec<BigRational>>],
    value: &[BigRational],
) -> BTreeSet<usize> {
    state
        .public_set
        .iter()
        .copied()
        // keeps ω with q_agent(ω) = value as whole vectors, so a mismatch in
        // any coordinate fⱼ, or no posterior at all, rules ω out
        .filter(|&w| posteriors[w].as_deref() == Some(value))
        .collect()
}

/// L = { ω in Sₜ : q_agent(ω) = value }, the vector equal on every coordinate
pub fn level_set(
    model: &Model,
    state: &State,
    agent: usize,
    value: &[BigRational],
) -> BTreeSet<usize> {
    level_set_of(state, &world_posteriors(model, state, agent), value)
}

/// what `agent` would publicly announce now (its posterior at the true world)
/// and which worlds of Sₜ that would rule out, without applying it. Sₜ must
/// contain the true world.
/// an agent with no posterior at ω* (Rᵢ(ω*) ∩ Sₜ empty) has nothing to
/// announce: it stays silent, with an empty `value`, and removes nothing
pub fn preview(model: &Model, state: &State, agent: usize) -> RawAnnouncement {
    debug_assert!(state.public_set.contains(&model.true_world));
    let posteriors = world_posteriors(model, state, agent);
    let Some(value) = posteriors[model.true_world].clone() else {
        return RawAnnouncement {
            agent,
            value: Vec::new(),
            removed: BTreeSet::new(),
        };
    };
    let kept = level_set_of(state, &posteriors, &value);
    RawAnnouncement {
        agent,
        value,
        removed: state.public_set.difference(&kept).copied().collect(),
    }
}

/// `agent` publicly announces its posterior at the true world. returns the
/// next state (Sₜ minus the removed worlds, round + 1) and the record, which
/// equals `preview` for the same inputs
pub fn announce(model: &Model, state: &State, agent: usize) -> (State, RawAnnouncement) {
    let announcement = preview(model, state, agent);
    let next = State {
        public_set: state
            .public_set
            .difference(&announcement.removed)
            .copied()
            .collect(),
        round: state.round + 1,
    };
    (next, announcement)
}

/// true when no announcement by any agent would remove a world, so the state is
/// a fixed point of the dynamics. for partitions this is each agent's posterior
/// taking a single value on Sₜ; the agents' values may differ from each other.
/// Sₜ must contain the true world
pub fn is_stable(model: &Model, state: &State) -> bool {
    (0..model.num_agents()).all(|agent| preview(model, state, agent).removed.is_empty())
}

/// the forward cone of `world` within Sₜ: every world ωₖ reached from `world`
/// by a chain ω₀ = world, …, ωₖ where each step ωₗ₊₁ ∈ Rⱼ(ωₗ) ∩ Sₜ for some
/// agent j. `world` is always in its own cone
/// the cone is the reflexive-transitive closure of ⋃ⱼ Rⱼ read from `world`. for
/// partitions "ωₗ₊₁ ∈ Rⱼ(ωₗ)" is "some agent can't tell them apart", the cone
/// is symmetric, and it is the meet cell of all the partitions within Sₜ. off
/// S5 the links are one-way and it is the directed cone, no longer a partition
/// cell
pub fn common_knowledge_component(
    model: &Model,
    state: &State,
    world: usize,
) -> BTreeSet<usize> {
    debug_assert!(state.public_set.contains(&world));
    let mut component = BTreeSet::from([world]);
    let mut frontier = vec![world];
    while let Some(w) = frontier.pop() {
        for agent in 0..model.num_agents() {
            for &v in model.successors(agent, w) {
                if state.public_set.contains(&v) && component.insert(v) {
                    frontier.push(v);
                }
            }
        }
    }
    component
}

/// the knowledge regress of `agent` at `world`: the depth at which each world
/// enters it, indexed by world. depth 1 is Rᵢ(ω) ∩ Sₜ, and depth k + 1 adds
/// every agent's successors, within Sₜ, of each world at depth k. an event is
/// known to depth k ("i knows that everyone knows that …", k levels) iff it
/// holds at every world of depth ≤ k. the reached worlds are
/// `common_knowledge_component` for partitions; off S5 they are the cone
/// beyond one step from `world`, which misses `world` itself unless a chain
/// leads back to it. all others get `None`
pub fn knowledge_depths(
    model: &Model,
    state: &State,
    agent: usize,
    world: usize,
) -> Vec<Option<usize>> {
    let mut depth = vec![None; model.num_worlds()];
    let mut queue = VecDeque::new();
    for w in info_cell(model, state, agent, world) {
        depth[w] = Some(1);
        queue.push_back(w);
    }
    while let Some(w) = queue.pop_front() {
        let next = depth[w].expect("queued worlds have a depth") + 1;
        for j in 0..model.num_agents() {
            for &v in model.successors(j, w) {
                if state.public_set.contains(&v) && depth[v].is_none() {
                    depth[v] = Some(next);
                    queue.push_back(v);
                }
            }
        }
    }
    depth
}

/// Rᵢ(ω) ∩ Sₜ: `agent`'s successor set at `world` restricted to the public
/// set — the worlds it still considers possible. `world` must be in Sₜ. for a
/// partition agent this is the cell, which always contains `world`; for a
/// relation agent it can be empty and need not contain `world`.
/// the ∩ Sₜ is the same dynamic convention as `posterior`: Sₜ is public, so
/// `agent` reads its information within it, not as the static Rᵢ
pub fn info_cell(model: &Model, state: &State, agent: usize, world: usize) -> BTreeSet<usize> {
    debug_assert!(state.public_set.contains(&world));
    model
        .successors(agent, world)
        .iter()
        .copied()
        .filter(|w| state.public_set.contains(w))
        .collect()
}

/// the distinct information sets of j that agent i considers possible at
/// `world`: for each world in i's own `info_cell`, j's `info_cell` there, with
/// repeats dropped, in order of first appearance. the image under the
/// composition Rᵢ ∘ Rⱼ, i's belief about j's information. one entry when i
/// knows what j knows, several when i can't tell. `world` must be in Sₜ; i == j
/// gives just i's own cell for a partition. off S5 an entry can be empty (j
/// has no possible world there)
pub fn belief_cells(
    model: &Model,
    state: &State,
    i: usize,
    j: usize,
    world: usize,
) -> Vec<BTreeSet<usize>> {
    let mut out: Vec<BTreeSet<usize>> = Vec::new();
    for w in info_cell(model, state, i, world) {
        let set = info_cell(model, state, j, w);
        if !out.contains(&set) {
            out.push(set);
        }
    }
    out
}

/// the steps after `start` under round robin, beginning with `first_speaker`.
/// `start` itself is not included. there is always at least one announcement.
/// stop right after an announcement that removed nothing when the resulting
/// state is stable. must end within num_agents × |Sₜ| announcements
pub fn run_from(model: &Model, start: &State, first_speaker: usize) -> Vec<Step> {
    let mut steps = Vec::new();
    let mut state = start.clone();
    let mut speaker = first_speaker;
    loop {
        let (next, announcement) = announce(model, &state, speaker);
        let done = announcement.removed.is_empty() && is_stable(model, &next);
        steps.push(Step {
            state: next.clone(),
            announcement: Some(announcement),
        });
        if done {
            return steps;
        }
        debug_assert!(steps.len() < model.num_agents() * start.public_set.len());
        state = next;
        speaker = round_robin(speaker, model.num_agents());
    }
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
