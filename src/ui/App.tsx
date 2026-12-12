import { useState } from 'react';
import { useMemo } from 'react';
import { PRACTICE } from '../data/bundles';
import { visibleSet } from '../engine/filters';
import type { FilterEntry } from '../engine/filters';
import { FilterBanner } from './FilterMode';
import { Lab } from './Lab';
import { Reference } from './Reference';
import { Guide } from './Guide';
import logoUrl from '../assets/logo-128.png';

type Tab = 'practice' | 'guide' | 'reference';

export function App() {
  const [tab, setTab] = useState<Tab>('practice');
  const [filters, setFilters] = useState<FilterEntry[]>([]);
  const restrict = useMemo(() => visibleSet(PRACTICE.students, filters), [filters]);
  const addFilter = (entry: Omit<FilterEntry, 'id'>) => setFilters((fs) => [...fs, { ...entry, id: fs.reduce((m, f) => Math.max(m, f.id), 0) + 1 }]);
  return (
    <div className="app">
      <FilterBanner filters={filters} inView={restrict ? restrict.size : PRACTICE.students.length} onUndo={() => setFilters((fs) => fs.slice(0, -1))} onReset={() => setFilters([])} />
      <header className="top">
        <div className="brand">
          <img className="logo" src={logoUrl} alt="CHS Technology Pathway logo" width={52} height={52} />
          <div>
            <h1>Aeries Query Practice Lab</h1>
            <p className="fine">Practice building queries with made-up students. Nothing here connects to Aeries.</p>
          </div>
        </div>
        <nav className="tabs" aria-label="Sections">
          <button type="button" className={tab === 'practice' ? 'tab on' : 'tab'} aria-current={tab === 'practice' ? 'page' : undefined} onClick={() => setTab('practice')}>
            Practice
          </button>
          <button type="button" className={tab === 'guide' ? 'tab on' : 'tab'} aria-current={tab === 'guide' ? 'page' : undefined} onClick={() => setTab('guide')}>
            Guide
          </button>
          <button type="button" className={tab === 'reference' ? 'tab on' : 'tab'} aria-current={tab === 'reference' ? 'page' : undefined} onClick={() => setTab('reference')}>
            Reference
          </button>
        </nav>
      </header>
      <div className="content">
        <div hidden={tab !== 'practice'}>
          <Lab filters={filters} restrict={restrict} inView={restrict ? restrict.size : null} addFilter={addFilter} resetFilters={() => setFilters([])} />
        </div>
        {tab === 'guide' ? (
          <Guide
            onOpen={(t) => {
              setTab(t);
              window.scrollTo(0, 0);
            }}
          />
        ) : null}
        {tab === 'reference' ? <Reference /> : null}
      </div>
      <footer className="foot">Fictional data &middot; Not affiliated with Aeries Software</footer>
    </div>
  );
}
