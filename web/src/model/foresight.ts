// what an agent can already say about how the run ends

import { and, endsAt, knows, not, or, type Formula } from './formula'
import type { Segment } from './shift'
import type { CoordProfile } from './target'
import { sameVector, sub, type Q, type Round } from './trace'

// a sentence, the values it ends on, and the formula it puts in words, with
// the shorthands the formula uses spelled out
export interface Foresight {
  text: string
  values: Q[][]
  formula: string
  shorthands?: string[]
}

const K = (agent: number) => `K${sub(agent + 1)}`

function listed(items: string[]): string {
  if (items.length < 2) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

const agentName = (agent: number) => `agent ${agent + 1}`
const agentNames = (agents: number[]) =>
  `${agents.length === 1 ? 'agent' : 'agents'} ${listed(agents.map((a) => String(a + 1)))}`

// whether the agents will agree, and on what. an agent whose Rᵢ isn't reflexive
// can be wrong about it, so it only believes
export function foreseeAgreement(segment: Segment, round: Round, agent: number): Foresight {
  const { frames, outcomes } = segment
  const possible = outcomes[round.round][agent]
  const who = agentName(agent)
  if (possible.length === 0)
    return { text: `${who} considers nothing possible`, values: [], formula: `${K(agent)} ⊥` }

  const sure = frames[agent].reflexive
  const holds = `${who} ${sure ? 'knows' : 'believes'}`
  const ended = round.stable
  const alone = frames.length === 1

  if (possible.every((outcome) => outcome.agreed)) {
    const values = possible.map(({ posteriors }) => posteriors[0])
    const ending = alone
      ? `it ${ended ? 'has settled' : 'will settle'}`
      : `they ${ended ? 'agree' : 'will agree'}`
    const on = !sure || ended ? 'on' : values.length === 1 ? 'and on what:' : 'but not on what:'
    return {
      text: `${holds} ${ending}, ${on} `,
      values,
      formula: `${K(agent)} FG ${alone ? 'stable' : 'agree'}`,
    }
  }

  if (possible.some((outcome) => outcome.agreed))
    return {
      text: `${who} ${sure ? "doesn't know" : "isn't sure"} whether they will agree`,
      values: [],
      formula: `¬${K(agent)} FG agree ∧ ¬${K(agent)} FG ¬agree`,
    }

  const silent = frames.flatMap((_, j) =>
    possible.every(({ posteriors }) => posteriors[j].length === 0) ? [j] : [],
  )
  const falls = silent.length === 1 ? (ended ? 'is' : 'falls') : ended ? 'are' : 'fall'
  const reason = silent.length > 0 ? `, since ${agentNames(silent)} ${falls} silent` : ''
  return {
    text: `${holds} they ${ended ? "don't" : "won't"} agree${reason}`,
    values: [],
    formula: `${K(agent)} FG ¬agree`,
  }
}

// for every ordered pair of agents, two formulas: i knows that j knows how the
// run will end, and i knows that j doesn't. a silent j has no say in it, so it
// counts as not knowing
export function insightFormulas({ frames, tree }: Segment): Formula[] {
  const ends = tree.settled.filter(
    (end, at) => tree.settled.findIndex((e) => e.every((q, j) => sameVector(q, end[j]))) === at,
  )
  return frames.flatMap((_, i) =>
    frames.flatMap((_, j) => {
      const told = and(not({ silent: j }), or(...ends.map((end) => knows(j, endsAt(end)))))
      return [knows(i, told), knows(i, not(told))]
    }),
  )
}

// whether the other agents know how the run will end, as far as the agent
// can tell. `insights` says where each of `insightFormulas` holds. null once
// the run is stable, when everyone knows, and for an agent that considers
// nothing possible
export function foreseeInsight(
  segment: Segment,
  round: Round,
  agent: number,
  insights: string[][][],
): Foresight | null {
  const { model, frames, outcomes } = segment
  if (round.stable || frames.length === 1 || outcomes[round.round][agent].length === 0) return null

  const holds = (j: number, negated: 0 | 1) =>
    insights[2 * (agent * frames.length + j) + negated][round.round].includes(model.true_world)
  const others = frames.flatMap((_, j) => (j === agent ? [] : [j]))
  const told = others.filter((j) => holds(j, 0))
  const untold = others.filter((j) => holds(j, 1))
  const unclear = others.filter((j) => !holds(j, 0) && !holds(j, 1))

  // one verb for all of them: whoever knows is also sure
  const know = others.every((j) => frames[j].reflexive)
  const does = (agents: number[]) =>
    agents.length === 1 ? (know ? 'does' : 'is') : know ? 'do' : 'are'
  const knowing = (agents: number[]) =>
    know ? (agents.length === 1 ? 'knows' : 'know') : `${does(agents)} sure`
  const end = 'how the run will end'

  const sure = frames[agent].reflexive
  const clauses: string[] = []
  if (told.length > 0) clauses.push(`${agentNames(told)} ${knowing(told)} ${end}`)
  if (untold.length > 0) {
    const rest = told.length > 0 ? '' : ` ${know ? 'know' : 'sure'} ${end}`
    clauses.push(`${agentNames(untold)} ${does(untold)}n't${rest}`)
  }
  const parts: string[] = []
  if (clauses.length > 0) parts.push(`${sure ? 'knows' : 'believes'} that ${clauses.join(' and ')}`)
  if (unclear.length > 0) {
    const whom = `whether ${agentNames(unclear)}`
    const wonders = sure ? "doesn't know" : "isn't sure"
    parts.push(
      clauses.length > 0
        ? `but ${sure ? 'not' : wonders} ${whom} ${does(unclear)}`
        : `${wonders} ${whom} ${knowing(unclear)} ${end}`,
    )
  }

  const seesEnd = (j: number) => `Kv${sub(j + 1)} q∞`
  return {
    text: `${agentName(agent)} ${parts.join(', ')}`,
    values: [],
    formula: [
      ...told.map((j) => `${K(agent)} ${seesEnd(j)}`),
      ...untold.map((j) => `${K(agent)} ¬${seesEnd(j)}`),
      ...unclear.map((j) => `¬Kw${sub(agent + 1)} ${seesEnd(j)}`),
    ].join(' ∧ '),
    shorthands: [
      // a reflexive j is never silent
      know
        ? 'Kvⱼ q∞ = ∨ᵥ Kⱼ FG q = v: j knows the final posteriors'
        : "Kvⱼ q∞ = ¬Kⱼ ⊥ ∧ ∨ᵥ Kⱼ FG q = v: j isn't silent and knows the final posteriors",
      ...(unclear.length > 0 ? ['Kwᵢ φ = Kᵢ φ ∨ Kᵢ ¬φ: i knows whether φ'] : []),
    ],
  }
}

// what a posterior for the event A settles, or null while it settles nothing
type Finding = 'that A holds' | "that A doesn't hold" | 'whether A holds'

const settles = (q: Q | null) => q === '0' || q === '1'

function findingOf(values: (Q | null)[]): Finding | null {
  if (values.length === 0 || !values.every(settles)) return null
  if (values.every((q) => q === '1')) return 'that A holds'
  if (values.every((q) => q === '0')) return "that A doesn't hold"
  return 'whether A holds'
}

// already: at every world the agent considers possible. later: at none of them
// yet. by then: at some
type When = 'later' | 'by then' | 'already'

function learns(when: When, finding: Finding, sure: boolean, plural: boolean): string {
  if (sure)
    return {
      later: 'will find out',
      'by then': 'will know',
      already: plural ? 'already know' : 'already knows',
    }[when]
  if (finding === 'whether A holds')
    return {
      later: 'will become sure',
      'by then': 'will be sure',
      already: plural ? 'are already sure' : 'is already sure',
    }[when]
  return {
    later: 'will come to believe',
    'by then': 'will believe',
    already: plural ? 'already believe' : 'already believes',
  }[when]
}

function findingFormula(agent: number, finding: Finding): string {
  if (finding === 'that A holds') return `${K(agent)} A`
  if (finding === "that A doesn't hold") return `${K(agent)} ¬A`
  return `(${K(agent)} A ∨ ${K(agent)} ¬A)`
}

// who will find out about A, for a coordinate fⱼ = 1_A, or who already has once
// nobody else will. it goes by posteriors: a silent agent has none, so it finds
// out nothing. null when the agent can say this of no one, itself included
export function foreseeFindings(
  segment: Segment,
  round: Round,
  agent: number,
  coord: number,
  profile: CoordProfile,
): Foresight | null {
  if (profile.reading.kind !== 'indicator' || !profile.values.every(settles)) return null
  const { model, frames, outcomes } = segment
  const possible = outcomes[round.round][agent]
  const cell = round.info_cells[agent].map((world) => model.worlds.indexOf(world))

  interface Group {
    when: When
    finding: Finding
    sure: boolean
    agents: number[]
  }
  const groups: Group[] = []
  frames.forEach(({ reflexive: sure }, j) => {
    const now = cell.map((w) => round.world_posteriors[j][w]?.[coord] ?? null)
    const known = findingOf(now)
    // its own posterior already says this much
    if (known && j === agent) return
    const finding = known ?? findingOf(possible.map((o) => o.posteriors[j][coord] ?? null))
    if (!finding) return
    const when = known ? 'already' : now.some(settles) ? 'by then' : 'later'
    const same = groups.find((g) => g.when === when && g.finding === finding && g.sure === sure)
    if (same) same.agents.push(j)
    else groups.push({ when, finding, sure, agents: [j] })
  })
  if (groups.length === 0) return null

  const ahead = groups.filter((g) => g.when !== 'already')
  const told = ahead.length > 0 ? ahead : groups
  const clauses = told.map(({ when, finding, sure, agents }, i) => {
    const everyone = agents.length > 1 && agents.length === frames.length
    const others = agents.filter((j) => j !== agent)
    const names = [
      ...(agents.includes(agent) ? ['it'] : []),
      ...(others.length > 0 ? [agentNames(others)] : []),
    ]
    const verb = learns(when, finding, sure, agents.length > 1 && !everyone)
    const repeated = i > 0 && told[i - 1].finding === finding
    return `${everyone ? 'everyone' : listed(names)} ${verb}${repeated ? '' : ` ${finding}`}`
  })
  const formulas = told.flatMap(({ when, finding, agents }) =>
    agents.map(
      (j) => `${K(agent)} ${when === 'already' ? '' : 'F '}${findingFormula(j, finding)}`,
    ),
  )
  return {
    text: `${agentName(agent)} ${frames[agent].reflexive ? 'knows' : 'believes'} that ${listed(clauses)}`,
    values: [],
    formula: formulas.join(' ∧ '),
  }
}
