/**
 * Monaco editor wrapper (the bundle's `M` in Monaco-2HMytQBw.js).
 *
 * The bundle ships Monaco as a local bundle asset, not a CDN script; this
 * source wires the `monaco-editor` npm package the same way, with the
 * editor web worker bundled by Vite (`?worker`). The built-in Python
 * language is used instead of the bundle's small custom Python definition
 * (python-CLsavE7c.js); behaviour is equivalent for this lab.
 *
 * Props mirror the bundle: the current source, an onChange callback, the
 * aria label, read-only state while code is running, and the active trace
 * line / error line to highlight (only when the shown code is the code
 * that was run).
 */
import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/basic-languages/python/python.contribution";
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import "monaco-editor/min/vs/editor/editor.main.css";

(self as unknown as { MonacoEnvironment?: { getWorker: () => Worker } }).MonacoEnvironment = {
  getWorker: () => new editorWorker(),
};

export function MonacoEditor({
  value,
  onChange,
  label,
  readOnly,
  line,
  errorLine,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  readOnly: boolean;
  line: number | null;
  errorLine: number | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const decorationsRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const editor = monaco.editor.create(container, {
      value,
      language: "python",
      ariaLabel: label,
      theme: "vs-dark",
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 15,
      padding: { top: 16, bottom: 12 },
      scrollBeyondLastLine: false,
      wordWrap: "on",
      tabSize: 4,
      accessibilitySupport: "auto",
      tabFocusMode: true,
      unicodeHighlight: { nonBasicASCII: false },
      suggestOnTriggerCharacters: false,
    });
    editorRef.current = editor;
    decorationsRef.current = editor.createDecorationsCollection([]);
    const disposable = editor.onDidChangeModelContent(() => {
      onChangeRef.current(editor.getValue());
    });
    return () => {
      disposable.dispose();
      decorationsRef.current?.clear();
      editor.dispose();
      editorRef.current = null;
    };
    // Created once; value/readOnly/decorations are synced by effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.getValue() !== value) editor.setValue(value);
  }, [value]);

  useEffect(() => {
    editorRef.current?.updateOptions({ readOnly });
  }, [readOnly]);

  useEffect(() => {
    const editor = editorRef.current;
    const collection = decorationsRef.current;
    if (!editor || !collection) return;
    const decorations: monaco.editor.IModelDeltaDecoration[] = [];
    if (line !== null) {
      decorations.push({
        range: new monaco.Range(line, 1, line, 1),
        options: { isWholeLine: true, className: "active-code-line" },
      });
    }
    if (errorLine !== null) {
      decorations.push({
        range: new monaco.Range(errorLine, 1, errorLine, 1),
        options: { isWholeLine: true, className: "error-code-line" },
      });
    }
    collection.set(decorations);
    const focusLine = errorLine ?? line;
    if (focusLine !== null) editor.revealLineInCenterIfOutsideViewport(focusLine);
  }, [line, errorLine]);

  return <div ref={containerRef} className="monaco-container" />;
}
