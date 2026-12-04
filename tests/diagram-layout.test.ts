import { describe, expect, it } from 'vitest'
import { deriveDiagramStepFocus, layoutSetCircles, layoutSubsetCircles, placeElement, proofSubsetEdges } from '../src/render/diagram'
import { adjacentProofStepId } from '../src/render/proof/ProofStepControls'
import { examples, parseTora } from '../src/language'

describe('set diagram layout', () => {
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
