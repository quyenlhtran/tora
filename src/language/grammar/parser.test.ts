import { describe, expect, it } from 'vitest'
import { intersectionExample } from '../examples'
import { parseTora } from './parser'

describe('parseTora', () => {
  it('parses the line-oriented example into a structured AST', () => {
    const result = parseTora(intersectionExample)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ast.declarations[0].names).toEqual(['A', 'B'])
    expect(result.ast.goal.expression.kind).toBe('Call')
    expect(result.ast.steps).toHaveLength(3)
    expect(result.ast.steps[2].dependencies).toEqual([1, 2])
  })

  it('reports a missing section colon with its location', () => {
    const result = parseTora('sets A\nelements: x\ngoal: subset(A, A)\nproof:\n')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.message).toContain('`:`')
    expect(result.diagnostic.line).toBe(1)
  })

  it('rejects references to steps that are not yet available', () => {
    const result = parseTora('sets: A\nelements: x\ngoal: member(x, A)\nproof:\n  [1] use([2]) -> member(x, A)')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.message).toContain('unavailable step [2]')
  })

  it('allows comments and blank lines between sections', () => {
    const result = parseTora('// proof\n\nsets: A\nelements: x\n\ngoal: member(x, A)\n\nproof:\n  [1] assume -> member(x, A)\n')
    expect(result.ok).toBe(true)
  })
})
