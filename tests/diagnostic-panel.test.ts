import { describe, expect, it } from 'vitest'
import { diagnosticExcerpt } from '../src/render/editor/DiagnosticPanel'

describe('syntax diagnostic display', () => {
  it('selects the reported source line and marks the token width', () => {
    expect(diagnosticExcerpt('sets: A\ngoal subset(A, A)', {
      kind: 'Syntax error',
      code: 'E101',
      message: 'Expected `:`.',
      line: 2,
      column: 6,
      length: 6,
    })).toEqual({
      line: 'goal subset(A, A)',
      caret: '     ^^^^^^',
    })
  })

  it('still displays a caret for an end-of-line error', () => {
    expect(diagnosticExcerpt('goal:', {
      kind: 'Syntax error',
      code: 'E101',
      message: 'Expected an expression.',
      line: 1,
      column: 6,
      length: 0,
    }).caret).toBe('     ^')
  })
})
