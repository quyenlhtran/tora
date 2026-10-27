import type { CSSProperties } from 'react'
import type { ProgramNode, ProofStepNode } from '../../language'
import { proofLeadForRule } from '../../math'
import { InteractiveExpression } from './InteractiveExpression'
import { ProofReason } from './ProofReason'
import { ProofStepControls } from './ProofStepControls'

interface NaturalProofProps {
  ast: ProgramNode
  activeStepId: number | null
  selectedStepId: number | null
  hoveredObject: string | null
  onHoverObject: (object: string | null) => void
  onActivateObject: (object: string) => void
  onHoverStep: (id: number | null) => void
  onSelectStep: (id: number) => void
}

function ConclusionSeparator({ index, count }: { index: number; count: number }) {
  if (index === 0) return null
  if (count === 2) return <span className="proof-conjunction"> and </span>
  if (index === count - 1) return <><span>, </span><span className="proof-conjunction">and </span></>
  return <span>, </span>
}

export function NaturalProof({ ast, activeStepId, selectedStepId, hoveredObject, onHoverObject, onActivateObject, onHoverStep, onSelectStep }: NaturalProofProps) {
  const setNames = ast.declarations.filter((declaration) => declaration.kind === 'SetDeclaration').flatMap((declaration) => declaration.names)
  const elementNames = ast.declarations.filter((declaration) => declaration.kind === 'ElementDeclaration').flatMap((declaration) => declaration.names)
  const objectRoles = Object.fromEntries([
    ...setNames.map((name, index) => [name, `semantic-set-${index % 4}`]),
    ...elementNames.map((name) => [name, 'semantic-element']),
  ])
  const selectedStep = ast.steps.find((step) => step.id === selectedStepId)
  const dependencyIds = new Set(selectedStep?.dependencies ?? [])

  return <div className="natural-proof">
    <header className="natural-proof-heading">
      {ast.hypotheses.length > 0 && <div className="hypotheses-line">
        <span className="hypotheses-label">Hypotheses:</span>
        <ol className="hypotheses-list">
          {ast.hypotheses.map((hypothesis, index) => <li key={index}>
            <InteractiveExpression expression={hypothesis.expression} hoveredObject={hoveredObject} onHoverObject={onHoverObject} onActivateObject={onActivateObject} objectRoles={objectRoles} />
          </li>)}
        </ol>
      </div>}
      <div className="goal-line"><span className="goal-label">Prove:</span><strong><InteractiveExpression expression={ast.goal.expression} hoveredObject={hoveredObject} onHoverObject={onHoverObject} onActivateObject={onActivateObject} objectRoles={objectRoles} /></strong></div>
    </header>
    <div className="natural-proof-title">Proof:</div>
    <ol className="proof-chain" aria-label="Proof progression">{ast.steps.map((step, stepIndex) => {
      const isSelected = selectedStepId === step.id
      const dependencySteps = step.dependencies.map((dependency) => ast.steps.find((candidate) => candidate.id === dependency)).filter((candidate): candidate is ProofStepNode => Boolean(candidate))
      const isLast = stepIndex === ast.steps.length - 1
      return <li key={step.id} className={`${activeStepId === step.id ? 'active' : ''} ${dependencyIds.has(step.id) ? 'dependency' : ''} ${isSelected ? 'current' : ''}`} onMouseEnter={() => onHoverStep(step.id)} onMouseLeave={() => onHoverStep(null)}>
        {isSelected && dependencySteps.map((dependency, dependencyOrder) => <span className={`dependency-links ${dependencyOrder === 0 ? 'dependency-primary' : ''}`} key={dependency.id} style={{ '--dependency-span': `${Math.max(1, stepIndex - ast.steps.findIndex((candidate) => candidate.id === dependency.id)) * 74}px` } as CSSProperties} aria-label={`Step ${step.id} depends on step ${dependency.id}`}>
          <span className="dependency-arrow" aria-hidden="true">→</span>
        </span>)}
        <button type="button" className="proof-line" aria-pressed={isSelected} aria-label={`Proof step ${step.id}`} onFocus={() => onHoverStep(step.id)} onBlur={() => onHoverStep(null)} onClick={() => onSelectStep(step.id)}>
          <span className="proof-index" aria-hidden="true">{step.id}</span>
          <span className="proof-content"><span className="proof-sentence">
            <span className="proof-reason-text">{proofLeadForRule(step.justification)}</span><span className="proof-transition"> </span>
            {step.conclusions.map((expression, conclusionIndex) => <span key={conclusionIndex}><ConclusionSeparator index={conclusionIndex} count={step.conclusions.length} /><InteractiveExpression expression={expression} hoveredObject={hoveredObject} onHoverObject={onHoverObject} onActivateObject={onActivateObject} objectRoles={objectRoles} /></span>)}
            <span>.</span>{isLast && <span className="qed-inline" aria-label="End of proof">□</span>}
          </span></span>
        </button>
      </li>
    })}</ol>
    <ProofReason
      ast={ast}
      activeStepId={activeStepId}
      hoveredObject={hoveredObject}
      objectRoles={objectRoles}
      onHoverObject={onHoverObject}
      onActivateObject={onActivateObject}
    />
    <ProofStepControls stepIds={ast.steps.map((step) => step.id)} selectedStepId={selectedStepId} onSelectStep={onSelectStep} location="proof" />
  </div>
}
