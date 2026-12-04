import { ToraSyntaxError } from './syntax-error'
import type { Token, TokenKind } from './token'

const punctuation: Record<string, TokenKind> = {
  ',': 'comma',
  ':': 'colon',
  '(': 'lparen',
  ')': 'rparen',
  '[': 'lbracket',
  ']': 'rbracket',
}

/** Convert line-oriented TORA source into positioned tokens. */
export function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let index = 0
  let line = 1
  let column = 1

  const advance = () => {
    const char = source[index++]
    if (char === '\n') {
      line += 1
      column = 1
    } else {
      column += 1
    }
    return char
  }

  while (index < source.length) {
    const char = source[index]

    if (/[ \t\r]/.test(char)) {
      advance()
      continue
    }
    if (char === '/' && source[index + 1] === '/') {
      while (index < source.length && source[index] !== '\n') advance()
      continue
    }

    const start = index
    const startLine = line
    const startColumn = column

    if (char === '\n') {
      advance()
      tokens.push({ kind: 'newline', lexeme: '\n', start, end: index, line: startLine, column: startColumn })
      continue
    }
    if ((char === '-' || char === '=') && source[index + 1] === '>') {
      advance()
      advance()
      tokens.push({ kind: 'arrow', lexeme: source.slice(start, index), start, end: index, line: startLine, column: startColumn })
      continue
    }
    if (char === '∈' || char === '∉' || char === '\\') {
      const operator = char === '\\' ? /^\\(?:notin|in)(?![A-Za-z0-9_])/.exec(source.slice(index))?.[0] : char
      if (operator) {
        for (const _ of operator) advance()
        tokens.push({ kind: 'membership', lexeme: operator, start, end: index, line: startLine, column: startColumn })
        continue
      }
    }
    if (punctuation[char]) {
      advance()
      tokens.push({ kind: punctuation[char], lexeme: char, start, end: index, line: startLine, column: startColumn })
      continue
    }
    if (/[A-Za-z_]/.test(char)) {
      while (index < source.length && /[A-Za-z0-9_]/.test(source[index])) advance()
      tokens.push({ kind: 'identifier', lexeme: source.slice(start, index), start, end: index, line: startLine, column: startColumn })
      continue
    }
    if (/\d/.test(char)) {
      while (index < source.length && /\d/.test(source[index])) advance()
      tokens.push({ kind: 'number', lexeme: source.slice(start, index), start, end: index, line: startLine, column: startColumn })
      continue
    }

    throw new ToraSyntaxError({
      kind: 'Lexical error',
      code: 'E001',
      message: `Unexpected character "${char}".`,
      hint: 'Remove the character or replace it with a valid name, number, punctuation mark, `->`, or `=>`.',
      line,
      column,
      length: 1,
    })
  }

  tokens.push({ kind: 'eof', lexeme: '', start: index, end: index, line, column })
  return tokens
}
