//! formulas: statements about whole runs, combining knowledge and time. an
//! extension beyond both papers

use std::collections::BTreeSet;

use num_rational::BigRational;
use serde::{Deserialize, Serialize};

use crate::engine::{self, State};
use crate::error::FormulaError;
use crate::model::Model;
use crate::ratio::Q;
use crate::tree::Tree;

/// a statement φ, true or false at a pair (ω, t): world ω ∈ S₀ and round t of
/// the run in which ω is the true world. below, Sₜ is the public set of that
/// run
///
/// knowledge compares worlds at one round, time compares rounds of one run.
/// the run repeats its last round forever, so every operator about later rounds
/// is defined at every t. "later" includes t itself, as in linear temporal
/// logic
///
/// in json, an object with the operator's name in camel case over its
/// arguments, a list where there are several: `{"knows": [0, {"eventually":
/// "stable"}]}`
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Formula {
    /// ω ∈ E, for an event E ⊆ Ω given by its world labels: a fact, the same at
    /// every round
    Event(Vec<String>),
    /// both terms have a value and the values are equal. so a posterior equals
    /// itself exactly where the agent has one
    Equal(Term, Term),
    /// both terms have a value and the first is smaller
    Less(Term, Term),
    /// the agent has no posterior: Rᵢ(ω) ∩ Sₜ is empty
    Silent(usize),
    /// no announcement by any agent can remove a world of Sₜ any more
    Stable,
    Not(Box<Formula>),
    /// every one of them holds, so an empty list is always true
    And(Vec<Formula>),
    /// Kᵢφ: φ holds at (ω′, t) for every ω′ ∈ Rᵢ(ω) ∩ Sₜ. a silent agent knows
    /// everything, contradictions included, since it considers no world
    /// possible. off reflexive frames this is belief: φ may be false at ω
    Knows(usize, Box<Formula>),
    /// Cφ: φ is common knowledge, i.e. holds at (ω′, t) for every ω′ ∈ Mₜ(ω)
    CommonlyKnown(Box<Formula>),
    /// Xφ: φ holds at (ω, t + 1), after one more announcement
    Next(Box<Formula>),
    /// Gφ: φ holds at (ω, u) for every u ≥ t
    Always(Box<Formula>),
    /// Fφ: φ holds at (ω, u) for some u ≥ t
    Eventually(Box<Formula>),
    /// φ U ψ: ψ holds at (ω, u) for some u ≥ t, and φ at every round from t up
    /// to but not including u
    Until(Box<Formula>, Box<Formula>),
}

/// a side of a comparison
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Term {
    /// one coordinate of qᵢ,ₜ(ω). it has no value where the agent is silent
    Posterior { agent: usize, coord: usize },
    Value(Q),
}

pub fn event<L: ToString>(worlds: impl IntoIterator<Item = L>) -> Formula {
    Formula::Event(worlds.into_iter().map(|w| w.to_string()).collect())
}

pub fn not(f: Formula) -> Formula {
    Formula::Not(Box::new(f))
}

pub fn and(f: Formula, g: Formula) -> Formula {
    Formula::And(vec![f, g])
}

pub fn or(f: Formula, g: Formula) -> Formula {
    not(and(not(f), not(g)))
}

pub fn implies(f: Formula, g: Formula) -> Formula {
    not(and(f, not(g)))
}

pub fn knows(agent: usize, f: Formula) -> Formula {
    Formula::Knows(agent, Box::new(f))
}

pub fn commonly_known(f: Formula) -> Formula {
    Formula::CommonlyKnown(Box::new(f))
}

pub fn next(f: Formula) -> Formula {
    Formula::Next(Box::new(f))
}

pub fn always(f: Formula) -> Formula {
    Formula::Always(Box::new(f))
}

pub fn eventually(f: Formula) -> Formula {
    Formula::Eventually(Box::new(f))
}

pub fn until(f: Formula, g: Formula) -> Formula {
    Formula::Until(Box::new(f), Box::new(g))
}

/// qᵢ = `value`, the whole vector. an empty value stands for silence
pub fn posterior_is(agent: usize, value: &[Q]) -> Formula {
    if value.is_empty() {
        return Formula::Silent(agent);
    }
    Formula::And(
        value
            .iter()
            .enumerate()
            .map(|(coord, v)| Formula::Equal(Term::Posterior { agent, coord }, Term::Value(v.clone())))
            .collect(),
    )
}

/// every agent of `model` has a posterior and they are all equal
pub fn agree(model: &Model) -> Formula {
    Formula::And(
        (0..model.num_agents())
            .flat_map(|agent| {
                (0..model.arity()).map(move |coord| {
                    Formula::Equal(
                        Term::Posterior { agent, coord },
                        Term::Posterior { agent: 0, coord },
                    )
                })
            })
            .collect(),
    )
}

/// where a formula holds: at round t, the worlds ω with φ true at (ω, t). one
/// set per level of the tree, and the last one also covers every later round
pub type Truth = Vec<BTreeSet<usize>>;

/// a tree of runs with what formulas ask of it at each round
pub struct Runs<'a> {
    model: &'a Model,
    rounds: Vec<Instant>,
}

/// one round of every run at once
struct Instant {
    /// per world, the state of its run. `None` outside S₀
    states: Vec<Option<State>>,
    /// per agent and world, its posterior in the state of that world's run
    posteriors: Vec<Vec<Option<Vec<BigRational>>>>,
    /// the worlds whose run is stable
    stable: BTreeSet<usize>,
}

impl<'a> Runs<'a> {
    /// `tree` must be a tree of runs of `model`
    pub fn new(model: &'a Model, tree: &Tree) -> Self {
        let rounds = tree
            .levels
            .iter()
            .enumerate()
            .map(|(round, level)| {
                let mut instant = Instant {
                    states: vec![None; model.num_worlds()],
                    posteriors: vec![vec![None; model.num_worlds()]; model.num_agents()],
                    stable: BTreeSet::new(),
                };
                for node in &level.nodes {
                    let public_set: BTreeSet<usize> = (0..model.num_worlds())
                        .filter(|&w| node.worlds.contains(&model.labels[w]))
                        .collect();
                    let state = State { public_set, round };
                    for (agent, by_world) in instant.posteriors.iter_mut().enumerate() {
                        let here = engine::world_posteriors(model, &state, agent);
                        for &w in &state.public_set {
                            by_world[w] = here[w].clone();
                        }
                    }
                    let constant = instant.posteriors.iter().all(|by_world| {
                        let mut values = state.public_set.iter().map(|&w| &by_world[w]);
                        let first = values.next();
                        values.all(|value| Some(value) == first)
                    });
                    if constant {
                        instant.stable.extend(&state.public_set);
                    }
                    for &w in &state.public_set {
                        instant.states[w] = Some(state.clone());
                    }
                }
                instant
            })
            .collect();
        Runs { model, rounds }
    }

    /// where `formula` holds. it doesn't depend on ω*
    pub fn evaluate(&self, formula: &Formula) -> Result<Truth, FormulaError> {
        Ok(match formula {
            Formula::Event(labels) => {
                let event = labels
                    .iter()
                    .map(|label| self.world(label))
                    .collect::<Result<BTreeSet<_>, _>>()?;
                self.holds_where(|_, w, _| event.contains(&w))
            }
            Formula::Equal(a, b) => self.compare(a, b, |a, b| a == b)?,
            Formula::Less(a, b) => self.compare(a, b, |a, b| a < b)?,
            Formula::Silent(agent) => {
                self.check_agent(*agent)?;
                self.holds_where(|t, w, _| self.rounds[t].posteriors[*agent][w].is_none())
            }
            Formula::Stable => self.holds_where(|t, w, _| self.rounds[t].stable.contains(&w)),
            Formula::Not(f) => {
                let f = self.evaluate(f)?;
                self.holds_where(|t, w, _| !f[t].contains(&w))
            }
            Formula::And(all) => {
                let all = all
                    .iter()
                    .map(|f| self.evaluate(f))
                    .collect::<Result<Vec<_>, _>>()?;
                self.holds_where(|t, w, _| all.iter().all(|f| f[t].contains(&w)))
            }
            Formula::Knows(agent, f) => {
                self.check_agent(*agent)?;
                let f = self.evaluate(f)?;
                self.holds_where(|t, w, state| {
                    engine::info_cell(self.model, state, *agent, w).is_subset(&f[t])
                })
            }
            Formula::CommonlyKnown(f) => {
                let f = self.evaluate(f)?;
                self.holds_where(|t, w, state| {
                    engine::common_knowledge_component(self.model, state, w).is_subset(&f[t])
                })
            }
            Formula::Next(f) => {
                let mut f = self.evaluate(f)?;
                let last = f[f.len() - 1].clone();
                f.remove(0);
                f.push(last);
                f
            }
            Formula::Always(f) => {
                let f = self.evaluate(f)?;
                self.unfold_back(true, |t, w, later| f[t].contains(&w) && later)
            }
            Formula::Eventually(f) => {
                let f = self.evaluate(f)?;
                self.unfold_back(false, |t, w, later| f[t].contains(&w) || later)
            }
            Formula::Until(f, g) => {
                let (f, g) = (self.evaluate(f)?, self.evaluate(g)?);
                self.unfold_back(false, |t, w, later| {
                    g[t].contains(&w) || (f[t].contains(&w) && later)
                })
            }
        })
    }

    fn holds_where(&self, holds: impl Fn(usize, usize, &State) -> bool) -> Truth {
        self.rounds
            .iter()
            .enumerate()
            .map(|(t, instant)| {
                let states = instant.states.iter().enumerate();
                states
                    .filter_map(|(w, state)| state.as_ref().map(|state| (w, state)))
                    .filter(|&(w, state)| holds(t, w, state))
                    .map(|(w, _)| w)
                    .collect()
            })
            .collect()
    }

    /// the truth of a formula that `holds` gives at (ω, t) from its own truth
    /// at (ω, t + 1). past the last round nothing changes, so there the formula
    /// reduces to its arguments, which is what `beyond` stands in for: true
    /// where they must hold throughout, false where they must hold once
    fn unfold_back(&self, beyond: bool, holds: impl Fn(usize, usize, bool) -> bool) -> Truth {
        let mut truth = vec![BTreeSet::new(); self.rounds.len()];
        let start = self.rounds[0].states.iter().flatten().next();
        for &w in start.iter().flat_map(|state| &state.public_set) {
            let mut later = beyond;
            for (t, worlds) in truth.iter_mut().enumerate().rev() {
                later = holds(t, w, later);
                if later {
                    worlds.insert(w);
                }
            }
        }
        truth
    }

    fn compare(
        &self,
        a: &Term,
        b: &Term,
        holds: impl Fn(&BigRational, &BigRational) -> bool,
    ) -> Result<Truth, FormulaError> {
        self.check_term(a)?;
        self.check_term(b)?;
        Ok(self.holds_where(|t, w, _| {
            match (self.value(a, t, w), self.value(b, t, w)) {
                (Some(a), Some(b)) => holds(a, b),
                _ => false,
            }
        }))
    }

    fn value<'t>(&'t self, term: &'t Term, t: usize, w: usize) -> Option<&'t BigRational> {
        match term {
            Term::Posterior { agent, coord } => {
                let vector = self.rounds[t].posteriors[*agent][w].as_ref()?;
                Some(&vector[*coord])
            }
            Term::Value(value) => Some(&value.0),
        }
    }

    fn world(&self, label: &String) -> Result<usize, FormulaError> {
        let position = self.model.labels.iter().position(|l| l == label);
        position.ok_or_else(|| FormulaError::UnknownWorld(label.clone()))
    }

    fn check_agent(&self, agent: usize) -> Result<(), FormulaError> {
        let num_agents = self.model.num_agents();
        if agent < num_agents {
            Ok(())
        } else {
            Err(FormulaError::UnknownAgent { agent, num_agents })
        }
    }

    fn check_term(&self, term: &Term) -> Result<(), FormulaError> {
        let Term::Posterior { agent, coord } = term else {
            return Ok(());
        };
        self.check_agent(*agent)?;
        let arity = self.model.arity();
        if *coord < arity {
            Ok(())
        } else {
            Err(FormulaError::UnknownCoordinate { coord: *coord, arity })
        }
    }
}
