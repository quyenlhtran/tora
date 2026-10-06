import type { ExpressionNode } from '../expressions'
import type { ProgramNode } from '../proof'

export function formatExpression(expression: ExpressionNode): string {
  if (expression.kind === 'Identifier') return expression.name
  if (expression.kind === 'Reference') return `[${expression.step}]`
  return `${expression.callee}(${expression.arguments.map(formatExpression).join(', ')})`
}

const binarySymbols: Record<string, string> = {
  intersect: '∩',
  union: '∪',
  difference: '∖',
  subset: '⊆',
  equal: '=',
}

/** Formats common TORA expressions as compact mathematical notation for UI views. */
export function formatMathExpression(expression: ExpressionNode): string {
  if (expression.kind === 'Identifier') return expression.name
  if (expression.kind === 'Reference') return `[${expression.step}]`

  const args = expression.arguments.map(formatMathExpression)
  if (expression.callee === 'member' && args.length === 2) return `${args[0]} ∈ ${args[1]}`
  if (expression.callee === 'not_member' && args.length === 2) return `${args[0]} ∉ ${args[1]}`
  if (expression.callee === 'complement' && args.length >= 1) return `${args[0]}̅`
  const symbol = binarySymbols[expression.callee]
  if (symbol && args.length === 2) return `${args[0]} ${symbol} ${args[1]}`
  return `${expression.callee}(${args.join(', ')})`
}

export function astForDisplay(program: ProgramNode) {
  return {
    kind: program.kind,
    declarations: program.declarations.map(({ kind, names }) => ({ kind, names })),
    hypotheses: program.hypotheses.map(({ expression }) => formatExpression(expression)),
    goal: formatExpression(program.goal.expression),
    proof: program.steps.map((step) => ({
      step: step.id,
      justification: step.justification,
      rule: formatExpression(step.rule),
      concludes: step.conclusions.map(formatExpression),
      dependencies: step.dependencies,
    })),
  }
}
