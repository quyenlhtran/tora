import type { ExpressionNode } from '../expressions'
import type { SourceSpan } from '../shared/source'

export interface GoalNode {
  kind: 'Goal'
  expression: ExpressionNode
  span: SourceSpan
}
