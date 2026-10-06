import { describe, expect, it } from 'vitest'
import { formatLatexExpression, formatMathExpression, parseTora } from '../src/language'

describe('mathematical notation', () => {
  it('renders a complement with an overline', () => {
    const result = parseTora('sets: A, U\ngoal: complement(A, U)\nproof:\n')
    if (!result.ok) throw new Error(result.diagnostic.message)

    expect(formatLatexExpression(result.ast.goal.expression)).toBe('\\overline{A}')
    expect(formatMathExpression(result.ast.goal.expression)).toBe('A̅')
  })
})
