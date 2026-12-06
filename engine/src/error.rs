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
