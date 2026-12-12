import type { ModelInput } from '../../model'
import type { Round } from '../../trace'
import { line } from '../../colors'
import { FONT, placeholderStyle } from '../../styles'
import { WorldView } from './world-view/WorldView'
import { stageWidth } from './world-view/layout'
import { Conversation } from './Conversation'

// the scene: the stage, the conversation, then the reserved "who speaks next"
// slot (out of scope for v1)
export function Scene(props: {
  model: ModelInput
  round: Round
  rounds: Round[]
  currentIndex: number
  agreed: boolean
  focus: number | null
  depth: number
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
}) {
  const { model, round, rounds, currentIndex, agreed } = props
  const { focus, depth, onToggleFocus, onSetDepth } = props

  // a little wider than the stage, so its long lines wrap rather than stretch
  const convWidth = stageWidth(model.partitions.length) + 120

  return (
    <div>
      <WorldView
        model={model}
        round={round}
        focus={focus}
        depth={depth}
        onToggleFocus={onToggleFocus}
        onSetDepth={onSetDepth}
      />

      <div style={{ width: convWidth, marginTop: '16px' }}>
        <Conversation
          model={model}
          rounds={rounds}
          currentIndex={currentIndex}
          agreed={agreed}
        />
      </div>

      <div
        style={{
          ...placeholderStyle,
          border: `1px dashed ${line}`,
          padding: '4px',
          fontSize: `${FONT.tiny}px`,
        }}
      >
        who speaks next (later)
      </div>
    </div>
  )
}
