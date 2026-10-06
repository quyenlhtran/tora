import { describe, expect, it } from 'vitest'
import { parseTora } from '../src/language/grammar/parser'
const validCases = import.meta.glob('./compiler-cases/valid/*.txt', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

const invalidCases = import.meta.glob('./compiler-cases/invalid/*.txt', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

describe('compiler .txt files', () => {
  it.each(Object.entries(validCases))('accepts valid compiler file %s', (_path, source) => {
    expect(parseTora(source).ok).toBe(true)
  })

  it.each(Object.entries(invalidCases))('rejects invalid compiler file %s', (_path, source) => {
    expect(parseTora(source).ok).toBe(false)
  })
})
