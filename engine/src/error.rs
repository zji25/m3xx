use thiserror::Error;

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum ModelError {
    #[error("the model has no worlds")]
    NoWorlds,
    #[error("world {0} is listed more than once")]
    DuplicateWorld(String),
    #[error("prior has {got} weights for {expected} worlds")]
    PriorLength { expected: usize, got: usize },
    #[error("prior weight of world {0} must be positive")]
    NonPositiveWeight(String),
    #[error("prior weights sum to {0}, expected 1")]
    PriorSum(String),
    #[error("target has {got} vectors for {expected} worlds")]
    TargetLength { expected: usize, got: usize },
    #[error("target vectors must have length at least 1")]
    TargetEmpty,
    #[error("target vector of world {world} has length {got}, expected {expected}")]
    TargetArity {
        world: String,
        expected: usize,
        got: usize,
    },
    #[error("expected at least {expected} partitions (one per agent), got {got}")]
    AgentCount { expected: usize, got: usize },
    #[error("{place} mentions unknown world {world}")]
    UnknownWorld { place: String, world: String },
    #[error("agent {agent} has an empty cell")]
    EmptyCell { agent: usize },
    #[error("agent {agent}: world {world} is listed more than once")]
    OverlappingCells { agent: usize, world: String },
    #[error("agent {agent}: world {world} is in no cell")]
    UncoveredWorld { agent: usize, world: String },
    #[error("{got} relations for {agents} agents")]
    RelationCount { agents: usize, got: usize },
    // raised only by ground shifts
    #[error("cannot drop the true world {0}")]
    CannotDropTrueWorld(String),
    #[error("new world mass {0} must be strictly between 0 and 1")]
    MassOutOfRange(String),
    #[error("the new world needs {share} from nearest world {world}, which only has {weight}")]
    MassExceedsCounterpart {
        world: String,
        share: String,
        weight: String,
    },
    #[error("join has {got} entries for {expected} agents")]
    JoinLength { expected: usize, got: usize },
}

/// why a run could not resume after a ground shift: the shifted model is
/// invalid, or the carried state does not fit it
#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum ShiftError {
    #[error(transparent)]
    Model(#[from] ModelError),
    #[error(transparent)]
    Step(#[from] StepError),
}

/// why a formula can't be read on a model: it names something the model doesn't
/// have
#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum FormulaError {
    #[error("formula mentions unknown world {0}")]
    UnknownWorld(String),
    #[error("agent {agent} does not exist; the model has {num_agents} agents")]
    UnknownAgent { agent: usize, num_agents: usize },
    #[error("coordinate {coord} does not exist; the target has {arity}")]
    UnknownCoordinate { coord: usize, arity: usize },
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum StepError {
    #[error("agent {agent} does not exist; the model has {num_agents} agents")]
    UnknownAgent { agent: usize, num_agents: usize },
    #[error("state mentions unknown world {0}")]
    UnknownWorld(String),
    #[error("state does not contain the true world {0}")]
    TrueWorldMissing(String),
    #[error("round {0} is too large to continue from")]
    RoundTooLarge(usize),
}
