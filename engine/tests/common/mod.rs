use m3xx_engine::{ModelInput, Q};
use num_bigint::BigInt;
use num_rational::BigRational;
use proptest::prelude::*;

pub fn model(json: &str) -> ModelInput {
    serde_json::from_str(json).expect("valid model json")
}

pub fn at(input: &ModelInput, world: &str) -> ModelInput {
    ModelInput {
        true_world: world.to_string(),
        ..input.clone()
    }
}

pub type Links = Vec<Vec<bool>>;

pub fn s4_closure(mut links: Links) -> Links {
    let n = links.len();
    for w in 0..n {
        links[w][w] = true;
    }
    for via in 0..n {
        for a in 0..n {
            for b in 0..n {
                links[a][b] |= links[a][via] && links[via][b];
            }
        }
    }
    links
}

pub fn s5_closure(mut links: Links) -> Links {
    let n = links.len();
    for a in 0..n {
        for b in 0..n {
            links[a][b] |= links[b][a];
        }
    }
    s4_closure(links)
}

pub fn rational(num: u32, den: u32) -> Q {
    Q(BigRational::new(BigInt::from(num), BigInt::from(den)))
}

pub fn models(close: fn(Links) -> Links) -> impl Strategy<Value = ModelInput> {
    (1usize..=6, 1usize..=3, 1usize..=2)
        .prop_flat_map(|(n, num_agents, k)| {
            let row = prop::collection::vec(prop::bool::weighted(0.25), n);
            let links = prop::collection::vec(row, n);
            (
                prop::collection::vec(1u32..=5, n),
                prop::collection::vec(links, num_agents),
                prop::collection::vec(prop::collection::vec(0u32..=3, k), n),
                0..n,
            )
        })
        .prop_map(move |(weights, agents, target, true_world)| {
            let n = weights.len();
            let worlds: Vec<String> = (1..=n).map(|i| i.to_string()).collect();
            let total = weights.iter().sum();
            let relation = |links: Links| {
                let links = close(links);
                (0..n)
                    .flat_map(|a| (0..n).map(move |b| (a, b)))
                    .filter(|&(a, b)| links[a][b])
                    .map(|(a, b)| (worlds[a].clone(), worlds[b].clone()))
                    .collect()
            };
            ModelInput {
                prior: weights.iter().map(|&w| rational(w, total)).collect(),
                partitions: vec![vec![]; agents.len()],
                relations: agents.into_iter().map(|links| Some(relation(links))).collect(),
                target: target
                    .iter()
                    .map(|vector| vector.iter().map(|&v| rational(v, 1)).collect())
                    .collect(),
                true_world: worlds[true_world].clone(),
                worlds,
            }
        })
}
