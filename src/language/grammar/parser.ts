import type { Diagnostic } from '../diagnostics'
import type { CallNode, ExpressionNode } from '../expressions'
import type { DeclarationNode } from '../objects'
import type { GoalNode, ProgramNode, ProofStepNode } from '../proof'
import type { SourceSpan } from '../shared/source'
import { tokenize } from './lexer'
import { ToraSyntaxError } from './syntax-error'
import type { Token, TokenKind } from './token'

export type ParseResult =
  | { ok: true; ast: ProgramNode }
  | { ok: false; diagnostic: Diagnostic }

class Parser {
  private current = 0

  constructor(private readonly tokens: Token[]) {}

  parse(): ProgramNode {
    this.skipNewlines()
    const start = this.peek()
    const declarations: DeclarationNode[] = []

    while (this.checkKeyword('sets') || this.checkKeyword('elements')) {
      declarations.push(this.declaration())
      this.skipNewlines()
    }
    if (declarations.length === 0) this.fail(this.peek(), 'Expected a `sets:` or `elements:` declaration.')

    const goal = this.goal()
    this.skipNewlines()
    this.keyword('proof', 'Expected `proof:` after the goal.')
    this.consume('colon', 'Expected `:` after `proof`.')
    this.consumeLineEnd('Expected a new line after `proof:`.')
    this.skipNewlines()

    const steps: ProofStepNode[] = []
    while (!this.check('eof')) {
      steps.push(this.proofStep())
      this.consumeLineEnd('Expected a new line after the proof step.')
      this.skipNewlines()
    }

    this.validateStepReferences(steps)
    const end = steps.at(-1)?.span ?? this.previous()
    return { kind: 'Program', declarations, goal, steps, span: this.span(start, end) }
  }

  private declaration(): DeclarationNode {
    const start = this.advance()
    const kind = start.lexeme === 'sets' ? 'SetDeclaration' : 'ElementDeclaration'
    this.consume('colon', `Expected \`:\` after \`${start.lexeme}\`.`)
    const names = [this.consume('identifier', `Expected a name after \`${start.lexeme}:\`.`).lexeme]
    while (this.match('comma')) names.push(this.consume('identifier', 'Expected a name after `,`.').lexeme)
    const end = this.previous()
    this.consumeLineEnd('Expected a new line after the declaration.')
    return { kind, names, span: this.span(start, end) }
  }

  private goal(): GoalNode {
    const start = this.keyword('goal', 'Expected a `goal:` declaration.')
    this.consume('colon', 'Expected `:` after `goal`.')
    const expression = this.expression()
    const end = this.previous()
    this.consumeLineEnd('Expected a new line after the goal.')
    return { kind: 'Goal', expression, span: this.span(start, end) }
  }

  private proofStep(): ProofStepNode {
    const start = this.consume('lbracket', 'Expected a proof step such as `[1] assume -> member(x, A)`.')
    const number = this.consume('number', 'Expected a step number after `[`.')
    this.consume('rbracket', 'Expected `]` after the step number.')
    const rule = this.expression()
    this.consume('arrow', 'Expected `->` between a rule and its conclusion.')
    const conclusions = [this.expression()]
    while (this.match('comma')) conclusions.push(this.expression())
    const end = this.previous()

    return {
      kind: 'ProofStep',
      id: Number(number.lexeme),
      rule,
      conclusions,
      dependencies: [...new Set(this.referencesIn(rule))],
      span: this.span(start, end),
    }
  }

  private expression(): ExpressionNode {
    if (this.match('lbracket')) {
      const start = this.previous()
      const number = this.consume('number', 'Expected a step number inside the reference.')
      const end = this.consume('rbracket', 'Expected `]` after the step reference.')
      return { kind: 'Reference', step: Number(number.lexeme), span: this.span(start, end) }
    }

    const name = this.consume('identifier', 'Expected a name, expression, or step reference.')
    if (!this.match('lparen')) return { kind: 'Identifier', name: name.lexeme, span: this.span(name, name) }

    const args: ExpressionNode[] = []
    if (!this.check('rparen')) {
      do args.push(this.expression())
      while (this.match('comma'))
    }
    const end = this.consume('rparen', `Expected \`)\` to close \`${name.lexeme}(...\`).`)
    const call: CallNode = { kind: 'Call', callee: name.lexeme, arguments: args, span: this.span(name, end) }
    return call
  }

  private validateStepReferences(steps: ProofStepNode[]) {
    const available = new Set<number>()
    for (const step of steps) {
      if (available.has(step.id)) this.failAt(step.span, `Step [${step.id}] is declared more than once.`)
      const unavailable = step.dependencies.find((dependency) => !available.has(dependency))
      if (unavailable !== undefined) this.failAt(step.span, `Step [${step.id}] refers to unavailable step [${unavailable}].`)
      available.add(step.id)
    }
  }

  private referencesIn(expression: ExpressionNode): number[] {
    if (expression.kind === 'Reference') return [expression.step]
    if (expression.kind === 'Call') return expression.arguments.flatMap((argument) => this.referencesIn(argument))
    return []
  }

  private skipNewlines() {
    while (this.match('newline')) { /* blank lines are allowed */ }
  }

  private consumeLineEnd(message: string) {
    if (this.match('newline') || this.check('eof')) return
    this.fail(this.peek(), message)
  }

  private keyword(word: string, message: string): Token {
    if (this.checkKeyword(word)) return this.advance()
    return this.fail(this.peek(), message)
  }

  private consume(kind: TokenKind, message: string): Token {
    if (this.check(kind)) return this.advance()
    return this.fail(this.peek(), message)
  }

  private match(kind: TokenKind): boolean {
    if (!this.check(kind)) return false
    this.advance()
    return true
  }

  private check(kind: TokenKind) { return this.peek().kind === kind }
  private checkKeyword(word: string) { return this.peek().kind === 'identifier' && this.peek().lexeme === word }
  private advance() { if (!this.check('eof')) this.current += 1; return this.previous() }
  private peek() { return this.tokens[this.current] }
  private previous() { return this.tokens[Math.max(0, this.current - 1)] }
  private span(start: SourceSpan, end: SourceSpan): SourceSpan { return { start: start.start, end: end.end, line: start.line, column: start.column } }

  private fail(token: Token, message: string): never {
    throw new ToraSyntaxError({ message, line: token.line, column: token.column, length: Math.max(1, token.end - token.start) })
  }

  private failAt(span: SourceSpan, message: string): never {
    throw new ToraSyntaxError({ message, line: span.line, column: span.column, length: 1 })
  }
}

export function parseTora(source: string): ParseResult {
  try {
    return { ok: true, ast: new Parser(tokenize(source)).parse() }
  } catch (error) {
    if (error instanceof ToraSyntaxError) return { ok: false, diagnostic: error.diagnostic }
    throw error
  }
}
