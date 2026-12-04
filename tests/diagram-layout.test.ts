import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { deriveDiagramStepFocus, layoutSetCircles, layoutSubsetCircles, placeElement, ProofDiagram, proofSubsetEdges } from '../src/render/diagram'
import { adjacentProofStepId } from '../src/render/proof/ProofStepControls'
import { examples, parseTora } from '../src/language'

function renderDiagram(source: string, activeStepId: number | null) {
  const parsed = parseTora(source)
  if (!parsed.ok) throw new Error(parsed.diagnostic.message)
  return renderToStaticMarkup(createElement(ProofDiagram, {
    ast: parsed.ast,
    activeStepId,
    selectedStepId: activeStepId,
    hoveredObject: null,
    onHoverObject: () => {},
    onActivateObject: () => {},
    onSelectStep: () => {},
  }))
}

describe('set diagram layout', () => {
  it('renders every declared set and element in a large membership graph', () => {
    const sets = Array.from({ length: 12 }, (_, index) => `S${index + 1}`)
    const elements = Array.from({ length: 15 }, (_, index) => `item_${index + 1}`)
    const source = `sets: ${sets.join(', ')}
elements: ${elements.join(', ')}
hypotheses:
  item_15 ∈ S12
  item_15 ∉ S1
goal: item_15 ∈ union(S11, S12)
proof:
  [1] given(item_15 ∈ S12) => item_15 ∈ S12
  [2] def_union([1]) => item_15 ∈ union(S11, S12)`
    const first = renderDiagram(source, 1)
    const second = renderDiagram(source, 2)

    expect(first.match(/data-membership-node="element"/g)).toHaveLength(15)
    expect(first.match(/data-membership-node="set"/g)).toHaveLength(12)
    expect(first.match(/data-membership=/g)).toHaveLength(2)
    expect(first).toContain('aria-label="item_15 ∈ S12"')
    expect(first).toContain('aria-label="item_15 ∉ S1"')
    expect(second.match(/data-membership-node="set"/g)).toHaveLength(13)
    expect(second.match(/data-membership="member"/g)).toHaveLength(2)
  })

  it('keeps every element visible when the Venn region is too crowded for markers', () => {
    const elements = Array.from({ length: 24 }, (_, index) => `item_${index + 1}`)
    const facts = elements.map((name) => `${name} ∈ intersect(intersect(A, B), intersect(C, D))`)
    const diagram = renderDiagram(`sets: A, B, C, D
elements: ${elements.join(', ')}
hypotheses:
${facts.join('\n')}
goal: item_1 ∈ A
proof:`, null)
    expect(diagram.match(/data-membership-node="element"/g)).toHaveLength(24)
    expect(diagram.match(/data-membership="member"/g)).toHaveLength(24)
  })

  it('can place a named element in each of the 16 regions of a four-set diagram', () => {
    const names = ['A', 'B', 'C', 'D']
    const { circles, width, height } = layoutSetCircles(names)
    for (let region = 0; region < 16; region++) {
      const memberships = names.map((name, index) => region & (1 << index)
        ? `item_2 ∈ ${name}`
        : `item_2 ∉ ${name}`)
      const result = parseTora(`sets: A, B, C, D\nelements: item_2\nhypotheses:\n${memberships.join('\n')}\ngoal: item_2 ∈ A\nproof:`)
      if (!result.ok) throw new Error(result.diagnostic.message)
      const point = placeElement(result.ast, null, 'item_2', circles, new Set(), width, height)
      circles.forEach(({ cx, cy, r, ellipse }, index) => {
        if (!ellipse) throw new Error('Expected a four-set ellipse')
        const angle = ellipse.angle * Math.PI / 180
        const dx = point.x - cx
        const dy = point.y - cy
        const u = (dx * Math.cos(angle) + dy * Math.sin(angle)) / r
        const v = (dy * Math.cos(angle) - dx * Math.sin(angle)) / ellipse.ry
        expect(u * u + v * v < 1).toBe(Boolean(region & (1 << index)))
      })
    }
  })

  it('separates element markers that have the same membership', () => {
    const result = parseTora('sets: A\nelements: x, y, z\nhypotheses:\nx ∈ A\ny ∈ A\nz ∈ A\ngoal: x ∈ A\nproof:')
    if (!result.ok) throw new Error(result.diagnostic.message)
    const { circles, width, height } = layoutSetCircles(['A'])
    const points: { x: number; y: number }[] = []
    for (const name of ['x', 'y', 'z']) {
      const point = placeElement(result.ast, null, name, circles, new Set(), width, height, points)
      expect(Math.hypot(point.x - circles[0].cx, point.y - circles[0].cy)).toBeLessThan(circles[0].r)
      for (const other of points) {
        expect(Math.hypot(point.x - other.x, point.y - other.y)).toBeGreaterThan(20)
      }
      points.push(point)
    }
  })

  it('renders all four sets in the bundled union example', () => {
    const diagram = renderDiagram(examples['Four-set union'], 4)

    expect(diagram.match(/data-set="[A-D]"/g)).toEqual(
      ['A', 'B', 'C', 'D'].map((name) => `data-set="${name}"`),
    )
  })

  it.each([
    [['A'], 1],
    [['A', 'B'], 2],
    [['A', 'B', 'C'], 3],
    [['A1', 'A2', 'A3', 'A4', 'A5', 'An'], 6],
  ])('renders one circle for each declared set: %j', (sets, expectedCount) => {
    const layout = layoutSetCircles(sets)

    expect(layout.circles).toHaveLength(expectedCount)
    expect(layout.circles.map((circle) => circle.name)).toEqual(sets)
    expect(layout.circles.every((circle) => circle.r > 0)).toBe(true)
  })

  it('uses a three-way overlapping layout for three sets', () => {
    const { circles } = layoutSetCircles(['A', 'B', 'C'])

    expect(new Set(circles.map((circle) => `${circle.cx},${circle.cy}`))).toHaveLength(3)
    expect(circles[2].cy).toBeGreaterThan(circles[0].cy)
  })

  it('renders a subset as literal geometric containment', () => {
    const circles = layoutSubsetCircles(['A', 'B', 'C'], [['A', 'B'], ['B', 'C']])
    const a = circles.find((circle) => circle.name === 'A')!
    const b = circles.find((circle) => circle.name === 'B')!
    const c = circles.find((circle) => circle.name === 'C')!

    expect(a.r).toBeLessThan(b.r)
    expect(b.r).toBeLessThan(c.r)
    expect(Math.hypot(a.cx - b.cx, a.cy - b.cy) + a.r).toBeLessThan(b.r)
    expect(Math.hypot(b.cx - c.cx, b.cy - c.cy) + b.r).toBeLessThan(c.r)
  })

  it('uses identical geometry for mutually contained sets', () => {
    const circles = layoutSubsetCircles(['A', 'B'], [['A', 'B'], ['B', 'A']])
    const a = circles.find((circle) => circle.name === 'A')!
    const b = circles.find((circle) => circle.name === 'B')!

    expect(a).toMatchObject({ cx: b.cx, cy: b.cy, r: b.r })
  })

  it('builds one proof-wide subset scene for every selected step', () => {
    const parsed = parseTora(examples['Subset chain'])
    if (!parsed.ok) throw new Error(parsed.diagnostic.message)
    const edges = proofSubsetEdges(parsed.ast)

    expect(edges).toEqual(expect.arrayContaining([['A', 'B'], ['B', 'C'], ['A', 'C']]))
    const initialLayout = layoutSubsetCircles(['A', 'B', 'C'], edges)
    for (const step of parsed.ast.steps) {
      expect(layoutSubsetCircles(['A', 'B', 'C'], proofSubsetEdges(parsed.ast))).toEqual(initialLayout)
      expect(deriveDiagramStepFocus(parsed.ast, step.id).sets.length).toBeGreaterThan(0)
    }
  })
})

describe('proof diagram interaction', () => {
  const source = `sets: A, B, C
elements: x

goal: subset(intersect(A, B), C)

proof:
  [4] assume -> member(x, intersect(A, B))
  [9] intersect_elim([4]) -> member(x, A)
  [15] def_subset(x, [4], [9]) -> subset(intersect(A, B), C)`
  const parsed = parseTora(source)
  if (!parsed.ok) throw new Error(parsed.diagnostic.message)

  it('derives sets, elements, and regions from each selected step', () => {
    expect(deriveDiagramStepFocus(parsed.ast, 4)).toEqual({
      sets: ['A', 'B'],
      elements: ['x'],
      operations: ['intersect(A,B)'],
    })
    expect(deriveDiagramStepFocus(parsed.ast, 9)).toEqual({
      sets: ['A'],
      elements: ['x'],
      operations: [],
    })
    expect(deriveDiagramStepFocus(parsed.ast, 15)).toEqual({
      sets: ['A', 'B', 'C'],
      elements: ['x'],
      operations: ['intersect(A,B)'],
    })
  })

  it('places an element inside every membership region established by the step', () => {
    const layout = layoutSetCircles(['A', 'B', 'C'])
    const point = placeElement(parsed.ast, 4, 'x', layout.circles, new Set(), layout.width, layout.height)
    const a = layout.circles.find((circle) => circle.name === 'A')!
    const b = layout.circles.find((circle) => circle.name === 'B')!

    expect(Math.hypot(point.x - a.cx, point.y - a.cy)).toBeLessThan(a.r)
    expect(Math.hypot(point.x - b.cx, point.y - b.cy)).toBeLessThan(b.r)
  })

  it('keeps an element in A but outside B after difference elimination', () => {
    const difference = parseTora(examples['Set difference'])
    if (!difference.ok) throw new Error(difference.diagnostic.message)
    const layout = layoutSetCircles(['A', 'B'])
    const point = placeElement(difference.ast, 2, 'x', layout.circles, new Set(), layout.width, layout.height)
    const a = layout.circles[0]
    const b = layout.circles[1]

    expect(Math.hypot(point.x - a.cx, point.y - a.cy)).toBeLessThan(a.r)
    expect(Math.hypot(point.x - b.cx, point.y - b.cy)).toBeGreaterThan(b.r)
  })

  it('moves through actual proof order even when IDs are nonconsecutive', () => {
    const ids = parsed.ast.steps.map((step) => step.id)
    expect(adjacentProofStepId(ids, 4, 1)).toBe(9)
    expect(adjacentProofStepId(ids, 9, -1)).toBe(4)
    expect(adjacentProofStepId(ids, 15, 1)).toBeNull()
    expect(adjacentProofStepId(ids, 4, -1)).toBeNull()
  })

  it('derives a visible semantic focus for every step in every bundled proof', () => {
    for (const bundledSource of Object.values(examples)) {
      const result = parseTora(bundledSource)
      if (!result.ok) throw new Error(result.diagnostic.message)
      for (const step of result.ast.steps) {
        const focus = deriveDiagramStepFocus(result.ast, step.id)
        expect(focus.sets.length + focus.elements.length + focus.operations.length).toBeGreaterThan(0)
      }
    }
  })
})
