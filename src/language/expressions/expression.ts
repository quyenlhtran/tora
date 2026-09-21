import type { SourceSpan } from '../shared/source'

export interface IdentifierNode {
  kind: 'Identifier'
  name: string
  span: SourceSpan
}

export interface ReferenceNode {
  kind: 'Reference'
  step: number
  span: SourceSpan
}

/** A uniform relation or operation such as member(x, A) or intersect(A, B). */
export interface CallNode {
  kind: 'Call'
  callee: string
  arguments: ExpressionNode[]
  span: SourceSpan
}

export type ExpressionNode = IdentifierNode | ReferenceNode | CallNode
