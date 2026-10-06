export type DiagnosticKind = 'Lexical error' | 'Syntax error' | 'Reference error' | 'Duplicate step error'

export interface Diagnostic {
  kind: DiagnosticKind
  code: string
  message: string
  hint?: string
  line: number
  column: number
  length: number
}
