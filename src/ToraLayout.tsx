import { useEffect, useState } from 'react'
import Workbench from './App'
import { examples, type ExampleName } from './language'
import './workbench.css'

type Mode = 'home' | 'editor' | 'examples' | 'guide' | 'grammar' | 'syntax'

const modeFromHash = (): Mode => {
  const value = window.location.hash.slice(1).split('?')[0]
  if (value === 'guide/grammar') return 'grammar'
  if (value === 'guide/syntax') return 'syntax'
  return value === 'editor' || value === 'examples' || value === 'guide' ? value : 'home'
}

const navItems: { mode: 'editor' | 'examples' | 'guide'; label: string }[] = [
  { mode: 'editor', label: 'Editor' },
  { mode: 'examples', label: 'Examples' },
  { mode: 'guide', label: 'Guide' },
]

const modeHref: Record<Mode, string> = {
  home: '#',
  editor: '#editor',
  examples: '#examples',
  guide: '#guide',
  grammar: '#guide/grammar',
  syntax: '#guide/syntax',
}

const exampleMeta: Record<ExampleName, { category: string; symbol: string }> = {
  'Intersection subset': { category: 'Sets', symbol: '∩' },
  'Union definition': { category: 'Sets', symbol: '∪' },
  'Set difference': { category: 'Sets', symbol: '∖' },
  'Double containment': { category: 'Relations', symbol: '⊆' },
  'Set equality': { category: 'Relations', symbol: '=' },
  Distributivity: { category: 'Laws', symbol: '∩' },
  "De Morgan's law": { category: 'Laws', symbol: '¬' },
  'Subset chain': { category: 'Relations', symbol: '⊆' },
  Membership: { category: 'Elements', symbol: '∈' },
  Complement: { category: 'Sets', symbol: 'A̅' },
}

const exampleFromHash = (): ExampleName | null => {
  const query = window.location.hash.split('?')[1]
  const slug = new URLSearchParams(query).get('example')
  if (!slug) return null
  return (Object.keys(examples) as ExampleName[]).find((name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === slug) ?? null
}

const grammar = `program      ::= declaration+ hypotheses? goal proof EOF
declaration  ::= ("sets" | "elements") ":" names NEWLINE
hypotheses   ::= "hypotheses" ":" NEWLINE expression+
goal         ::= "goal" ":" expression NEWLINE
proof        ::= "proof" ":" NEWLINE step*
step         ::= "[" number "]" expression ("->" | "=>") expressions`

function Mark() {
  return <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 5v22M8 16h19" /></svg>
}

function Arrow() {
  return <span aria-hidden="true">→</span>
}

function SiteNavigation({ mode, onNavigate }: { mode: Mode; onNavigate: (mode: Mode) => void }) {
  const isActive = (itemMode: Mode) => itemMode === 'guide'
    ? mode === 'guide' || mode === 'grammar' || mode === 'syntax'
    : mode === itemMode
  return (
    <header className="site-header">
      <div className="site-nav-wrap">
        <a className={`site-name ${mode === 'home' ? 'active' : ''}`} href={modeHref.home} onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onNavigate('home') }}><Mark /><span>TORA</span></a>
        <nav aria-label="Main navigation">
          {navItems.map((item) => (
            <a key={item.mode} href={modeHref[item.mode]} className={isActive(item.mode) ? 'active' : ''} aria-current={isActive(item.mode) ? 'page' : undefined} onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onNavigate(item.mode) }}>{item.label}</a>
          ))}
        </nav>
      </div>
    </header>
  )
}

function ProofPreview() {
  const [selectedStep, setSelectedStep] = useState(1)
  const steps = [
    { id: 1, label: 'Assumption', expression: 'x ∈ A ∩ B' },
    { id: 2, label: 'Intersection elimination', expression: 'x ∈ A' },
    { id: 3, label: 'Definition of subset', expression: 'A ∩ B ⊆ A' },
  ]
  const activeStep = steps[selectedStep - 1]
  const moveStep = (offset: number) => setSelectedStep((current) => ((current - 1 + offset + steps.length) % steps.length) + 1)

  return (
    <figure className="proof-illustration">
      <svg className={`illustration-state-${selectedStep}`} viewBox="0 0 620 500" role="img" aria-labelledby="home-diagram-title home-diagram-description">
        <title id="home-diagram-title">An element in the intersection of sets A and B</title>
        <desc id="home-diagram-description">Interactive diagram for step {selectedStep}: {activeStep.expression}.</desc>
        <circle className="illustration-set set-a" cx="245" cy="205" r="132" onClick={() => setSelectedStep(2)} />
        <circle className="illustration-set set-b" cx="375" cy="205" r="132" />
        <path className="illustration-intersection" d="M310 90a132 132 0 0 0 0 230a132 132 0 0 0 0-230Z" onClick={() => setSelectedStep(1)} />
        <text className="illustration-set-label label-a" x="174" y="104">A</text>
        <text className="illustration-set-label label-b" x="306" y="104">B</text>
        <g className="illustration-element">
          <circle cx="310" cy="205" r="10" />
          <text x="327" y="191">x</text>
        </g>
        <path className="illustration-guide" d="M310 347v25" />
        <text className="illustration-step" x="310" y="411" textAnchor="middle">STEP {selectedStep} · {activeStep.label.toUpperCase()}</text>
        <text className="illustration-expression" x="310" y="452" textAnchor="middle">{activeStep.expression}</text>
      </svg>
      <nav className="illustration-controls" aria-label="Preview proof steps">
        <button className="illustration-arrow" type="button" onClick={() => moveStep(-1)} aria-label="Previous proof step">←</button>
        <div className="illustration-dots">
          {steps.map((step) => <button key={step.id} type="button" className={selectedStep === step.id ? 'active' : ''} aria-label={`Show step ${step.id}: ${step.label}`} aria-pressed={selectedStep === step.id} onClick={() => setSelectedStep(step.id)}>{step.id}</button>)}
        </div>
        <button className="illustration-arrow" type="button" onClick={() => moveStep(1)} aria-label="Next proof step">→</button>
      </nav>
    </figure>
  )
}

function HomePage({ onNavigate, openBlank }: { onNavigate: (mode: Mode) => void; openBlank: () => void }) {
  return (
    <main className="site-page home-page">
      <section className="home-intro">
        <h2>Write proofs.<br /><em>See their structure.</em></h2>
        <p className="home-summary">A language and workbench for structured set-theory proofs.</p>
        <div className="page-actions">
          <button className="primary-link" onClick={openBlank}>Open Editor</button>
          <button onClick={() => onNavigate('examples')}>Examples</button>
          <button onClick={() => onNavigate('guide')}>Guide</button>
        </div>
      </section>
      <ProofPreview />
    </main>
  )
}

function ExampleVisual({ index, symbol }: { index: number; symbol: string }) {
  const offset = 8 + (index % 3) * 8
  return (
    <svg className="example-visual" viewBox="0 0 240 130" aria-hidden="true">
      <circle cx={92 - offset / 2} cy="62" r="42" /><circle cx={140 + offset / 2} cy="62" r="42" />
      {index % 2 === 0 && <path d="M116 25a42 42 0 0 0 0 74a42 42 0 0 0 0-74Z" />}
      <text x="120" y="119" textAnchor="middle">{symbol}</text>
    </svg>
  )
}

function ExamplesPage({ openExample }: { openExample: (name: ExampleName) => void }) {
  return (
    <main className="site-page standard-page">
      <header className="page-heading"><h1>Examples</h1></header>
      <div className="example-gallery">
        {(Object.keys(examples) as ExampleName[]).map((name, index) => (
          <button className="example-item" key={name} onClick={() => openExample(name)}>
            <ExampleVisual index={index} symbol={exampleMeta[name].symbol} /><span className="example-meta">{exampleMeta[name].category}</span><strong>{name}</strong>
          </button>
        ))}
      </div>
    </main>
  )
}

function GuideNavigation({ mode, onNavigate }: { mode: Mode; onNavigate: (mode: Mode) => void }) {
  return (
    <aside className="guide-toc" aria-label="Guide navigation">
      <strong>Guide</strong>
      <a href={modeHref.guide} className={mode === 'guide' ? 'active' : ''} onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onNavigate('guide') }}>Overview</a>
      <a href={modeHref.grammar} className={mode === 'grammar' ? 'active' : ''} onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onNavigate('grammar') }}>Grammar</a>
      <a href={modeHref.syntax} className={mode === 'syntax' ? 'active' : ''} onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onNavigate('syntax') }}>Syntax</a>
    </aside>
  )
}

function GuidePage({ mode, onNavigate, openBlank }: { mode: Mode; onNavigate: (mode: Mode) => void; openBlank: () => void }) {
  return (
    <main className="site-page guide-page">
      <GuideNavigation mode={mode} onNavigate={onNavigate} />
      <article className="guide-document">
        <header className="page-heading"><h1>Guide</h1><p>Write a program, compile it, and inspect its structure.</p></header>
        <section><h2>Grammar</h2><p>Program structure and proof steps.</p><button className="text-link" onClick={() => onNavigate('grammar')}>View Grammar <Arrow /></button></section>
        <section><h2>How to use TORA</h2><ol className="workflow-list"><li>Define sets and elements.</li><li>Write a goal.</li><li>Add proof steps.</li><li>Compile.</li><li>Inspect the proof and diagram.</li></ol><button className="text-link" onClick={openBlank}>Open Editor <Arrow /></button></section>
        <section><h2>How proofs read</h2><p>Tora renders assumptions as “Assume…”, premises as “We are given…”, definitions and named theorems as “By…”, and other rules as “Applying…”.</p></section>
        <section><h2>Syntax</h2><p>Expressions, proof rules, and references.</p><button className="text-link" onClick={() => onNavigate('syntax')}>View Syntax <Arrow /></button></section>
      </article>
    </main>
  )
}

function GrammarPage({ mode, onNavigate, openExample }: { mode: Mode; onNavigate: (mode: Mode) => void; openExample: (name: ExampleName) => void }) {
  return (
    <main className="site-page guide-page">
      <GuideNavigation mode={mode} onNavigate={onNavigate} />
      <article className="guide-document">
        <header className="page-heading"><h1>Grammar</h1><p>A TORA program has declarations, one goal, and a proof.</p></header>
        <section><h2>Program shape</h2><pre>{`sets: A, B, C\n\nhypotheses:\n  subset(A, B)\n  subset(B, C)\n\ngoal: subset(A, C)\n\nproof:\n  [1] given(subset(A, B)) => subset(A, B)\n  [2] given(subset(B, C)) => subset(B, C)\n  [3] transitivity([1], [2]) => subset(A, C)`}</pre></section>
        <section className="definition-list"><div><b>Declarations</b><span>Name the sets and elements used by the proof.</span></div><div><b>Hypotheses</b><span>List the statements given in the problem.</span></div><div><b>Goal</b><span>State the expression the proof establishes.</span></div><div><b>Proof</b><span>List numbered steps below the <code>proof:</code> line.</span></div><div><b>References</b><span>Use <code>[1]</code> to refer to an earlier step.</span></div></section>
        <section><h2>Formal grammar</h2><pre>{grammar}</pre><button className="text-link" onClick={() => openExample('Intersection subset')}>Open in Editor <Arrow /></button></section>
      </article>
    </main>
  )
}

function SyntaxPage({ mode, onNavigate, openExample }: { mode: Mode; onNavigate: (mode: Mode) => void; openExample: (name: ExampleName) => void }) {
  const entries = [
    ['Sets', 'sets: A, B, C', 'Declare one or more sets.'],
    ['Elements', 'elements: x, y', 'Declare one or more elements.'],
    ['Hypotheses', 'hypotheses:\n  subset(A, B)', 'List the statements given in the problem, one per line.'],
    ['Goal', 'goal: subset(A, B)', 'State the target expression.'],
    ['Intersection', 'intersect(A, B)', 'Form the intersection of two sets.'],
    ['Union', 'union(A, B)', 'Form the union of two sets.'],
    ['Membership', 'member(x, A)', 'Express membership in a set.'],
    ['Subset', 'subset(A, B)', 'Express a subset relation.'],
    ['Definition of union', 'def_union([1])', 'Use membership in either component set to establish membership in its union.'],
    ['Definition of subset', 'def_subset(x, [1], [2])', 'Use an arbitrary-element membership argument to establish a subset relation.'],
    ['Proof step', '[2] rule([1]) => result', 'Give an ID, rule, and conclusion. The older -> arrow is also accepted.'],
    ['Reference', '[1]', 'Refer only to an earlier proof step.'],
  ]
  return (
    <main className="site-page guide-page">
      <GuideNavigation mode={mode} onNavigate={onNavigate} />
      <article className="guide-document syntax-document">
        <header className="page-heading"><h1>Syntax</h1><p>Language reference for TORA proof files.</p></header>
        <div className="syntax-reference">{entries.map(([title, code, description]) => <section key={title}><h2>{title}</h2><pre>{code}</pre><p>{description}</p></section>)}</div>
        <button className="text-link" onClick={() => openExample('Subset chain')}>View example <Arrow /></button>
      </article>
    </main>
  )
}

export default function ToraLayout() {
  const [mode, setMode] = useState<Mode>(modeFromHash)
  const [editorSession, setEditorSession] = useState<{ id: number; example: ExampleName | null }>({ id: 0, example: exampleFromHash() })
  const navigate = (nextMode: Mode) => {
    const paths: Record<Mode, string> = { home: '', editor: 'editor', examples: 'examples', guide: 'guide', grammar: 'guide/grammar', syntax: 'guide/syntax' }
    window.location.hash = paths[nextMode]
    setMode(nextMode)
  }
  const openProof = (example: ExampleName | null) => {
    setEditorSession((current) => ({ id: current.id + 1, example }))
    const slug = example?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    window.location.hash = slug ? `editor?example=${slug}` : 'editor'
    setMode('editor')
  }
  useEffect(() => {
    const syncMode = () => setMode(modeFromHash())
    window.addEventListener('hashchange', syncMode)
    return () => window.removeEventListener('hashchange', syncMode)
  }, [])
  return (
    <div className={`app mode-${mode}`}>
      <SiteNavigation mode={mode} onNavigate={navigate} />
      {mode === 'home' && <HomePage onNavigate={navigate} openBlank={() => openProof(null)} />}
      {mode === 'examples' && <ExamplesPage openExample={openProof} />}
      {mode === 'guide' && <GuidePage mode={mode} onNavigate={navigate} openBlank={() => openProof(null)} />}
      {mode === 'grammar' && <GrammarPage mode={mode} onNavigate={navigate} openExample={openProof} />}
      {mode === 'syntax' && <SyntaxPage mode={mode} onNavigate={navigate} openExample={openProof} />}
      <div className="editor-page-shell" hidden={mode !== 'editor'}>
        <Workbench key={editorSession.id} initialExample={editorSession.example} />
      </div>
    </div>
  )
}
