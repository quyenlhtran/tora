import type { ProgramNode } from '../../language'
import { reasonForRule, reasonHeadingForKind } from '../../math'
import { InteractiveExpression } from './InteractiveExpression'

interface ProofReasonProps {
  ast: ProgramNode
  activeStepId: number | null
  hoveredObject: string | null
  objectRoles: Record<string, string>
  onHoverObject: (object: string | null) => void
  onActivateObject: (object: string) => void
}

export function ProofReason({ ast, activeStepId, hoveredObject, objectRoles, onHoverObject, onActivateObject }: ProofReasonProps) {
  const step = ast.steps.find((candidate) => candidate.id === activeStepId) ?? ast.steps[0]
  if (!step) return null

  const expression = step.conclusions[0]
  const reason = reasonForRule(step.justification)
  const interactiveExpression = expression
    ? <InteractiveExpression expression={expression} hoveredObject={hoveredObject} onHoverObject={onHoverObject} onActivateObject={onActivateObject} objectRoles={objectRoles} />
    : null

  return <aside className="proof-reason" aria-live="polite">
    <div className="proof-legend" aria-label="Proof color legend">
      <span className="legend-new"><i />New statement</span>
      <span className="legend-dependency"><i />Relies on</span>
    </div>
    <p className="reason-heading">
      <strong>{reasonHeadingForKind(reason.kind)}</strong>
      <span className={`reason-name reason-${step.justification}`}>{reason.label}</span>
    </p>
    <div className="reason-explanation">
      {reason.kind === 'assumption'
        ? <>Assume {interactiveExpression} as a working hypothesis in order to prove <InteractiveExpression expression={ast.goal.expression} hoveredObject={hoveredObject} onHoverObject={onHoverObject} onActivateObject={onActivateObject} objectRoles={objectRoles} />.</>
        : reason.kind === 'given'
          ? <>The problem gives us {interactiveExpression}.</>
          : reason.explanation}
    </div>
  </aside>
}
