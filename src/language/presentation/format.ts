import type { ExpressionNode } from '../expressions'
import type { ProgramNode } from '../proof'

export function formatExpression(expression: ExpressionNode): string {
  if (expression.kind === 'Identifier') return expression.name
  if (expression.kind === 'Reference') return `[${expression.step}]`
  return `${expression.callee}(${expression.arguments.map(formatExpression).join(', ')})`
}

export function astForDisplay(program: ProgramNode) {
  return {
    kind: program.kind,
    declarations: program.declarations.map(({ kind, names }) => ({ kind, names })),
    goal: formatExpression(program.goal.expression),
    proof: program.steps.map((step) => ({
      step: step.id,
      rule: formatExpression(step.rule),
      concludes: step.conclusions.map(formatExpression),
      dependencies: step.dependencies,
    })),
  }
}
