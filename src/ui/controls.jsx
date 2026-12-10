import { Collapsible } from '@base-ui/react/collapsible';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { Toggle } from '@base-ui/react/toggle';
import { ChevronIcon } from './icons.jsx';

/* Single-choice segmented control. An empty selection is ignored so one option always stays pressed. */
export function Segmented({ value, options, onChange, className = 'seg', label }) {
  return (
    <ToggleGroup className={className} value={[value]} aria-label={label} onValueChange={(v) => v.length && onChange(v[0])}>
      {options.map(([v, text]) => (
        <Toggle key={v} value={v} className="seg-item">
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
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
