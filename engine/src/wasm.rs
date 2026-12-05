//! browser entry points. json strings in, json strings out

use wasm_bindgen::prelude::*;

use crate::model::ModelInput;
use crate::session::{self, StateInput};

#[wasm_bindgen]
pub fn run_json(model_json: &str) -> Result<String, JsError> {
    console_error_panic_hook::set_once();
    let input: ModelInput = serde_json::from_str(model_json)?;
    let trace = crate::run(&input)?;
    Ok(serde_json::to_string(&trace)?)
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
}
