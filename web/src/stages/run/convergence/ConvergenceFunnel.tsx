import { useId } from 'react'
import { Area, LinePath } from '@visx/shape'

import { chartGeom, segmentBoundaryY, segmentRule } from './chart'
import { agentColor, ink, inkFaint, inkMuted, line } from '../../../theme/colors'
import { axisTicks, type CoordProfile } from '../../../model/target'
import { parseQ, subQ, type Q, type Round } from '../../../model/trace'
import { FONT } from '../../../theme/styles'
import { washStepped, washTint } from '../../../theme/tint'

// the posteriors qᵢ,ₜ(ω*) by round over one coordinate fⱼ, read for agreement:
// a line per agent, a grey band between the lowest and highest posterior
// that collapses to a line once they agree, and a bracket giving the spread Δ.
// `agents` picks which to draw; the focused agent alone drops the band and
// bracket, keeping only its line, while axes and size hold
export function ConvergenceFunnel(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
  coord: number
  profile: CoordProfile
  agents: number[]
}) {
  const { rounds, roundIndex, segmentStarts, coord, profile, agents } = props
  const { range, hue, noun } = profile
  const tintId = useId()
  const tint = washTint(hue, range)
  const ticks = axisTicks(profile)
  const geom = chartGeom(rounds, range)
  const { w, h, pad, maxRound, lo: axisLo, hi: axisHi, numAgents, xFor, yFor } = geom
  // a signed f crosses zero; mark it so negative and positive read apart
  const showZero = axisLo < 0 && axisHi > 0
  const hasSpread = agents.length > 1

  // value → gradient offset across f's range
  const ofs = (v: number) => (v - axisLo) / (axisHi - axisLo)
  // the stepped wash: one flat band per value, split at the midpoints between
  // them
  const bandStops =
    washStepped(hue) && ticks.length > 1
      ? ticks.flatMap((v, k) => {
          const lo = k === 0 ? axisLo : (ticks[k - 1] + v) / 2
          const hi = k === ticks.length - 1 ? axisHi : (v + ticks[k + 1]) / 2
          const c = tint(v)
          return [
            { key: `${k}a`, o: ofs(lo), c },
            { key: `${k}b`, o: ofs(hi), c },
          ]
        })
      : null

  // qᵢ,ₜ(ω*) of the agents that read one; off S5 a silent agent has none
  const readings = (r: Round) =>
    agents.filter((a) => r.posteriors[a].length > 0).map((a) => r.posteriors[a][coord])
  const lowest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) < parseQ(a) ? b : a))
  const highest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) > parseQ(a) ? b : a))

  // band edges each round, null where every agent is silent
  const edges = rounds.map((r) => {
    const qs = readings(r)
    return qs.length > 0 ? { lo: lowest(qs), hi: highest(qs) } : null
  })

  // the spread Δ needs two readings at the current round
  const current = edges[roundIndex]
  const showBracket = hasSpread && current !== null && readings(rounds[roundIndex]).length > 1
  const spread = current ? subQ(current.hi, current.lo) : '0'
  const by = yFor(roundIndex)
  const xLo = current ? xFor(parseQ(current.lo)) : 0
  const xHi = current ? xFor(parseQ(current.hi)) : 0
  const below = by < h / 2

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${line}` }}>
        {/* the wash: the hue scheme's colour across f's range */}
        <defs>
          <linearGradient id={tintId} x1="0" y1="0" x2="1" y2="0">
            {bandStops ? (
              bandStops.map((s) => <stop key={s.key} offset={s.o} stopColor={s.c} />)
            ) : (
              <>
                <stop offset="0" stopColor={tint(axisLo)} />
                {showZero && <stop offset={ofs(0)} stopColor={tint(0)} />}
                <stop offset="1" stopColor={tint(axisHi)} />
              </>
            )}
          </linearGradient>
        </defs>
        <rect
          x={xFor(axisLo)}
          y={yFor(maxRound)}
          width={xFor(axisHi) - xFor(axisLo)}
          height={yFor(0) - yFor(maxRound)}
          fill={`url(#${tintId})`}
        />
        {/* axes: round up the left edge, posterior along the bottom */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke={ink} />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(maxRound)} stroke={ink} />
        <text x={xFor(axisLo)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          {range.loLabel}
        </text>
        <text x={xFor(axisHi)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          {range.hiLabel}
        </text>
        {/* ticks between the axis ends */}
        {ticks
          .filter((t) => t > axisLo && t < axisHi)
          .map((t) => (
            <line
              key={t}
              x1={xFor(t)}
              y1={yFor(0)}
              x2={xFor(t)}
              y2={yFor(0) + 4}
              stroke={inkFaint}
            />
          ))}
        {showZero && (
          <>
            <line
              x1={xFor(0)}
              y1={yFor(0)}
              x2={xFor(0)}
              y2={yFor(maxRound)}
              stroke={inkFaint}
              strokeDasharray="1 3"
            />
            <text x={xFor(0)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={inkFaint}>
              0
            </text>
          </>
        )}

        {segmentStarts.map((s) => {
          const y = segmentBoundaryY(yFor, s)
          return <line key={s} x1={pad} y1={y} x2={w - pad} y2={y} {...segmentRule} />
        })}

        {/* the disagreement band, behind the agent lines */}
        {hasSpread && (
          <Area
            data={edges}
            defined={(e) => e !== null}
            y={(_, i) => yFor(i)}
            x0={(e) => xFor(parseQ(e!.lo))}
            x1={(e) => xFor(parseQ(e!.hi))}
            fill={ink}
            fillOpacity={0.12}
            stroke="none"
          />
        )}

        {agents.map((agent) => (
          <LinePath
            key={agent}
            data={rounds}
            defined={(r) => r.posteriors[agent].length > 0}
            x={(r) => xFor(parseQ(r.posteriors[agent][coord]))}
            y={(_, i) => yFor(i)}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={2.5}
            strokeLinecap="butt"
          />
        ))}

        <line
          x1={pad}
          y1={yFor(roundIndex)}
          x2={w - pad}
          y2={yFor(roundIndex)}
          stroke={ink}
          strokeDasharray="1 2"
        />

        {/* the spread bracket at the current round, Δ beside it */}
        {showBracket && (
          <g stroke={ink}>
            <line x1={xLo} y1={by} x2={xHi} y2={by} />
            <line x1={xLo} y1={by - 3} x2={xLo} y2={by + 3} />
            <line x1={xHi} y1={by - 3} x2={xHi} y2={by + 3} />
            <text
              x={(xLo + xHi) / 2}
              y={below ? by + 14 : by - 6}
              textAnchor="middle"
              fontSize={FONT.small}
              stroke="none"
              fill={ink}
            >
              &Delta; = {spread}
            </text>
          </g>
        )}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, width: w }}>
        {hasSpread ? 'posteriors' : 'posterior'}
        <br />
        {hasSpread ? 'qᵢ,ₜ(ω*)' : 'qₜ(ω*)'}
        <br />
        {/* names what the axis measures */}
        <span style={{ color: inkMuted }}>{noun}</span>
      </div>
    </div>
  )
}
