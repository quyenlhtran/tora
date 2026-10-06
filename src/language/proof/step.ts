import type { ExpressionNode } from '../expressions'
import type { SourceSpan } from '../shared/source'

/** A rule application and the conclusions it produces. */
export interface ProofStepNode {
  kind: 'ProofStep'
  id: number
  /** The explicit rule label written by the user, such as `intersect_elim`. */
  justification: string
  rule: ExpressionNode
  conclusions: ExpressionNode[]
  dependencies: number[]
  span: SourceSpan
}
