import { useMemo, useState } from 'react';
import { Dialog } from '../../app/ui';
import { toast } from '../../lib/toast';
import { useCanvas } from '../canvas/store';
import { generate } from './generate';
import { zip } from './zip';

/** Shows the starter project made from the canvas, to read, copy or download. */
export function CodeDialog({ onClose }: { onClose: () => void }) {
  const graph = useCanvas((s) => s.graph);
  const files = useMemo(() => generate(graph, 'My design'), [graph]);
  const [path, setPath] = useState('README.md');
  const file = files.find((f) => f.path === path) ?? files[0];

  function download() {
    const url = URL.createObjectURL(new Blob([zip(files)], { type: 'application/zip' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'stackplay-starter.zip';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const copy = () =>
    navigator.clipboard.writeText(file!.text).then(
      () => toast(`${file!.path} copied.`),
      () => toast('Could not copy. Select the text and copy it yourself.'),
    );

  return (
    <Dialog title="Your design as code" onClose={onClose} wide>
      {file ? (
        <>
          <p className="small mb-3">A starter project built from your boxes and links. Services call each other; database and queue code is left for you.</p>
          <label className="label" htmlFor="code-file">File</label>
          <select id="code-file" className="input select-arrow mt-1" value={file.path} onChange={(e) => setPath(e.target.value)}>
            {files.map((f) => <option key={f.path} value={f.path}>{f.path}</option>)}
          </select>
          <pre className="mono mt-3 h-[min(360px,45vh)] overflow-auto rounded-xl bg-ink-900 p-3 text-[12px] leading-5 text-bone-100" tabIndex={0}>{file.text}</pre>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-secondary" onClick={copy}>Copy this file</button>
            <button className="btn btn-primary" onClick={download}>Download .zip</button>
          </div>
        </>
      ) : (
        <p className="small">Add some components first, then come back for the code.</p>
      )}
    </Dialog>
  );
}
