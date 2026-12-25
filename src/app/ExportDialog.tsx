import { useEffect, useState } from 'react';
import { exportImage, previewImage, type ImageFormat } from '../lib/exportImage';
import { messageOf } from '../lib/api';
import type { Graph } from '../shared/graph';
import { Dialog } from './ui';
import { useErrorToast } from '../lib/toast';

const FORMATS: [ImageFormat, string, string][] = [
  ['png', 'PNG', 'Sharp, for slides and docs'],
  ['jpg', 'JPG', 'Smaller, for sharing'],
  ['pdf', 'PDF', 'One page, for printing'],
];

/** Saves the diagram as a picture. */
export function ExportDialog({ title, graph, onClose }: { title: string; graph: Graph; onClose: () => void }) {
  const [format, setFormat] = useState<ImageFormat>('png');
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useErrorToast(error);
  const empty = graph.nodes.length === 0;

  useEffect(() => {
    if (empty) return;
    let live = true;
    previewImage(title, graph).then((url) => live && setPreview(url), () => live && setError('The preview could not be drawn.'));
    return () => {
      live = false;
    };
  }, [title, graph, empty]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await exportImage(title, graph, format);
      onClose();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Export diagram" onClose={onClose}>
      {empty ? <p>There is nothing on the canvas yet. Add a component first.</p> : (
        <>
          <div className="export-preview" aria-hidden="true">{preview ? <img src={preview} alt="" /> : <span className="small text-slate-500">Drawing…</span>}</div>
          <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Format">
            {FORMATS.map(([id, name, note]) => (
              <button key={id} type="button" role="radio" aria-checked={format === id} className="export-format" onClick={() => setFormat(id)}>
                <span className="text-bone-100">{name}</span>
                <span className="small text-slate-400">{note}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {error && <p className="small mt-3 text-bad" role="alert">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        {!empty && <button className="btn btn-primary" disabled={busy || !preview} onClick={save}>{busy ? 'Saving…' : `Download ${format.toUpperCase()}`}</button>}
      </div>
    </Dialog>
  );
}
