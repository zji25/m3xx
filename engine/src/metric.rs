//! a counterpart metric over f: the l1 distance d(f(ω), f(ω′)) = Σⱼ |aⱼ − bⱼ|
//! on ℚᵏ, and the nearest candidates to a target. stays rational

use num_traits::{Signed, Zero};

use crate::ratio::Q;

/// l1 distance over ℚᵏ: Σⱼ |aⱼ − bⱼ|
pub fn dist(a: &[Q], b: &[Q]) -> Q {
    a.iter()
        .zip(b)
        .fold(Q(Zero::zero()), |acc, (aj, bj)| {
            let diff = &aj.0 - &bj.0;
            Q(acc.0 + diff.abs())
        })
}

/// for each target, the indices of its nearest counterpart(s) among the
/// *others*: the counterpart graph an absorb drop follows, the survivor it
/// sends mass to. empty only for a single target
pub fn nearest_links(targets: &[Vec<Q>]) -> Vec<Vec<usize>> {
    (0..targets.len())
        .map(|i| {
            let others: Vec<Vec<Q>> = targets
                .iter()
                .enumerate()
                .filter_map(|(j, t)| (j != i).then(|| t.clone()))
                .collect();
            nearest(&targets[i], &others)
                .into_iter()
                .map(|k| if k < i { k } else { k + 1 })
                .collect()
        })
        .collect()
}

/// indices of the candidates at minimal l1 distance to `target`, every tie
/// kept in order; empty when `candidates` is empty
pub fn nearest(target: &[Q], candidates: &[Vec<Q>]) -> Vec<usize> {
    let mut best: Option<Q> = None;
    let mut winners: Vec<usize> = Vec::new();
    for (i, candidate) in candidates.iter().enumerate() {
        let d = dist(target, candidate);
        match &best {
            Some(b) if d < *b => {
                best = Some(d);
                winners.clear();
                winners.push(i);
            }
            Some(b) if d == *b => winners.push(i),
            Some(_) => {}
            None => {
                best = Some(d);
                winners.push(i);
            }
        }
    }
    winners
}
