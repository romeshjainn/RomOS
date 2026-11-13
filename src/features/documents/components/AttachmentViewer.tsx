import { useState } from 'react';
import { ExternalLink, Share2 } from 'lucide-react';
import { openFile, shareFile, useFileUrl } from '../data';
import type { StoredFile } from '../types';
import { Sheet } from './DocumentSheet';

export function AttachmentViewer({ file, onClose }: { file: StoredFile; onClose: () => void }) {
  const isImage = file.type.startsWith('image/');
  const url = useFileUrl(file);
  const [error, setError] = useState('');
  const run = (fn: (f: StoredFile) => Promise<void>) => () => {
    setError('');
    fn(file).catch((e: Error) => setError(e.message || "Couldn't open the file"));
  };
  return (
    <Sheet
      title={file.name}
      label="Attachment"
      onClose={onClose}
      footer={
        <>
          <button onClick={() => run(shareFile)()} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white">
            <Share2 size={17} strokeWidth={2} /> Share
          </button>
          <button onClick={() => run(openFile)()} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-canvas text-sm font-semibold text-ink">
            <ExternalLink size={17} strokeWidth={2} /> Open
          </button>
        </>
      }
    >
      {isImage ? url && <img src={url} alt={file.name} className="w-full rounded-lg" /> : <p className="py-6 text-center text-sm text-ink/70">Tap Open to view this file in another app, or Share to send it.</p>}
      {error && <p role="alert" className="pt-2 text-center text-xs text-danger">{error}</p>}
    </Sheet>
  );
}
