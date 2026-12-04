import type { Diagnostic } from '../diagnostics'
import type { CallNode, ExpressionNode } from '../expressions'
import type { DeclarationNode } from '../objects'
import type { GoalNode, HypothesisNode, ProgramNode, ProofStepNode } from '../proof'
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
    if (declarations.length === 0) this.fail(this.peek(), 'Expected a `sets:` or `elements:` declaration.', 'Add a declaration before the goal, for example `sets: A, B`.')

    const hypotheses = this.checkKeyword('hypotheses') ? this.hypotheses() : []
    const goal = this.goal()
    this.skipNewlines()
    this.keyword('proof', 'Expected `proof:` after the goal.', 'Add a `proof:` section after the goal.')
    this.consume('colon', 'Expected `:` after `proof`.', 'Write the section header as `proof:`.')
    this.consumeLineEnd('Expected a new line after `proof:`.', 'Start the first proof step on the next line.')
    this.skipNewlines()

    const steps: ProofStepNode[] = []
    while (!this.check('eof')) {
      steps.push(this.proofStep())
      this.consumeLineEnd('Expected a new line after the proof step.', 'Put each numbered proof step on its own line.')
      this.skipNewlines()
    }

    this.validateStepReferences(steps)
    const end = steps.at(-1)?.span ?? this.previous()
    return { kind: 'Program', declarations, hypotheses, goal, steps, span: this.span(start, end) }
  }

  private declaration(): DeclarationNode {
    const start = this.advance()
    const kind = start.lexeme === 'sets' ? 'SetDeclaration' : 'ElementDeclaration'
    this.consume('colon', `Expected \`:\` after \`${start.lexeme}\`.`, `Write the declaration as \`${start.lexeme}: name\`.`)
    const names = [this.consume('identifier', `Expected a name after \`${start.lexeme}:\`.`, 'Add at least one name to the declaration.').lexeme]
    while (this.match('comma')) names.push(this.consume('identifier', 'Expected a name after `,`.', 'Remove the trailing comma or add another name.').lexeme)
    const end = this.previous()
    this.consumeLineEnd('Expected a new line after the declaration.', 'Put each declaration on its own line.')
    return { kind, names, span: this.span(start, end) }
  }

  private goal(): GoalNode {
    const start = this.keyword('goal', 'Expected a `goal:` declaration.', 'Add one goal after the declarations, for example `goal: subset(A, B)`.')
    this.consume('colon', 'Expected `:` after `goal`.', 'Write the section header as `goal:`.')
    const expression = this.expression()
    const end = this.previous()
    this.consumeLineEnd('Expected a new line after the goal.', 'Put `proof:` on a new line after the goal expression.')
    return { kind: 'Goal', expression, span: this.span(start, end) }
  }

  private hypotheses(): HypothesisNode[] {
    const header = this.keyword('hypotheses', 'Expected a `hypotheses:` section.', 'Write the section header as `hypotheses:`.')
    this.consume('colon', 'Expected `:` after `hypotheses`.', 'Write the section header as `hypotheses:`.')
    this.consumeLineEnd('Expected a new line after `hypotheses:`.', 'Put each hypothesis on its own line.')
    this.skipNewlines()

    const hypotheses: HypothesisNode[] = []
    while (!this.checkKeyword('goal') && !this.check('eof')) {
      const expression = this.expression()
      hypotheses.push({ kind: 'Hypothesis', expression, span: this.span(expression.span, expression.span) })
      this.consumeLineEnd('Expected a new line after the hypothesis.', 'Put each hypothesis on its own line.')
      this.skipNewlines()
    }

    if (hypotheses.length === 0) {
      this.fail(header, 'Expected at least one expression below `hypotheses:`.', 'Add a hypothesis on the next line or remove the empty section.')
    }
    return hypotheses
  }

  private proofStep(): ProofStepNode {
    const start = this.consume('lbracket', 'Expected a proof step such as `[1] assume -> member(x, A)`.', 'Begin every proof step with a number in square brackets.')
    const number = this.consume('number', 'Expected a step number after `[`.', 'Use a whole number, for example `[1]`.')
    this.consume('rbracket', 'Expected `]` after the step number.', 'Close the step number with `]`.')
    const rule = this.expression()
    if (rule.kind === 'Reference') this.failAt(rule.span, 'Expected a justification label before the dependencies.', 'Syntax error', 'E101', 'Use a rule such as `intersect_elim([1])`.')
    this.consume('arrow', 'Expected `->` or `=>` between a rule and its conclusion.', 'Write the step as `[number] rule => conclusion`.')
    const conclusions = [this.expression()]
    while (this.match('comma')) conclusions.push(this.expression())
    const end = this.previous()

    return {
      kind: 'ProofStep',
      id: Number(number.lexeme),
      justification: rule.kind === 'Call' ? rule.callee : rule.name,
      rule,
      conclusions,
      // Only bracketed references written by the user become dependencies.
      dependencies: [...new Set(this.explicitDependenciesIn(rule))],
      span: this.span(start, end),
    }
  }

  private expression(): ExpressionNode {
    const left = this.primaryExpression()
    if (!this.match('membership')) return left

    const operator = this.previous().lexeme
    const right = this.primaryExpression()
    return {
      kind: 'Call',
      callee: operator === '∉' || operator === '\\notin' ? 'not_member' : 'member',
      arguments: [left, right],
      span: { ...left.span, end: right.span.end },
    }
  }

  private primaryExpression(): ExpressionNode {
    if (this.match('lbracket')) {
      const start = this.previous()
      const number = this.consume('number', 'Expected a step number inside the reference.', 'Use a whole number, for example `[1]`.')
      const end = this.consume('rbracket', 'Expected `]` after the step reference.', 'Close the step reference with `]`.')
      return { kind: 'Reference', step: Number(number.lexeme), span: this.span(start, end) }
    }

    const name = this.consume('identifier', 'Expected a name, expression, or step reference.', 'Use a name such as `A`, a call such as `member(x, A)`, or a reference such as `[1]`.')
    if (!this.match('lparen')) return { kind: 'Identifier', name: name.lexeme, span: this.span(name, name) }

    const args: ExpressionNode[] = []
    if (!this.check('rparen')) {
      do args.push(this.expression())
      while (this.match('comma'))
    }
    const end = this.consume('rparen', `Expected \`)\` to close \`${name.lexeme}(...\`).`, 'Add the missing closing parenthesis.')
    const call: CallNode = { kind: 'Call', callee: name.lexeme, arguments: args, span: this.span(name, end) }
    return call
  }

  private validateStepReferences(steps: ProofStepNode[]) {
    const available = new Set<number>()
    for (const step of steps) {
      if (available.has(step.id)) this.failAt(step.span, `Step [${step.id}] is declared more than once.`, 'Duplicate step error', 'E201', 'Give every proof step a unique number.')
      const unavailable = step.dependencies.find((dependency) => !available.has(dependency))
      if (unavailable !== undefined) this.failAt(step.span, `Step [${step.id}] refers to unavailable step [${unavailable}].`, 'Reference error', 'E202', 'A step may only refer to a step that appears earlier in the proof.')
      available.add(step.id)
    }
  }

  private explicitDependenciesIn(expression: ExpressionNode): number[] {
    if (expression.kind === 'Reference') return [expression.step]
    if (expression.kind === 'Call') return expression.arguments.flatMap((argument) => this.explicitDependenciesIn(argument))
    return []
  }

  private skipNewlines() {
    while (this.match('newline')) { /* blank lines are allowed */ }
  }

  private consumeLineEnd(message: string, hint?: string) {
    if (this.match('newline') || this.check('eof')) return
    this.fail(this.peek(), message, hint)
  }

  private keyword(word: string, message: string, hint?: string): Token {
    if (this.checkKeyword(word)) return this.advance()
    return this.fail(this.peek(), message, hint)
  }

  private consume(kind: TokenKind, message: string, hint?: string): Token {
    if (this.check(kind)) return this.advance()
    return this.fail(this.peek(), message, hint)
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

  private fail(token: Token, message: string, hint?: string): never {
    throw new ToraSyntaxError({ kind: 'Syntax error', code: 'E101', message, hint, line: token.line, column: token.column, length: Math.max(1, token.end - token.start) })
  }

  private failAt(span: SourceSpan, message: string, kind: Diagnostic['kind'], code: string, hint?: string): never {
    throw new ToraSyntaxError({ kind, code, message, hint, line: span.line, column: span.column, length: 1 })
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
