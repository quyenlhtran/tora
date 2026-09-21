import type { ExpressionNode } from '../expressions'
import type { SourceSpan } from '../shared/source'

/** A rule application and the conclusions it produces. */
export interface ProofStepNode {
  kind: 'ProofStep'
  id: number
  rule: ExpressionNode
  conclusions: ExpressionNode[]
  dependencies: number[]
  span: SourceSpan
}
