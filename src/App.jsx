import { useEffect, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { Toggle } from '@base-ui/react/toggle';
import { createEngine } from './engine.js';
import { store, useP } from './store.js';
import { ASSETS, BY_ID, GROUPS, SEASONS } from './data.js';
import { Picker, Section } from './ui/controls.jsx';
import { CloseIcon, LeafIcon, EraserIcon } from './ui/icons.jsx';

const HINT = { brush: 'Drag to paint a patch', tree: 'Click or drag to plant', single: 'Click to place', line: 'Drag to lay a row' };
const narrow = () => typeof innerWidth === 'number' && innerWidth < 640;

export default function App() {
  const viewRef = useRef(null);
  const engine = useRef(null);
  const status = useP((s) => s.status);

  useEffect(() => {
    try {
      engine.current = createEngine(viewRef.current);
      store.setState({ status: 'ready' });
    } catch (e) {
      console.error(e);
      store.setState({ status: 'error' });
    }
    return () => engine.current?.dispose();
  }, []);

  return (
    <>
      <div className="view" ref={viewRef} />
      {status === 'loading' && <div className="boot">Loading the garden…</div>}
      {status === 'error' && <div className="boot">WebGL is not available in this browser.</div>}
      <Dock engine={engine} />
      <Panel />
      <Toaster position="bottom-center" offset={16} toastOptions={{ className: 'toast' }} />
    </>
  );
}

function Dock({ engine }) {
  const canUndo = useP((s) => s.canUndo);
  const erase = useP((s) => s.erase);
  const clear = () => {
    if (engine.current?.clear()) toast('Garden cleared', { action: { label: 'Undo', onClick: () => engine.current?.undo() } });
  };
  return (
    <div className="dock">
      <button className="pill" disabled={!canUndo} onClick={() => engine.current?.undo()}>Undo</button>
      <Toggle className="pill" pressed={erase} onPressedChange={(v) => store.setState({ erase: v })}>
        <EraserIcon /> Erase
      </Toggle>
      <button className="pill" onClick={clear}>Clear</button>
      <button className="pill" onClick={() => engine.current?.home()}>Reset view</button>
    </div>
  );
}

function Panel() {
  const [open, setOpen] = useState(() => !narrow());
  if (!open)
    return (
      <button className="panel-open" onClick={() => setOpen(true)}>
        <LeafIcon /> Assets
      </button>
    );
  return (
    <aside className="panel" aria-label="Assets">
      <header className="panel-head">
        <h1>Foliage painter</h1>
        <button className="icon-btn" aria-label="Hide assets" onClick={() => setOpen(false)}>
          <CloseIcon />
        </button>
      </header>
      <div className="panel-scroll">
        <Seasons />
        <Hint />
        {GROUPS.map((g) => (
          <Section key={g} title={g}>
            <AssetGrid group={g} />
          </Section>
        ))}
      </div>
    </aside>
  );
}

/* a small strip of each season's colours, shown beside its name */
const SWATCH = {
  spring: 'linear-gradient(90deg, #8fc46a, #c6dd7a 45%, #f2b8c8)',
  summer: 'linear-gradient(90deg, #3f7a3a, #7fae4c 50%, #f1d36a)',
  monsoon: 'linear-gradient(90deg, #4b6a73, #7fa39f 50%, #c9d6d8)',
  autumn: 'linear-gradient(90deg, #a8452c, #e2873a 50%, #f1c75a)',
  winter: 'linear-gradient(90deg, #9fb3c9, #dbe5ef 50%, #ffffff)',
};
function Seasons() {
  const season = useP((s) => s.season);
  return (
    <Picker
      label="Season"
      value={season}
      options={Object.entries(SEASONS).map(([k, v]) => [k, v.n, SWATCH[k]])}
      onChange={(v) => store.setState({ season: v })}
    />
  );
}

function Hint() {
  const asset = useP((s) => s.asset);
  const erase = useP((s) => s.erase);
  const st = useP((s) => s.stats);
  const a = BY_ID[asset];
  return (
    <p className="hint" aria-live="polite">
      <span>
        <b>{erase ? 'Eraser' : a.name}</b> · {erase ? 'Drag to remove' : HINT[a.place]}
      </span>
      <span>{st.p + st.tr + st.st} placed</span>
    </p>
  );
}

function AssetGrid({ group }) {
  const asset = useP((s) => s.asset);
  const erase = useP((s) => s.erase);
  const thumbs = useP((s) => s.thumbs);
  return (
    <div className="assets">
      {ASSETS.filter((a) => a.group === group).map((a) => (
        <button key={a.id} className="asset" aria-pressed={!erase && asset === a.id} onClick={() => store.setState({ asset: a.id, erase: false })}>
          <span className="asset-img">{thumbs[a.id] && <img src={thumbs[a.id]} alt="" draggable="false" />}</span>
          <span className="asset-name">{a.name}</span>
        </button>
      ))}
    </div>
  );
}
