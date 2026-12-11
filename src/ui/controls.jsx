import { Collapsible } from '@base-ui/react/collapsible';
import { Select } from '@base-ui/react/select';
import { ChevronIcon, CheckIcon } from './icons.jsx';

/* A labelled row with a dropdown on the right. options: [value, text, swatch background]. */
export function Picker({ label, value, options, onChange }) {
  const items = Object.fromEntries(options.map(([v, t]) => [v, t]));
  return (
    <Select.Root value={value} items={items} onValueChange={(v) => v != null && onChange(v)}>
      <div className="pick-row">
        <Select.Label className="pick-label">{label}</Select.Label>
        <Select.Trigger className="pick-trigger">
          <Select.Value />
          <Select.Icon className="pick-chev"><ChevronIcon /></Select.Icon>
        </Select.Trigger>
      </div>
      <Select.Portal>
        <Select.Positioner className="pick-pos" side="bottom" align="end" sideOffset={8} alignItemWithTrigger={false}>
          <Select.Popup className="pick-popup">
            {options.map(([v, text, sw]) => (
              <Select.Item key={v} value={v} className="pick-item">
                <Select.ItemIndicator className="pick-check"><CheckIcon /></Select.ItemIndicator>
                <span className="pick-swatch" style={{ background: sw }} />
                <Select.ItemText>{text}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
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
