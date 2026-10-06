import { describe, expect, it } from 'vitest'
import { examples, parseTora } from '../src/language'

describe('bundled examples', () => {
  for (const [name, source] of Object.entries(examples)) {
    it(`parses ${name}`, () => {
      expect(parseTora(source)).toMatchObject({ ok: true })
    })
  }
})
