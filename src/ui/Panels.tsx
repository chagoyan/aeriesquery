import { useState } from 'react';
import type { ReactNode } from 'react';
import { CHIP_TIPS, PANEL_TIPS } from './tips';
import { BASES, COMMANDS, COMPARISONS, FIELDS_BY_TABLE, MATH_ITEMS, relatedAfter, SPECIAL_ITEMS, TABLES } from '../engine/schema';
import type { TableCode } from '../engine/types';
import type { InsertKind } from '../engine/insert';
import type { PanelId } from '../engine/nextStep';

interface Props {
  hasTable: boolean;
  /** The first table of the path (STU, MST, CRS or TCH). */
  base: string;
  /** The related tables already in the query, in order. Multi-table queries need table-qualified fields. */
  path: string[];
  /** KEEP and SKIP practice mode is unlocked (exercises 1 to 9 done). */
  modeUnlocked: boolean;
  highlight: PanelId[];
  onInsert: (kind: InsertKind, token: string) => void;
  onNote: (msg: string) => void;
  /** Puts a tip's example query in the editor without running it. */
  onTry: (text: string) => void;
}

function Box({ id, title, highlight, className, children, onTry }: { id: PanelId | 'math'; title: string; highlight: PanelId[]; className?: string; children: ReactNode; onTry: (text: string) => void }) {
  const on = id !== 'math' && highlight.includes(id);
  const [open, setOpen] = useState(false);
  const tip = PANEL_TIPS[id];
  return (
    <section className={`panel ${className ?? ''} ${on ? 'hl' : ''}`} aria-label={title} data-panel={id}>
      <div className="panel-head">
        <h3>{title}</h3>
        {tip ? (
          <button type="button" className="help-btn" aria-expanded={open} aria-label={`About ${title}`} data-testid={`help-${id}`} onClick={() => setOpen((o) => !o)}>
            ?
          </button>
        ) : null}
      </div>
      {open && tip ? (
        <div className="tip-box" role="note">
          <p>{tip.text}</p>
          {tip.example ? (
            <p className="tip-example">
              <code className="mono">{tip.example}</code>
              {tip.exampleNote ? <span className="fine"> {tip.exampleNote}</span> : null}
              <button type="button" className="btn small-btn" onClick={() => onTry(tip.example!)}>
                Try it
              </button>
            </p>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function Item({ code, label, onClick, off, title }: { code: string; label?: string; onClick: () => void; off?: boolean; title?: string }) {
  return (
    <button type="button" className={`chip ${off ? 'off' : ''}`} onClick={onClick} aria-disabled={off ? true : undefined} data-tip={CHIP_TIPS[code] ?? title} aria-description={CHIP_TIPS[code] ?? title}>
      <span className="chip-code">{code}</span>
      {label ? <span className="chip-label">{label}</span> : null}
    </button>
  );
}

export function Panels({ hasTable, base, path, modeUnlocked, highlight, onInsert, onNote, onTry }: Props) {
  const join = path.length > 0;
  const full = [base, ...path] as TableCode[];
  const last = full[full.length - 1];
  const used: string[] = full;
  const after = relatedAfter(full);
  const related = TABLES.filter((t) => after.includes(t.code as TableCode) && !used.includes(t.code));
  // Tables the lab simulates come first; real tables it does not simulate follow, faded.
  const firstTables = [...TABLES.filter((t) => t.simulated && BASES.includes(t.code as TableCode)), ...TABLES.filter((t) => !t.simulated)];
  return (
    <div className="panels">
      <Box onTry={onTry} id="commands" title="Commands" highlight={highlight}>
        <div className="chips">
          {COMMANDS.map((c) =>
            c.enabled || (modeUnlocked && (c.token === 'KEEP' || c.token === 'SKIP')) ? (
              <Item key={c.token} code={c.token} label={c.description} onClick={() => onInsert('command', c.token)} />
            ) : (
              <Item
                key={c.token}
                code={c.token}
                label={c.description}
                off
                title={c.token === 'CHANGE' ? 'Not simulated' : 'Unlocks after exercises 1 to 9'}
                onClick={() => onNote(c.token === 'CHANGE' ? 'CHANGE: Not simulated in this lab.' : `${c.token} is part of the KEEP and SKIP practice mode. Finish exercises 1 to 9 to unlock it.`)}
              />
            ),
          )}
        </div>
      </Box>

      <Box onTry={onTry} id="sort" title="Sort" highlight={highlight}>
        <div className="chips">
          <Item code="BY" label="Sort By" onClick={() => onInsert('by', 'BY')} />
          <Item code="^" label="Reverse Sort" onClick={() => onInsert('reverse', '^')} />
        </div>
      </Box>

      <Box onTry={onTry} id="filter" title="Filter" highlight={highlight}>
        <div className="chips">
          <Item code="IF" label="Condition" onClick={() => onInsert('if', 'IF')} />
          <Item code="OR" onClick={() => onInsert('conj', 'OR')} />
          <Item code="AND" onClick={() => onInsert('conj', 'AND')} />
          <Item code="(" onClick={() => onInsert('paren', '(')} />
          <Item code=")" onClick={() => onInsert('paren', ')')} />
        </div>
      </Box>

      <Box onTry={onTry} id="comparison" title="Comparison" highlight={highlight} className="span2">
        <div className="chips">
          {COMPARISONS.map((c) => (
            <Item key={c.token} code={c.token} label={c.description} onClick={() => onInsert('comparison', c.token)} />
          ))}
        </div>
      </Box>

      <Box onTry={onTry} id="math" title="Math" highlight={highlight}>
        <div className="chips">
          {MATH_ITEMS.map((m) => (
            m.token === '(' ? null : <Item key={m.token} code={m.token} label={m.description} title={m.note} onClick={() => onInsert('math', m.token)} />
          ))}
        </div>
      </Box>

      <Box onTry={onTry} id="tables" title="Tables" highlight={highlight} className="wide">
        {hasTable ? <p className="panel-note">{related.length > 0 ? `Only tables related to ${last} are listed.` : `Nothing more follows ${last}. Pick fields next.`}</p> : null}
        <div className="list" role="list">
          {(hasTable ? related : firstTables).map((t) =>
            t.simulated ? (
              <button key={t.code} type="button" className="row" role="listitem" onClick={() => onInsert('table', t.code)}>
                <span className="chip-code">{t.code}</span>
                <span>{t.description}</span>
              </button>
            ) : (
              <button
                key={t.code}
                type="button"
                className="row off"
                role="listitem"
                aria-disabled="true"
                onClick={() => onNote(`${t.code} (${t.description}): ${t.note}.`)}
              >
                <span className="chip-code">{t.code}</span>
                <span>{t.description}</span>
                <span className="row-note">not simulated</span>
              </button>
            ),
          )}
        </div>
      </Box>

      <Box onTry={onTry} id="fields" title="Fields" highlight={highlight} className="wide">
        {hasTable ? (
          <>
            {[
              ...used.map((code) => ({ code, fields: FIELDS_BY_TABLE[code as TableCode] })),
            ].map((grp) => (
              <div key={grp.code}>
                {join ? <p className="panel-note">{grp.code} fields (written {grp.code}.code)</p> : null}
                {grp.fields.length === 0 ? <p className="panel-note">{grp.code} has no fields of its own. It only links the tables around it.</p> : null}
                <div className="list" role="list">
                  {grp.fields.map((f) => (
                    <button
                      key={`${grp.code}.${f.code}`}
                      type="button"
                      className="row"
                      role="listitem"
                      onClick={() => onInsert('field', join ? `${grp.code}.${f.code}` : f.code)}
                    >
                      <span className="chip-code">{f.code}</span>
                      <span>{f.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </>
        ) : (
          <p className="panel-note">Choose a command and a table to see its fields.</p>
        )}
      </Box>

      <Box onTry={onTry} id="special" title="Special" highlight={highlight} className="wide">
        <div className="chips">
          {SPECIAL_ITEMS.map((s) => {
            const field = s.token === 'STU.NM' || s.token === 'STU.MI';
            return s.simulated ? (
              <Item key={s.token} code={s.token} label={s.description} title={s.note} onClick={() => onInsert(field ? 'field' : 'datefn', s.token)} />
            ) : (
              <Item key={s.token} code={s.token} label={s.description} off title="Not simulated" onClick={() => onNote(`${s.token}: ${s.note}`)} />
            );
          })}
        </div>
      </Box>
    </div>
  );
}
