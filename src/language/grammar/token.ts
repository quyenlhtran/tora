import type { SourceSpan } from '../shared/source'

export type TokenKind =
  | 'identifier'
  | 'number'
  | 'comma'
  | 'colon'
  | 'newline'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'arrow'
  | 'membership'
  | 'eof'

export interface Token extends SourceSpan {
  kind: TokenKind
  lexeme: string
}
