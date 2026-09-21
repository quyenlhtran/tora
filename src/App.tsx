import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent as ReactChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  formatExpression,
  examples,
  intersectionExample,
  parseTora,
  type ProgramNode,
} from './language'

type SidebarTab = 'examples' | 'guide'
type ExampleName = keyof typeof examples
type Divider = 'sidebar' | 'editor' | 'structure'

const grammar = `program     ::= declaration+ goal proof EOF
declaration ::= ("sets" | "elements") ":" names NEWLINE
goal        ::= "goal" ":" expression NEWLINE
proof       ::= "proof" ":" NEWLINE step*
step        ::= "[" number "]" expression "->" expressions NEWLINE
expression  ::= name
              | name "(" expressions? ")"
              | "[" number "]"`

function LineNumbers({ source }: { source: string }) {
  return (
    <div className="line-numbers" aria-hidden="true">
      {source.split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}
    </div>
  )
}

function ParsedStructure({ ast }: { ast: ProgramNode }) {
  return (
    <div className="parsed-structure">
      <div className="parsed-kind"><span>Root</span><code>{ast.kind}</code></div>
      <div>
        <span>Declarations</span>
        <div>
          {ast.declarations.map((declaration) => (
            <code key={`${declaration.kind}-${declaration.names.join('-')}`}>
              {declaration.kind}({declaration.names.join(', ')})
            </code>
          ))}
        </div>
      </div>
      <div><span>Goal</span><code>{formatExpression(ast.goal.expression)}</code></div>
      <div>
        <span>Steps</span>
        <div>
          {ast.steps.map((step) => (
            <div className="parsed-step" key={step.id}>
              <code>[{step.id}] {step.conclusions.map(formatExpression).join(', ')}</code>
              <small>
                <b>justification</b> {formatExpression(step.rule)}
                <b>dependencies</b> {step.dependencies.length ? step.dependencies.map((id) => `[${id}]`).join(', ') : 'none'}
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [source, setSource] = useState(intersectionExample)
  const [savedSource, setSavedSource] = useState(intersectionExample)
  const [compiledSource, setCompiledSource] = useState<string | null>(null)
  const [selectedExample, setSelectedExample] = useState<ExampleName | null>('Intersection elimination')
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('examples')
  const [sidebarWidth, setSidebarWidth] = useState(245)
  const [editorWidth, setEditorWidth] = useState<number | null>(null)
  const [activeDivider, setActiveDivider] = useState<Divider | null>(null)
  const [structureHeight, setStructureHeight] = useState(230)
  const [editorOpen, setEditorOpen] = useState(true)
  const [diagramOpen, setDiagramOpen] = useState(true)
  const [structureOpen, setStructureOpen] = useState(true)
  const [fileName, setFileName] = useState('intersection-left.txt')
  const editorRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const workspaceRef = useRef<HTMLElement>(null)
  const outputPaneRef = useRef<HTMLDivElement>(null)
  const result = useMemo(() => compiledSource === null ? null : parseTora(compiledSource), [compiledSource])
  const sourceChanged = compiledSource !== null && source !== compiledSource
  const hasUnsavedChanges = source !== savedSource
  const outputOpen = diagramOpen || structureOpen
  const workspaceStyle = {
    '--sidebar-width': `${sidebarWidth}px`,
    '--editor-width': editorWidth === null ? '.95fr' : `${editorWidth}px`,
    '--structure-height': `${structureHeight}px`,
  } as CSSProperties

  const defaultEditorWidth = () => {
    const width = workspaceRef.current?.getBoundingClientRect().width ?? 1200
    return Math.max(360, Math.round((width - sidebarWidth - 14) * .48))
  }

  const resize = (divider: Divider, clientX: number, clientY: number) => {
    if (divider === 'structure') {
      const bounds = outputPaneRef.current?.getBoundingClientRect()
      if (!bounds) return
      const maximum = Math.max(150, bounds.height - 160)
      setStructureHeight(Math.max(150, Math.min(maximum, bounds.bottom - clientY)))
      return
    }

    const bounds = workspaceRef.current?.getBoundingClientRect()
    if (!bounds) return

    if (divider === 'sidebar') {
      const currentEditorWidth = editorWidth ?? defaultEditorWidth()
      const maximum = Math.max(170, Math.min(420, bounds.width - currentEditorWidth - 334))
      setSidebarWidth(Math.max(170, Math.min(maximum, clientX - bounds.left)))
      return
    }

    const maximum = Math.max(360, bounds.width - sidebarWidth - 334)
    const requestedWidth = clientX - bounds.left - sidebarWidth - 10
    setEditorWidth(Math.max(360, Math.min(maximum, requestedWidth)))
  }

  const beginResize = (divider: Divider, event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setActiveDivider(divider)
    document.body.classList.add(divider === 'structure' ? 'resizing-rows' : 'resizing-panels')
  }

  const continueResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activeDivider) resize(activeDivider, event.clientX, event.clientY)
  }

  const endResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setActiveDivider(null)
    document.body.classList.remove('resizing-panels')
    document.body.classList.remove('resizing-rows')
  }

  const resizeWithKeyboard = (divider: Divider, event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (divider === 'structure') {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      event.preventDefault()
      const change = event.key === 'ArrowUp' ? 16 : -16
      const paneHeight = outputPaneRef.current?.getBoundingClientRect().height ?? 600
      setStructureHeight((height) => Math.max(150, Math.min(paneHeight - 160, height + change)))
      return
    }

    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const change = event.key === 'ArrowLeft' ? -16 : 16
    if (divider === 'sidebar') {
      setSidebarWidth((width) => Math.max(170, Math.min(420, width + change)))
    } else {
      setEditorWidth((width) => Math.max(360, (width ?? defaultEditorWidth()) + change))
    }
  }

  const loadExample = (name: ExampleName) => {
    setSelectedExample(name)
    setSource(examples[name])
    setSavedSource(examples[name])
    setCompiledSource(null)
    setFileName(name === 'Intersection elimination' ? 'intersection-left.txt' : 'union-introduction.txt')
  }

  const reset = () => {
    setSource(savedSource)
    setCompiledSource(null)
  }

  const openTextFile = async (event: ReactChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setSource(text)
    setSavedSource(text)
    setCompiledSource(null)
    setSelectedExample(null)
    setFileName(file.name || 'uploaded.txt')
    event.target.value = ''
  }

  const saveSource = () => {
    const baseName = fileName.trim() || 'tora-proof.txt'
    const safeName = baseName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/, '') || 'tora-proof'
    const downloadName = safeName.toLowerCase().endsWith('.txt') ? safeName : `${safeName}.txt`
    const file = new Blob([source], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = downloadName
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    setSavedSource(source)
  }

  const compile = () => {
    const nextResult = parseTora(source)
    setCompiledSource(source)
    if (nextResult.ok) return

    const lines = source.split('\n')
    const offset = lines.slice(0, nextResult.diagnostic.line - 1).reduce((sum, line) => sum + line.length + 1, 0)
      + nextResult.diagnostic.column - 1
    requestAnimationFrame(() => {
      editorRef.current?.focus()
      editorRef.current?.setSelectionRange(offset, offset + nextResult.diagnostic.length)
    })
  }

  return (
    <div
      className="app"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault()
          saveSource()
        }
      }}
    >
      <header className="topbar">
        <div className="project-title">
          <strong>TORA</strong>
          {!editorOpen && <button className="reopen-view" onClick={() => setEditorOpen(true)}>+ Editor</button>}
          {!diagramOpen && <button className="reopen-view" onClick={() => setDiagramOpen(true)}>+ Diagram</button>}
          {!structureOpen && <button className="reopen-view" onClick={() => setStructureOpen(true)}>+ Parsed Structure</button>}
        </div>
        <div className="top-actions">
          <button className="help-button" title="Open the TORA guide" onClick={() => setSidebarTab('guide')}>?</button>
          <button onClick={reset}>reset</button>
          <button className="compile-button" onClick={compile}>compile</button>
        </div>
      </header>

      <main
        className={`workspace ${!editorOpen ? 'editor-closed' : ''} ${!outputOpen ? 'output-closed' : ''}`}
        ref={workspaceRef}
        style={workspaceStyle}
      >
        <aside className="left-pane">
          <nav className="side-rail" aria-label="Sidebar">
            <button className={sidebarTab === 'guide' ? 'active' : ''} onClick={() => setSidebarTab('guide')}>guide</button>
            <button className={sidebarTab === 'examples' ? 'active' : ''} onClick={() => setSidebarTab('examples')}>examples</button>
          </nav>
          {sidebarTab === 'examples' ? (
            <div className="example-list">
              <h2>Examples</h2>
              {(Object.keys(examples) as ExampleName[]).map((name) => (
                <button key={name} className={selectedExample === name ? 'selected' : ''} onClick={() => loadExample(name)}>
                  <span>{name}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="sidebar-guide">
              <header>
                <div className="sidebar-page-title">
                  <h2>TORA guide</h2>
                  <button aria-label="Close guide" title="Close guide" onClick={() => setSidebarTab('examples')}>×</button>
                </div>
                <p>Declare objects, state a goal, then write numbered proof steps.</p>
              </header>
              <section>
                <h3>Program shape</h3>
                <pre>{`sets: A, B
elements: x

goal: subset(intersect(A, B), A)

proof:
  [1] assume -> member(x, intersect(A, B))`}</pre>
              </section>
              <section>
                <h3>Expressions</h3>
                <code>intersect(A, B)</code>
                <code>union(A, B)</code>
                <code>subset(A, B)</code>
                <code>member(x, A)</code>
              </section>
              <section>
                <h3>Syntax rules</h3>
                <ul>
                  <li>Keep the colon after each section name.</li>
                  <li>Put every declaration and step on its own line.</li>
                  <li>Write steps as <code>[1] rule(inputs) -&gt; result</code>.</li>
                  <li>Only refer to an earlier numbered step.</li>
                  <li>The rule is the justification; references such as <code>[1]</code> are its dependencies.</li>
                  <li>Use <code>//</code> for comments.</li>
                  <li>Do not use semicolons or braces.</li>
                </ul>
              </section>
              <section>
                <h3>Typical errors</h3>
                <p><code>sets A, B</code><span> needs a colon.</span></p>
                <p><code>subset(A, B</code><span> needs a closing parenthesis.</span></p>
                <p><code>[1] assume member(x, A)</code><span> needs <b>-&gt;</b>.</span></p>
              </section>
              <details>
                <summary>Formal grammar</summary>
                <pre>{grammar}</pre>
              </details>
            </div>
          )}
        </aside>

        {(editorOpen || outputOpen) && <div
          className={`panel-divider ${activeDivider === 'sidebar' ? 'active' : ''}`}
          role="separator"
          aria-label="Resize examples and guide panel"
          aria-orientation="vertical"
          tabIndex={0}
          onPointerDown={(event) => beginResize('sidebar', event)}
          onPointerMove={continueResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          onKeyDown={(event) => resizeWithKeyboard('sidebar', event)}
          onDoubleClick={() => setSidebarWidth(245)}
        />}

        {editorOpen && <section className="center-pane">
          <nav className="pane-tabs" aria-label="Editor views">
            <span className="tab-label">
              <span>Editor{hasUnsavedChanges && <span className="unsaved-marker" aria-label="Unsaved changes"> •</span>}</span>
              <button className="tab-close" aria-label="Close proof editor" title="Close proof editor" onClick={() => setEditorOpen(false)}>×</button>
            </span>
          </nav>
          <div className="file-toolbar">
            <button className="file-picker" onClick={() => fileInputRef.current?.click()} title="Open a text file">
              <span>{fileName}</span><span aria-hidden="true">⌄</span>
            </button>
            <input ref={fileInputRef} type="file" accept=".txt,text/plain" onChange={openTextFile} hidden />
            <button className="save-file" onClick={saveSource}>save .txt</button>
          </div>
          <div className="center-content">
            <div className="source-editor">
              <LineNumbers source={source} />
              <textarea
                ref={editorRef}
                value={source}
                onChange={(event) => setSource(event.target.value)}
                onScroll={(event) => {
                  const gutter = event.currentTarget.previousElementSibling as HTMLElement | null
                  if (gutter) gutter.scrollTop = event.currentTarget.scrollTop
                }}
                spellCheck={false}
                aria-label="TORA source editor"
              />
            </div>
          </div>
          <div className={`statusbar ${result?.ok ? 'success' : result ? 'error' : ''}`} role="status">
            <p>{result?.ok
              ? 'Proof parsed successfully.'
              : result
                ? `Line ${result.diagnostic.line}, column ${result.diagnostic.column}: ${result.diagnostic.message}`
                : 'Ready. Edit the program and press compile.'}</p>
            {sourceChanged && <small>Source changed; compile again.</small>}
          </div>
        </section>}

        {editorOpen && outputOpen && <div
          className={`panel-divider ${activeDivider === 'editor' ? 'active' : ''}`}
          role="separator"
          aria-label="Resize editor and diagram panels"
          aria-orientation="vertical"
          tabIndex={0}
          onPointerDown={(event) => beginResize('editor', event)}
          onPointerMove={continueResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          onKeyDown={(event) => resizeWithKeyboard('editor', event)}
          onDoubleClick={() => setEditorWidth(null)}
        />}

        {outputOpen && <div className={`output-stack ${diagramOpen && structureOpen ? 'split' : ''}`} ref={outputPaneRef}>
          {diagramOpen && <section className="diagram-pane">
            <nav className="pane-tabs" aria-label="Diagram view">
              <span className="tab-label">
                <span>Diagram</span>
                <button className="tab-close" aria-label="Close diagram" title="Close diagram" onClick={() => setDiagramOpen(false)}>×</button>
              </span>
            </nav>
            <div className="output-content" aria-label="Diagram workspace" />
          </section>}
          {diagramOpen && structureOpen && <div
              className={`panel-divider horizontal ${activeDivider === 'structure' ? 'active' : ''}`}
              role="separator"
              aria-label="Resize diagram and parsed structure windows"
              aria-orientation="horizontal"
              tabIndex={0}
              onPointerDown={(event) => beginResize('structure', event)}
              onPointerMove={continueResize}
              onPointerUp={endResize}
              onPointerCancel={endResize}
              onKeyDown={(event) => resizeWithKeyboard('structure', event)}
              onDoubleClick={() => setStructureHeight(230)}
          />}
          {structureOpen && <section className="structure-panel" aria-label="Parsed structure">
            <nav className="pane-tabs">
              <span className="tab-label">
                <span>Parsed Structure</span>
                <button className="tab-close" aria-label="Close parsed structure" title="Close parsed structure" onClick={() => setStructureOpen(false)}>×</button>
              </span>
            </nav>
            <div className="structure-content">
              {result?.ok && !sourceChanged
                ? <ParsedStructure ast={result.ast} />
                : <p>{sourceChanged ? 'Compile again to update the parsed structure.' : 'Compile a valid program to inspect its structure.'}</p>}
            </div>
          </section>}
        </div>}

      </main>
    </div>
  )
}
