import { useId } from 'react'
import { formatLatexExpression, formatMathExpression, type ExpressionNode, type ProgramNode } from '../../language'
import { LatexFragment } from '../proof/InteractiveExpression'
import { ProofStepControls } from '../proof/ProofStepControls'

const joinMath = (expressions: ExpressionNode[]) => expressions.map(formatMathExpression).join(' and ')

const diagramOperations = new Set(['difference', 'intersect', 'union'])

const expressionIdentity = (expression: ExpressionNode): string => {
  if (expression.kind === 'Identifier') return expression.name
  if (expression.kind === 'Reference') return `step-${expression.step}`
  return `${expression.callee}(${expression.arguments.map(expressionIdentity).join(',')})`
}

interface SetOperation {
  operation: string
  left: string
  right: string
  id: string
  usesDeclaredSets: boolean
}

export interface DiagramStepFocus {
  sets: string[]
  elements: string[]
  operations: string[]
}

function collectSetOperations(expression: ExpressionNode, declaredSets: Set<string>, operations: SetOperation[]) {
  if (expression.kind !== 'Call') return
  if (diagramOperations.has(expression.callee) && expression.arguments.length === 2) {
    const [left, right] = expression.arguments
    operations.push({
      operation: expression.callee,
      left: expressionIdentity(left),
      right: expressionIdentity(right),
      id: expressionIdentity(expression),
      usesDeclaredSets: left.kind === 'Identifier' && right.kind === 'Identifier'
        && declaredSets.has(left.name) && declaredSets.has(right.name),
    })
  }
  expression.arguments.forEach((argument) => collectSetOperations(argument, declaredSets, operations))
}

function operationsIn(expressions: ExpressionNode[], declaredSets: Set<string>) {
  const operations: SetOperation[] = []
  expressions.forEach((expression) => collectSetOperations(expression, declaredSets, operations))
  return operations
}

/** Semantic objects that should be emphasized for a selected proof step. */
export function deriveDiagramStepFocus(ast: ProgramNode, activeStepId: number | null): DiagramStepFocus {
  const step = ast.steps.find((candidate) => candidate.id === activeStepId) ?? ast.steps[0]
  if (!step) return { sets: [], elements: [], operations: [] }

  const declaredSets = new Set(ast.declarations.filter((declaration) => declaration.kind === 'SetDeclaration').flatMap((declaration) => declaration.names))
  const declaredElements = new Set(ast.declarations.filter((declaration) => declaration.kind === 'ElementDeclaration').flatMap((declaration) => declaration.names))
  const sets = new Set<string>()
  const elements = new Set<string>()
  const operations = new Set<string>()

  const visit = (expression: ExpressionNode) => {
    if (expression.kind === 'Identifier') {
      if (declaredSets.has(expression.name)) sets.add(expression.name)
      if (declaredElements.has(expression.name)) elements.add(expression.name)
      return
    }
    if (expression.kind === 'Reference') return
    if (diagramOperations.has(expression.callee)) operations.add(expressionIdentity(expression))
    expression.arguments.forEach(visit)
  }

  visit(step.rule)
  step.conclusions.forEach(visit)
  return { sets: [...sets], elements: [...elements], operations: [...operations] }
}

interface SetCircle {
  name: string
  cx: number
  cy: number
  r: number
}

export function layoutSetCircles(names: string[]): { circles: SetCircle[]; width: number; height: number } {
  if (names.length === 0) return { circles: [], width: 380, height: 265 }
  if (names.length === 1) return { circles: [{ name: names[0], cx: 190, cy: 125, r: 78 }], width: 380, height: 265 }
  if (names.length === 2) return {
    circles: names.map((name, index) => ({ name, cx: 145 + index * 90, cy: 125, r: 78 })),
    width: 380,
    height: 265,
  }
  if (names.length === 3) return {
    circles: [
      { name: names[0], cx: 145, cy: 105, r: 72 },
      { name: names[1], cx: 235, cy: 105, r: 72 },
      { name: names[2], cx: 190, cy: 170, r: 72 },
    ],
    width: 380,
    height: 280,
  }

  const r = 56
  const stepX = 82
  const stepY = 82
  const columns = Math.ceil(Math.sqrt(names.length * 1.4))
  const rows = Math.ceil(names.length / columns)
  const width = Math.max(380, 2 * (r + 16) + (columns - 1) * stepX)
  const height = Math.max(265, 2 * (r + 20) + (rows - 1) * stepY)
  const circles = names.map((name, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const itemsInRow = Math.min(columns, names.length - row * columns)
    const rowWidth = (itemsInRow - 1) * stepX
    return { name, cx: (width - rowWidth) / 2 + column * stepX, cy: r + 20 + row * stepY, r }
  })
  return { circles, width, height }
}

interface ProofDiagramProps {
  ast: ProgramNode
  activeStepId: number | null
  selectedStepId: number | null
  hoveredObject: string | null
  onHoverObject: (object: string | null) => void
  onActivateObject: (object: string) => void
  onSelectStep: (id: number) => void
}

export function ProofDiagram({ ast, activeStepId, selectedStepId, hoveredObject, onHoverObject, onActivateObject, onSelectStep }: ProofDiagramProps) {
  const idPrefix = useId().replace(/:/g, '')
  const declaredSets = [...new Set(ast.declarations.filter((declaration) => declaration.kind === 'SetDeclaration').flatMap((declaration) => declaration.names))]
  const declaredSetLookup = new Set(declaredSets)
  const declaredElements = [...new Set(ast.declarations.filter((declaration) => declaration.kind === 'ElementDeclaration').flatMap((declaration) => declaration.names))]
  const step = ast.steps.find((candidate) => candidate.id === activeStepId) ?? ast.steps[0]
  const stepExpressions = step ? [step.rule, ...step.conclusions] : []
  const stepOperations = operationsIn(stepExpressions, declaredSetLookup)
  const goalOperations = operationsIn([ast.goal.expression], declaredSetLookup)
  const foundOperation = stepOperations.find((candidate) => candidate.usesDeclaredSets)
    ?? goalOperations.find((candidate) => candidate.usesDeclaredSets)
    ?? stepOperations[0]
    ?? goalOperations[0]
  const operation: SetOperation | null = foundOperation ?? (declaredSets.length ? {
    operation: declaredSets.length > 1 ? 'relation' : 'single',
    left: declaredSets[0],
    right: declaredSets[1] ?? '',
    id: declaredSets.length > 1 ? `relation(${declaredSets[0]},${declaredSets[1]})` : declaredSets[0],
    usesDeclaredSets: true,
  } : null)
  if (!operation) return <div className="diagram-empty"><strong>{formatMathExpression(ast.goal.expression)}</strong><span>Select a proof step to explore its role.</span></div>

  const { circles, width, height } = layoutSetCircles(declaredSets)
  const stepFocus = deriveDiagramStepFocus(ast, activeStepId)
  const focusedSets = new Set(stepFocus.sets)
  const focusedElements = new Set(stepFocus.elements)
  const focusedOperations = new Set(stepFocus.operations)
  const leftCircle = circles.find((circle) => circle.name === operation.left) ?? circles[0]
  const rightCircle = circles.find((circle) => circle.name === operation.right) ?? circles[1]
  const hasBinaryRegion = Boolean(foundOperation && leftCircle && rightCircle)
  const pointX = operation.operation === 'intersect' && rightCircle ? (leftCircle.cx + rightCircle.cx) / 2 : operation.operation === 'difference' ? leftCircle.cx - leftCircle.r / 4 : leftCircle.cx
  const pointY = operation.operation === 'intersect' && rightCircle ? (leftCircle.cy + rightCircle.cy) / 2 : leftCircle.cy
  const operationId = operation.id
  const focus = declaredElements.includes(hoveredObject ?? '') ? 'element' : hoveredObject === operationId ? 'operation' : hoveredObject?.startsWith('member(') ? 'member' : 'other'
  const differenceMaskId = `${idPrefix}-difference-mask`
  const leftClipId = `${idPrefix}-left-circle`
  const stepIds = ast.steps.map((candidate) => candidate.id)

  const setEvents = (name: string) => ({
    onMouseEnter: () => onHoverObject(name),
    onMouseLeave: () => onHoverObject(null),
    onClick: () => onActivateObject(name),
  })
  const operationEvents = {
    onMouseEnter: () => onHoverObject(operationId),
    onMouseLeave: () => onHoverObject(null),
    onClick: () => onActivateObject(operationId),
  }

  return <div className={`proof-diagram operation-${operation.operation} has-step-focus ${hoveredObject ? 'has-object-focus' : ''} focus-${focus}`}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Diagram for step ${step?.id ?? 1}: ${joinMath(step?.conclusions ?? [ast.goal.expression])}`}>
      <defs>
        {hasBinaryRegion && <>
          <mask id={differenceMaskId}><rect width={width} height={height} fill="black" /><circle cx={leftCircle.cx} cy={leftCircle.cy} r={leftCircle.r} fill="white" /><circle cx={rightCircle.cx} cy={rightCircle.cy} r={rightCircle.r} fill="black" /></mask>
          <clipPath id={leftClipId}><circle cx={leftCircle.cx} cy={leftCircle.cy} r={leftCircle.r} /></clipPath>
        </>}
      </defs>
      {circles.map((circle, index) => <g className={`set-group ${focusedSets.has(circle.name) ? 'is-step-focused' : ''} ${hoveredObject === circle.name ? 'is-focused' : ''}`} key={circle.name} data-set={circle.name}>
        <circle className={`set-context set-fill set-color-${index % 6} ${index === 0 ? 'set-a-fill' : index === 1 ? 'set-b-fill' : ''} interactive-diagram-object`} cx={circle.cx} cy={circle.cy} r={circle.r} {...setEvents(circle.name)} />
      </g>)}
      {hasBinaryRegion && operation.operation === 'difference' && <rect className={`active-region interactive-diagram-object ${focusedOperations.has(operationId) ? 'is-step-focused' : ''}`} width={width} height={height} mask={`url(#${differenceMaskId})`} {...operationEvents} />}
      {hasBinaryRegion && operation.operation === 'intersect' && <circle className={`active-region interactive-diagram-object ${focusedOperations.has(operationId) ? 'is-step-focused' : ''}`} cx={rightCircle.cx} cy={rightCircle.cy} r={rightCircle.r} clipPath={`url(#${leftClipId})`} {...operationEvents} />}
      {hasBinaryRegion && operation.operation === 'union' && <g className={`active-region interactive-diagram-object ${focusedOperations.has(operationId) ? 'is-step-focused' : ''}`} {...operationEvents}><circle cx={leftCircle.cx} cy={leftCircle.cy} r={leftCircle.r} /><circle cx={rightCircle.cx} cy={rightCircle.cy} r={rightCircle.r} /></g>}
      {circles.map((circle, index) => <g className={`set-group ${focusedSets.has(circle.name) ? 'is-step-focused' : ''} ${hoveredObject === circle.name ? 'is-focused' : ''}`} key={`${circle.name}-outline`}>
        <circle className={`set-outline set-color-${index % 6} ${index === 0 ? 'set-a-outline' : index === 1 ? 'set-b-outline' : ''}`} cx={circle.cx} cy={circle.cy} r={circle.r} />
        <text className={`set-name set-color-${index % 6} ${index === 0 ? 'name-a' : index === 1 ? 'name-b' : ''} interactive-diagram-object`} x={circle.cx - circle.r * .58} y={circle.cy - circle.r + 18} {...setEvents(circle.name)}>{circle.name}</text>
      </g>)}
      {declaredElements.map((elementName, index) => <g key={elementName} className={`element interactive-diagram-object ${focusedElements.has(elementName) ? 'is-step-focused' : ''}`} onMouseEnter={() => onHoverObject(elementName)} onMouseLeave={() => onHoverObject(null)} onClick={() => onActivateObject(elementName)}><circle cx={pointX + index * 13} cy={pointY + index * 13} r="5" /><text x={pointX + 10 + index * 13} y={pointY - 9 + index * 13}>{elementName}</text></g>)}
    </svg>
    <div className="diagram-reading"><span>Step {step?.id}</span><strong className="diagram-math">{(step?.conclusions ?? [ast.goal.expression]).map((expression, index) => <span key={index}><LatexFragment latex={formatLatexExpression(expression)} />{index < (step?.conclusions.length ?? 1) - 1 ? ', ' : ''}</span>)}</strong></div>
    <ProofStepControls stepIds={stepIds} selectedStepId={selectedStepId} onSelectStep={onSelectStep} location="diagram" />
  </div>
}
