import type { Diagnostic } from '../../language'

export interface DiagnosticExcerpt {
  line: string
  caret: string
}

/** Build a compact, human-readable source excerpt for a parser diagnostic. */
export function diagnosticExcerpt(source: string, diagnostic: Diagnostic): DiagnosticExcerpt {
  const line = source.split(/\r?\n/)[Math.max(0, diagnostic.line - 1)] ?? ''
  const start = Math.max(0, Math.min(line.length, diagnostic.column - 1))
  const available = Math.max(1, line.length - start)
  const length = Math.max(1, Math.min(diagnostic.length, available))

  return {
    line,
    caret: `${' '.repeat(start)}${'^'.repeat(length)}`,
  }
}

export function DiagnosticPanel({ source, diagnostic, onLocate }: {
  source: string
  diagnostic: Diagnostic
  onLocate?: () => void
}) {
  const excerpt = diagnosticExcerpt(source, diagnostic)

  return <section className="diagnostic-panel" role="alert" aria-labelledby="diagnostic-title">
    <div className="diagnostic-heading">
      <div>
        <strong id="diagnostic-title">{diagnostic.kind}</strong>
        <code>{diagnostic.code}</code>
      </div>
      <button type="button" onClick={onLocate}>Line {diagnostic.line}, column {diagnostic.column}</button>
    </div>
    <p>{diagnostic.message}</p>
    <pre aria-label={`Source near line ${diagnostic.line}`}><span>{excerpt.line || ' '}</span>{'\n'}<mark>{excerpt.caret}</mark></pre>
    {diagnostic.hint && <p className="diagnostic-hint"><strong>Try:</strong> {diagnostic.hint}</p>}
  </section>
}
