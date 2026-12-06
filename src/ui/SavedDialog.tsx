import { useEffect, useRef, useState } from 'react';
import type { SavedQuery } from './storage';

interface Props {
  mode: 'save' | 'load';
  currentText: string;
  saved: SavedQuery[];
  onSave: (name: string) => void;
  onLoad: (q: SavedQuery) => void;
  onDelete: (name: string) => void;
  onClose: () => void;
}

export function SavedDialog({ mode, currentText, saved, onSave, onLoad, onDelete, onClose }: Props) {
  const [name, setName] = useState('');
  const first = useRef<HTMLElement | null>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const trimmed = name.trim();
  const exists = saved.some((q) => q.name.toLowerCase() === trimmed.toLowerCase());

  return (
    <div className="overlay" role="presentation">
      <div className="dialog narrow" role="dialog" aria-modal="true" aria-labelledby="saved-title">
        <header className="dialog-head">
          <h2 id="saved-title">{mode === 'save' ? 'Save this query' : 'Load a saved query'}</h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </header>

        {mode === 'save' ? (
          <form
            className="save-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (trimmed) onSave(trimmed);
            }}
          >
            <p className="mono small">{currentText.trim() || '(the query box is empty)'}</p>
            <label htmlFor="save-name">Name</label>
            <input id="save-name" ref={(el) => (first.current = el)} value={name} onChange={(e) => setName(e.target.value)} placeholder="Seniors by last name" maxLength={60} />
            {exists ? <p className="fine">A query with this name exists. Saving replaces it.</p> : null}
            <button type="submit" className="btn primary" disabled={!trimmed || !currentText.trim()}>
              Save
            </button>
          </form>
        ) : null}

        <h3 className="saved-h">Saved queries</h3>
        {saved.length === 0 ? (
          <p className="fine">Nothing saved yet. Saved queries stay in this browser only.</p>
        ) : (
          <ul className="saved-list">
            {saved.map((q, i) => (
              <li key={q.name}>
                <div>
                  <strong>{q.name}</strong>
                  <div className="mono small">{q.text}</div>
                </div>
                <div className="row-actions">
                  <button type="button" ref={(el) => { if (mode === 'load' && i === 0) first.current = el; }} className="btn small-btn" onClick={() => onLoad(q)}>
                    Load
                  </button>
                  <button type="button" className="btn small-btn" onClick={() => onDelete(q.name)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {mode === 'load' ? <p className="fine">Load puts the query in the box without running it.</p> : null}
      </div>
    </div>
  );
}
