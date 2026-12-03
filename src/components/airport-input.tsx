'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { fixedMenuStyleFromRect } from '@/lib/fixed-menu-style';
import { searchableDropdownOpensFor } from '@/lib/searchable-dropdown-policy';
import {
  ENTRY_SEARCH_DEBOUNCE_MS,
  recentPlaces,
  rememberRecentPlace,
} from '@/lib/entry-search';

const airports = [
  ['EWR', 'Newark'],
  ['JFK', 'New York JFK'],
  ['LGA', 'New York LaGuardia'],
  ['TLV', 'Tel Aviv'],
  ['ATH', 'Athens'],
  ['LHR', 'London Heathrow'],
  ['CDG', 'Paris Charles de Gaulle'],
  ['MAD', 'Madrid'],
  ['FCO', 'Rome Fiumicino'],
  ['MXP', 'Milan Malpensa'],
  ['HKG', 'Hong Kong'],
  ['DXB', 'Dubai'],
  ['MIA', 'Miami'],
  ['LAX', 'Los Angeles'],
  ['ORD', 'Chicago O’Hare'],
  ['BOS', 'Boston'],
  ['AMS', 'Amsterdam'],
  ['ZRH', 'Zurich'],
];

export default function AirportInput({
  id,
  label,
  value,
  onChange,
  hideLabel = false,
  placeholder = 'Airport code or name',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Mock Simple From/To row — label is aria-only so the shell stays one field tall. */
  hideLabel?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  // Local text keeps typing responsive — parent updates are debounced (select is immediate).
  const [text, setText] = useState(value);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | undefined>();
  const input = useRef<HTMLInputElement>(null);
  const blurClose = useRef<number | null>(null);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (blurClose.current != null) window.clearTimeout(blurClose.current);
      if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const q = text.trim().toLowerCase();
  const recent = recentPlaces('airports');
  const choices = [
    ...recent
      .filter((code) => !q || code.toLowerCase().includes(q))
      .map((code) => {
        const hit = airports.find(([c]) => c === code);
        return hit ?? ([code, code] as [string, string]);
      }),
    ...airports.filter(
      ([code, name]) =>
        (!searching || `${code} ${name}`.toLowerCase().includes(q)) &&
        !recent.includes(code),
    ),
  ].sort((a, b) => Number(b[0] === value) - Number(a[0] === value));

  const commit = (next: string, immediate = false) => {
    const code = String(next || '')
      .trim()
      .toUpperCase();
    setText(code);
    if (immediate) {
      if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
      if (code) rememberRecentPlace('airports', code);
      onChange(code);
      return;
    }
    if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      onChange(code);
    }, ENTRY_SEARCH_DEBOUNCE_MS);
  };

  useLayoutEffect(() => {
    if (!open || !input.current) {
      setMenuStyle(undefined);
      return;
    }
    const place = () => {
      const rect = input.current?.getBoundingClientRect();
      if (!rect) return;
      setMenuStyle(fixedMenuStyleFromRect(rect));
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, text]);

  return (
    <div
      className={`form-field search-select${open ? ' is-open' : ''}${hideLabel ? ' airport-input-compact' : ''}`}
    >
      {hideLabel ? null : <label htmlFor={id}>{label}</label>}
      <input
        ref={input}
        id={id}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-airports`}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onFocus={(e) => {
          if (blurClose.current != null) window.clearTimeout(blurClose.current);
          e.target.select();
          setSearching(false);
          if (searchableDropdownOpensFor('focus')) setOpen(true);
        }}
        onClick={(e) => {
          e.currentTarget.select();
          setSearching(false);
          if (searchableDropdownOpensFor('click')) setOpen(true);
        }}
        onBlur={(e) => {
          const next = e.currentTarget.value;
          blurClose.current = window.setTimeout(() => {
            setOpen(false);
            const same = next.trim().toUpperCase() === String(value || '').trim().toUpperCase();
            if (!same) commit(next, true);
          }, 250);
        }}
        onChange={(e) => {
          setSearching(true);
          if (searchableDropdownOpensFor('change')) setOpen(true);
          commit(e.target.value.toUpperCase(), false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (searchableDropdownOpensFor('arrow')) setOpen(true);
          }
          if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            if (open && choices[0]) {
              commit(choices[0][0], true);
              setOpen(false);
            }
          }
        }}
      />
      {open && (
        <div
          className="search-select-results"
          id={`${id}-airports`}
          role="listbox"
          style={menuStyle}
        >
          {choices.map(([code, name]) => (
            <button
              key={code}
              type="button"
              role="option"
              aria-selected={code === value || code === text}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (blurClose.current != null) window.clearTimeout(blurClose.current);
                commit(code, true);
                setOpen(false);
              }}
            >
              {code === value || code === text ? '✓ ' : ''}
              {code} · {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
