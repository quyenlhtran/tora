import type { SourceSpan } from '../shared/source'

/** A declaration introducing arbitrary elements used by a proof. */
export interface ElementDeclarationNode {
  kind: 'ElementDeclaration'
  names: string[]
  span: SourceSpan
}
