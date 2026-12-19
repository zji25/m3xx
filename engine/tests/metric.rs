use m3xx_engine::{dist, nearest, nearest_links, Q};

fn q(x: &str) -> Q {
    x.parse().unwrap()
}

fn vec_q(xs: &[&str]) -> Vec<Q> {
    xs.iter().map(|x| q(x)).collect()
}

#[test]
fn dist_sums_absolute_differences() {
    let a = vec_q(&["1", "1/2", "0"]);
    let b = vec_q(&["0", "1", "2"]);
    assert_eq!(dist(&a, &b), q("7/2"));
}

#[test]
fn dist_is_zero_on_equal_points() {
    let a = vec_q(&["3/4", "1/5"]);
    assert_eq!(dist(&a, &a), q("0"));
}

#[test]
fn nearest_returns_the_single_closest() {
    let target = vec_q(&["0"]);
    let candidates = vec![vec_q(&["3"]), vec_q(&["1"]), vec_q(&["5"])];
    assert_eq!(nearest(&target, &candidates), vec![1]);
}

#[test]
fn nearest_keeps_every_tie_in_order() {
    let target = vec_q(&["0", "0"]);
    let candidates = vec![
        vec_q(&["1", "0"]),
        vec_q(&["2", "2"]),
        vec_q(&["0", "1"]),
        vec_q(&["1/2", "1/2"]),
    ];
    assert_eq!(nearest(&target, &candidates), vec![0, 2, 3]);
}

#[test]
fn nearest_on_empty_candidates_is_empty() {
    let target = vec_q(&["0"]);
    assert!(nearest(&target, &[]).is_empty());
}

#[test]
fn nearest_links_point_to_the_closest_other() {
    let targets = vec![vec_q(&["0"]), vec_q(&["1"]), vec_q(&["5"])];
    assert_eq!(nearest_links(&targets), vec![vec![1], vec![0], vec![1]]);
}

#[test]
fn nearest_links_keep_every_tie() {
    let targets = vec![vec_q(&["0"]), vec_q(&["1"]), vec_q(&["-1"])];
    assert_eq!(nearest_links(&targets), vec![vec![1, 2], vec![0], vec![0]]);
}

#[test]
fn nearest_links_on_a_single_target_is_empty() {
    let targets = vec![vec_q(&["3"])];
    assert_eq!(nearest_links(&targets), vec![Vec::<usize>::new()]);
}
