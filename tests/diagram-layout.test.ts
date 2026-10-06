import { describe, expect, it } from 'vitest'
import { layoutSetCircles } from '../src/render/diagram/ProofDiagram'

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
})
