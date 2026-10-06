import type { ExpressionNode } from '../expressions'
import type { SourceSpan } from '../shared/source'

/** A statement given in the problem before the proof begins. */
export interface HypothesisNode {
  kind: 'Hypothesis'
  expression: ExpressionNode
  span: SourceSpan
}
