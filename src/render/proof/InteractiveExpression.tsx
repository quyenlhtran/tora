import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { KeyboardEvent, MouseEvent } from 'react'
import { formatLatexExpression, type ExpressionNode } from '../../language'

const operationSymbol: Record<string, string> = {
  member: '∈', subset: '⊆', intersect: '∩', union: '∪', difference: '∖', equal: '=',
}

const latexOperator: Record<string, string> = {
  member: '\\in', not_member: '\\notin', subset: '\\subseteq', intersect: '\\cap', union: '\\cup', difference: '\\setminus', equal: '=',
}

const expressionIdentity = (expression: ExpressionNode): string => {
  if (expression.kind === 'Identifier') return expression.name
  if (expression.kind === 'Reference') return `step-${expression.step}`
  return `${expression.callee}(${expression.arguments.map(expressionIdentity).join(',')})`
}

export function LatexFragment({ latex }: { latex: string }) {
  return <span className="latex-fragment" dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { throwOnError: false, displayMode: false }) }} />
}

export function InteractiveExpression({ expression, hoveredObject, onHoverObject, objectRoles = {}, tone = 'current', onActivateObject }: {
  expression: ExpressionNode
  hoveredObject: string | null
  onHoverObject: (object: string | null) => void
  objectRoles?: Record<string, string>
  tone?: 'carried' | 'current'
  onActivateObject?: (object: string) => void
}) {
  const identity = expressionIdentity(expression)
  const active = hoveredObject === identity || (expression.kind === 'Identifier' && hoveredObject === expression.name)
  const semanticRole = expression.kind === 'Identifier'
    ? objectRoles[expression.name] ?? (/^[a-z]/.test(expression.name) ? 'semantic-element' : `semantic-set-${Math.abs(expression.name.charCodeAt(0) - 65) % 3}`)
    : ''
  const common = {
    className: `math-object math-${expression.kind.toLowerCase()} tone-${tone} ${semanticRole} ${active ? 'object-active' : ''}`,
    onMouseEnter: (event: MouseEvent) => { event.stopPropagation(); onHoverObject(identity) },
    onMouseLeave: (event: MouseEvent) => { event.stopPropagation(); onHoverObject(null) },
    onFocus: () => onHoverObject(identity),
    onBlur: () => onHoverObject(null),
    onClick: (event: MouseEvent) => { event.stopPropagation(); onActivateObject?.(identity) },
    onKeyDown: (event: KeyboardEvent) => {
      if ((event.key === 'Enter' || event.key === ' ') && onActivateObject) {
        event.preventDefault()
        event.stopPropagation()
        onActivateObject(identity)
      }
    },
  }
  if (expression.kind === 'Identifier') return <span {...common} tabIndex={0} data-object={identity} aria-label={expression.name}><LatexFragment latex={formatLatexExpression(expression)} /></span>
  if (expression.kind === 'Reference') return <span {...common} aria-label={`step ${expression.step}`}><LatexFragment latex={formatLatexExpression(expression)} /></span>
  if (expression.arguments.length === 2 && operationSymbol[expression.callee]) {
    return <span {...common} tabIndex={0} data-object={identity}>
      <InteractiveExpression expression={expression.arguments[0]} hoveredObject={hoveredObject} onHoverObject={onHoverObject} objectRoles={objectRoles} tone={tone} onActivateObject={onActivateObject} />
      <span className={`math-operator operator-${expression.callee}`}><LatexFragment latex={latexOperator[expression.callee] ?? operationSymbol[expression.callee]} /></span>
      <InteractiveExpression expression={expression.arguments[1]} hoveredObject={hoveredObject} onHoverObject={onHoverObject} objectRoles={objectRoles} tone={tone} onActivateObject={onActivateObject} />
    </span>
  }
  return <span {...common} tabIndex={0} data-object={identity}><LatexFragment latex={formatLatexExpression(expression)} /></span>
}
