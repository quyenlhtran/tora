import type { DeclarationNode } from '../objects'
import type { SourceSpan } from '../shared/source'
import type { GoalNode } from './goal'
import type { HypothesisNode } from './hypothesis'
import type { ProofStepNode } from './step'

export interface ProgramNode {
  kind: 'Program'
  declarations: DeclarationNode[]
  hypotheses: HypothesisNode[]
  goal: GoalNode
  steps: ProofStepNode[]
  span: SourceSpan
}
