import type { SourceSpan } from '../shared/source'

/** A declaration introducing one or more named set objects. */
export interface SetDeclarationNode {
  kind: 'SetDeclaration'
  names: string[]
  span: SourceSpan
}
