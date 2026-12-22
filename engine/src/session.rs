//! running the dynamics on one validated model: a full round-robin run, or one
//! announcement at a time with the speaker chosen by the caller. no history is
//! kept: callers pass the current state in and keep the rounds they get back

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

use crate::engine::{self, State, Step};
use crate::error::{ModelError, ShiftError, StepError};
use crate::model::{Model, ModelInput};
use crate::shift::{self, Shift};
use crate::trace::{self, FrameInfo, Round, Trace};

/// the part of a round needed to continue from it: t and Sₜ. extra json fields
/// are ignored, so a serialized `Round` deserializes into this directly
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct StateInput {
    pub round: usize,
    pub public_set: Vec<String>,
}

impl From<&Round> for StateInput {
    fn from(round: &Round) -> Self {
        StateInput {
            round: round.round,
            public_set: round.public_set.clone(),
        }
    }
}

pub struct Engine {
    model: Model,
}

impl Engine {
    pub fn new(input: &ModelInput) -> Result<Self, ModelError> {
        Ok(Engine {
            model: Model::from_input(input)?,
        })
    }

    pub fn model(&self) -> &Model {
        &self.model
    }

    /// each agent's frame properties and class, in agent order
    pub fn frames(&self) -> Vec<FrameInfo> {
        trace::frames(&self.model)
    }

    /// default mode: the whole round-robin run from round 0
    pub fn run(&self) -> Trace {
        trace::build_trace(&self.model, &engine::run_to_end(&self.model))
    }

    pub fn initial(&self) -> Round {
        trace::build_round(
            &self.model,
            &Step {
                state: engine::initial_state(&self.model),
                announcement: None,
            },
        )
    }

    /// interactive mode: `agent` announces from `state`
    pub fn step(&self, state: &StateInput, agent: usize) -> Result<Round, StepError> {
        self.check_agent(agent)?;
        let state = self.state(state)?;
        let (next, announcement) = engine::announce(&self.model, &state, agent);
        Ok(trace::build_round(
            &self.model,
            &Step {
                state: next,
                announcement: Some(announcement),
            },
        ))
    }

    /// finishes the run from `state` in round-robin order, starting with
    /// `first_speaker`. returns only the new rounds
    pub fn run_from(&self, state: &StateInput, first_speaker: usize) -> Result<Vec<Round>, StepError> {
        self.check_agent(first_speaker)?;
        let state = self.state(state)?;
        Ok(engine::run_from(&self.model, &state, first_speaker)
            .iter()
            .map(|step| trace::build_round(&self.model, step))
            .collect())
    }

    /// applies a batch of ground shifts and runs the segment (invented name)
    /// that follows: a fresh run on the shifted model. the shifts apply in
    /// order, each carrying Sₜ before the next. `prev_public_set` is the Sₜ the
    /// previous run ended on
    ///
    /// returns the shifted model and the segment's rounds, starting with round
    /// 0 on the carried Sₜ
    pub fn resume_shifted(
        &self,
        prev_public_set: &[String],
        shifts: &[Shift],
    ) -> Result<(ModelInput, Vec<Round>), ShiftError> {
        let mut model = self.model.to_input();
        let mut public_set = prev_public_set.to_vec();
        for shift in shifts {
            let next = shift::apply(&model, shift)?;
            public_set = shift::carry(shift, &model, &public_set, &next).public_set;
            model = next;
        }
        let engine = Engine::new(&model)?;
        let start = StateInput {
            round: 0,
            public_set,
        };
        let start_state = engine.state(&start)?;
        let mut rounds = vec![trace::build_round(
            &engine.model,
            &Step {
                state: start_state,
                announcement: None,
            },
        )];
        rounds.extend(engine.run_from(&start, 0)?);
        Ok((model, rounds))
    }

    fn check_agent(&self, agent: usize) -> Result<(), StepError> {
        let num_agents = self.model.num_agents();
        if agent < num_agents {
            Ok(())
        } else {
            Err(StepError::UnknownAgent { agent, num_agents })
        }
    }

    fn state(&self, input: &StateInput) -> Result<State, StepError> {
        let public_set = input
            .public_set
            .iter()
            .map(|label| {
                self.model
                    .labels
                    .iter()
                    .position(|l| l == label)
                    .ok_or_else(|| StepError::UnknownWorld(label.clone()))
            })
            .collect::<Result<BTreeSet<usize>, StepError>>()?;
        if !public_set.contains(&self.model.true_world) {
            return Err(StepError::TrueWorldMissing(
                self.model.labels[self.model.true_world].clone(),
            ));
        }
        // run_from adds at most num_agents × |Sₜ| rounds
        if input
            .round
            .checked_add(self.model.num_agents() * public_set.len())
            .is_none()
        {
            return Err(StepError::RoundTooLarge(input.round));
        }
        Ok(State {
            public_set,
            round: input.round,
        })
    }
}
