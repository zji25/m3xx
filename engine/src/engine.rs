//! the announce-and-revise dynamics on a model: how the public set Sₜ evolves
//! under announcements, and what the agents believe and commonly know within
//! it. every function is pure, and who speaks is always an input

use std::collections::{BTreeSet, VecDeque};

use std::collections::HashMap;

use num_rational::BigRational;
use num_traits::Zero;

use crate::model::Model;

#[derive(Clone, Debug, PartialEq)]
pub struct State {
    /// Sₜ: the worlds not yet ruled out by announcements, starting from S₀ = Ω.
    /// it is public: every agent knows it, and knows that the others know it
    pub public_set: BTreeSet<usize>,
    pub round: usize,
}

#[derive(Clone, Debug, PartialEq)]
pub struct RawAnnouncement {
    pub agent: usize,
    /// the speaker's posterior at ω*, the whole vector announced at once. empty
    /// when it has none there: what it announces is then its silence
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

/// qᵢ,ₜ(ω) = E[f | Rᵢ(ω) ∩ Sₜ]: what `agent` expects f to be at `world`, one
/// coordinate per fⱼ. for a partition Rᵢ(ω) is the cell Pᵢ(ω), and for a
/// coordinate fⱼ = 1_A the expectation is the probability p(A | Pᵢ(ω) ∩ Sₜ)
///
/// aumann's static posterior conditions on Pᵢ(ω) alone. intersecting with Sₜ is
/// what makes this the dynamic version: Sₜ is public, so each agent conditions
/// on its own information and on everything the announcements have ruled out
///
/// `world` must be in Sₜ. `None` when Rᵢ(ω) ∩ Sₜ is empty, which cannot happen
/// for a partition, since ω ∈ Pᵢ(ω)
pub fn posterior(
    model: &Model,
    state: &State,
    agent: usize,
    world: usize,
) -> Option<Vec<BigRational>> {
    debug_assert!(state.public_set.contains(&world));
    conditional(model, state, model.successors(agent, world))
}

/// E[f | worlds ∩ Sₜ] = (Σ p·f) / (Σ p) over worlds ∩ Sₜ. `None` when that set
/// is empty, the only way the denominator can be zero, since every world has
/// positive prior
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

/// the posterior of a partition `agent` on each of its cells, in the order of
/// `model.cells[agent]`: `None` for a cell with no world in Sₜ. empty for an
/// agent given a relation, which has no cells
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

/// the posterior of `agent` at every world, indexed by world: `None` for a
/// world outside Sₜ and for one whose Rᵢ(ω) ∩ Sₜ is empty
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

/// the worlds of Sₜ where the agent's posterior is `value`, with `None`, having
/// no posterior, as one of the values
fn level_set_of(
    state: &State,
    // must come from `world_posteriors` for the same state and agent
    posteriors: &[Option<Vec<BigRational>>],
    value: Option<&[BigRational]>,
) -> BTreeSet<usize> {
    state
        .public_set
        .iter()
        .copied()
        .filter(|&w| posteriors[w].as_deref() == value)
        .collect()
}

/// { ω ∈ Sₜ : qᵢ,ₜ(ω) = value }: the worlds where `agent` would announce
/// exactly `value`. a mismatch in any one coordinate rules a world out
pub fn level_set(
    model: &Model,
    state: &State,
    agent: usize,
    value: &[BigRational],
) -> BTreeSet<usize> {
    level_set_of(state, &world_posteriors(model, state, agent), Some(value))
}

/// what `agent` would announce now, its posterior at ω*, and which worlds of Sₜ
/// that would rule out, without applying it: those where it would announce
/// something else. whether an agent has a posterior at ω is a fact about ω, so
/// speech rules out the worlds where it would be silent, and silence those
/// where it would speak. ω* must be in Sₜ
pub fn preview(model: &Model, state: &State, agent: usize) -> RawAnnouncement {
    preview_from(model, state, agent, &world_posteriors(model, state, agent))
}

/// `preview`, read off `posteriors`, which must be `world_posteriors` for the
/// same state and agent
pub fn preview_from(
    model: &Model,
    state: &State,
    agent: usize,
    posteriors: &[Option<Vec<BigRational>>],
) -> RawAnnouncement {
    debug_assert!(state.public_set.contains(&model.true_world));
    let value = &posteriors[model.true_world];
    let kept = level_set_of(state, posteriors, value.as_deref());
    RawAnnouncement {
        agent,
        value: value.clone().unwrap_or_default(),
        removed: state.public_set.difference(&kept).copied().collect(),
    }
}

/// `agent` announces its posterior at ω*. returns the state at round t + 1,
/// with Sₜ₊₁ the worlds where it would announce the same, and the announcement,
/// which equals `preview` for the same inputs. ω* always survives, since the
/// value announced is its own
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
/// a fixed point of the dynamics. this is each agent's posterior taking a
/// single value on Sₜ, where having none counts as a value; the agents' values
/// may differ from each other. Sₜ must contain the true world
pub fn is_stable(model: &Model, state: &State) -> bool {
    (0..model.num_agents()).all(|agent| preview(model, state, agent).removed.is_empty())
}

/// Mₜ(ω), the common-knowledge component of `world`: every world ωₖ reached
/// from it by a chain ω₀ = world, …, ωₖ where each step ωₗ₊₁ ∈ Rⱼ(ωₗ) ∩ Sₜ for
/// some agent j. an event is common knowledge at `world` iff it contains this
/// set. `world` must be in Sₜ, and is always in its own component
///
/// it is the forward cone of `world` under the reflexive-transitive closure of
/// ⋃ⱼ Rⱼ. for partitions a link means some agent can't tell the two worlds
/// apart, so the cone is symmetric and is the cell of the meet P₁ ∧ … ∧ Pₙ
/// within Sₜ. off S5 the links are one-way and the cone is no longer a
/// partition cell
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

/// whether the agents' posteriors are common knowledge at the world whose Mₜ(ω)
/// is `component`: each agent's whole vector takes a single value on it, where
/// having no posterior counts as a value of its own. `world_posteriors` holds
/// one entry per agent, for the same state
///
/// this is the hypothesis of aumann's theorem, so where every Rᵢ is reflexive
/// and transitive the agents' values are then equal. equal posteriors alone say
/// less: they can come apart again. at ω* common knowledge makes them final on
/// any frame, since no announcement can remove a world of Mₜ(ω*), and every
/// Rᵢ(ω) ∩ Sₜ met there lies inside it. this can hold before the state is
/// stable, while worlds outside Mₜ(ω*) can still be ruled out
pub fn posteriors_commonly_known(
    component: &BTreeSet<usize>,
    world_posteriors: &[Vec<Option<Vec<BigRational>>>],
) -> bool {
    world_posteriors.iter().all(|posteriors| {
        let mut values = component.iter().map(|&w| &posteriors[w]);
        let first = values.next();
        values.all(|value| Some(value) == first)
    })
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

/// Kᵢ,ₜ(ω) = Rᵢ(ω) ∩ Sₜ: the worlds `agent` still considers possible at
/// `world`, which must be in Sₜ. for a partition this always contains `world`;
/// for a relation it can be empty and need not contain `world`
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

/// the steps after `start` under round robin, beginning with `first_speaker`;
/// `start` itself is not included. the run ends at the first announcement that
/// removes nothing and leaves the state stable, so there is always at least one
///
/// it ends within num_agents × |Sₜ| announcements: every removal shrinks Sₜ,
/// and an unstable state loses a world by the time every agent has spoken once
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

/// the full history: `start` as round 0, then the steps of `run_from`
pub fn run_to_end(model: &Model, start: &State, first_speaker: usize) -> Vec<Step> {
    let mut steps = vec![Step {
        state: start.clone(),
        announcement: None,
    }];
    steps.extend(run_from(model, start, first_speaker));
    steps
}
