export type JustificationKind = 'assumption' | 'given' | 'definition' | 'theorem' | 'rule'

export interface InferenceRule {
  id: string
  kind: JustificationKind
  label: string
  naturalName?: string
  explanation: string
  definitionId?: string
}

const rule = (id: string, details: Omit<InferenceRule, 'id'>): InferenceRule => ({ id, ...details })

export const inferenceRules: Readonly<Record<string, InferenceRule>> = {
  assume: rule('assume', { kind: 'assumption', label: 'Assumption', explanation: 'Introduce this statement as a working hypothesis for the proof.' }),
  assume_left: rule('assume_left', { kind: 'assumption', label: 'Forward-containment assumption', explanation: 'Assume the forward containment needed for this argument.' }),
  assume_right: rule('assume_right', { kind: 'assumption', label: 'Reverse-containment assumption', explanation: 'Assume the reverse containment needed for this argument.' }),
  given: rule('given', { kind: 'given', label: 'Given statement', explanation: 'The problem gives us this statement.' }),
  difference_elim: rule('difference_elim', { kind: 'definition', label: 'Definition of set difference', explanation: 'An element of a set difference belongs to the first set and not the second.', definitionId: 'definition-difference' }),
  intersect_elim: rule('intersect_elim', { kind: 'definition', label: 'Definition of intersection', explanation: 'An element of an intersection belongs to each intersecting set.', definitionId: 'definition-intersection' }),
  union_elim: rule('union_elim', { kind: 'definition', label: 'Definition of union', explanation: 'An element of a union belongs to at least one of its component sets.', definitionId: 'definition-union' }),
  def_subset: rule('def_subset', { kind: 'definition', label: 'Definition of subset', explanation: 'Every element of the first set has been shown to belong to the second set.', definitionId: 'definition-subset' }),
  def_union: rule('def_union', { kind: 'definition', label: 'Definition of union', explanation: 'An element in either component set belongs to their union.', definitionId: 'definition-union' }),
  double_containment: rule('double_containment', { kind: 'theorem', label: 'Double containment', explanation: 'The sets are equal because each one is a subset of the other.', definitionId: 'definition-equality' }),
  extensionality: rule('extensionality', { kind: 'theorem', label: 'Set extensionality', explanation: 'The sets are equal because they have exactly the same elements.', definitionId: 'definition-equality' }),
  commutativity: rule('commutativity', { kind: 'theorem', label: 'Commutative law', naturalName: 'the commutative law', explanation: 'Changing the order of the operands does not change the resulting set.' }),
  transitivity: rule('transitivity', { kind: 'theorem', label: 'Transitivity of subset', explanation: 'If the first set is contained in the second and the second in the third, then the first is contained in the third.' }),
  complement_union: rule('complement_union', { kind: 'theorem', label: 'Complement law', naturalName: 'the complement law', explanation: 'A set together with its complement covers the universal set.' }),
  excluded_middle: rule('excluded_middle', { kind: 'theorem', label: 'Law of excluded middle', naturalName: 'the law of excluded middle', explanation: 'Every element either belongs to the set or to its complement.' }),
  de_morgan_forward: rule('de_morgan_forward', { kind: 'theorem', label: "De Morgan's law, forward direction", naturalName: "the forward direction of De Morgan's law", explanation: 'The complement of a union is contained in the intersection of the corresponding complements.' }),
  de_morgan_reverse: rule('de_morgan_reverse', { kind: 'theorem', label: "De Morgan's law, reverse direction", naturalName: "the reverse direction of De Morgan's law", explanation: 'The intersection of the corresponding complements is contained in the complement of the union.' }),
  distribute_left: rule('distribute_left', { kind: 'theorem', label: 'Distributive law, forward direction', naturalName: 'the forward direction of the distributive law', explanation: 'The left-hand set is contained in its distributed form.' }),
  distribute_right: rule('distribute_right', { kind: 'theorem', label: 'Distributive law, reverse direction', naturalName: 'the reverse direction of the distributive law', explanation: 'The distributed form is contained in the left-hand set.' }),
}

function humanizeRuleName(id: string): string {
  const words = id.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim()
  if (!words) return 'Unnamed rule'
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function inferenceRuleFor(id: string): InferenceRule {
  const fallbackLabel = humanizeRuleName(id)
  return inferenceRules[id] ?? {
    id,
    kind: 'rule',
    label: fallbackLabel,
    explanation: `This step applies the ${fallbackLabel.toLowerCase()} rule to the preceding statements.`,
  }
}
