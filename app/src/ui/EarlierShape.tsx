// Designs saved for an earlier shape of this plot (undo-bin-rotate spec §10.2): a line at the end of "My designs"
// that expands to a list; each design can be filed under this plot or have its own plot loaded back.
import { useState } from 'react';
import type { MyDesign } from '../design/mine';

export function EarlierShape({ items, onCheckHere, onOpenPlot }: {
  items: MyDesign[];
  onCheckHere: (id: string) => void;
  onOpenPlot: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const n = items.length;
  return (
    <div className="earlier" data-guide="earlier-shape">
      <div className="earlier-line">
        {n === 1 ? '1 design is' : `${n} designs are`} saved for an earlier shape of this plot.{' '}
        <button className="earlier-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? 'Hide' : 'Show'}</button>
      </div>
      {open && (
        <ul className="earlier-list">
          {items.map((d) => (
            <li key={d.id}>
              <span className="earlier-name">{d.file.name}</span>
              <span className="earlier-acts">
                <button className="earlier-here" onClick={() => onCheckHere(d.id)} title="File it under the current plot and check it here">Check on this plot</button>
                {d.file.plot && d.file.plot.length >= 3 && (
                  <button className="earlier-plot" onClick={() => onOpenPlot(d.id)} title="Load the plot it was saved for (Cmd+Z returns)">Open its plot</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
