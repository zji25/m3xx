//! frame properties of an agent's accessibility relation Rᵢ ⊆ Ω × Ω, and the
//! modal frame class they name. a partition is the S5 case: Rᵢ is an
//! equivalence and Rᵢ(ω) = Pᵢ(ω)

use serde::{Deserialize, Serialize};

/// the properties of one relation, each is the frame condition of a modal axiom
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Frame {
    /// T: ω Rᵢ ω for every ω, so what i knows is true
    pub reflexive: bool,
    /// B: ω Rᵢ ω′ implies ω′ Rᵢ ω
    pub symmetric: bool,
    /// 4: ω Rᵢ ω′ and ω′ Rᵢ ω″ imply ω Rᵢ ω″, positive introspection
    pub transitive: bool,
    /// 5: ω Rᵢ ω′ and ω Rᵢ ω″ imply ω′ Rᵢ ω″, negative introspection
    pub euclidean: bool,
    /// D: every ω has some ω′ with ω Rᵢ ω′, so the beliefs are consistent
    pub serial: bool,
}

/// the named bundle of properties
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum FrameClass {
    // strongest first
    S5, // an equivalence relation (a partition)
    S4, // reflexive and transitive
    KD45, // serial, transitive and euclidean (a belief)
    K, // everything else
}

impl Frame {
    /// reads the properties off `successors[ω]` = Rᵢ(ω), over `n` worlds
    pub fn of(successors: &[Vec<usize>]) -> Frame {
        let n = successors.len();
        let mut r = vec![vec![false; n]; n];
        for (w, targets) in successors.iter().enumerate() {
            for &v in targets {
                r[w][v] = true;
            }
        }
        let all = |holds: &dyn Fn(usize, usize, usize) -> bool| {
            (0..n).all(|a| (0..n).all(|b| (0..n).all(|c| holds(a, b, c))))
        };
        Frame {
            reflexive: (0..n).all(|w| r[w][w]),
            symmetric: all(&|a, b, _| !r[a][b] || r[b][a]),
            transitive: all(&|a, b, c| !(r[a][b] && r[b][c]) || r[a][c]),
            euclidean: all(&|a, b, c| !(r[a][b] && r[a][c]) || r[b][c]),
            serial: (0..n).all(|w| r[w].iter().any(|&linked| linked)),
        }
    }

    pub fn class(&self) -> FrameClass {
        if self.reflexive && self.symmetric && self.transitive {
            FrameClass::S5
        } else if self.reflexive && self.transitive {
            FrameClass::S4
        } else if self.serial && self.transitive && self.euclidean {
            FrameClass::KD45
        } else {
            FrameClass::K
        }
    }
}
