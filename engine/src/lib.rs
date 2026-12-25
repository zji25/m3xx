//! m3xx engine: aumann agreement dynamics with exact rational arithmetic

pub mod engine;
pub mod error;
pub mod formula;
pub mod frame;
pub mod metric;
pub mod model;
pub mod ratio;
pub mod session;
pub mod shift;
pub mod trace;
pub mod tree;

#[cfg(target_arch = "wasm32")]
mod wasm;

pub use error::{FormulaError, ModelError, ShiftError, StepError};
pub use formula::{Formula, Runs, Term, Truth};
pub use frame::{Frame, FrameClass};
pub use metric::{dist, nearest, nearest_links};
pub use model::{Model, ModelInput};
pub use ratio::Q;
pub use session::{Engine, StateInput};
pub use shift::{apply, carry, Flow, Shift};
pub use trace::{Announcement, FrameInfo, Outcome, Round, Trace};
pub use tree::{Level, Node, Tree};

/// validates the model, runs the dynamics to the end, and returns the full
/// trace
pub fn run(input: &ModelInput) -> Result<Trace, ModelError> {
    Ok(Engine::new(input)?.run())
}
