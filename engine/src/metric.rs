//! the counterpart metric d over f, by which a morph shift picks the worlds
//! that trade mass: the closer their f vectors, the nearer the counterpart

use num_traits::{Signed, Zero};

use crate::ratio::Q;

/// d(a, b) = Σⱼ |aⱼ − bⱼ|, the l1 distance on ℚᵏ, which stays rational
pub fn dist(a: &[Q], b: &[Q]) -> Q {
    a.iter()
        .zip(b)
        .fold(Q(Zero::zero()), |acc, (aj, bj)| {
            let diff = &aj.0 - &bj.0;
            Q(acc.0 + diff.abs())
        })
}

/// the counterpart graph: for each target, the indices of the others nearest to
/// it by d, every tie kept. a morph drop of that world sends its mass there.
/// empty only for a single target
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

/// the indices of the candidates nearest to `target` by d, every tie kept, in
/// order. empty when `candidates` is empty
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
