import { describe, expect, it } from 'vitest'
import { definitionStatement, inferenceRuleFor, proofLeadForRule, reasonHeadingForKind } from '../src/math'

describe('natural proof justification language', () => {
  it.each([
    ['assume', 'Assume'],
    ['given', 'We are given'],
    ['def_union', 'By the definition of union,'],
    ['extensionality', 'By set extensionality,'],
    ['commutativity', 'By the commutative law,'],
    ['complement_union', 'By the complement law,'],
    ['excluded_middle', 'By the law of excluded middle,'],
    ['de_morgan_forward', "By the forward direction of De Morgan's law,"],
  ])('renders %s naturally', (rule, expected) => {
    expect(proofLeadForRule(rule)).toBe(expected)
  })

  it('preserves and humanizes an unknown rule instead of calling it a logical inference', () => {
    expect(inferenceRuleFor('custom_result_rule')).toMatchObject({
      kind: 'rule',
      label: 'Custom result rule',
    })
    expect(proofLeadForRule('custom_result_rule')).toBe('Applying custom result rule,')
  })

  it('links definition-based rules to the centralized definition registry', () => {
    const inferenceRule = inferenceRuleFor('intersect_elim')

    expect(inferenceRule.definitionId).toBe('definition-intersection')
    expect(definitionStatement(inferenceRule.definitionId, { element: 'x', left: 'A', right: 'B' }))
      .toBe('x \\in A \\cap B \\iff x \\in A \\text{ and } x \\in B')
  })

  it.each([
    ['assumption', 'Step type:'],
    ['given', 'Source:'],
    ['definition', 'Definition used:'],
    ['theorem', 'Theorem used:'],
    ['rule', 'Rule applied:'],
  ] as const)('uses a category-specific reason heading for %s', (kind, expected) => {
    expect(reasonHeadingForKind(kind)).toBe(expected)
  })
})
