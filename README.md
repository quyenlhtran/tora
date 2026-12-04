# TORA

TORA is a browser-based language workbench for writing structured elementary set-theory proofs.

It was developed for CSC 498 (Senior Project) at DePauw University.

## Current support

- Set and element declarations, including multiple declaration lines
- Optional multi-line hypotheses, kept separate from the proof goal
- Goals containing identifiers, calls, and arbitrarily nested expressions
- Numbered proof steps with a rule/justification and one or more conclusions
- Explicit references to earlier steps, represented as structured dependencies
- Blank lines and `//` line comments
- Syntax checking with line-and-column error messages
- Parsed-proof and syntax-tree views
- Step-aware set diagrams with Previous/Next proof navigation
- Opening and saving plain-text proof files
- Example programs for intersection and union proofs

TORA currently checks program syntax and structure. It does not verify mathematical correctness.

The diagram uses Venn-style shapes for up to four sets when the elements fit. For larger proofs or crowded regions, it draws a scrollable graph connecting elements to sets and set expressions. Solid lines show membership, dashed lines show nonmembership, and unspecified memberships have no connection. The graph follows the selected proof step.

## Language syntax

A program contains one or more object declarations, an optional hypotheses section, exactly one goal, and a proof section. Each declaration, hypothesis, goal, and proof step must be on its own line. The proof section may be empty.

```tora
// A proof that A intersect B is a subset of A
sets: A, B
elements: x

goal: subset(intersect(A, B), A)

proof:
  [1] assume -> member(x, intersect(A, B))
  [2] intersect_elim([1]) -> member(x, A), member(x, B)
  [3] def_subset(x, [1], [2]) -> subset(intersect(A, B), A)
```

### Declarations

Use `sets:` and `elements:` to declare comma-separated names. At least one declaration is required. Declaration types may appear in either order and may be repeated.

```tora
sets: A, B, Result
elements: x, element_2
```

Names are case-sensitive identifiers. An identifier starts with an ASCII letter or underscore and may then contain ASCII letters, digits, or underscores:

```text
[A-Za-z_][A-Za-z0-9_]*
```

### Expressions

The same expression syntax is used for goals, rules, arguments, and conclusions:

```text
identifier                 bare name
identifier()               call with no arguments
identifier(expr, ...)      call with one or more arguments
[number]                   proof-step reference
```

Calls can be nested to any depth, for example:

```tora
subset(intersect(A, B), union(C, D))
```

Names such as `member`, `subset`, `intersect`, and `union` are conventions used by the examples, not reserved operations. The parser accepts any valid identifier as a call or rule name and does not currently check declarations, argument types, or argument counts.

Declare any valid element identifiers with `elements:`, for example `elements: x, y, z, item_2`. Write membership as `y ∈ A` or `y \in A`, equivalent to `member(y, A)`. Write nonmembership as `z ∉ A` or `z \notin A`, equivalent to `not_member(z, A)`. The right side can be a set expression such as `union(A, B)`.

### Goals and proofs

Use an optional `hypotheses:` section when the problem gives one or more statements. Put each hypothesis on its own line. A `given(...)` step introduces a given statement into the numbered proof so later steps can reference it:

```tora
sets: A, B, C

hypotheses:
  subset(A, B)
  subset(B, C)

goal: subset(A, C)

proof:
  [1] given(subset(A, B)) => subset(A, B)
  [2] given(subset(B, C)) => subset(B, C)
  [3] transitivity([1], [2]) => subset(A, C)
```

A goal is one expression:

```tora
goal: subset(A, union(A, B))
```

A proof step has a numeric ID, a rule expression, `=>` (or the legacy `->` spelling), and one or more comma-separated conclusion expressions:

```tora
[1] assume -> member(x, A)
[2] def_union([1]) -> member(x, union(A, B))
[3] split([2]) -> member(x, A), member(x, B)
```

Use `def_subset(element, assumption, result)` when the definition of subset turns an arbitrary-element membership argument into a subset conclusion. Use `def_union(member_step)` when the definition of union turns membership in either component set into membership in the union; the conclusion identifies the component sets and their order.

Step IDs must be unique. A reference such as `[1]` inside a rule must refer to a step written earlier in the file; forward and self-references are rejected. References nested anywhere inside the rule are collected as that step's dependencies. Step IDs do not have to be consecutive or ascending.

### Whitespace and comments

- Spaces, tabs, and indentation are optional.
- Newlines separate declarations, the goal, `proof:`, and proof steps.
- Blank lines are allowed between sections and steps.
- `//` starts a comment that continues to the end of the line.
- The final line does not need a trailing newline.
- Semicolons and braces are not supported.

### Formal grammar

```ebnf
program      ::= newline* declaration (newline* declaration)*
                 newline* hypotheses? newline* goal newline* proof newline* EOF
declaration  ::= ("sets" | "elements") ":" names line-end
hypotheses   ::= "hypotheses" ":" line-end
                 (newline* expression line-end)+
goal         ::= "goal" ":" expression line-end
proof        ::= "proof" ":" line-end (newline* step line-end)*
step         ::= "[" number "]" expression ("->" | "=>") expressions
expressions  ::= expression ("," expression)*
expression   ::= primary (("∈" | "∉" | "\in" | "\notin") primary)?
primary      ::= identifier
               | identifier "(" (expressions)? ")"
               | "[" number "]"
names        ::= identifier ("," identifier)*
identifier   ::= (ASCII-letter | "_") (ASCII-letter | digit | "_")*
number       ::= digit+
line-end     ::= newline | EOF
newline      ::= "\\n"
```

Comments and horizontal whitespace are removed by the lexer before this grammar is parsed. Keywords are lowercase and case-sensitive.

## Run locally

```bash
npm install
npm start
```

Open [http://localhost:5000](http://localhost:5000).

For development, `npm run dev` uses the same address.

## Production preview

```bash
npm run build
npm run preview
```

The production preview is available at [http://localhost:5000](http://localhost:5000).

## Acknowledgments

OpenAI Codex has helped with coding on this project.
