//! the model: json input format, and the validated index-based form the
//! engine works on

use std::collections::BTreeSet;

use num_rational::BigRational;
use serde::{Deserialize, Serialize};

use crate::error::ModelError;
use crate::ratio::Q;

/// v1 supports exactly two agents
pub const NUM_AGENTS: usize = 2;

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
    pub event: Vec<String>,
    pub true_world: String,
}

/// the validated model. worlds are indices `0..num_worlds()` into `labels`
#[derive(Clone, Debug, PartialEq)]
pub struct Model {
    pub labels: Vec<String>,
    pub prior: Vec<BigRational>,
    /// `cells[agent][cell]` = the worlds in that cell
    pub cells: Vec<Vec<Vec<usize>>>,
    /// `cell_of[agent][world]` = index into `cells[agent]`
    pub cell_of: Vec<Vec<usize>>,
    pub event: BTreeSet<usize>,
    pub true_world: usize,
}

impl Model {
    /// checks the input and builds the index-based model. must reject, with
    /// the matching `ModelError` and checked in this order: no worlds;
    /// duplicate labels; prior length mismatch; non-positive weights; weights
    /// not summing to exactly 1; partition count other than `NUM_AGENTS`;
    /// unknown labels in partitions, event or true world; empty cells; a world
    /// listed more than once in one agent's partition (same or different
    /// cells); a world in no cell of some agent. an empty event is valid
    pub fn from_input(input: &ModelInput) -> Result<Self, ModelError> {
        todo!("validate input and build Model")
    }

    pub fn num_worlds(&self) -> usize {
        self.labels.len()
    }

    pub fn num_agents(&self) -> usize {
        self.cells.len()
    }

    /// the full cell of `agent` containing `world`, ignoring announcements
    pub fn cell(&self, agent: usize, world: usize) -> &[usize] {
        &self.cells[agent][self.cell_of[agent][world]]
    }

    pub fn labels_of<'a>(&self, worlds: impl IntoIterator<Item = &'a usize>) -> Vec<String> {
        worlds.into_iter().map(|&w| self.labels[w].clone()).collect()
    }
}
