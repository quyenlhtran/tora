import type { Diagnostic } from '../diagnostics'

export class ToraSyntaxError extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message)
  }
}
