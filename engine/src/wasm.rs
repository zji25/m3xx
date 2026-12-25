//! browser entry points. json strings in, json strings out

use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::formula::{Formula, Runs};
use crate::metric::nearest_links;
use crate::model::{Model, ModelInput};
use crate::session::{self, StateInput};
use crate::shift::{self, Shift};
use crate::trace::Trace;
use crate::tree::Tree;

#[wasm_bindgen]
pub fn run_json(model_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let trace = crate::run(&input)?;
    Ok(serde_json::to_string(&trace)?)
}

/// applies a ground shift to a model and returns the shifted model
#[wasm_bindgen(js_name = applyShift)]
pub fn apply_shift(model_json: &str, shift_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let shift: Shift = serde_json::from_str(shift_json)?;
    Ok(serde_json::to_string(&shift::apply(&input, &shift)?)?)
}

/// each world's nearest counterparts by d over f, as labels in `worlds` order
#[wasm_bindgen(js_name = neighbors)]
pub fn neighbors(model_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let links: Vec<Vec<String>> = nearest_links(&input.target)
        .into_iter()
        .map(|near| near.into_iter().map(|i| input.worlds[i].clone()).collect())
        .collect();
    Ok(serde_json::to_string(&links)?)
}

/// where each formula of a json array holds in the runs of `tree`, a tree that a
/// run of the model returned: per formula and round, the worlds as labels
#[wasm_bindgen]
pub fn evaluate(model_json: &str, tree_json: &str, formulas_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let tree: Tree = serde_json::from_str(tree_json)?;
    let formulas: Vec<Formula> = serde_json::from_str(formulas_json)?;
    let model = Model::from_input(&input)?;
    let runs = Runs::new(&model, &tree);
    let mut truths = Vec::with_capacity(formulas.len());
    for formula in &formulas {
        let truth = runs.evaluate(formula)?;
        truths.push(truth.iter().map(|worlds| model.labels_of(worlds)).collect::<Vec<_>>());
    }
    Ok(serde_json::to_string(&truths)?)
}

/// the shifted model and the segment that runs on it
#[derive(Serialize)]
struct Resumed {
    model: ModelInput,
    #[serde(flatten)]
    trace: Trace,
}

/// holds one validated model and no history: the caller passes the current
/// round back in as the state
#[wasm_bindgen(js_name = Engine)]
pub struct WasmEngine {
    inner: session::Engine,
}

#[wasm_bindgen(js_class = Engine)]
impl WasmEngine {
    #[wasm_bindgen(constructor)]
    pub fn new(model_json: &str) -> Result<WasmEngine, JsError> {
        console_error_panic_hook::set_once();
        let input: ModelInput = serde_json::from_str(model_json)?;
        Ok(WasmEngine {
            inner: session::Engine::new(&input)?,
        })
    }

    pub fn run(&self) -> Result<String, JsError> {
        Ok(serde_json::to_string(&self.inner.run())?)
    }

    pub fn frames(&self) -> Result<String, JsError> {
        Ok(serde_json::to_string(&self.inner.frames())?)
    }

    pub fn initial(&self) -> Result<String, JsError> {
        Ok(serde_json::to_string(&self.inner.initial())?)
    }

    pub fn step(&self, state_json: &str, agent: usize) -> Result<String, JsError> {
        let state: StateInput = serde_json::from_str(state_json)?;
        Ok(serde_json::to_string(&self.inner.step(&state, agent)?)?)
    }

    #[wasm_bindgen(js_name = runFrom)]
    pub fn run_from(&self, state_json: &str, first_speaker: usize) -> Result<String, JsError> {
        let state: StateInput = serde_json::from_str(state_json)?;
        Ok(serde_json::to_string(&self.inner.run_from(&state, first_speaker)?)?)
    }

    /// resumes after a batch of ground shifts. takes the Sₜ the previous run
    /// ended on, as a json array of labels, and a json array of shifts. returns
    /// `{ model, rounds, frames, tree, outcomes }`
    #[wasm_bindgen(js_name = resumeShifted)]
    pub fn resume_shifted(
        &self,
        prev_public_set_json: &str,
        shifts_json: &str,
    ) -> Result<String, JsError> {
        let prev_public_set: Vec<String> = serde_json::from_str(prev_public_set_json)?;
        let shifts: Vec<Shift> = serde_json::from_str(shifts_json)?;
        let (model, trace) = self.inner.resume_shifted(&prev_public_set, &shifts)?;
        Ok(serde_json::to_string(&Resumed { model, trace })?)
    }
}
