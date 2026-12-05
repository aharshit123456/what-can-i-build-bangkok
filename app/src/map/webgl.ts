// Is WebGL available? (undo-bin-rotate spec §10.4) A throwaway canvas; no map is created without it.
export function hasWebGL(doc: Pick<Document, 'createElement'> = document): boolean {
  try {
    const c = doc.createElement('canvas') as HTMLCanvasElement;
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
