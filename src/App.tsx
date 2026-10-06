import {
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
  type ChangeEvent as ReactChangeEvent,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  exampleFileIds,
  exampleFileNames,
  examples,
  proofFiles,
  type ExampleName,
  parseTora,
} from './language'
import { LineNumbers, NaturalProof, ParsedStructure, ProofDiagram } from './render'

type SidebarTab = 'examples' | 'guide' | 'blank'
type Divider = 'sidebar' | 'editor' | 'structure'
type WorkspacePane = 'editor' | 'proof' | 'diagram' | 'structure'
type InteractivePane = 'proof' | 'diagram'
type DockDirection = 'horizontal' | 'vertical'
type DockPreview = { target: InteractivePane; direction: DockDirection; before: boolean }

const DIVIDER_SIZE = 7
const MIN_SIDEBAR_WIDTH = 38
const MAX_SIDEBAR_WIDTH = 600
const MIN_EDITOR_WIDTH = 0
const MIN_OUTPUT_WIDTH = 0
const MIN_VERTICAL_PANE_HEIGHT = 0
const EDGE_SNAP_DISTANCE = 36

const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value))

const clampAndSnap = (value: number, minimum: number, maximum: number) => {
  const clamped = clamp(value, minimum, maximum)
  if (clamped <= minimum + EDGE_SNAP_DISTANCE) return minimum
  if (clamped >= maximum - EDGE_SNAP_DISTANCE) return maximum
  return clamped
}

const grammar = `program     ::= declaration+ hypotheses? goal proof EOF
declaration ::= ("sets" | "elements") ":" names NEWLINE
hypotheses  ::= "hypotheses" ":" NEWLINE expression+
goal        ::= "goal" ":" expression NEWLINE
proof       ::= "proof" ":" NEWLINE step*
step        ::= "[" number "]" expression ("->" | "=>") expressions NEWLINE
expression  ::= name
              | name "(" expressions? ")"
              | "[" number "]"`

export default function App({ initialExample = 'Intersection subset' }: { initialExample?: ExampleName | null; navigation?: ReactNode; logo?: ReactNode }) {
  const initialSource = initialExample ? examples[initialExample] : ''
  const initialResult = initialExample ? parseTora(initialSource) : null
  const [source, setSource] = useState(initialSource)
  const [savedSource, setSavedSource] = useState(initialSource)
  const [compiledSource, setCompiledSource] = useState<string | null>(initialExample ? initialSource : null)
  const [selectedExample, setSelectedExample] = useState<ExampleName | null>(initialExample)
  const [selectedFileId, setSelectedFileId] = useState<string | null>(initialExample ? exampleFileIds[initialExample] : null)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('examples')
  const [sidebarWidth, setSidebarWidth] = useState(205)
  const [editorWidth, setEditorWidth] = useState<number | null>(360)
  const [activeDivider, setActiveDivider] = useState<Divider | null>(null)
  const [structureHeight, setStructureHeight] = useState(230)
  const [editorOpen, setEditorOpen] = useState(true)
  const [proofOpen, setProofOpen] = useState(true)
  const [diagramOpen, setDiagramOpen] = useState(true)
  const [dockDirection, setDockDirection] = useState<DockDirection>('vertical')
  const [paneOrder, setPaneOrder] = useState<InteractivePane[]>(['proof', 'diagram'])
  const [draggedPane, setDraggedPane] = useState<InteractivePane | null>(null)
  const [dockPreview, setDockPreview] = useState<DockPreview | null>(null)
  const [interactiveSplit, setInteractiveSplit] = useState(50)
  const [resizingInteractive, setResizingInteractive] = useState(false)
  const [structureOpen, setStructureOpen] = useState(false)
  const [maximizedPane, setMaximizedPane] = useState<WorkspacePane | null>(null)
  const [selectedStepId, setSelectedStepId] = useState<number | null>(initialResult?.ok ? initialResult.ast.steps[0]?.id ?? null : null)
  const [hoveredStepId, setHoveredStepId] = useState<number | null>(null)
  const [hoveredObject, setHoveredObject] = useState<string | null>(null)
  const [selectedObject, setSelectedObject] = useState<string | null>(null)
  const [fileName, setFileName] = useState(initialExample ? exampleFileNames[initialExample] : 'untitled.tora')
  const editorRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const workspaceRef = useRef<HTMLElement>(null)
  const outputPaneRef = useRef<HTMLDivElement>(null)
  const interactiveDockRef = useRef<HTMLDivElement>(null)
  const result = useMemo(() => compiledSource === null ? null : parseTora(compiledSource), [compiledSource])
  const activeStepId = hoveredStepId ?? selectedStepId
  const focusedObject = hoveredObject ?? selectedObject
  const sourceChanged = compiledSource !== null && source !== compiledSource
  const hasUnsavedChanges = source !== savedSource
  const outputOpen = proofOpen || diagramOpen || structureOpen
  const workspaceStyle = {
    '--sidebar-width': `${sidebarWidth}px`,
    '--editor-width': editorWidth === null ? '.95fr' : `${editorWidth}px`,
    '--structure-height': `${structureHeight}px`,
  } as CSSProperties

  const activateObject = (object: string) => setSelectedObject((current) => current === object ? null : object)

  const getDockPreview = (target: InteractivePane, event: ReactDragEvent<HTMLElement>): DockPreview => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const horizontalDistance = Math.abs(event.clientX - (bounds.left + bounds.width / 2)) / bounds.width
    const verticalDistance = Math.abs(event.clientY - (bounds.top + bounds.height / 2)) / bounds.height
    const direction: DockDirection = horizontalDistance >= verticalDistance ? 'horizontal' : 'vertical'
    const before = direction === 'horizontal'
      ? event.clientX < bounds.left + bounds.width / 2
      : event.clientY < bounds.top + bounds.height / 2
    return { target, direction, before }
  }

  const previewInteractivePane = (target: InteractivePane, event: ReactDragEvent<HTMLElement>) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (!draggedPane || draggedPane === target) return
    setDockPreview(getDockPreview(target, event))
  }

  const dropInteractivePane = (target: InteractivePane, event: ReactDragEvent<HTMLElement>) => {
    event.preventDefault()
    if (!draggedPane || draggedPane === target) {
      setDraggedPane(null)
      setDockPreview(null)
      return
    }
    const placement = getDockPreview(target, event)
    setDockDirection(placement.direction)
    setPaneOrder(placement.before ? [draggedPane, target] : [target, draggedPane])
    setDraggedPane(null)
    setDockPreview(null)
  }

  const beginInteractivePaneDrag = (pane: InteractivePane, event: ReactDragEvent<HTMLElement>) => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', pane)
    setDraggedPane(pane)
    setDockPreview(null)
  }

  const dockPreviewClass = (pane: InteractivePane) => dockPreview?.target === pane
    ? `dock-preview-${dockPreview.direction}-${dockPreview.before ? 'before' : 'after'}`
    : ''

  const resizeInteractivePanes = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizingInteractive) return
    const bounds = interactiveDockRef.current?.getBoundingClientRect()
    if (!bounds) return
    const percentage = dockDirection === 'horizontal'
      ? ((event.clientX - bounds.left) / bounds.width) * 100
      : ((event.clientY - bounds.top) / bounds.height) * 100
    setInteractiveSplit(clamp(percentage, 20, 80))
  }

  const stopInteractiveResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setResizingInteractive(false)
  }

  const resizeInteractiveWithKeyboard = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const decrease = dockDirection === 'horizontal' ? event.key === 'ArrowLeft' : event.key === 'ArrowUp'
    const increase = dockDirection === 'horizontal' ? event.key === 'ArrowRight' : event.key === 'ArrowDown'
    if (!decrease && !increase) return
    event.preventDefault()
    setInteractiveSplit((current) => clamp(current + (decrease ? -5 : 5), 20, 80))
  }

  const toggleMaximize = (pane: WorkspacePane) => {
    setMaximizedPane((current) => current === pane ? null : pane)
  }

  const closePane = (pane: WorkspacePane) => {
    if (pane === 'editor') setEditorOpen(false)
    if (pane === 'proof') setProofOpen(false)
    if (pane === 'diagram') setDiagramOpen(false)
    if (pane === 'structure') setStructureOpen(false)
    setMaximizedPane((current) => current === pane ? null : current)
  }

  const defaultEditorWidth = () => {
    const width = workspaceRef.current?.getBoundingClientRect().width ?? 1200
    return Math.max(MIN_EDITOR_WIDTH, Math.round((width - sidebarWidth - DIVIDER_SIZE * 2) * .48))
  }

  const resize = (divider: Divider, clientX: number, clientY: number) => {
    if (divider === 'structure') {
      const bounds = outputPaneRef.current?.getBoundingClientRect()
      if (!bounds) return
      const maximum = Math.max(MIN_VERTICAL_PANE_HEIGHT, bounds.height - MIN_VERTICAL_PANE_HEIGHT - DIVIDER_SIZE)
      setStructureHeight(clampAndSnap(bounds.bottom - clientY, MIN_VERTICAL_PANE_HEIGHT, maximum))
      return
    }

    const bounds = workspaceRef.current?.getBoundingClientRect()
    if (!bounds) return

    if (divider === 'sidebar') {
      const currentEditorWidth = editorWidth ?? defaultEditorWidth()
      const available = bounds.width - currentEditorWidth - MIN_OUTPUT_WIDTH - DIVIDER_SIZE * 2
      const maximum = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, available))
      setSidebarWidth(clampAndSnap(clientX - bounds.left, MIN_SIDEBAR_WIDTH, maximum))
      return
    }

    const maximum = Math.max(MIN_EDITOR_WIDTH, bounds.width - sidebarWidth - MIN_OUTPUT_WIDTH - DIVIDER_SIZE * 2)
    const requestedWidth = clientX - bounds.left - sidebarWidth - DIVIDER_SIZE
    setEditorWidth(clampAndSnap(requestedWidth, MIN_EDITOR_WIDTH, maximum))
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
      const maximum = Math.max(MIN_VERTICAL_PANE_HEIGHT, paneHeight - MIN_VERTICAL_PANE_HEIGHT - DIVIDER_SIZE)
      setStructureHeight((height) => clamp(height + change, MIN_VERTICAL_PANE_HEIGHT, maximum))
      return
    }

    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const change = event.key === 'ArrowLeft' ? -16 : 16
    if (divider === 'sidebar') {
      const workspaceWidth = workspaceRef.current?.getBoundingClientRect().width ?? 1200
      const currentEditorWidth = editorWidth ?? defaultEditorWidth()
      const maximum = Math.max(
        MIN_SIDEBAR_WIDTH,
        Math.min(MAX_SIDEBAR_WIDTH, workspaceWidth - currentEditorWidth - MIN_OUTPUT_WIDTH - DIVIDER_SIZE * 2),
      )
      setSidebarWidth((width) => clamp(width + change, MIN_SIDEBAR_WIDTH, maximum))
    } else {
      const workspaceWidth = workspaceRef.current?.getBoundingClientRect().width ?? 1200
      const maximum = Math.max(MIN_EDITOR_WIDTH, workspaceWidth - sidebarWidth - MIN_OUTPUT_WIDTH - DIVIDER_SIZE * 2)
      setEditorWidth((width) => clamp((width ?? defaultEditorWidth()) + change, MIN_EDITOR_WIDTH, maximum))
    }
  }

  const loadExample = (name: ExampleName) => {
    setSelectedExample(name)
    setSource(examples[name])
    setSavedSource(examples[name])
    setCompiledSource(examples[name])
    setSelectedFileId(exampleFileIds[name])
    setFileName(exampleFileNames[name])
    const parsed = parseTora(examples[name])
    setSelectedStepId(parsed.ok ? parsed.ast.steps[0]?.id ?? null : null)
    setHoveredStepId(null)
  }

  const loadProofFile = (id: string) => {
    const file = proofFiles.find((candidate) => candidate.id === id)
    if (!file) return
    setSource(file.source)
    setSavedSource(file.source)
    setCompiledSource(file.source)
    setSelectedExample(file.exampleName ?? null)
    setSelectedFileId(file.id)
    setFileName(file.fileName)
    const parsed = parseTora(file.source)
    setSelectedStepId(parsed.ok ? parsed.ast.steps[0]?.id ?? null : null)
    setHoveredStepId(null)
  }

  const openBlankEditor = () => {
    setSource('')
    setSavedSource('')
    setCompiledSource(null)
    setSelectedExample(null)
    setSelectedFileId(null)
    setFileName('untitled.tora')
    setSelectedStepId(null)
    setHoveredStepId(null)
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
    setSelectedFileId(null)
    setFileName(file.name || 'uploaded.tora')
    event.target.value = ''
  }

  const saveSource = () => {
    const baseName = fileName.trim() || 'proof.tora'
    const safeName = baseName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/, '') || 'tora-proof'
    const downloadName = /\.(tora|txt)$/i.test(safeName) ? safeName : `${safeName}.tora`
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
    setHoveredStepId(null)
    if (nextResult.ok) {
      setSelectedStepId(nextResult.ast.steps[0]?.id ?? null)
      return
    }
    setSelectedStepId(null)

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
      className="workbench"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && maximizedPane) {
          event.preventDefault()
          setMaximizedPane(null)
          return
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault()
          saveSource()
        }
      }}
    >
      <main
        className={`workspace ${!editorOpen ? 'editor-closed' : ''} ${!outputOpen ? 'output-closed' : ''} ${maximizedPane ? `maximized-${maximizedPane}` : ''}`}
        ref={workspaceRef}
        style={workspaceStyle}
      >
        {(!editorOpen || !proofOpen || !diagramOpen || !structureOpen) && <div className="workspace-reopen" aria-label="Reopen workspace panes">
          {!editorOpen && <button onClick={() => setEditorOpen(true)}>+ Source</button>}
          {!proofOpen && <button onClick={() => setProofOpen(true)}>+ Interactive Proof</button>}
          {!diagramOpen && <button onClick={() => setDiagramOpen(true)}>+ Diagram</button>}
          {!structureOpen && <button onClick={() => setStructureOpen(true)}>+ Structure</button>}
        </div>}
        <aside className="left-pane">
          <nav className="side-rail" aria-label="Sidebar">
            <button className={sidebarTab === 'guide' ? 'active' : ''} onClick={() => setSidebarTab('guide')}>guide</button>
            <button className={sidebarTab === 'examples' ? 'active' : ''} onClick={() => setSidebarTab('examples')}>examples</button>
            <button
              className={sidebarTab === 'blank' ? 'active' : ''}
              onClick={() => {
                setSidebarTab('blank')
                openBlankEditor()
              }}
            >blank editor</button>
          </nav>
          {sidebarTab === 'examples' ? (
            <div className="example-list">
              <h2>Proofs</h2>
              <button className="new-proof" onClick={openBlankEditor}>+ New proof</button>
              {(Object.keys(examples) as ExampleName[]).map((name) => (
                <button
                  key={name}
                  className={selectedExample === name ? 'selected' : ''}
                  onClick={() => loadExample(name)}
                >
                  <span>{name}</span>
                </button>
              ))}
            </div>
          ) : sidebarTab === 'blank' ? (
            <div className="blank-editor-panel">
              <h2>Blank editor</h2>
              <p>A clean text file is open and ready for a new proof.</p>
              <button onClick={openBlankEditor}>clear editor</button>
            </div>
          ) : (
            <div className="sidebar-guide">
              <header>
                <div className="sidebar-page-title">
                  <h2>TORA guide</h2>
                  <button aria-label="Close guide" title="Close guide" onClick={() => setSidebarTab('examples')}>×</button>
                </div>
                <p>Declare objects and hypotheses, state a goal, then write numbered proof steps.</p>
              </header>
              <section>
                <h3>Program shape</h3>
                <pre>{`sets: A, B, C

hypotheses:
  subset(A, B)
  subset(B, C)

goal: subset(A, C)

proof:
  [1] given(subset(A, B)) => subset(A, B)`}</pre>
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
                  <li>Put each hypothesis below <code>hypotheses:</code> on its own line.</li>
                  <li>Put every declaration and step on its own line.</li>
                  <li>Write steps as <code>[1] rule(inputs) =&gt; result</code>; <code>-&gt;</code> is also accepted.</li>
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
          className={`panel-divider sidebar-divider ${activeDivider === 'sidebar' ? 'active' : ''}`}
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
          <nav className="pane-tabs" aria-label="Source view" onDoubleClick={() => toggleMaximize('editor')}>
            <span className="tab-label">
              <span>Source{hasUnsavedChanges && <span className="unsaved-marker" aria-label="Unsaved changes"> •</span>}</span>
              <span className="pane-controls">
                <button className="tab-maximize" aria-label="Maximize proof editor" title="Maximize or restore editor" onClick={() => toggleMaximize('editor')}>{maximizedPane === 'editor' ? '↙' : '↗'}</button>
                <button className="tab-close" aria-label="Close proof editor" title="Close proof editor" onClick={() => closePane('editor')}>×</button>
              </span>
            </span>
          </nav>
          <div className="file-toolbar">
            <select
              className="file-picker"
              aria-label="Choose a bundled proof text file"
              value={selectedFileId ?? ''}
              onChange={(event) => loadProofFile(event.target.value)}
            >
              {selectedFileId === null && <option value="">{fileName}</option>}
              {proofFiles.map((file) => (
                <option key={file.id} value={file.id}>{file.fileName}</option>
              ))}
            </select>
            <input ref={fileInputRef} type="file" accept=".tora,.txt,text/plain" onChange={openTextFile} hidden />
            <button className="open-file" onClick={() => fileInputRef.current?.click()}>Open</button>
            <button className="save-file" onClick={saveSource}>Save</button>
            <span className="toolbar-spacer" />
            <button className="reset-action" onClick={reset}>Reset</button>
            <button className="compile-action" onClick={compile}>Compile</button>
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
              ? 'Success: proof parsed successfully.'
              : result
                ? `Error: line ${result.diagnostic.line}, column ${result.diagnostic.column} — ${result.diagnostic.message}`
                : 'Ready. Edit the program and press compile.'}</p>
            {sourceChanged && <small>Source changed; compile again.</small>}
          </div>
        </section>}

        {editorOpen && outputOpen && <div
          className={`panel-divider editor-divider ${activeDivider === 'editor' ? 'active' : ''}`}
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

        {outputOpen && <div className={`output-stack ${proofOpen || diagramOpen ? 'has-interactive' : ''} ${structureOpen ? 'has-structure' : ''}`} ref={outputPaneRef}>
          {(proofOpen || diagramOpen) && <div className={`interactive-dock dock-${dockDirection} ${draggedPane ? 'is-dragging' : ''}`} ref={interactiveDockRef} style={{ '--interactive-split': `${interactiveSplit}%` } as CSSProperties}>
          {proofOpen && <section className={`proof-pane ${draggedPane === 'proof' ? 'dragged-pane' : ''} ${dockPreviewClass('proof')}`} style={{ order: paneOrder.indexOf('proof') * 2 }} onDragOver={(event) => previewInteractivePane('proof', event)} onDrop={(event) => dropInteractivePane('proof', event)}>
            <nav className="pane-tabs pane-drag-handle" aria-label="Interactive proof view" draggable onDragStart={(event) => beginInteractivePaneDrag('proof', event)} onDragEnd={() => { setDraggedPane(null); setDockPreview(null) }} onDoubleClick={() => toggleMaximize('proof')} title="Drag to dock left, right, above, or below">
              <span className="tab-label">
                <span>Interactive Proof</span>
                <span className="pane-controls">
                  <a className="tab-new-window" href={window.location.href} target="_blank" rel="noreferrer" aria-label="Open proof in a new tab" title="Open in new tab">↗</a>
                  <button className="tab-maximize" aria-label="Maximize proof" title="Maximize or restore proof" onClick={() => toggleMaximize('proof')}>{maximizedPane === 'proof' ? '↙' : '↗'}</button>
                  <button className="tab-close" aria-label="Close proof" title="Close proof" onClick={() => closePane('proof')}>×</button>
                </span>
              </span>
            </nav>
            <div className="output-content proof-document-body">
              {result?.ok && !sourceChanged
                ? <NaturalProof
                    ast={result.ast}
                    activeStepId={activeStepId}
                    selectedStepId={selectedStepId}
                    hoveredObject={focusedObject}
                    onHoverObject={setHoveredObject}
                    onActivateObject={activateObject}
                    onHoverStep={setHoveredStepId}
                    onSelectStep={(id) => setSelectedStepId(id)}
                  />
                : <div className="diagram-empty">
                  <strong>No proof yet</strong><span>Compile the proof to render it.</span>
                </div>}
            </div>
          </section>}
          {proofOpen && diagramOpen && <div
            className="interactive-divider"
            style={{ order: 1 }}
            role="separator"
            aria-label="Resize interactive proof and diagram"
            aria-orientation={dockDirection === 'horizontal' ? 'vertical' : 'horizontal'}
            tabIndex={0}
            onPointerDown={(event) => {
              event.preventDefault()
              event.currentTarget.setPointerCapture(event.pointerId)
              setResizingInteractive(true)
            }}
            onPointerMove={resizeInteractivePanes}
            onPointerUp={stopInteractiveResize}
            onPointerCancel={stopInteractiveResize}
            onKeyDown={resizeInteractiveWithKeyboard}
            onDoubleClick={() => setInteractiveSplit(50)}
          />}
          {diagramOpen && <section className={`diagram-pane ${draggedPane === 'diagram' ? 'dragged-pane' : ''} ${dockPreviewClass('diagram')}`} style={{ order: paneOrder.indexOf('diagram') * 2 }} onDragOver={(event) => previewInteractivePane('diagram', event)} onDrop={(event) => dropInteractivePane('diagram', event)}>
            <nav className="pane-tabs pane-drag-handle" aria-label="Diagram view" draggable onDragStart={(event) => beginInteractivePaneDrag('diagram', event)} onDragEnd={() => { setDraggedPane(null); setDockPreview(null) }} onDoubleClick={() => toggleMaximize('diagram')} title="Drag to dock left, right, above, or below">
              <span className="tab-label">
                <span>Diagram</span>
                <span className="pane-controls">
                  <a className="tab-new-window" href={window.location.href} target="_blank" rel="noreferrer" aria-label="Open diagram in a new tab" title="Open in new tab">↗</a>
                  <button className="tab-maximize" aria-label="Maximize diagram" title="Maximize or restore diagram" onClick={() => toggleMaximize('diagram')}>{maximizedPane === 'diagram' ? '↙' : '↗'}</button>
                  <button className="tab-close" aria-label="Close diagram" title="Close diagram" onClick={() => closePane('diagram')}>×</button>
                </span>
              </span>
            </nav>
            <div className="output-content diagram-document-body">
              {result?.ok && !sourceChanged
                ? <ProofDiagram ast={result.ast} activeStepId={activeStepId} hoveredObject={focusedObject} onHoverObject={setHoveredObject} onActivateObject={activateObject} />
                : <div className="diagram-empty"><strong>No diagram yet</strong><span>Compile the proof to visualize it.</span></div>}
            </div>
          </section>}
          </div>}
          {(proofOpen || diagramOpen) && structureOpen && <div
              className={`panel-divider horizontal ${activeDivider === 'structure' ? 'active' : ''}`}
              role="separator"
              aria-label="Resize diagram and proof inspection windows"
              aria-orientation="horizontal"
              tabIndex={0}
              onPointerDown={(event) => beginResize('structure', event)}
              onPointerMove={continueResize}
              onPointerUp={endResize}
              onPointerCancel={endResize}
              onKeyDown={(event) => resizeWithKeyboard('structure', event)}
              onDoubleClick={() => setStructureHeight(230)}
          />}
          {structureOpen && <section className="structure-panel" aria-label="Proof inspection">
            <nav className="pane-tabs" onDoubleClick={() => toggleMaximize('structure')}>
              <span className="tab-label inspection-tab-label">
                <span className="inspection-switch"><span className="structure-label">Parsed structure</span></span>
                <span className="pane-controls">
                  <button className="tab-maximize" aria-label="Maximize proof inspection" title="Maximize or restore proof inspection" onClick={() => toggleMaximize('structure')}>{maximizedPane === 'structure' ? '↙' : '↗'}</button>
                  <button className="tab-close" aria-label="Close proof inspection" title="Close proof inspection" onClick={() => closePane('structure')}>×</button>
                </span>
              </span>
            </nav>
            <div className="structure-content">
              {result?.ok && !sourceChanged
                ? <ParsedStructure ast={result.ast} />
                : <p>{sourceChanged ? 'Compile again to update the structure.' : 'Compile to inspect the parsed structure.'}</p>}
            </div>
          </section>}
        </div>}

      </main>
    </div>
  )
}
