import type { ExpressionNode } from '../expressions'

const escapeLatex = (value: string) => value.replace(/([\\{}_$%&#])/g, '\\$1')

/** Converts a TORA expression into KaTeX-compatible LaTeX. */
export function formatLatexExpression(expression: ExpressionNode): string {
  if (expression.kind === 'Identifier') return escapeLatex(expression.name)
  if (expression.kind === 'Reference') return `\\text{step ${expression.step}}`

  const args = expression.arguments.map(formatLatexExpression)
  if (expression.callee === 'member' && args.length === 2) return `${args[0]} \\in ${args[1]}`
  if (expression.callee === 'not_member' && args.length === 2) return `${args[0]} \\notin ${args[1]}`
  if (expression.callee === 'complement' && args.length >= 1) return `\\overline{${args[0]}}`

  const symbols: Record<string, string> = {
    intersect: '\\cap',
    union: '\\cup',
    difference: '\\setminus',
    subset: '\\subseteq',
    equal: '=',
  }
  if (symbols[expression.callee] && args.length === 2) return `${args[0]} ${symbols[expression.callee]} ${args[1]}`
  return `\\operatorname{${escapeLatex(expression.callee)}}\\left(${args.join(', \\;')}\\right)`
}
