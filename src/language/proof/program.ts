import type { DeclarationNode } from '../objects'
import type { SourceSpan } from '../shared/source'
import type { GoalNode } from './goal'
import type { ProofStepNode } from './step'

export interface ProgramNode {
  kind: 'Program'
  declarations: DeclarationNode[]
  goal: GoalNode
  steps: ProofStepNode[]
  span: SourceSpan
}
