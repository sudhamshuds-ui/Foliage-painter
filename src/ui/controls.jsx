import { Slider } from '@base-ui/react/slider';
import { Collapsible } from '@base-ui/react/collapsible';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { Toggle } from '@base-ui/react/toggle';
import { store, useP, SLIDERS, fmt } from '../store.js';
import { ChevronIcon } from './icons.jsx';

/* A full-width fill bar: the whole row is the slider, label left, value right. */
export function FillSlider({ k, label }) {
  const d = SLIDERS[k];
  const value = useP((s) => s[k]);
  const onChange = (v) => {
    const s = store.getState();
    const patch = { [k]: v };
    if (k === 'tmin' && v > s.tmax) patch.tmax = v;
    if (k === 'tmax' && v < s.tmin) patch.tmin = v;
    store.setState(patch);
  };
  return (
    <Slider.Root className="fs" value={value} min={d.min} max={d.max} step={d.step} onValueChange={onChange} thumbAlignment="edge">
      <Slider.Control className="fs-control">
        <Slider.Track className="fs-track">
          <Slider.Indicator className="fs-fill" />
          <Slider.Thumb className="fs-thumb" aria-label={label || d.label} getAriaValueText={(_, v) => fmt(v, d.unit)} />
        </Slider.Track>
        <span className="fs-label" aria-hidden="true">{label || d.label}</span>
        <span className="fs-value" aria-hidden="true">{fmt(value, d.unit)}</span>
      </Slider.Control>
    </Slider.Root>
  );
}

/* Single-choice segmented control. An empty selection is ignored so one option always stays pressed. */
export function Segmented({ value, options, onChange, className = 'seg', label }) {
  return (
    <ToggleGroup className={className} value={[value]} aria-label={label} onValueChange={(v) => v.length && onChange(v[0])}>
      {options.map(([v, text, swatch]) => (
        <Toggle key={v} value={v} className="seg-item">
          {swatch && <i className="sw" style={{ background: swatch }} />}
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

/* Label on the left, Off / On on the right, like the reference panel. */
export function OnOff({ k, label }) {
  const on = useP((s) => s[k]);
  return (
    <div className="row">
      <span className="row-label">{label}</span>
      <Segmented
        className="seg seg-inline"
        label={label}
        value={on ? 'on' : 'off'}
        options={[['off', 'Off'], ['on', 'On']]}
        onChange={(v) => store.setState({ [k]: v === 'on' })}
      />
    </div>
  );
}

export function ValueRow({ label, children }) {
  return (
    <div className="row">
      <span className="row-label">{label}</span>
      <span className="row-value">{children}</span>
    </div>
  );
}

export function Section({ title, children, defaultOpen = true }) {
  return (
    <Collapsible.Root className="sec" defaultOpen={defaultOpen}>
      <Collapsible.Trigger className="sec-head">
        {title}
        <ChevronIcon className="sec-chev" />
      </Collapsible.Trigger>
      <Collapsible.Panel className="sec-panel">
        <div className="sec-body">{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
