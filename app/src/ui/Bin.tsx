// Deleted designs of this plot (undo-bin-rotate spec §3.2): restore, delete forever, empty. Asks in place, never window.confirm.
import { useState } from 'react';
import type { MyDesign } from '../design/mine';
import { BIN_DAYS } from '../design/mine';

const ago = (iso: string, now = Date.now()) => {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
};

export function Bin({ items, onRestore, onDeleteForever, onEmpty }: {
  items: MyDesign[];
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onEmpty: () => void;
}) {
  const [ask, setAsk] = useState<string | null>(null); // a design id, or '*' for the whole bin
  if (!items.length) return null;
  const sure = (what: string, yes: () => void) => (
    <span className="bin-ask" role="alert">{what} This can't be undone.{' '}
      <button className="danger" onClick={() => { yes(); setAsk(null); }}>Delete</button>
      <button onClick={() => setAsk(null)}>Cancel</button>
    </span>
  );
  return (
    <details className="bin" data-guide="bin">
      <summary>Bin ({items.length}) <span className="hint">kept {BIN_DAYS} days</span></summary>
      <ul className="bin-list">
        {items.map((d) => (
          <li key={d.id}>
            <span className="bin-name">{d.file.name}</span> <span className="bin-when">deleted {ago(d.deletedAt!)}</span>
            {ask === d.id
              ? sure('Delete forever?', () => onDeleteForever(d.id))
              : <span className="bin-acts"><button onClick={() => onRestore(d.id)}>Restore</button><button onClick={() => setAsk(d.id)}>Delete forever</button></span>}
          </li>
        ))}
      </ul>
      {ask === '*' ? sure(`Delete all ${items.length} forever?`, onEmpty) : <button className="bin-empty" onClick={() => setAsk('*')}>Empty bin</button>}
    </details>
  );
}
