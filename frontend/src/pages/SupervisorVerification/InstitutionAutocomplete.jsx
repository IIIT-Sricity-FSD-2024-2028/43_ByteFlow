/**
 * Institution picker.
 *
 * Debounced search against GET /reference/institutions. The selected value is
 * an explicit choice; a typed-but-unselected value becomes a "not listed"
 * free-text institution, which the backend flags for manual review rather than
 * silently accepting as catalogue data.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { verificationApi } from './verificationApi';
import styles from './SupervisorVerification.module.css';

export default function InstitutionAutocomplete({
  value,
  state,
  onChange,
  onStateChange,
  invalid,
  disabled,
  describedBy,
}) {
  const listId = useId();
  const [query, setQuery] = useState(value?.institutionName || '');
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [notListed, setNotListed] = useState(
    Boolean(value?.institutionName && !value?.institutionId),
  );
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  // Keep the box in sync when the parent hydrates from an existing record.
  useEffect(() => {
    setQuery(value?.institutionName || '');
    setNotListed(Boolean(value?.institutionName && !value?.institutionId));
  }, [value?.institutionName, value?.institutionId]);

  useEffect(() => {
    function onDocumentClick(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocumentClick);
    return () => document.removeEventListener('mousedown', onDocumentClick);
  }, []);

  useEffect(() => {
    if (notListed) {
      setOptions([]);
      return;
    }
    const term = query.trim();
    if (term.length < 3) {
      setOptions([]);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const rows = await verificationApi.institutions(term, state || undefined);
        setOptions(Array.isArray(rows) ? rows : []);
        setOpen(true);
      } catch {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, state, notListed]);

  function selectInstitution(institution) {
    setQuery(institution.name);
    setOpen(false);
    setActiveIndex(-1);
    setNotListed(false);
    onChange({
      institutionId: institution.id,
      institutionName: institution.name,
    });
    if (institution.state && onStateChange) onStateChange(institution.state);
  }

  function clearSelection() {
    onChange({ institutionId: null, institutionName: '' });
    setQuery('');
    setNotListed(false);
    setOptions([]);
  }

  function handleKeyDown(event) {
    if (!open || !options.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, options.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectInstitution(options[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className={styles['autocomplete-wrap']} ref={containerRef}>
      <div className={styles['autocomplete-input-row']}>
        <input
          type="text"
          id="institution"
          className={styles['form-input']}
          placeholder="Start typing your university or college…"
          value={query}
          disabled={disabled}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            setNotListed(false);
            // Typing invalidates a previous selection until it is re-picked.
            if (value?.institutionId) onChange({ institutionId: null, institutionName: next });
            else onChange({ institutionId: null, institutionName: next });
          }}
          onFocus={() => query.trim().length >= 3 && setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {value?.institutionId ? (
          <span className={styles['autocomplete-confirmed']} title="Selected from the list">
            ✓ listed
          </span>
        ) : null}
      </div>

      {open && options.length > 0 ? (
        <ul className={styles['autocomplete-list']} id={listId} role="listbox">
          {options.map((institution, index) => (
            <li
              key={institution.id}
              role="option"
              aria-selected={index === activeIndex}
              className={`${styles['autocomplete-item']} ${
                index === activeIndex ? styles['autocomplete-item-active'] : ''
              }`}
              onMouseDown={(event) => {
                event.preventDefault();
                selectInstitution(institution);
              }}
            >
              <span className={styles['autocomplete-name']}>{institution.name}</span>
              <span className={styles['autocomplete-meta']}>
                {institution.state}
                {institution.type ? ` · ${institution.type}` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {open && !loading && query.trim().length >= 3 && options.length === 0 ? (
        <p className={styles['autocomplete-empty']}>
          No match in the reference list.
        </p>
      ) : null}

      <div className={styles['autocomplete-footnote']}>
        {value?.institutionId ? (
          <>
            Selected from the supported list.
            <button type="button" className={styles['link-button']} onClick={clearSelection}>
              Change
            </button>
          </>
        ) : (
          <label className={styles['checkbox-inline']}>
            <input
              type="checkbox"
              checked={notListed}
              disabled={disabled}
              onChange={(event) => {
                setNotListed(event.target.checked);
                if (event.target.checked) {
                  onChange({ institutionId: null, institutionName: query });
                  setOptions([]);
                  setOpen(false);
                }
              }}
            />
            My institution is not listed
          </label>
        )}
      </div>

      {notListed ? (
        <p className={styles['field-hint-warn']}>
          Free-text institutions are accepted, but the application will be flagged for
          manual review by the verification team.
        </p>
      ) : null}
    </div>
  );
}
