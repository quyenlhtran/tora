import { formatExpression, type ProgramNode } from '../../language'

export function ParsedStructure({ ast }: { ast: ProgramNode }) {
  return <div className="parsed-structure">
    <div className="parsed-kind"><span>Root</span><code>{ast.kind}</code></div>
    <div>
      <span>Declarations</span>
      <div>{ast.declarations.map((declaration) => <code key={`${declaration.kind}-${declaration.names.join('-')}`}>
        {declaration.kind}({declaration.names.join(', ')})
      </code>)}</div>
    </div>
    <div>
      <span>Hypotheses</span>
      <div>{ast.hypotheses.length
        ? ast.hypotheses.map((hypothesis, index) => <code key={index}>{formatExpression(hypothesis.expression)}</code>)
        : <code>None</code>}
      </div>
    </div>
    <div><span>Goal</span><code>{formatExpression(ast.goal.expression)}</code></div>
    <div>
      <span>Steps</span>
      <div>{ast.steps.map((step) => <div className="parsed-step" key={step.id}>
        <strong>Step {step.id}</strong>
        <code>Conclusion: {step.conclusions.map(formatExpression).join(' ∧ ')}</code>
        <small>
          <b>Justification</b> {step.justification}
          <b>Dependencies</b> {step.dependencies.length ? `[${step.dependencies.join(', ')}]` : '[]'}
        </small>
      </div>)}</div>
    </div>
  </div>
}
