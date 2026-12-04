import { describe, expect, it } from 'vitest'
import { intersectionExample } from '../src/language/examples'
import { parseTora } from '../src/language/grammar/parser'

describe('parseTora', () => {
  it.each([
    ['∈', 'member'],
    ['∉', 'not_member'],
    ['\\in', 'member'],
    ['\\notin', 'not_member'],
  ])('parses %s with an arbitrary element and a nested set expression', (operator, callee) => {
    const result = parseTora(`sets: A, B\nelements: item_2\ngoal: item_2 ${operator} union(A, B)\nproof:`)
    expect(result).toMatchObject({
      ok: true,
      ast: { goal: { expression: { kind: 'Call', callee, arguments: [
        { kind: 'Identifier', name: 'item_2' },
        { kind: 'Call', callee: 'union' },
      ] } } },
    })
  })

  it('parses the line-oriented example into a structured AST', () => {
    const result = parseTora(intersectionExample)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ast.declarations[0].names).toEqual(['A', 'B'])
    expect(result.ast.hypotheses).toEqual([])
    expect(result.ast.goal.expression.kind).toBe('Call')
    expect(result.ast.steps).toHaveLength(3)
    expect(result.ast.steps.map(({ justification }) => justification)).toEqual(['assume', 'intersect_elim', 'def_subset'])
    expect(result.ast.steps[0].dependencies).toEqual([])
    expect(result.ast.steps[1].dependencies).toEqual([1])
    expect(result.ast.steps[2].dependencies).toEqual([1, 2])
  })

  it('parses multiple hypotheses separately from the goal and proof steps', () => {
    const source = `sets: A, B, C

hypotheses:
  subset(A, B)
  subset(B, C)

goal: subset(A, C)

proof:
  [1] given(subset(A, B)) => subset(A, B)
  [2] given(subset(B, C)) => subset(B, C)
  [3] transitivity([1], [2]) => subset(A, C)
`
    const result = parseTora(source)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ast.hypotheses).toHaveLength(2)
    expect(result.ast.hypotheses.map(({ expression }) => expression)).toMatchObject([
      { kind: 'Call', callee: 'subset' },
      { kind: 'Call', callee: 'subset' },
    ])
    expect(result.ast.steps.map(({ justification, dependencies }) => ({ justification, dependencies }))).toEqual([
      { justification: 'given', dependencies: [] },
      { justification: 'given', dependencies: [] },
      { justification: 'transitivity', dependencies: [1, 2] },
    ])
  })

  it('accepts both proof-arrow spellings', () => {
    const result = parseTora('sets: A\ngoal: subset(A, A)\nproof:\n[1] first => subset(A, A)\n[2] second([1]) -> subset(A, A)')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ast.steps).toHaveLength(2)
  })

  it('reports an empty hypotheses section', () => {
    const result = parseTora('sets: A\nhypotheses:\ngoal: subset(A, A)\nproof:\n')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.message).toContain('at least one')
    expect(result.diagnostic.hint).toContain('remove the empty section')
  })

  it('reports a missing section colon with its location', () => {
    const result = parseTora('sets A\nelements: x\ngoal: subset(A, A)\nproof:\n')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.kind).toBe('Syntax error')
    expect(result.diagnostic.code).toBe('E101')
    expect(result.diagnostic.message).toContain('`:`')
    expect(result.diagnostic.hint).toContain('sets:')
    expect(result.diagnostic.line).toBe(1)
  })

  it('rejects references to steps that are not yet available', () => {
    const result = parseTora('sets: A\nelements: x\ngoal: member(x, A)\nproof:\n  [1] use([2]) -> member(x, A)')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.kind).toBe('Reference error')
    expect(result.diagnostic.code).toBe('E202')
    expect(result.diagnostic.message).toContain('unavailable step [2]')
  })

  it('distinguishes invalid characters from grammar errors', () => {
    const result = parseTora('sets: A;\ngoal: subset(A, A)\nproof:\n')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.kind).toBe('Lexical error')
    expect(result.diagnostic.code).toBe('E001')
    expect(result.diagnostic.message).toContain(';')
  })

  it('reports duplicate step numbers as a structural error', () => {
    const result = parseTora('sets: A\ngoal: subset(A, A)\nproof:\n[1] assume -> subset(A, A)\n[1] use([1]) -> subset(A, A)')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.kind).toBe('Duplicate step error')
    expect(result.diagnostic.code).toBe('E201')
  })

  it('allows comments and blank lines between sections', () => {
    const result = parseTora('// proof\n\nsets: A\nelements: x\n\ngoal: member(x, A)\n\nproof:\n  [1] assume -> member(x, A)\n')
    expect(result.ok).toBe(true)
  })

  it('parses arbitrary names, nesting, declarations, and step numbers', () => {
    const source = `elements: _item2
sets: First_Set
sets: SecondSet, Result_3
goal: any_relation(combine(First_Set, wrap(SecondSet)), _item2)
proof:
  [7] any_rule() -> initial_fact(_item2, First_Set)
  [42] another_rule(nested([7], wrapper(_item2)), [7]) -> output(Result_3), extra_fact
`
    const result = parseTora(source)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ast.declarations.map(({ names }) => names)).toEqual([
      ['_item2'],
      ['First_Set'],
      ['SecondSet', 'Result_3'],
    ])
    expect(result.ast.steps.map(({ id }) => id)).toEqual([7, 42])
    expect(result.ast.steps[1].dependencies).toEqual([7])
    expect(result.ast.steps[1].conclusions).toHaveLength(2)
  })

  it('normalizes duplicate explicit dependency references', () => {
    const result = parseTora('sets: A\ngoal: subset(A, A)\nproof:\n[1] assume -> subset(A, A)\n[2] repeat([1], [1]) -> subset(A, A)')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ast.steps[1].justification).toBe('repeat')
    expect(result.ast.steps[1].dependencies).toEqual([1])
  })

  it.each([
    ['malformed step label', 'sets: A\ngoal: subset(A, A)\nproof:\n[x] assume -> subset(A, A)', 'step number'],
    ['missing justification', 'sets: A\ngoal: subset(A, A)\nproof:\n[1] -> subset(A, A)', 'name'],
    ['missing conclusion', 'sets: A\ngoal: subset(A, A)\nproof:\n[1] assume ->', 'name'],
    ['malformed dependency', 'sets: A\ngoal: subset(A, A)\nproof:\n[1] assume -> subset(A, A)\n[2] use([abc]) -> subset(A, A)', 'step number'],
  ])('reports a useful error for %s', (_name, source, expectedMessage) => {
    const result = parseTora(source)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.diagnostic.message.toLowerCase()).toContain(expectedMessage)
    expect(result.diagnostic.line).toBeGreaterThan(0)
  })
})
