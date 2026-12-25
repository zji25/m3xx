[https://zji25.github.io/m3xx](https://zji25.github.io/m3xx)

agents share a prior but have different information. they take turns announcing what they believe, learn from each other and revise. m3xx computes these runs and draws them: who knows what, what they know about each other, and whether they end in agreement

the core is extended with vector targets, information that is not a partition, and shifts of the shared model between runs. where an extension loses a core guarantee, the model section says so

related sources:

1. [Aumann, Agreeing to Disagree (1976)](https://ma.huji.ac.il/raumann/pdf/Agreeing%20to%20Disagree.pdf): if posteriors are common knowledge, they are equal
2. [Geanakoplos and Polemarchakis, We Can't Disagree Forever (1982)](https://www.polemarchakis.org/a16-cdf.pdf): announcing and revising in turns reaches agreement
3. Katsuno and Mendelzon, On the Difference between Updating a Knowledge Base and Revising It (1991): which "ground shifts" keep what the agents learned and which reset it
4. Winslett, Reasoning about Action Using a Possible Models Approach (1988): when the worlds change, mass moves as little as possible, only to or from the nearest counterpart
5. [Samet, Ignoring Ignorance and Agreeing to Disagree (1990)](https://www.tau.ac.il/~samet/papers/ignoring.pdf): Aumann's theorem holds without partitions, for information that is reflexive and transitive
6. Karni and Vierø, "Reverse Bayesianism": A Choice-Based Theory of Growing Awareness (2013): a new world preserves the ratios between the existing ones

## formal model

### primitives

- Ω: a finite set of worlds
- p: the common prior on Ω, a probability distribution, with p(ω) > 0 for every ω
- ω* ∈ Ω: the true world
- agents i ∈ {1, …, n}, n ≥ 1
- Pᵢ: agent i's partition of Ω — a family of disjoint nonempty cells whose union is Ω. the cells are i's information: i observes which cell contains the true world, not the world itself. a finer Pᵢ means i is better informed
- Pᵢ(ω): the unique cell of Pᵢ that contains ω
- f : Ω → ℚᵏ: the target, a vector of k ≥ 1 random variables — several questions about the same worlds — with one rational vector per world. each coordinate fⱼ : Ω → ℚ is one such variable, and k = 1 is the scalar target f : Ω → ℚ. unlike p, f carries no positivity and no sum constraint (see targets below)
- A ⊆ Ω: the static theorem's event, the indicator special case f = 1_A. for an indicator, qᵢ is a probability

### static model (~Aumann)

posterior of i at ω — the probability of A given i's cell:

qᵢ(ω) = p(A ∩ Pᵢ(ω)) / p(Pᵢ(ω))

the engine generalizes this to the conditional expectation 

qᵢ(ω) = E[f(ω) | Pᵢ(ω)] = (Σ_{ω′ ∈ Pᵢ(ω)} p(ω′)·f(ω′)) / p(Pᵢ(ω))

with f = 1_A it is the event posterior above

common knowledge is a reachability picture over the worlds:

- ω and ω′ are *linked* when *some* agent cannot tell them apart: ω′ ∈ Pᵢ(ω)
- the links' connected components form the *meet* P₁ ∧ … ∧ Pₙ, the coarsest partition every Pᵢ refines.  
M(ω) := (P₁ ∧ … ∧ Pₙ)(ω) is ω's component
- ω and ω′ share M(ω) iff a chain ω = ω₀, …, ωₖ = ω′ links each consecutive pair — the "i considers possible that j considers possible …" regress
- event E is common knowledge at ω iff M(ω) ⊆ E

> theorem: If two people have the same priors, and their posteriors for a given event A are common knowledge, then these posteriors must be equal. This is so even though they may base their posteriors on quite different information. In brief, people with the same priors cannot *agree to disagree*.

> formally, if at ω* it is common knowledge that q₁ = v₁ and q₂ = v₂, then v₁ = v₂

### dynamics (~Geanakoplos and Polemarchakis)

┌─→ agents take turns announcing their posterior  
│   the others rule out the worlds it contradicts  
└── all revise  
t = 0, 1, 2, … counts announcements (rounds)

*state in round t is static*, with objects cut down to the worlds in Sₜ:

- Sₜ ⊆ Ω holds the worlds not yet ruled out, starting with S₀ = Ω  
it is *public*: every agent knows Sₜ, and knows that the others know it
- information of i at ω ∈ Sₜ: Kᵢ,ₜ(ω) = Pᵢ(ω) ∩ Sₜ
- posterior of i at ω ∈ Sₜ:  
qᵢ,ₜ(ω) = E[f(ω) | Kᵢ,ₜ(ω)] = (Σ_{ω′ ∈ Kᵢ,ₜ(ω)} p(ω′)·f(ω′)) / p(Kᵢ,ₜ(ω))  
  - the denominator is positive since ω ∈ Kᵢ,ₜ(ω)  
  - with f = 1_A it is p(A ∩ Kᵢ,ₜ(ω)) / p(Kᵢ,ₜ(ω))

each announcement shrinks Sₜ:

- the speaker sₜ announces v = qsₜ,t(ω*), and the worlds where sₜ would have said something else are ruled out:  
Sₜ₊₁ = { ω ∈ Sₜ : qsₜ,t(ω) = v }
- the speaker sequence may vary  
tbd, now only the round robin protocol is supported: sₜ = (t mod n) + 1
- invariants: ω* ∈ Sₜ and Sₜ₊₁ ⊆ Sₜ  
an announcement removes nothing iff qsₜ,t is constant on Sₜ

common knowledge now is the static reachability picture, read over Sₜ instead of Ω:

- beliefs about others: the cells of j that i considers possible at ω are { Kⱼ,ₜ(ω′) : ω′ ∈ Kᵢ,ₜ(ω) }
- the meet: Mₜ(ω) is ω's meet cell for the partitions Pᵢ restricted to Sₜ, i.e. the chains with every ωₖ ∈ Sₜ
- knowledge regress of i at ω ∈ Sₜ: R₁ = Kᵢ,ₜ(ω), and Rₖ₊₁ is Rₖ plus Kⱼ,ₜ(ω′) for every agent j and ω′ ∈ Rₖ. an event E is known to depth k ("i knows that everyone knows that …", k levels) iff Rₖ ⊆ E. the Rₖ grow until they equal Mₜ(ω)

as a result the run reaches Aumann's agreement, in finite time:

- stability: Sₜ only shrinks (Sₜ₊₁ ⊆ Sₜ) inside Ω, so it *reaches* a limit S_∞ := ⋂ₜ Sₜ at round T := min { t : Sₜ = S_∞ } (≈ T = 1 + max { t : Sₜ₊₁ ≠ Sₜ }, one past the last removal)  
at T every agent is constant: ∀ i ∃ cᵢ : q_{i,T}(ω) = cᵢ  ∀ ω ∈ S_∞  
i's cells partition S_∞, so that per-cell constant averages back to the whole: cᵢ = E[f(ω) | S_∞] = (Σ_{ω ∈ S_∞} p(ω)·f(ω)) / p(S_∞). this carries no i, so all cᵢ coincide and the agents agree
- at most |Ω| − 1 announcements remove something, and a full round of n no-removals certifies stability, so T ≤ n·|Ω| (finite)

### targets

let the target be a vector f = ⟨f₁, …, fₖ⟩ : Ω → ℚᵏ — several questions about the same worlds, converging together.  
each coordinate fⱼ is a random variable, so per coordinate everything above is unchanged: the posterior qᵢ,ₜ(ω) is a vector ⟨E[f₁ | Kᵢ,ₜ(ω)], …, E[fₖ | Kᵢ,ₜ(ω)]⟩, computed in one pass that shares the single denominator p(Kᵢ,ₜ(ω)).

the coordinates are coupled only through the one shared public Sₜ. the speaker announces its whole vector v = qsₜ,t(ω*) at once, and a world is ruled out on a mismatch in any coordinate:

Sₜ₊₁ = { ω ∈ Sₜ : qsₜ,t(ω) = v }   ( = { ω ∈ Sₜ : qsₜ,t(ω)ⱼ = vⱼ ∀ j ∈ {1, …, k} } )

*so narrowing Sₜ from one coordinate sharpens the others.* the run is stable when every agent's whole vector is constant on Sₜ.

each coordinate fⱼ has its interpretation, depending on the assignment ω ↦ fⱼ(ω) — the question its values encode, god's to set and shift. these interpretations are a presentation layer over the same model. examples:

| kind      | codomain              | interpretation                                               |
| --------- | --------------------- | ------------------------------------------------------------ |
| indicator | {0, 1}                | probability of an event A, the static theorem's case f = 1_A |
| level     | [0, 1]                | a graded level, e.g. a safety level or a score               |
| signed    | straddling 0          | an expected gain / loss about zero                           |
| magnitude | [0, hi], hi > 1       | a quantity                                                   |
| none      | arbitrary subset of ℚ | expectation of f                                             |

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
- or general K = none.

the model reads Rᵢ as before, with the successor set Rᵢ(ω) = { ω′ : ω Rᵢ ω′ } (i's info cell at ω: at ω, agent i considers ω′ possible) in place of Pᵢ(ω):

- posterior qᵢ,ₜ(ω) = E[f | Rᵢ(ω) ∩ Sₜ], and an announcement rules out the worlds where the speaker's value differs
- the union ⋃ᵢ Rᵢ: links ω to ω′ when *some* agent considers ω′ possible at ω.  
its reflexive-transitive closure (⋃ᵢ Rᵢ)* is *the common knowledge*;  
Mₜ(ω) is ω's forward cone under it
- belief about other agent j: the composition (Rᵢ ∘ Rⱼ)(ω) = ⋃_{ω′ ∈ Rᵢ(ω)} Rⱼ(ω′) — for each world ω′ that i considers possible, a candidate for j's info cell Rⱼ(ω′)
- where Rᵢ(ω) ∩ Sₜ = ∅, i considers nothing possible: it has no posterior and is silent at ω. its turn follows the same rule, with silence as one of the values: speech rules out the worlds where i would be silent, and silence those where i would speak

*every run settles, on any frame. it is guaranteed to settle in agreement when every Rᵢ is reflexive and transitive (so S4 or S5).* this is sufficient, not necessary: other frames may still agree, so each run is checked for it

why S4 is enough: group the worlds of a stable Sₜ that see each other under Rᵢ into clusters. a cell Rᵢ(ω) ∩ Sₜ is ω's cluster plus every cluster it sees, and i's posterior is the same cᵢ on every cell. a cluster that sees no other is a whole cell, so it averages to cᵢ. working back from those, so does every cluster, hence all of Sₜ: cᵢ = E[f | Sₜ], the same for every agent. over M(ω) instead of Sₜ, the same argument gives Aumann's theorem

agreement can fail when either property is missing:
- without reflexivity knowledge can be false, and the announcements can refute it down to nothing: a silent agent agrees with no one
- without transitivity an agent need not know what it knows

without transitivity or euclideanness the speaker need not know its own posterior, so the announcement is god-reported: it is the true qᵢ,ₜ(ω*), not what i thinks it is

each Rᵢ is a directed graph on Ω — a Kripke frame

### ground shifts (~Katsuno and Mendelzon) [in progress]

add a ground shift as a meta-step between runs: once a run terminates it rewrites the shared model (Ω, p, every Pᵢ, f) and starts a new *segment*, a fresh dynamics run with t reset to 0  
each segment is an ordinary run on a dynamic model, so it still ends in agreement when every Rᵢ is S4 or S5, possibly on a new value. a shift is one *edit*, or several grouped into a single segment: the engine applies them in order — apply one edit, carry Sₜ, repeat — then runs the dynamics once on the result

carrying current Sₜ across a shift is a belief update in the sense of Katsuno and Mendelzon, and the edit fixes which kind:
- reprice the shared p is a *revision*: the worlds are fixed and god restates the shared belief about them. a revision can overturn a certainty, so earlier removals — level sets under the old p — are not sound under the new one, and Sₜ resets to Ω
- drop and add a world are *updates*: the world itself changed, so Sₜ carries across, minus the dropped world or plus the added one
an update edit also declares a *flow*, god's choice of what kind of change happened:
  - spread: mass redistributes proportionally over the other worlds, preserving their ratios — plain conditioning within GP. a drop renormalizes p over the survivors; an add scales the existing weights by 1 − m
  - morph: mass follows a counterpart under a metric d over f — a lossy update beyond GP, so each segment is re-checked to still end in agreement. a drop sends the dropped mass to a chosen surviving counterpart, or — absent a choice — to the nearest, split equally across ties; an add splits the new world's mass off its nearest existing world(s). which worlds take up the mass — and the agreed value — depends on f

so the possible edits:
1. drop a world (not ω*): removes the world from Ω and every Pᵢ, drops its f value (f is not renormalized), and carries Sₜ minus that world. under morph, if the dropped world was still live the counterpart its mass moved to returns to Sₜ even where an earlier announcement had ruled it out
2. add a world: appends a new world at mass m ∈ (0, 1), gives it an f vector, places it in each agent's partition (joining an existing cell or forming a singleton), and injects it into the carried Sₜ. under spread existing weights scale by 1 − m to preserve their ratios (reverse bayesianism); under morph the new mass is taken off the nearest existing world(s)
3. reprice the shared prior p: replaces p with a new common prior over the same Ω and resets Sₜ = Ω

## temporal logic [in progress]

temporal logic is a language for talking about whole runs. knowledge compares worlds, time compares rounds, so a statement φ is read at a pair (ω, t):
- Kᵢφ: agent i knows φ
- Cφ: φ is common knowledge
- Xφ: φ holds after the next announcement
- Gφ: φ holds now and in every later round
- Fφ: φ holds now or in some later round
- φ U ψ: ψ holds now or in some later round, and φ in every round until then

combined, they ask what a single round can't show: K₁ F K₂ A reads "agent 1 knows that agent 2 will find out A". answering it takes more than the run at ω*, since agent 1 also considers other worlds possible, and there the announcements could have gone differently

so beside the run at ω* the engine computes the *tree of runs*: every world of S₀ gets the run that would happen if it were true, under the same speaker order, and worlds share a node for as long as their announcements match. the node of ω at round t is the Sₜ of its run, so an announcement carries information exactly where a node splits. the branches are what the agents can't tell apart, not an open future: only the path of ω* happens

read from where agent i stands, the tree gives the *outcomes* i considers possible at round t: the final posteriors of the runs at the worlds of Rᵢ(ω*) ∩ Sₜ. if every outcome is an agreement, i knows that they will agree, and if there is only one, i also knows on what. in the same way K₁ F K₂ A holds when agent 2 ends with posterior 1 for A in each of agent 1's outcomes

the engine also evaluates any such statement directly, at every (ω, t) of the tree. its smallest parts are facts, comparisons of posteriors, "i is silent" and "the run is stable". that answers what the outcomes can't, such as what agent 1 knows about agent 2's view of the end: "agent 1 knows that agent 2 doesn't know how the run will end"

what this language says about the runs above:
- *equal is not yet agreed.* posteriors can be equal, come apart after the next announcement and meet again on another value. equality lasts once it is common knowledge
- *common knowledge makes posteriors final.* once every agent's posterior is constant on Mₜ(ω*), no later announcement changes any of them, on any frame: none can remove a world of Mₜ(ω*), and every cell met there lies inside it. this can come before the run is stable
- *agents can know that they will agree, but not on what.* when every Rᵢ is S4 or S5 the run agrees whichever world is true, so everyone knows it from the start. which value can depend on the true world
- *facts once known stay known, within a segment.* a fact is a statement about ω alone, and Rᵢ(ω*) ∩ Sₜ only shrinks. knowledge about knowledge can expire: "i knows that j doesn't know A" ends when j finds out
- *a ground shift can make agents forget.* on partitions, a spread drop keeps every known fact, and so does adding a world as a singleton. a morph drop loses some when a ruled-out world returns to an agent's cell, a reprice when it brings such worlds back, and a world added to the cell of ω* is a new possibility for everyone

## architecture

two sides across a json boundary: a pure rust engine (`engine/`) computes the dynamics and compiles to webassembly; a react app (`web/`) renders the trace and never recomputes the model.

- exact rationals, no floats; fractions cross the boundary as strings like "1/3"
- the web app loads the engine once and calls it once per model, then just picks which round to show