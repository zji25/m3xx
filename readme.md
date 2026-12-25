[https://zji25.github.io/m3xx](https://zji25.github.io/m3xx) is a model for reasoning about knowledge: what it takes for agents who know different things to agree, and what their agreement is worth

agents share a prior but hold different information. they take turns announcing their beliefs, learn from one another and revise. each run is computed and shown: who knows what, what they know about each other, and whether they reach agreement

beyond this, the model allows agents to work on several questions at once, hold false beliefs, and face changes to the world or the prior between runs. they can reason about the future: what they will learn, whether they will agree. where agreement is no longer guaranteed, the model section says so

related sources:
1. [Aumann, Agreeing to Disagree (1976)](https://ma.huji.ac.il/raumann/pdf/Agreeing%20to%20Disagree.pdf) defines common knowledge
2. [Geanakoplos and Polemarchakis, We Can't Disagree Forever (1982)](https://www.polemarchakis.org/a16-cdf.pdf): how agents reach agreement by announcing and revising
3. Katsuno and Mendelzon, On the Difference between Updating a Knowledge Base and Revising It (1991): learning about a fixed world vs. following a changing one
4. Winslett, Reasoning about Action Using a Possible Models Approach (1988): when the world changes, it changes as little as possible
5. [Samet, Ignoring Ignorance and Agreeing to Disagree (1990)](https://www.tau.ac.il/~samet/papers/ignoring.pdf) extends Aumann's theorem beyond partitions
6. Karni and Vierø, "Reverse Bayesianism": A Choice-Based Theory of Growing Awareness (2013): how to add a new world and keep the existing ones' proportions

## formal model

### primitives

- Ω: a finite set of worlds
- p: the common prior on Ω, a probability distribution, with p(ω) > 0 for every ω
- ω* ∈ Ω: the true world
- agents i ∈ {1, …, n}, n ≥ 1
- Pᵢ: agent i's partition of Ω — a family of disjoint nonempty cells whose union is Ω. the cells are i's information: i observes which cell contains the true world, not the world itself. a finer Pᵢ means i is better informed
- Pᵢ(ω): the unique cell of Pᵢ that contains ω
- f : Ω → ℚᵏ: the target, a vector of k ≥ 1 random variables — several questions about the same worlds — with one rational vector per world. each coordinate fⱼ : Ω → ℚ is one such variable, and k = 1 is the scalar target f : Ω → ℚ. unlike p, f carries no positivity and no sum constraint (see targets below)
- A ⊆ Ω: the static theorem's event, the indicator special case f = 1_A

### static model (~Aumann)

posterior of i at ω — the expectation of f given i's cell:

qᵢ(ω) = E[f(ω) | Pᵢ(ω)] = (Σ_{ω′ ∈ Pᵢ(ω)} p(ω′)·f(ω′)) / p(Pᵢ(ω))

for f = 1_A it is the probability of A given i's cell, p(A ∩ Pᵢ(ω)) / p(Pᵢ(ω))

🏝️ common knowledge is a reachability picture over the worlds:

- ω and ω′ are *linked* when *some* agent cannot tell them apart: ω′ ∈ Pᵢ(ω)
- the links' connected components form the *meet* P₁ ∧ … ∧ Pₙ, the finest partition every Pᵢ refines.  
M(ω) := (P₁ ∧ … ∧ Pₙ)(ω) is ω's component
- ω and ω′ share M(ω) iff a chain ω = ω₀, …, ωₖ = ω′ links each consecutive pair — the "i considers possible that j considers possible …" regress
- event E is common knowledge at ω iff M(ω) ⊆ E

theorem: If two people have the same priors, and their posteriors for a given event A are common knowledge, then these posteriors must be equal. This is so even though they may base their posteriors on quite different information. In brief, people with the same priors cannot *agree to disagree*.
formally, if at ω* it is common knowledge that q₁ = v₁ and q₂ = v₂, then v₁ = v₂

> *agents can know each other's posteriors and still disagree.* in example c q₁(ω*) = 1/2 and q₂(ω*) = 2/3, and each agent knows both values. but at ω* = 1 agent 2 can't rule out world 3, and at 3 agent 1 couldn't rule out world 4, where q₂ = 0. so agent 2 doesn't know that agent 1 knows q₂, and the posteriors are not common knowledge 🏝️ (the theorem doesn't apply)
>
> <picture>
>   <source media="(prefers-color-scheme: dark)" srcset="web/public/diagrams/chain-dark.svg">
>   <img src="web/public/diagrams/chain-light.svg" alt="a chain from the true world to one where a posterior differs">
> </picture>

### dynamics (~Geanakoplos and Polemarchakis)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/public/diagrams/loop-dark.svg">
  <img src="web/public/diagrams/loop-light.svg" alt="the loop of announcing, ruling out worlds and revising">
</picture>

t = 0, 1, 2, … counts announcements (rounds)

*state in round t is static*, with objects cut down to the worlds in Sₜ:

- Sₜ ⊆ Ω holds the worlds not yet ruled out, starting with S₀ = Ω  
it is *public*: every agent knows Sₜ, and knows that the others know it
- information of i at ω ∈ Sₜ: Pᵢ(ω) ∩ Sₜ
- posterior of i at ω ∈ Sₜ:  
qᵢ,ₜ(ω) = E[f(ω) | Pᵢ(ω) ∩ Sₜ] = (Σ_{ω′ ∈ Pᵢ(ω) ∩ Sₜ} p(ω′)·f(ω′)) / p(Pᵢ(ω) ∩ Sₜ)  
the denominator is positive, since ω ∈ Pᵢ(ω) ∩ Sₜ

🌊 each announcement shrinks Sₜ:

- the speaker sₜ announces v = qsₜ,t(ω*), and the worlds where sₜ would have said something else are ruled out:  
Sₜ₊₁ = { ω ∈ Sₜ : qsₜ,t(ω) = v }
- the speaker sequence may vary  
whole runs use the round robin protocol: sₜ = (t mod n) + 1
- invariants: ω* ∈ Sₜ and Sₜ₊₁ ⊆ Sₜ  
an announcement removes nothing iff qsₜ,t is constant on Sₜ

common knowledge 🏝️ now is the static reachability picture, read over Sₜ instead of Ω:

- beliefs about others: the cells of j that i considers possible at ω are { Pⱼ(ω′) ∩ Sₜ : ω′ ∈ Pᵢ(ω) ∩ Sₜ }
- the meet: Mₜ(ω) is ω's meet cell for the partitions Pᵢ restricted to Sₜ, i.e. the chains with every ωₖ ∈ Sₜ
- knowledge regress 🪆 of i at ω ∈ Sₜ: D₁ = Pᵢ(ω) ∩ Sₜ, and Dₖ₊₁ is Dₖ plus Pⱼ(ω′) ∩ Sₜ for every agent j and ω′ ∈ Dₖ. an event E is known to depth k ("i knows that everyone knows that …", k levels) iff Dₖ ⊆ E. the Dₖ grow until they equal Mₜ(ω)

as a result the run reaches Aumann's agreement, in finite time ⚓:

- stability: Sₜ only shrinks (Sₜ₊₁ ⊆ Sₜ) inside Ω, so it *reaches* a limit S_∞ := ⋂ₜ Sₜ at round T := min { t : Sₜ = S_∞ } (T = 1 + max { t : Sₜ₊₁ ≠ Sₜ }, one past the last removal, or 0 if nothing is ever removed)  
at T every agent is constant: ∀ i ∃ cᵢ : q_{i,T}(ω) = cᵢ  ∀ ω ∈ S_∞  
i's cells partition S_∞, so that per-cell constant averages back to the whole: cᵢ = E[f(ω) | S_∞] = (Σ_{ω ∈ S_∞} p(ω)·f(ω)) / p(S_∞). this carries no i, so all cᵢ coincide and the agents agree
- at most |Ω| − 1 announcements remove something, and n announcements in a row, one per agent, that remove nothing certify stability, so T ≤ n·|Ω| (finite)

> *announcing the same posterior again can still inform the others.* in example d agent 1 says 1/3 twice. since Sₜ has shrunk in between, the second time rules out one more world and moves agent 2 from 1/2 to 1/3. such repetition can go on for as long as you like (GP, proposition 2)

> *equal posteriors can be broken by the next announcement, if they are not common knowledge.* in example f both agents start at 1/2, then agent 1's announcement moves agent 2 to 0, and agent 2's moves agent 1 to 0 too. posteriors that are common knowledge are final: each is constant on Mₜ(ω*), so announcements can only rule out worlds elsewhere in Sₜ

> *agreement is not the truth.* in example b the agents agree on 1/2 at once and learn nothing more, though pooling their cells would leave only world 1, and the answer 1 (GP, proposition 3)

> *the agreed value can depend on who speaks first.* take five equally likely worlds with P₁ = {1,5},{2,4},{3}, P₂ = {1,3,4},{2,5}, A = {4,5} and ω* = 1. they agree on 1/2 if agent 1 starts, and on 0 if agent 2 does

### targets

agents can work on several questions (about the same worlds) at once: the target is then a vector f = ⟨f₁, …, fₖ⟩ : Ω → ℚᵏ

- posterior of i at ω ∈ Sₜ is a vector, one expectation per coordinate:  
qᵢ,ₜ(ω) = ⟨E[f₁ | Pᵢ(ω) ∩ Sₜ], …, E[fₖ | Pᵢ(ω) ∩ Sₜ]⟩
- the speaker sₜ announces the whole vector v = qsₜ,t(ω*) at once, and a mismatch in any coordinate rules a world out:  
Sₜ₊₁ = { ω ∈ Sₜ : qsₜ,t(ω)ⱼ = vⱼ for every j ∈ {1, …, k} }
- the run is stable when every agent's whole vector is constant on Sₜ

the coordinates are coupled only through the shared Sₜ: *narrowing it from one coordinate can move the others*, so the run can differ from the run of fⱼ alone

each coordinate fⱼ has its interpretation, depending on the assignment ω ↦ fⱼ(ω) — the question its values encode, god's to set. the interpretation doesn't affect the run, only how its values are read. examples:

| kind      | codomain              | interpretation                                               |
| --------- | --------------------- | ------------------------------------------------------------ |
| indicator | {0, 1}                | probability of an event A, the static theorem's case f = 1_A |
| level     | [0, 1]                | a graded level, e.g. a safety level or a score               |
| signed    | straddling 0          | an expected gain / loss about zero                           |
| magnitude | [0, hi], hi > 1       | a quantity                                                   |
| none      | arbitrary subset of ℚ | expectation of f                                             |

> *asking a second question can change the agreed answer to the first.* the agents of example b settle on 1/2 for A. ask them also whether the world is in {1,3}, and they agree on 1 for A: agent 2 knows, and its answer lets agent 1 work out the world

### world relations

each agent's partition Pᵢ is the S5 special case of a modal accessibility relation Rᵢ ⊆ Ω × Ω, read the modal way: ω Rᵢ ω′ means "at ω, agent i considers ω′ possible". "ω′ ∈ Pᵢ(ω)" is "ω Rᵢ ω′" when Rᵢ is an equivalence — reflexive, symmetric and transitive. 

generally an agent is given a relation (a list of (ω, ω′) pairs) in place of Pᵢ, obtaining *some* of these properties:

| frame property | modal axiom | reads as                                       | what it gives                                                                   |
| -------------- | ----------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| reflexive      | T: Kφ→φ     | if i know φ, then φ is true                     | knowledge is true; ω ∈ Rᵢ(ω), so the posterior conditions on a set containing ω |
| transitive     | 4: Kφ→KKφ   | if i know φ, i know that i know it              | positive introspection                                                          |
| euclidean      | 5: ¬Kφ→K¬Kφ | if i don't know φ, i know that i don't know it  | negative introspection                                                          |
| symmetric      | B: φ→K¬K¬φ  | if φ is true, i know i consider it possible     | the link graph is undirected; the meet is a partition                           |
| serial         | D: Kφ→¬K¬φ  | if i know φ, i don't also know ¬φ               | every world has a successor, so at the start every agent has a posterior        |

the engine derives a *frame class* from each agent's relation: 

- S5 = T+4+5+B (a partition, or any equivalence relation, the classical core),
- S4 = T+4,
- KD45 = D+4+5, 
- or K = everything else.

the model reads Rᵢ as before, with the successor set Rᵢ(ω) = { ω′ : ω Rᵢ ω′ } (i's info cell at ω: at ω, agent i considers ω′ possible) in place of Pᵢ(ω):

- posterior qᵢ,ₜ(ω) = E[f | Rᵢ(ω) ∩ Sₜ], and an announcement 🌊 rules out the worlds where the speaker's value differs
- the union ⋃ᵢ Rᵢ, cut down to Sₜ: links ω to ω′ when *some* agent i considers ω′ possible at ω, i.e. ω′ ∈ Rᵢ(ω) ∩ Sₜ.  
its reflexive-transitive closure (⋃ᵢ Rᵢ)* is *the common knowledge* 🏝️;  
Mₜ(ω) is ω's forward cone under it
- beliefs about another agent j: the composition (Rᵢ ∘ Rⱼ)(ω) = ⋃_{ω′ ∈ Rᵢ(ω) ∩ Sₜ} Rⱼ(ω′) ∩ Sₜ — for each world ω′ that i considers possible, a candidate for j's info cell Rⱼ(ω′) ∩ Sₜ
- where Rᵢ(ω) ∩ Sₜ = ∅, i considers nothing possible: it has no posterior and is silent at ω. its turn follows the same rule, with silence as one of the values: speech rules out the worlds where i would be silent, and silence those where i would speak
  > *an agent with no posterior can still inform the others, by its silence.* take two equally likely worlds, A = {1} and ω* = 2. agent 2 can't tell them apart, and agent 1 has R₁ = {(1,1)}, so it is silent only at 2. its silence gives world 2 away, and agent 2 moves from 1/2 to 0

⚓ *agreement guarantee: when every Rᵢ is reflexive and transitive (so S4 or S5), the run settles in agreement.* this is sufficient, not necessary: every run settles, on any frame, and other frames may still agree, so each run is checked for it

why S4 is enough: group the worlds of a stable Sₜ that see each other under Rᵢ into clusters. a cell Rᵢ(ω) ∩ Sₜ is ω's cluster plus every cluster it sees, and i's posterior is the same cᵢ on every cell. a cluster that sees no other is a whole cell, so it averages to cᵢ. working back from those, so does every cluster, hence all of Sₜ: cᵢ = E[f | Sₜ], the same for every agent. over M(ω) instead of Sₜ, the same argument gives Aumann's theorem

agreement can fail when either property is missing:

- without reflexivity knowledge can be false 🧜, and the announcements can refute it down to nothing: a silent agent agrees with no one
- without transitivity an agent need not know what it knows

without transitivity or euclideanness the speaker need not know its own posterior, so the announcement is god-reported: it is the true qᵢ,ₜ(ω*), not what i thinks it is

each Rᵢ is a directed graph on Ω — a Kripke frame

> *a speaker can learn from its own announcement when it doesn't know its own posterior.* in example r agent 2 says 2/3, but in any other world it would have said 1/2. so its own words give world 1 away, and both agents move to 1. on partitions a speaker never learns from its own announcement

### ground shifts (~Katsuno and Mendelzon) [in progress]

add a ground shift as a meta-step between runs: once a run terminates it rewrites the shared model (Ω, p, every Pᵢ, f) and starts a new *segment*, a fresh dynamics run with t reset to 0  
each segment is an ordinary run on the rewritten model, so the agreement guarantee ⚓ covers it too, though the agreed value may be new. a shift is one *edit*, or several grouped into a single segment: the engine applies them in order — apply one edit, carry Sₜ, repeat — then runs the dynamics once on the result

a shift is a belief change, either an *update* or a *revision* in the sense of Katsuno and Mendelzon. here an update carries the current Sₜ across and a revision resets it, and the edit fixes which:

- repricing p is a *revision*: the worlds stay the same, and god changes how likely they are. a revision can overturn a certainty, so earlier removals — level sets under the old p — are not sound under the new one, and Sₜ resets to Ω 🌊
- drop and add a world are *updates*: the world itself changed, so Sₜ carries across, minus the dropped world or plus the added one
an update edit also declares a *flow*, god's choice of what kind of change happened:
  - spread: mass redistributes proportionally over the other worlds, preserving their ratios. a drop renormalizes p over the survivors, which is plain conditioning within GP; an add scales the existing weights by 1 − m (reverse Bayesianism)
  - morph: mass follows a counterpart under the metric d(ω, ω′) = Σⱼ |fⱼ(ω) − fⱼ(ω′)| — a lossy update beyond GP. the prior stays common and positive and the starting Sₜ public, so the agreement guarantee ⚓ still applies. a drop sends the dropped mass to a chosen surviving counterpart, or — absent a choice — to the nearest, split equally across ties; an add splits the new world's mass off its nearest existing world(s). which worlds take up the mass — and the agreed value — depends on f

so the possible edits:

1. drop a world (not ω*): removes the world from Ω and every Pᵢ, drops its f value (f is not renormalized), and carries Sₜ minus that world. under morph, if the dropped world was still in Sₜ, the counterpart that takes its mass returns to Sₜ, even if an earlier announcement had ruled it out
2. add a world: appends a new world at mass m ∈ (0, 1), gives it an f vector, places it in each agent's partition (joining an existing cell or forming a singleton), and injects it into the carried Sₜ. under morph the edit is rejected if it would leave any of the nearest existing worlds without positive mass
3. reprice the shared prior p: replaces p with a new common prior over the same Ω

> a ground shift can make an agent *forget*, i.e. stop knowing a fact it knew when the last segment ended. on partitions, an agent forgets when a shift puts a world into its cell. a reprice or a morph drop can bring back a ruled-out one, and an added world can join the cell. a spread drop never does this, nor does adding a world as a singleton

### temporal logic

temporal logic is a ++language++ for talking about whole runs. knowledge compares worlds, time compares rounds, so a statement φ is read at a pair (ω, t) (round t of the run in which ω is the true world) and Sₜ below is that run's. the last round repeats forever, which X, G and F rely on:

- Kᵢφ: agent i knows φ, i.e. φ holds at (ω′, t) for every ω′ ∈ Rᵢ(ω) ∩ Sₜ.
if Rᵢ is *not reflexive* this is only *belief* 🧜
where i is silent it "knows" everything, since it considers nothing possible
- Cφ: φ is common knowledge 🏝️, i.e. φ holds at (ω′, t) for every ω′ ∈ Mₜ(ω)
- Xφ: φ holds after the next announcement
- Gφ: φ holds now and in every later round
- Fφ: φ holds now or in some later round
- φ U ψ: ψ holds now or in some later round, and φ in every round until then

combined, they ask what a single round can't show:
K₁ F K₂ A reads "agent 1 knows that agent 2 will find out A" 🪆
answering it takes more than the run at ω*, since agent 1 also considers other worlds possible, and there the announcements could have gone differently

---

beside the run at ω* the engine computes the *tree of runs*: every world of S₀ gets the run that would happen if it were true, under the same speaker order, and worlds share a node for as long as their announcements match. the node of ω at round t is the Sₜ of its run, so an announcement 🌊 carries information exactly where a node splits. the branching is uncertainty about which world is true, not an open future: only the path of ω* happens

4 equally likely worlds with P₁ = {1,2},{3,4}, P₂ = {1,2,3},{4}, A = {1,3} and ω* = 1 (example c):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/public/diagrams/tree-dark.svg">
  <img src="web/public/diagrams/tree-light.svg" alt="the tree of runs, splitting where announcements differ">
</picture>

the first announcement splits nothing, so it tells no one anything. from t = 3 on every run is stable, and the agents agree on 1/2, 1 or 0

read from where agent i stands, the tree gives the *outcomes* i considers possible at round t: the final posteriors of the runs at the worlds of Rᵢ(ω*) ∩ Sₜ. if every outcome is an agreement, i knows that they will agree, and if there is only one, i also knows on what. off reflexive frames "knows" here means "believes" 🧜, and a silent agent has no outcomes. in the example at t = 0, agent 1 considers worlds 1 and 2 possible, so it knows they will agree on 1/2. agent 2 also considers 3 possible, so it knows that they will agree, but not whether on 1/2 or 1

> *agents can know from the start that they will agree, without knowing on what value.* where the agreement guarantee ⚓ applies, every run in the tree agrees, so everyone knows from the start that they will. on what value they may not know, like agent 2 above

the outcomes also answer K₁ F K₂ A. when R₂ is reflexive, K₁ F K₂ A holds exactly when agent 2 ends with posterior 1 for A in each of agent 1's outcomes. otherwise outcomes where agent 2 ends up silent count too

the engine also evaluates any such statement directly, at every (ω, t) of the tree. its smallest parts are facts, comparisons of posteriors, "i is silent" and "the run is stable". that answers what the outcomes can't, such as what agent 1 knows about agent 2's view of the end: "agent 1 knows that agent 2 doesn't know how the run will end"

> *within a segment agents never forget facts, but what they know about each other's knowledge can expire.* a fact is a statement about ω alone, and Rᵢ(ω*) ∩ Sₜ only shrinks. 🪆 knowledge about knowledge can expire: "i knows that j doesn't know A" ends when j finds out

## architecture

two sides across a json boundary: a pure rust engine (`engine/`) computes the dynamics and compiles to webassembly; a react app (`web/`) renders the trace and never recomputes the model.

- exact rationals, no floats; fractions cross the boundary as strings like "1/3"
- the web app loads the engine once. one call returns a whole run, so showing a round only means picking it. ground shifts and formulas make further calls