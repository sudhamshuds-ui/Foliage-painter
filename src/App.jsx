import { useEffect, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { Toggle } from '@base-ui/react/toggle';
import { createEngine } from './engine.js';
import { store, useP, pickParams, loadJSON, saveJSON } from './store.js';
import { PAL, SP } from './data.js';
import { FillSlider, Segmented, OnOff, ValueRow, Section } from './ui/controls.jsx';
import { ClipboardIcon, PlusIcon, GridIcon, CloseIcon, SlidersIcon } from './ui/icons.jsx';

const TOOLS = [
  ['bed', 'Bed', 'Drag to plant'],
  ['path', 'Path', 'Click to drop rings'],
  ['tree', 'Trees', 'Click or drag to plant'],
  ['stone', 'Stones', 'Click to place'],
  ['erase', 'Erase', 'Drag to remove'],
];
const MAX_VERSIONS = 9;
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
      <ToolBar />
      <Dock engine={engine} />
      <Panel engine={engine} />
      <Toaster position="bottom-center" offset={16} toastOptions={{ className: 'toast' }} />
    </>
  );
}

function ToolBar() {
  const tool = useP((s) => s.tool);
  return (
    <div className="toolbar">
      <Segmented className="seg seg-tools" label="Tool" value={tool} options={TOOLS.map(([v, l]) => [v, l])} onChange={(v) => store.setState({ tool: v })} />
    </div>
  );
}

function Dock({ engine }) {
  const canUndo = useP((s) => s.canUndo);
  const clear = () => {
    if (engine.current?.clear()) toast('Garden cleared', { action: { label: 'Undo', onClick: () => engine.current?.undo() } });
  };
  return (
    <div className="dock">
      <button className="pill" disabled={!canUndo} onClick={() => engine.current?.undo()}>Undo</button>
      <button className="pill" onClick={clear}>Clear</button>
      <button className="pill" onClick={() => engine.current?.home()}>Reset view</button>
    </div>
  );
}

function Panel({ engine }) {
  const [open, setOpen] = useState(() => !narrow());
  const tool = useP((s) => s.tool);
  const meta = TOOLS.find((t) => t[0] === tool);

  if (!open)
    return (
      <button className="panel-open" onClick={() => setOpen(true)}>
        <SlidersIcon /> Settings
      </button>
    );

  return (
    <aside className="panel" aria-label="Settings">
      <header className="panel-head">
        <h1>Foliage painter</h1>
        <button className="icon-btn" aria-label="Hide settings" onClick={() => setOpen(false)}>
          <CloseIcon />
        </button>
      </header>
      <div className="panel-scroll">
        <CopyButton />
        <Versions engine={engine} />
        <div className="divider" />
        <Garden meta={meta} />
        {tool === 'path' && <PathRings engine={engine} />}
        {(tool === 'bed' || tool === 'path') && <BedSections />}
        {tool === 'tree' && <TreeSections />}
        {tool === 'stone' && <StoneSections />}
        {tool === 'erase' && <EraseSections />}
        <SceneSection />
      </div>
    </aside>
  );
}

function CopyButton() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(pickParams(store.getState()), null, 2));
      toast('Parameters copied');
    } catch {
      toast("Couldn't reach the clipboard", { description: 'Your browser blocked it for this page.' });
    }
  };
  return (
    <button className="primary" onClick={copy}>
      <ClipboardIcon /> Copy parameters
    </button>
  );
}

function Versions({ engine }) {
  const [versions, setVersions] = useState(() => (Array.isArray(loadJSON('fp-versions-v1')) ? loadJSON('fp-versions-v1') : []));
  const [show, setShow] = useState(true);
  const [active, setActive] = useState(null);

  const persist = (list) => {
    if (saveJSON('fp-versions-v1', list)) {
      setVersions(list);
      return true;
    }
    toast("Couldn't save the version", { description: 'Browser storage is full. Delete an older version and try again.' });
    return false;
  };
  const save = () => {
    const snap = engine.current?.snapshot();
    if (!snap) return;
    const n = (versions.at(-1)?.n || 0) + 1;
    const v = { id: Date.now(), n, thumb: snap.thumb, items: snap.items, params: pickParams(store.getState()) };
    if (persist([...versions, v].slice(-MAX_VERSIONS))) {
      setActive(v.id);
      setShow(true);
    }
  };
  const load = (v) => {
    engine.current?.load(v.items);
    store.getState().applyParams(v.params);
    setActive(v.id);
    toast(`Loaded V${v.n}`, { action: { label: 'Undo', onClick: () => engine.current?.undo() } });
  };
  const remove = (v) => {
    persist(versions.filter((x) => x.id !== v.id));
    if (active === v.id) setActive(null);
  };

  return (
    <>
      <div className="vbar">
        <button className="soft grow" onClick={save}>
          <PlusIcon /> Save version
        </button>
        <Toggle className="soft icon-btn square" pressed={show} onPressedChange={setShow} aria-label="Show saved versions">
          <GridIcon />
        </Toggle>
      </div>
      {show && versions.length > 0 && (
        <ul className="versions">
          {versions.map((v) => (
            <li key={v.id} className="vtile" data-active={active === v.id || undefined}>
              <button className="vthumb" onClick={() => load(v)} aria-label={`Load version ${v.n}`}>
                <img src={v.thumb} alt="" />
              </button>
              <span className="vname">V{v.n}</span>
              <button className="vdel" aria-label={`Delete version ${v.n}`} onClick={() => remove(v)}>
                <CloseIcon width={12} height={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {show && versions.length === 0 && <p className="note">Saved versions keep the garden and every setting, with a thumbnail.</p>}
    </>
  );
}

function Garden({ meta }) {
  const s = useP((st) => st.stats);
  return (
    <>
      <ValueRow label={meta[1] === 'Bed' ? 'Bed brush' : meta[1]}>{meta[2]}</ValueRow>
      <ValueRow label="Garden">
        {s.p.toLocaleString()} plants · {s.tr} trees · {s.st} stones
      </ValueRow>
    </>
  );
}

function PathRings({ engine }) {
  const rings = useP((s) => s.rings);
  return (
    <Section title="Path rings">
      <ValueRow label="Placed">{rings || 'None yet'}</ValueRow>
      <p className="note">
        {rings
          ? 'Drag a ring to move it. Brush or [ ] sizes the selected ring, Delete removes it, Enter plants.'
          : 'Click the ground to drop rings along a curve. The bed follows the curve and each ring sets its width.'}
      </p>
      <div className="vbar">
        <button className="primary grow" disabled={!rings} onClick={() => engine.current?.fillPath()}>Plant path</button>
        <button className="soft" disabled={!rings} onClick={() => engine.current?.clearRings()}>Clear rings</button>
      </div>
    </Section>
  );
}

function BedSections() {
  const pal = useP((s) => s.pal);
  return (
    <>
      <Section title="Brush">
        {['brush', 'density', 'size', 'height', 'vary'].map((k) => <FillSlider key={k} k={k} />)}
      </Section>
      <Section title="Palette">
        <Segmented
          className="seg seg-grid"
          label="Palette"
          value={pal}
          options={Object.entries(PAL).map(([k, p]) => [k, p.n, p.flower[0]])}
          onChange={(v) => store.getState().setPalette(v)}
        />
      </Section>
      <Section title="Mix">
        {['shrub', 'flower', 'grass', 'spire', 'ground'].map((k) => <FillSlider key={k} k={k} />)}
      </Section>
    </>
  );
}

function TreeSections() {
  const sp = useP((s) => s.sp);
  return (
    <>
      <Section title="Species">
        <Segmented
          className="seg seg-grid"
          label="Species"
          value={sp}
          options={[...Object.entries(SP).map(([k, s]) => [k, s.n, s.leaf[1]]), ['mix', 'Mix']]}
          onChange={(v) => store.setState({ sp: v })}
        />
      </Section>
      <Section title="Shape">
        {['tmin', 'tmax', 'crown', 'spacing', 'tbrush'].map((k) => <FillSlider key={k} k={k} />)}
      </Section>
    </>
  );
}

function StoneSections() {
  const stone = useP((s) => s.stone);
  const ssize = useP((s) => s.ssize);
  return (
    <Section title="Stones">
      <Segmented
        className="seg seg-grid"
        label="Arrangement"
        value={stone}
        options={[['standing', 'Standing'], ['trio', 'Trio'], ['heap', 'Heap'], ['pebbles', 'Pebbles']]}
        onChange={(v) => store.setState({ stone: v })}
      />
      <div className="row">
        <span className="row-label">Size</span>
        <Segmented className="seg seg-inline" label="Size" value={ssize} options={[['S', 'S'], ['M', 'M'], ['L', 'L']]} onChange={(v) => store.setState({ ssize: v })} />
      </div>
    </Section>
  );
}

function EraseSections() {
  const ef = useP((s) => s.ef);
  return (
    <Section title="Eraser">
      <Segmented
        className="seg seg-grid"
        label="Erase"
        value={ef}
        options={[['all', 'All'], ['p', 'Plants'], ['tr', 'Trees'], ['st', 'Stones']]}
        onChange={(v) => store.setState({ ef: v })}
      />
      <FillSlider k="ebrush" />
    </Section>
  );
}

function StyleRow() {
  const style = useP((s) => s.style);
  return (
    <div className="row">
      <span className="row-label">Style</span>
      <Segmented
        className="seg seg-inline"
        label="Style"
        value={style}
        options={[['paint', 'Painterly'], ['poly', 'Low-poly']]}
        onChange={(v) => store.setState({ style: v })}
      />
    </div>
  );
}

function SceneSection() {
  const windOn = useP((s) => s.windOn);
  return (
    <Section title="Scene">
      <StyleRow />
      <FillSlider k="sun" />
      <FillSlider k="elev" />
      <OnOff k="shadows" label="Shadows" />
      <OnOff k="grid" label="Grid" />
      <OnOff k="windOn" label="Wind" />
      {windOn && <FillSlider k="wind" label="Wind strength" />}
    </Section>
  );
}
