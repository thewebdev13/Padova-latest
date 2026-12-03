'use client';
import { useState, useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { fixedMenuStyleFromRect } from '@/lib/fixed-menu-style';
import { searchableDropdownOpensFor } from '@/lib/searchable-dropdown-policy';
import { freeTextCommitValue } from '@/lib/free-text-select';
type Option = {
  value: string;
  label: string;
  keywords?: string[];
  detail?: string;
  badge?: string;
  /** Optional section header (e.g. MAIN WAYS / WEBSITES). */
  group?: string;
};
export default function SearchableSelect({
  id,
  options,
  value,
  required,
  autoFocus,
  label: accessibleLabel,
  onChange,
  onSearch,
  onAdd,
  addLabel,
  addDisabled,
  emptyLabel,
  placeholder = 'Search and select…',
  hideCount = false,
  allowClear,
  /** Place/route pickers: typed text is a valid value (no forced list pick). */
  freeText = false,
  /** Extra footer when results are truncated (e.g. “+ 30 more – type to search”). */
  moreHint,
}: {
  id: string;
  options: Option[];
  value: string;
  required?: boolean;
  autoFocus?: boolean;
  label?: string;
  onChange: (value: string) => void;
  onSearch?: (query: string) => void;
  onAdd?: (query: string) => void;
  addLabel?: (query: string) => string;
  addDisabled?: boolean;
  emptyLabel?: string;
  /** Overrides the default “Search and select…” affordance. */
  placeholder?: string;
  hideCount?: boolean;
  /** Show an in-field clear control when a value is selected. Defaults to !required. */
  allowClear?: boolean;
  freeText?: boolean;
  moreHint?: string;
}) {
  const frequencies = new Map<string, number>();
  for (const option of options)
    frequencies.set(option.label, (frequencies.get(option.label) ?? 0) + 1);
  const choices = options.map((option) => ({
    ...option,
    label:
      (frequencies.get(option.label) ?? 0) > 1
        ? `${option.label} · ${option.value.slice(-6)}`
        : option.label,
  }));
  const label = (key: string) => choices.find((option) => option.value === key)?.label ?? '';
  // freeText place/route pickers keep the typed value even when it is not yet in options.
  const selectedLabel = label(value) || (freeText && value ? value : '');
  const [text, setText] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | undefined>();
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const committed = useRef(value);
  const blurClose = useRef<number | null>(null);
  useEffect(() => {
    // freeText: while the menu is open the user owns the input — never wipe mid-type.
    if (freeText && open) return;
    if (value !== committed.current) {
      committed.current = value;
      // Do not wipe the field to blank when the id arrives before the option row —
      // intake continue-draft used to flash empty until a slow directory fetch finished.
      if (selectedLabel || !value) setText(selectedLabel);
      input.current?.setCustomValidity('');
      return;
    }
    // Intake may set the id before the matching option row is merged in.
    if (value && selectedLabel && !open) {
      setText((prev) => (prev === selectedLabel ? prev : selectedLabel));
    }
  }, [value, selectedLabel, open, freeText]);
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
  }, [open, text, choices.length]);
  useEffect(() => {
    return () => {
      if (blurClose.current != null) window.clearTimeout(blurClose.current);
    };
  }, []);
  const query = text === selectedLabel ? '' : text.trim().toLocaleLowerCase();
  const matches = choices.filter((option) =>
    [option.label, option.detail ?? '', ...(option.keywords ?? [])].some((term) =>
      term.toLocaleLowerCase().includes(query),
    ),
  );
  const visible = matches.slice(0, 50);
  const pick = (option: Option) => {
    if (blurClose.current != null) window.clearTimeout(blurClose.current);
    committed.current = option.value;
    setText(option.label);
    input.current?.setCustomValidity('');
    onChange(option.value);
    setOpen(false);
  };
  const canClear = (allowClear ?? !required) && !!value;
  const clearValue = () => {
    if (blurClose.current != null) window.clearTimeout(blurClose.current);
    committed.current = '';
    setText('');
    input.current?.setCustomValidity('');
    onChange('');
    onSearch?.('');
    setOpen(false);
    input.current?.focus();
  };
  return (
    <div
      className={`search-select${open ? ' is-open' : ''}${canClear ? ' has-clear' : ''}`}
    >
      <div className="search-select-control">
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-label={accessibleLabel}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-activedescendant={open && visible[active] ? `${id}-option-${active}` : undefined}
          type="text"
          autoComplete="off"
          autoFocus={autoFocus}
          required={required}
          value={text}
          title={text || undefined}
          placeholder={placeholder}
          onFocus={(e) => {
            if (blurClose.current != null) window.clearTimeout(blurClose.current);
            // Plan Do-now: do not open dropdowns on tab focus alone — covers the screen
            // and makes it easy to pick the wrong record. Click / type / arrows open.
            e.target.select();
            onSearch?.('');
            if (searchableDropdownOpensFor('focus')) {
              setOpen(true);
              setActive(0);
            }
          }}
          onBlur={() => {
            // Delay close so option onMouseDown/onClick can commit the selection.
            blurClose.current = window.setTimeout(() => {
              const activeEl = document.activeElement;
              if (results.current?.contains(activeEl)) return;
              setOpen(false);
              if (freeText && input.current) {
                const nextVal = freeTextCommitValue(input.current.value, choices);
                if (nextVal !== value) {
                  committed.current = nextVal;
                  setText(nextVal ? label(nextVal) || nextVal : '');
                  onChange(nextVal);
                } else if (nextVal) {
                  setText(label(nextVal) || nextVal);
                }
              }
            }, 250);
          }}
          onClick={(e) => {
            e.currentTarget.select();
            setOpen(true);
            setActive(0);
          }}
          onChange={(e) => {
            const next = e.target.value;
            onSearch?.(next);
            const found = choices.find((option) => option.label === next);
            setText(next);
            setOpen(true);
            setActive(0);
            if (freeText) {
              // Defer parent onChange until blur / Enter / pick — per-keystroke
              // parent updates were resetting the cursor (typing felt stuck).
              e.target.setCustomValidity('');
              return;
            }
            committed.current = found?.value ?? '';
            // When Add-new is allowed, typing a custom value is valid until Add is clicked.
            e.target.setCustomValidity(
              next && !found && !onAdd ? 'Select a record from the results below.' : '',
            );
            onChange(found?.value ?? '');
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActive((index) =>
                Math.max(
                  0,
                  Math.min(
                    visible.length - (onAdd || freeText ? 0 : 1),
                    index + (e.key === 'ArrowDown' ? 1 : -1),
                  ),
                ),
              );
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (freeText) {
                if (open && visible[active] && (query || text !== selectedLabel)) {
                  pick(visible[active]);
                  return;
                }
                const nextVal = freeTextCommitValue(text, choices);
                if (!nextVal) {
                  setOpen(false);
                  return;
                }
                committed.current = nextVal;
                setText(label(nextVal) || nextVal);
                onChange(nextVal);
                if (!choices.some((option) => option.value === nextVal)) onAdd?.(nextVal);
                setOpen(false);
                return;
              }
              if (!open) return;
              // Exact typing already committed this record. Keep it instead of
              // replacing it with the first unfiltered option on Enter.
              if (value && text === label(value)) {
                setOpen(false);
                return;
              }
              if (visible[active]) pick(visible[active]);
              else if (onAdd && !addDisabled) {
                onAdd(query ? text.trim() : '');
                setOpen(false);
              }
            }
            if (e.key === 'Escape' && open) {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
        />
        {canClear ? (
          <button
            type="button"
            className="search-select-clear"
            aria-label={`Clear ${accessibleLabel ?? 'selection'}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={clearValue}
          >
            ×
          </button>
        ) : null}
        <button
          type="button"
          className="search-select-toggle"
          aria-label={`Show choices for ${accessibleLabel ?? id.replace('f-', '').replaceAll('_', ' ')}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const next = !open;
            input.current?.focus();
            setOpen(next);
          }}
        >
          ▾
        </button>
      </div>
      {open && (
        <div className="search-select-results" ref={results} style={menuStyle}>
          <div
            id={`${id}-options`}
            role="listbox"
            aria-label={`${accessibleLabel ?? 'Matching records'} choices`}
          >
            {visible.map((option, index) => {
              const prevGroup = index > 0 ? visible[index - 1]?.group : undefined;
              const showGroup = option.group && option.group !== prevGroup;
              return (
                <div key={`${option.value || 'empty'}:${option.label}:${index}`}>
                  {showGroup ? (
                    <div className="search-select-group" role="presentation">
                      {option.group}
                    </div>
                  ) : null}
                  <button
                    id={`${id}-option-${index}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={value === option.value}
                    className={index === active ? 'active' : ''}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(option)}
                  >
                    <span className="select-option-copy">
                      <span>
                        {value === option.value ? '✓ ' : ''}
                        {option.label}
                      </span>
                      {option.detail && <small>{option.detail}</small>}
                    </span>
                    {option.badge && (
                      <strong className="select-option-badge">{option.badge}</strong>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
          {onAdd && (
            <button
              type="button"
              className="select-add-action"
              disabled={addDisabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onAdd(query ? text.trim() : '');
                setOpen(false);
              }}
            >
              + {addLabel?.(query ? text.trim() : '') ?? 'Add new'}
            </button>
          )}
          {(moreHint && matches.length > 0) || !hideCount || !matches.length ? (
            <div className="search-select-hint" role="status">
              {matches.length
                ? moreHint && !query
                  ? moreHint
                  : `${matches.length} match${matches.length === 1 ? '' : 'es'}${matches.length > 50 ? ' · showing 50; type to narrow' : ''}`
                : emptyLabel ||
                  (options.length
                    ? 'No matching records. Try another name.'
                    : 'No records yet. Add the required record first.')}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
