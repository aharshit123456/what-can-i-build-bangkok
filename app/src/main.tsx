import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { initGeometry } from './engine/geometry';
import App from './App';
import { ErrorBoundary } from './ErrorBoundary';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<div className="boot">Loading geometry kernel…</div>);
initGeometry(wasmUrl)
  .then(() =>
    root.render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    ),
  )
  .catch((e) => root.render(<div className="boot">Failed to load manifold-3d (WASM): {String(e)}</div>));
