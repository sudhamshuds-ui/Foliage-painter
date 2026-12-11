import { useLayoutEffect, useRef } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { Toggle } from '@base-ui/react/toggle';
import { ChevronIcon } from './icons.jsx';

/* Single-choice segmented control. An empty selection is ignored so one option always stays pressed.
   One indicator sits under the pressed option and glides to the next, so the change reads as a move. */
export function Segmented({ value, options, onChange, className = 'seg', label }) {
  const box = useRef(null), ind = useRef(null);
  useLayoutEffect(() => {
    const place = () => {
      const on = box.current?.querySelector('[data-pressed]');
      if (!on || !ind.current) return;
      ind.current.style.width = `${on.offsetWidth}px`;
      ind.current.style.transform = `translateX(${on.offsetLeft}px)`;
    };
    place();
    const ro = new ResizeObserver(place); ro.observe(box.current);
    return () => ro.disconnect();
  }, [value]);
  return (
    <ToggleGroup ref={box} className={className} value={[value]} aria-label={label} onValueChange={(v) => v.length && onChange(v[0])}>
      <span ref={ind} className="seg-ind" aria-hidden="true" />
      {options.map(([v, text, Icon]) => (
        <Toggle key={v} value={v} className="seg-item">
          {Icon && <Icon className="seg-icon" />}
          <span className="seg-label">{text}</span>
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
