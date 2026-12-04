import { useId, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { formatMathExpression, type ExpressionNode, type ProgramNode } from '../../language'
import { InteractiveExpression } from '../proof/InteractiveExpression'
import { ProofStepControls } from '../proof/ProofStepControls'

const regionOperations = new Set(['complement', 'difference', 'intersect', 'union'])
const relationOperations = new Set(['equal', 'member', 'not_member', 'subset'])

export const expressionIdentity = (expression: ExpressionNode): string => {
  if (expression.kind === 'Identifier') return expression.name
  if (expression.kind === 'Reference') return `step-${expression.step}`
  return `${expression.callee}(${expression.arguments.map(expressionIdentity).join(',')})`
}

export interface DiagramStepFocus {
  sets: string[]
  elements: string[]
  operations: string[]
}

function collectFocus(expression: ExpressionNode, declaredSets: Set<string>, declaredElements: Set<string>, focus: DiagramStepFocus) {
  if (expression.kind === 'Identifier') {
    if (declaredSets.has(expression.name) && !focus.sets.includes(expression.name)) focus.sets.push(expression.name)
    if (declaredElements.has(expression.name) && !focus.elements.includes(expression.name)) focus.elements.push(expression.name)
    return
  }
  if (expression.kind === 'Reference') return
  if (regionOperations.has(expression.callee)) {
    const id = expressionIdentity(expression)
    if (!focus.operations.includes(id)) focus.operations.push(id)
  }
  expression.arguments.forEach((argument) => collectFocus(argument, declaredSets, declaredElements, focus))
}

/** Semantic objects emphasized for the currently selected or hovered proof step. */
export function deriveDiagramStepFocus(ast: ProgramNode, activeStepId: number | null): DiagramStepFocus {
  const step = ast.steps.find((candidate) => candidate.id === activeStepId) ?? ast.steps[0]
  if (!step) return { sets: [], elements: [], operations: [] }
  const declaredSets = new Set(ast.declarations.filter((item) => item.kind === 'SetDeclaration').flatMap((item) => item.names))
  const declaredElements = new Set(ast.declarations.filter((item) => item.kind === 'ElementDeclaration').flatMap((item) => item.names))
  const focus: DiagramStepFocus = { sets: [], elements: [], operations: [] }
  collectFocus(step.rule, declaredSets, declaredElements, focus)
  step.conclusions.forEach((expression) => collectFocus(expression, declaredSets, declaredElements, focus))
  return focus
}

interface SetCircle { name: string; cx: number; cy: number; r: number }

export function layoutSetCircles(names: string[]): { circles: SetCircle[]; width: number; height: number } {
  if (names.length === 0) return { circles: [], width: 420, height: 300 }
  if (names.length === 1) return { circles: [{ name: names[0], cx: 210, cy: 135, r: 82 }], width: 420, height: 300 }
  if (names.length === 2) return { circles: names.map((name, index) => ({ name, cx: 160 + index * 100, cy: 135, r: 82 })), width: 420, height: 300 }
  if (names.length === 3) return {
    circles: [{ name: names[0], cx: 160, cy: 112, r: 76 }, { name: names[1], cx: 260, cy: 112, r: 76 }, { name: names[2], cx: 210, cy: 180, r: 76 }],
    width: 420,
    height: 315,
  }
  const r = 58
  const columns = Math.ceil(Math.sqrt(names.length * 1.4))
  const rows = Math.ceil(names.length / columns)
  const width = Math.max(420, 2 * (r + 20) + (columns - 1) * 88)
  const height = Math.max(300, 2 * (r + 24) + (rows - 1) * 88)
  const circles = names.map((name, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const rowWidth = (Math.min(columns, names.length - row * columns) - 1) * 88
    return { name, cx: (width - rowWidth) / 2 + column * 88, cy: r + 24 + row * 88, r }
  })
  return { circles, width, height }
}

function findExpression(ast: ProgramNode, identity: string | null): ExpressionNode | null {
  if (!identity) return null
  let found: ExpressionNode | null = null
  const visit = (expression: ExpressionNode) => {
    if (found) return
    if (expressionIdentity(expression) === identity) found = expression
    if (expression.kind === 'Call') expression.arguments.forEach(visit)
  }
  ast.hypotheses.forEach((item) => visit(item.expression))
  visit(ast.goal.expression)
  ast.steps.forEach((step) => { visit(step.rule); step.conclusions.forEach(visit) })
  return found
}

function primaryExpression(ast: ProgramNode, stepId: number | null) {
  const step = ast.steps.find((candidate) => candidate.id === stepId) ?? ast.steps[0]
  return step?.conclusions.at(-1) ?? ast.goal.expression
}

function directSubset(expression: ExpressionNode): [string, string] | null {
  if (expression.kind !== 'Call' || expression.callee !== 'subset' || expression.arguments.length !== 2) return null
  const [left, right] = expression.arguments
  return left.kind === 'Identifier' && right.kind === 'Identifier' ? [left.name, right.name] : null
}

/** All direct subset facts in a proof. Layout uses these once so navigation never moves the sets. */
export function proofSubsetEdges(ast: ProgramNode) {
  const expressions = [
    ...ast.hypotheses.map((item) => item.expression),
    ast.goal.expression,
    ...ast.steps.flatMap((step) => step.conclusions),
  ]
  return expressions.map(directSubset).filter((edge): edge is [string, string] => Boolean(edge))
}

/**
 * Direct subset relations use nested circles. Mutually contained sets share the
 * same geometry, which represents equality without making the picture flip.
 */
export function layoutSubsetCircles(names: string[], edges: [string, string][]): SetCircle[] {
  if (!edges.length) return []
  const validEdges = edges.filter(([inner, outer]) => names.includes(inner) && names.includes(outer))
  const related = new Set(validEdges.flat())
  const reachable = new Map(names.map((name) => [name, new Set([name])]))
  validEdges.forEach(([inner, outer]) => reachable.get(inner)?.add(outer))
  for (const through of names) for (const inner of names) {
    if (!reachable.get(inner)?.has(through)) continue
    reachable.get(through)?.forEach((outer) => reachable.get(inner)?.add(outer))
  }

  const groupFor = new Map<string, string>()
  names.forEach((name) => {
    const equivalent = names.filter((candidate) => reachable.get(name)?.has(candidate) && reachable.get(candidate)?.has(name))
    groupFor.set(name, equivalent.sort().join('\u0000'))
  })
  const groupNames = [...new Set([...groupFor.values()])]
  const groupOuters = new Map(groupNames.map((group) => [group, new Set<string>()]))
  validEdges.forEach(([inner, outer]) => {
    const innerGroup = groupFor.get(inner)!
    const outerGroup = groupFor.get(outer)!
    if (innerGroup !== outerGroup) groupOuters.get(innerGroup)?.add(outerGroup)
  })
  const depthMemo = new Map<string, number>()
  const groupDepth = (group: string): number => {
    const known = depthMemo.get(group)
    if (known !== undefined) return known
    const outers = [...(groupOuters.get(group) ?? [])]
    const depth = outers.length ? 1 + Math.max(...outers.map(groupDepth)) : 0
    depthMemo.set(group, depth)
    return depth
  }

  const nested = names.filter((name) => related.has(name)).map((name) => {
    const depth = groupDepth(groupFor.get(name)!)
    return {
      name,
      cx: 202 - depth * 8,
      cy: 124 + depth * 7,
      r: Math.max(34, 104 - depth * 29),
    }
  })
  const unrelated = names.filter((name) => !related.has(name)).map((name, index) => ({ name, cx: 348, cy: 76 + index * 82, r: 38 }))
  return [...nested, ...unrelated]
}

function collectProofRegions(ast: ProgramNode) {
  const regions = new Map<string, ExpressionNode>()
  ast.hypotheses.forEach((item) => collectRegions(item.expression, regions))
  collectRegions(ast.goal.expression, regions)
  ast.steps.forEach((step) => {
    collectRegions(step.rule, regions)
    step.conclusions.forEach((conclusion) => collectRegions(conclusion, regions))
  })
  return regions
}

function collectRegions(expression: ExpressionNode, regions = new Map<string, ExpressionNode>()) {
  if (expression.kind !== 'Call') return regions
  if (regionOperations.has(expression.callee)) regions.set(expressionIdentity(expression), expression)
  expression.arguments.forEach((argument) => collectRegions(argument, regions))
  return regions
}

function collectUniverseNames(ast: ProgramNode) {
  const names = new Set<string>()
  const visit = (expression: ExpressionNode) => {
    if (expression.kind !== 'Call') return
    if (expression.callee === 'complement' && expression.arguments[1]?.kind === 'Identifier') names.add(expression.arguments[1].name)
    expression.arguments.forEach(visit)
  }
  ast.hypotheses.forEach((item) => visit(item.expression))
  visit(ast.goal.expression)
  ast.steps.forEach((step) => { visit(step.rule); step.conclusions.forEach(visit) })
  return names
}

function maskContent(expression: ExpressionNode, maskIds: Map<string, string>, circles: Map<string, SetCircle>, width: number, height: number): ReactNode {
  if (expression.kind === 'Identifier') {
    const circle = circles.get(expression.name)
    return circle ? <circle cx={circle.cx} cy={circle.cy} r={circle.r} fill="white" /> : null
  }
  if (expression.kind !== 'Call') return null
  const [left, right] = expression.arguments
  const leftMask = left && maskIds.get(expressionIdentity(left))
  const rightMask = right && maskIds.get(expressionIdentity(right))
  if (expression.callee === 'union' && leftMask && rightMask) return <><rect width={width} height={height} fill="white" mask={`url(#${leftMask})`} /><rect width={width} height={height} fill="white" mask={`url(#${rightMask})`} /></>
  if (expression.callee === 'intersect' && leftMask && rightMask) return <g mask={`url(#${leftMask})`}><rect width={width} height={height} fill="white" mask={`url(#${rightMask})`} /></g>
  if (expression.callee === 'difference' && leftMask && rightMask) return <g mask={`url(#${leftMask})`}><rect width={width} height={height} fill="white" /><rect width={width} height={height} fill="black" mask={`url(#${rightMask})`} /></g>
  if (expression.callee === 'complement' && leftMask) return <><rect x="28" y="18" width={width - 56} height={height - 58} rx="10" fill="white" /><rect width={width} height={height} fill="black" mask={`url(#${leftMask})`} /></>
  return null
}

interface MembershipConstraint { region: ExpressionNode; inside: boolean }

function membershipConstraints(ast: ProgramNode, stepId: number | null, elementName: string): MembershipConstraint[] {
  const foundIndex = ast.steps.findIndex((step) => step.id === stepId)
  const activeIndex = foundIndex < 0 ? 0 : foundIndex
  const expressions = [...ast.hypotheses.map((item) => item.expression), ...ast.steps.slice(0, activeIndex + 1).flatMap((item) => item.conclusions)]
  return expressions.flatMap((item) => {
    if (item.kind !== 'Call' || (item.callee !== 'member' && item.callee !== 'not_member')) return []
    const [element, region] = item.arguments
    if (element?.kind !== 'Identifier' || element.name !== elementName || !region) return []
    return [{ region, inside: item.callee === 'member' }]
  })
}

function pointInRegion(expression: ExpressionNode, x: number, y: number, circles: Map<string, SetCircle>, universeNames: Set<string>, width: number, height: number): boolean {
  if (expression.kind === 'Identifier') {
    if (universeNames.has(expression.name)) return x >= 28 && x <= width - 28 && y >= 18 && y <= height - 40
    const circle = circles.get(expression.name)
    return Boolean(circle && Math.hypot(x - circle.cx, y - circle.cy) <= circle.r - 3)
  }
  if (expression.kind !== 'Call') return false
  const [left, right] = expression.arguments
  if (!left) return false
  if (expression.callee === 'union' && right) return pointInRegion(left, x, y, circles, universeNames, width, height) || pointInRegion(right, x, y, circles, universeNames, width, height)
  if (expression.callee === 'intersect' && right) return pointInRegion(left, x, y, circles, universeNames, width, height) && pointInRegion(right, x, y, circles, universeNames, width, height)
  if (expression.callee === 'difference' && right) return pointInRegion(left, x, y, circles, universeNames, width, height) && !pointInRegion(right, x, y, circles, universeNames, width, height)
  if (expression.callee === 'complement') {
    const insideUniverse = right ? pointInRegion(right, x, y, circles, universeNames, width, height) : x >= 28 && x <= width - 28 && y >= 18 && y <= height - 40
    return insideUniverse && !pointInRegion(left, x, y, circles, universeNames, width, height)
  }
  return false
}

function setNamesIn(expression: ExpressionNode, declaredSets: Set<string>, names = new Set<string>()) {
  if (expression.kind === 'Identifier' && declaredSets.has(expression.name)) names.add(expression.name)
  if (expression.kind === 'Call') expression.arguments.forEach((argument) => setNamesIn(argument, declaredSets, names))
  return names
}

/** Find a stable interior point satisfying every membership fact known by this step. */
export function placeElement(ast: ProgramNode, stepId: number | null, elementName: string, circles: SetCircle[], universeNames: Set<string>, width: number, height: number) {
  const constraints = membershipConstraints(ast, stepId, elementName)
  const circleMap = new Map(circles.map((circle) => [circle.name, circle]))
  if (!constraints.length) {
    const fallback = circles[0]
    return { x: fallback?.cx ?? width / 2, y: fallback?.cy ?? height / 2 }
  }
  const declaredSets = new Set(ast.declarations.filter((item) => item.kind === 'SetDeclaration').flatMap((item) => item.names))
  const relevantNames = new Set<string>()
  constraints.forEach(({ region }) => setNamesIn(region, declaredSets).forEach((name) => relevantNames.add(name)))
  let best = { x: width / 2, y: height / 2, score: Number.NEGATIVE_INFINITY }
  for (let y = 26; y <= height - 48; y += 4) {
    for (let x = 36; x <= width - 36; x += 4) {
      if (!constraints.every(({ region, inside }) => pointInRegion(region, x, y, circleMap, universeNames, width, height) === inside)) continue
      const clearances = [...relevantNames].map((name) => {
        if (universeNames.has(name)) return Math.min(x - 28, width - 28 - x, y - 18, height - 40 - y)
        const circle = circleMap.get(name)
        return circle ? Math.abs(circle.r - Math.hypot(x - circle.cx, y - circle.cy)) : 0
      })
      const clearance = clearances.length ? Math.min(...clearances) : 0
      const centerPenalty = Math.hypot(x - width / 2, y - (height - 22) / 2) * .015
      const score = clearance - centerPenalty
      if (score > best.score) best = { x, y, score }
    }
  }
  return best.score === Number.NEGATIVE_INFINITY ? { x: width / 2, y: height / 2 } : { x: best.x, y: best.y }
}

const formatObjectLabel = (identity: string) => identity.replaceAll('(', ' ').replaceAll(')', '').replaceAll(',', ', ')

function svgInteraction(identity: string, onHoverObject: (object: string | null) => void, onActivateObject: (object: string) => void) {
  return {
    tabIndex: 0,
    role: 'button',
    'aria-label': formatObjectLabel(identity),
    onMouseEnter: (event: MouseEvent<SVGElement>) => { event.stopPropagation(); onHoverObject(identity) },
    onMouseLeave: (event: MouseEvent<SVGElement>) => { event.stopPropagation(); onHoverObject(null) },
    onFocus: () => onHoverObject(identity),
    onBlur: () => onHoverObject(null),
    onClick: (event: MouseEvent<SVGElement>) => { event.stopPropagation(); onActivateObject(identity) },
    onKeyDown: (event: KeyboardEvent<SVGElement>) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onActivateObject(identity) }
    },
  }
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
  const declaredSets = [...new Set(ast.declarations.filter((item) => item.kind === 'SetDeclaration').flatMap((item) => item.names))]
  const declaredElements = [...new Set(ast.declarations.filter((item) => item.kind === 'ElementDeclaration').flatMap((item) => item.names))]
  const universeNames = collectUniverseNames(ast)
  const visualSets = declaredSets.filter((name) => !universeNames.has(name))
  const step = ast.steps.find((candidate) => candidate.id === activeStepId) ?? ast.steps[0]
  const expression = primaryExpression(ast, activeStepId)
  const directRelation = directSubset(expression)
  const baseLayout = layoutSetCircles(visualSets)
  const subsetEdges = proofSubsetEdges(ast)
  const nestedCircles = layoutSubsetCircles(visualSets, subsetEdges)
  const circles = nestedCircles.length ? nestedCircles : baseLayout.circles
  const { width, height } = baseLayout
  const circleByName = new Map(circles.map((circle) => [circle.name, circle]))
  const stepFocus = deriveDiagramStepFocus(ast, activeStepId)
  const hoveredExpression = findExpression(ast, hoveredObject)
  const hoverFocus: DiagramStepFocus = { sets: [], elements: [], operations: [] }
  if (hoveredExpression) collectFocus(hoveredExpression, new Set(declaredSets), new Set(declaredElements), hoverFocus)
  const hasObjectFocus = Boolean(hoveredObject)
  const focusedSets = new Set(hasObjectFocus ? hoverFocus.sets : stepFocus.sets)
  if (!hasObjectFocus && step?.justification === 'transitivity') subsetEdges.flat().forEach((name) => focusedSets.add(name))
  const focusedElements = new Set(hasObjectFocus ? hoverFocus.elements : stepFocus.elements)
  const regions = collectProofRegions(ast)
  const maskItems = new Map<string, ExpressionNode>()
  const registerMask = (item: ExpressionNode) => {
    maskItems.set(expressionIdentity(item), item)
    if (item.kind === 'Call') item.arguments.forEach(registerMask)
  }
  regions.forEach(registerMask)
  const maskIds = new Map([...maskItems.keys(), ...declaredSets].map((identity, index) => [identity, `${idPrefix}-region-${index}`]))
  const primaryRegion = expression.kind === 'Call' && relationOperations.has(expression.callee)
    ? expression.arguments.find((argument) => argument.kind === 'Call' && regionOperations.has(argument.callee))
    : expression.kind === 'Call' && regionOperations.has(expression.callee) ? expression : undefined
  const topLevelRegionIds = new Map<string, number>()
  if (expression.kind === 'Call' && relationOperations.has(expression.callee)) {
    expression.arguments.filter((argument) => argument.kind === 'Call' && regionOperations.has(argument.callee)).forEach((argument, index) => topLevelRegionIds.set(expressionIdentity(argument), index))
  } else if (primaryRegion) {
    topLevelRegionIds.set(expressionIdentity(primaryRegion), 0)
  }
  const relationOperands = expression.kind === 'Call' && (expression.callee === 'subset' || expression.callee === 'equal')
    ? expression.arguments.filter((argument) => argument.kind === 'Identifier' || (argument.kind === 'Call' && regionOperations.has(argument.callee)))
    : []
  const relationOperandRoles = new Map(relationOperands.map((operand, index) => [expressionIdentity(operand), index === 0 ? 'relation-source' : 'relation-target']))
  const regionLayers = new Map(regions)
  relationOperands.forEach((operand) => regionLayers.set(expressionIdentity(operand), operand))
  const stableElementStepId = ast.steps.at(-1)?.id ?? null
  const elementPositions = new Map(declaredElements.map((name) => [name, placeElement(ast, stableElementStepId, name, circles, universeNames, width, height)]))
  const objectRoles = Object.fromEntries([...declaredSets.map((name, index) => [name, `semantic-set-${index % 4}`]), ...declaredElements.map((name) => [name, 'semantic-element'])])
  if (!declaredSets.length) return <div className="diagram-empty"><strong>{formatMathExpression(ast.goal.expression)}</strong><span>Select a proof step to explore its role.</span></div>

  return <div className={`proof-diagram has-step-focus ${hasObjectFocus ? 'has-object-focus' : ''} ${nestedCircles.length ? 'layout-subset' : 'layout-venn'}`}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Diagram for step ${step?.id ?? 1}: ${(step?.conclusions ?? [ast.goal.expression]).map(formatMathExpression).join(' and ')}`}>
      <defs>
        {declaredSets.map((name) => { const circle = circleByName.get(name); return <mask id={maskIds.get(name)} key={name} maskUnits="userSpaceOnUse"><rect width={width} height={height} fill="black" />{universeNames.has(name) ? <rect x="28" y="18" width={width - 56} height={height - 58} rx="10" fill="white" /> : circle && <circle cx={circle.cx} cy={circle.cy} r={circle.r} fill="white" />}</mask> })}
        {[...maskItems.values()].filter((item) => item.kind === 'Call').reverse().map((item) => <mask id={maskIds.get(expressionIdentity(item))} key={expressionIdentity(item)} maskUnits="userSpaceOnUse"><rect width={width} height={height} fill="black" />{maskContent(item, maskIds, circleByName, width, height)}</mask>)}
      </defs>
      {universeNames.size > 0
        ? [...universeNames].map((name) => <g key={name} className={`universe-group interactive-diagram-object ${focusedSets.has(name) ? 'is-step-focused' : ''} ${hoveredObject === name ? 'is-focused' : ''}`} {...svgInteraction(name, onHoverObject, onActivateObject)}><rect className="universe-frame" x="28" y="18" width={width - 56} height={height - 58} rx="10" /><text className="universe-name" x="42" y="43">{name}</text></g>)
        : !nestedCircles.length && <rect className="universe-frame" x="28" y="18" width={width - 56} height={height - 58} rx="10" />}
      {!nestedCircles.length && [...regionLayers.values()].sort((left, right) => {
        const leftRole = relationOperandRoles.get(expressionIdentity(left))
        const rightRole = relationOperandRoles.get(expressionIdentity(right))
        if (leftRole === 'relation-target' && rightRole !== 'relation-target') return -1
        if (rightRole === 'relation-target' && leftRole !== 'relation-target') return 1
        return 0
      }).map((region, index) => {
        const identity = expressionIdentity(region)
        const topLevelIndex = topLevelRegionIds.get(identity)
        const relationRole = relationOperandRoles.get(identity) ?? ''
        const visible = topLevelIndex !== undefined || Boolean(relationRole) || hoveredObject === identity
        return <rect key={identity} className={`semantic-region interactive-diagram-object region-${(topLevelIndex ?? index) % 3} ${relationRole} ${visible ? 'is-step-focused' : ''} ${hoveredObject === identity ? 'is-focused' : ''}`} width={width} height={height} mask={`url(#${maskIds.get(identity)})`} {...svgInteraction(identity, onHoverObject, onActivateObject)} />
      })}
      {circles.map((circle) => { const colorIndex = declaredSets.indexOf(circle.name) % 6; const subsetRole = directRelation?.[0] === circle.name ? 'subset-source-set' : directRelation?.[1] === circle.name ? 'subset-target-set' : ''; const coincident = circles.filter((candidate) => candidate.cx === circle.cx && candidate.cy === circle.cy && candidate.r === circle.r); const coincidentIndex = coincident.findIndex((candidate) => candidate.name === circle.name); const equivalentClass = coincident.length > 1 ? coincidentIndex === 0 ? 'equivalent-primary' : 'equivalent-secondary' : ''; const labelX = coincident.length > 1 ? circle.cx + (coincidentIndex === 0 ? -circle.r * .62 : circle.r * .38) : circle.cx - circle.r * .58; return <g className={`set-group interactive-diagram-object ${subsetRole} ${equivalentClass} ${focusedSets.has(circle.name) ? 'is-step-focused' : ''} ${hoveredObject === circle.name ? 'is-focused' : ''}`} key={circle.name} data-set={circle.name} {...svgInteraction(circle.name, onHoverObject, onActivateObject)}>
        <circle className={`set-context set-fill set-color-${colorIndex}`} cx={circle.cx} cy={circle.cy} r={circle.r} />
        <circle className={`set-outline set-color-${colorIndex}`} cx={circle.cx} cy={circle.cy} r={Math.max(1, circle.r - coincidentIndex * 5)} />
        <text className={`set-name set-color-${colorIndex}`} x={labelX} y={circle.cy - circle.r + 20}>{circle.name}</text>
      </g> })}
      {declaredElements.map((name, index) => { const point = elementPositions.get(name) ?? { x: width / 2, y: height / 2 }; return <g key={name} className={`element interactive-diagram-object ${focusedElements.has(name) ? 'is-step-focused' : ''} ${hoveredObject === name ? 'is-focused' : ''}`} {...svgInteraction(name, onHoverObject, onActivateObject)}><circle cx={point.x} cy={point.y} r="5" /><text x={point.x + 10} y={point.y - 9 - index * 2}>{name}</text></g> })}
    </svg>
    <div className="diagram-reading">
      <span>Step {step?.id}</span>
      <strong className="diagram-math">{(step?.conclusions ?? [ast.goal.expression]).map((conclusion, index) => <span key={index}><InteractiveExpression expression={conclusion} hoveredObject={hoveredObject} onHoverObject={onHoverObject} onActivateObject={onActivateObject} objectRoles={objectRoles} />{index < (step?.conclusions.length ?? 1) - 1 ? ', ' : ''}</span>)}</strong>
    </div>
    <ProofStepControls stepIds={ast.steps.map((candidate) => candidate.id)} selectedStepId={selectedStepId} onSelectStep={onSelectStep} location="diagram" />
  </div>
}
