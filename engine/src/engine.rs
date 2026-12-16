//! the state of the dynamics and its transitions under public announcements:
//! posteriors, level sets, announcements, stability and common knowledge.
//! all functions are pure. who speaks is always an input: protocols such as
//! round robin, or a user clicking an agent, live outside these functions

use std::collections::{BTreeSet, VecDeque};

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

/// qi(ω) = E[f | Pi(ω) ∩ Sₜ], the whole vector (one coordinate per fⱼ).
/// for a coordinate fⱼ = 1_A that coordinate is the probability
/// p(A | Pi(ω) ∩ Sₜ). `world` must be in Sₜ, so the denominator is never zero.
/// note: aumann's static posterior conditions on Pi(ω) alone, with no Sₜ.
/// intersecting with Sₜ is intentional and is what makes this the dynamic
/// (announce-and-revise) version: Sₜ is public, so each agent conditions on
/// its own cell AND on everything the announcements have ruled out
pub fn posterior(model: &Model, state: &State, agent: usize, world: usize) -> Vec<BigRational> {
    debug_assert!(state.public_set.contains(&world));
    cell_posterior(model, state, model.cell(agent, world))
        .expect("a world in Sₜ keeps its cell non-empty")
}

/// E[f | cell ∩ Sₜ] per coordinate = (Σ p·fⱼ) / (Σ p) over cell ∩ Sₜ, in one
/// pass: the k numerators share the one denominator p(cell ∩ Sₜ). `None` when
/// the cell misses Sₜ
fn cell_posterior(model: &Model, state: &State, cell: &[usize]) -> Option<Vec<BigRational>> {
    let mut weighted = vec![BigRational::zero(); model.arity()];
    let mut total = BigRational::zero();
    for &w in cell.iter().filter(|w| state.public_set.contains(w)) {
        total += &model.prior[w];
        for (sum, f) in weighted.iter_mut().zip(&model.target[w]) {
            *sum += &model.prior[w] * f;
        }
    }
    (!total.is_zero()).then(|| weighted.into_iter().map(|sum| sum / &total).collect())
}

/// posterior of `agent` on each of its cells, indexed like
/// `model.cells[agent]`, or `None` for cells with no world in Sₜ. computes
/// each cell once, so `level_set` and `is_stable` should build on this
/// instead of calling `posterior` per world
pub fn cell_posteriors(
    model: &Model,
    state: &State,
    agent: usize,
) -> Vec<Option<Vec<BigRational>>> {
    model.cells[agent]
        .iter()
        .map(|cell| cell_posterior(model, state, cell))
        .collect()
}

/// `posteriors` must come from `cell_posteriors` for the same state and agent.
/// keeps ω with q_agent(ω) = value as whole vectors, so a mismatch in any
/// coordinate fⱼ rules ω out
fn level_set_of(
    model: &Model,
    state: &State,
    agent: usize,
    posteriors: &[Option<Vec<BigRational>>],
    value: &[BigRational],
) -> BTreeSet<usize> {
    state
        .public_set
        .iter()
        .copied()
        .filter(|&w| posteriors[model.cell_of[agent][w]].as_deref() == Some(value))
        .collect()
}

/// L = { ω in Sₜ : q_agent(ω) = value }, the vector equal on every coordinate
pub fn level_set(
    model: &Model,
    state: &State,
    agent: usize,
    value: &[BigRational],
) -> BTreeSet<usize> {
    let posteriors = cell_posteriors(model, state, agent);
    level_set_of(model, state, agent, &posteriors, value)
}

/// what `agent` would publicly announce now (its posterior at the true world)
/// and which worlds of Sₜ that would rule out, without applying it. Sₜ must
/// contain the true world
pub fn preview(model: &Model, state: &State, agent: usize) -> RawAnnouncement {
    debug_assert!(state.public_set.contains(&model.true_world));
    let posteriors = cell_posteriors(model, state, agent);
    let value = posteriors[model.cell_of[agent][model.true_world]]
        .clone()
        .expect("the true world is always in Sₜ");
    let kept = level_set_of(model, state, agent, &posteriors, &value);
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

/// true when, for each agent separately, its posterior takes a single value
/// on Sₜ, so no further announcement can remove anything. the agents' values
/// may differ from each other
pub fn is_stable(model: &Model, state: &State) -> bool {
    (0..model.num_agents()).all(|agent| {
        let posteriors = cell_posteriors(model, state, agent);
        let mut values = posteriors.iter().flatten();
        match values.next() {
            Some(first) => values.all(|v| v == first),
            None => true,
        }
    })
}

/// worlds of Sₜ connected to `world` through chains of "some agent can't tell
/// these apart" (same cell, restricted to Sₜ). this is the meet cell of all
/// the partitions within Sₜ
pub fn common_knowledge_component(
    model: &Model,
    state: &State,
    world: usize,
) -> BTreeSet<usize> {
    debug_assert!(state.public_set.contains(&world));
    let mut expanded: Vec<Vec<bool>> = model
        .cells
        .iter()
        .map(|partition| vec![false; partition.len()])
        .collect();
    let mut component = BTreeSet::from([world]);
    let mut frontier = vec![world];
    while let Some(w) = frontier.pop() {
        for agent in 0..model.num_agents() {
            let cell = model.cell_of[agent][w];
            if std::mem::replace(&mut expanded[agent][cell], true) {
                continue;
            }
            for &v in &model.cells[agent][cell] {
                if state.public_set.contains(&v) && component.insert(v) {
                    frontier.push(v);
                }
            }
        }
    }
    component
}

/// the knowledge regress of `agent` at `world`: the depth at which each world
/// enters it, indexed by world. depth 1 is Pi(ω) ∩ Sₜ, and depth k + 1 adds
/// every agent's cell, within Sₜ, of each world at depth k. an event is known
/// to depth k ("i knows that everyone knows that …", k levels) iff it holds
/// every world of depth ≤ k. the reached worlds are exactly
/// `common_knowledge_component`; all others get `None`
pub fn knowledge_depths(
    model: &Model,
    state: &State,
    agent: usize,
    world: usize,
) -> Vec<Option<usize>> {
    let mut depth = vec![None; model.num_worlds()];
    let mut expanded: Vec<Vec<bool>> = model
        .cells
        .iter()
        .map(|partition| vec![false; partition.len()])
        .collect();
    expanded[agent][model.cell_of[agent][world]] = true;
    let mut queue = VecDeque::new();
    for w in info_cell(model, state, agent, world) {
        depth[w] = Some(1);
        queue.push_back(w);
    }
    while let Some(w) = queue.pop_front() {
        let next = depth[w].expect("queued worlds have a depth") + 1;
        for j in 0..model.num_agents() {
            let cell = model.cell_of[j][w];
            if std::mem::replace(&mut expanded[j][cell], true) {
                continue;
            }
            for &v in &model.cells[j][cell] {
                if state.public_set.contains(&v) && depth[v].is_none() {
                    depth[v] = Some(next);
                    queue.push_back(v);
                }
            }
        }
    }
    depth
}

/// Pi(ω) ∩ Sₜ: `agent`'s information cell at `world` restricted to the public
/// set — the worlds it still considers possible. `world` must be in Sₜ, so
/// the result always contains `world` and is never empty.
/// the ∩ Sₜ is the same dynamic convention as `posterior`: Sₜ is public, so
/// `agent` reads its cell within it, not as the static Pi
pub fn info_cell(model: &Model, state: &State, agent: usize, world: usize) -> BTreeSet<usize> {
    debug_assert!(state.public_set.contains(&world));
    model
        .cell(agent, world)
        .iter()
        .copied()
        .filter(|w| state.public_set.contains(w))
        .collect()
}

/// the distinct cells of j that agent i considers possible at `world`: take
/// i's own `info_cell`, group it by j's cell, and give each group as j's
/// `info_cell`. one entry when i knows which cell j is in, several when i
/// can't tell them apart — i's belief about j's information. `world` must be
/// in Sₜ, so every cell is nonempty; i == j gives just i's own cell
pub fn belief_cells(
    model: &Model,
    state: &State,
    i: usize,
    j: usize,
    world: usize,
) -> Vec<BTreeSet<usize>> {
    let mut seen = vec![false; model.cells[j].len()];
    let mut out = Vec::new();
    for w in info_cell(model, state, i, world) {
        let j_cell = model.cell_of[j][w];
        if std::mem::replace(&mut seen[j_cell], true) {
            continue;
        }
        out.push(info_cell(model, state, j, w));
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
