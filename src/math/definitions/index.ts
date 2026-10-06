export interface MathDefinition {
  id: string
  name: string
  template: string
}

export const differenceDefinition = {
  id: 'definition-difference',
  name: 'Definition of set difference',
  template: '{element} \\in {left} \\setminus {right} \\iff {element} \\in {left} \\text{ and } {element} \\notin {right}',
} as const satisfies MathDefinition

export const equalityDefinition = {
  id: 'definition-equality',
  name: 'Definition of set equality',
  template: '{left} = {right} \\iff {left} \\subseteq {right} \\text{ and } {right} \\subseteq {left}',
} as const satisfies MathDefinition

export const intersectionDefinition = {
  id: 'definition-intersection',
  name: 'Definition of intersection',
  template: '{element} \\in {left} \\cap {right} \\iff {element} \\in {left} \\text{ and } {element} \\in {right}',
} as const satisfies MathDefinition

export const subsetDefinition = {
  id: 'definition-subset',
  name: 'Definition of subset',
  template: '{left} \\subseteq {right} \\iff \\text{every } {element} \\in {left} \\text{ also satisfies } {element} \\in {right}',
} as const satisfies MathDefinition

export const unionDefinition = {
  id: 'definition-union',
  name: 'Definition of union',
  template: '{element} \\in {left} \\cup {right} \\iff {element} \\in {left} \\text{ or } {element} \\in {right}',
} as const satisfies MathDefinition

export const mathDefinitions: Readonly<Record<string, MathDefinition>> = Object.fromEntries(
  [differenceDefinition, equalityDefinition, intersectionDefinition, subsetDefinition, unionDefinition]
    .map((definition) => [definition.id, definition]),
)

export function definitionStatement(definitionId: string | undefined, values: Record<string, string>): string | null {
  if (!definitionId) return null
  const definition = mathDefinitions[definitionId]
  if (!definition) return null
  return definition.template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? key)
}
