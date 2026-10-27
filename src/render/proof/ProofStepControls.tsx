export function adjacentProofStepId(stepIds: number[], currentStepId: number | null, direction: -1 | 1): number | null {
  if (stepIds.length === 0) return null
  const currentIndex = stepIds.indexOf(currentStepId ?? stepIds[0])
  const nextIndex = (currentIndex < 0 ? 0 : currentIndex) + direction
  return nextIndex >= 0 && nextIndex < stepIds.length ? stepIds[nextIndex] : null
}

function StepArrow({ direction }: { direction: 'left' | 'right' }) {
  return <svg className="step-arrow" viewBox="0 0 24 20" aria-hidden="true" focusable="false">
    {direction === 'left'
      ? <path d="M10 4 4 10l6 6M5 10h15" />
      : <path d="m14 4 6 6-6 6M19 10H4" />}
  </svg>
}

export function ProofStepControls({ stepIds, selectedStepId, onSelectStep, location }: {
  stepIds: number[]
  selectedStepId: number | null
  onSelectStep: (id: number) => void
  location: 'proof' | 'diagram'
}) {
  if (stepIds.length === 0) return null

  const selectedIndex = Math.max(0, stepIds.indexOf(selectedStepId ?? stepIds[0]))
  const previousStepId = adjacentProofStepId(stepIds, selectedStepId, -1)
  const nextStepId = adjacentProofStepId(stepIds, selectedStepId, 1)

  return <nav className={`proof-step-controls controls-${location}`} aria-label={`${location === 'proof' ? 'Interactive proof' : 'Diagram'} step navigation`}>
    <button type="button" disabled={previousStepId === null} onClick={() => previousStepId !== null && onSelectStep(previousStepId)} aria-label="Previous proof step"><StepArrow direction="left" /><span>Previous</span></button>
    <span className="proof-step-position" aria-live="polite">{selectedIndex + 1} of {stepIds.length}</span>
    <button type="button" disabled={nextStepId === null} onClick={() => nextStepId !== null && onSelectStep(nextStepId)} aria-label="Next proof step"><span>Next</span><StepArrow direction="right" /></button>
  </nav>
}
