//! browser entry points. json strings in, json strings out

use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::metric::nearest_links;
use crate::model::ModelInput;
use crate::session::{self, StateInput};
use crate::shift::{self, Shift};
use crate::trace::{self, FrameInfo, Round};

#[wasm_bindgen]
pub fn run_json(model_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let trace = crate::run(&input)?;
    Ok(serde_json::to_string(&trace)?)
}

/// apply a ground shift to a model, returning the shifted model json
#[wasm_bindgen(js_name = applyShift)]
pub fn apply_shift(model_json: &str, shift_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let shift: Shift = serde_json::from_str(shift_json)?;
    Ok(serde_json::to_string(&shift::apply(&input, &shift)?)?)
}

/// each world's nearest counterpart(s) as labels, in `worlds` order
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

/// the result of a resume: the shifted model plus the new segment's rounds
#[derive(Serialize)]
struct Resumed {
    model: ModelInput,
    rounds: Vec<Round>,
    agreed: bool,
    frames: Vec<FrameInfo>,
}

/// holds the validated model only. the ui keeps the history and passes the
/// current round back in; any serialized round works as the state argument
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

    /// resume after a batch of shifts; prev set is a json array of labels (the
    /// terminal Sₜ), shifts a json array of edits run as one segment. returns
    /// `{ model, rounds, agreed }`
    #[wasm_bindgen(js_name = resumeShifted)]
    pub fn resume_shifted(
        &self,
        prev_public_set_json: &str,
        shifts_json: &str,
    ) -> Result<String, JsError> {
        let prev_public_set: Vec<String> = serde_json::from_str(prev_public_set_json)?;
        let shifts: Vec<Shift> = serde_json::from_str(shifts_json)?;
        let (model, rounds) = self.inner.resume_shifted(&prev_public_set, &shifts)?;
        let agreed = rounds.last().is_some_and(trace::agreed);
        let frames = session::Engine::new(&model)?.frames();
        Ok(serde_json::to_string(&Resumed {
            model,
            rounds,
            agreed,
            frames,
        })?)
    }
}
