import { Suspense, lazy } from 'react'

import type { CoordProfile } from '../../../model/target'
import type { Round } from '../../../model/trace'

// the joint view of a vector target f: Ω → ℚᵏ: the agents' posteriors read
// together, agreement the one point they all land on — invented for this
// project, the per-coordinate charts staying the faithful view. only k = 2 and
// k = 3 have a joint view, lit and orbit-rotatable 3d, lazily loaded; k ≥ 4 has
// no joint shape, so the per-coordinate charts carry it alone
const JointView3D = lazy(() => import('./JointView3D'))

export function JointView(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
  // which agents to draw; the focused agent alone drops the spread loop and the
  // others' paths
  agents?: number[]
}) {
  if (props.coords.length >= 4) return null
  return (
    <Suspense fallback={<div style={{ height: 230 }} />}>
      <JointView3D {...props} />
    </Suspense>
  )
}
