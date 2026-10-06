import { inferenceRuleFor, inferenceRules, type InferenceRule, type JustificationKind } from '../inference-rules'

function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1)
}

export function reasonForRule(rule: string): InferenceRule {
  return inferenceRuleFor(rule)
}

export function proofLeadForRule(rule: string): string {
  const reason = reasonForRule(rule)
  if (reason.kind === 'assumption') return 'Assume'
  if (reason.kind === 'given') return 'We are given'

  const naturalName = reason.naturalName ?? lowerFirst(reason.label)
  if (reason.kind === 'definition') return `By ${naturalName.replace(/^definition of /, 'the definition of ')},`
  if (reason.kind === 'theorem') return `By ${naturalName},`
  return `Applying ${naturalName},`
}

export function reasonHeadingForKind(kind: JustificationKind): string {
  if (kind === 'assumption') return 'Step type:'
  if (kind === 'given') return 'Source:'
  if (kind === 'definition') return 'Definition used:'
  if (kind === 'theorem') return 'Theorem used:'
  return 'Rule applied:'
}

export const readableRule: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(inferenceRules).map(([id, inferenceRule]) => [id, inferenceRule.label]),
)

export const reasonExplanation: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(inferenceRules).map(([id, inferenceRule]) => [id, inferenceRule.explanation]),
)
