// FilterSheet.tsx
// Bottom sheet for weather criteria. Changes apply live so the grid and the
// match count update while adjusting.

import { useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  CRITERIA_PRESETS,
  EMPTY_CRITERIA,
  type WeatherCriteria,
} from '../../../utils/weatherFilter';
import useModal from '../../../utils/useModal';
import useDragToDismiss from '../../../utils/useDragToDismiss';
import './FilterSheet.scss';

interface FilterSheetProps {
  isOpen: boolean;
  onClose: () => void;
  criteria: WeatherCriteria;
  onChange: (criteria: WeatherCriteria) => void;
  /** How much matches, e.g. "12 days · 5 places" */
  countText: string;
  /** The close button, e.g. "Show 12 days" */
  showText: string;
}

const AMOUNT_OPTIONS: { label: string; value: number | undefined }[] = [
  { label: 'Any', value: undefined },
  { label: 'None', value: 0 },
  { label: '≤0.05"', value: 0.05 },
  { label: '≤0.1"', value: 0.1 },
  { label: '≤0.25"', value: 0.25 },
];

const TEMP_STEP = 5;

interface TempInputProps {
  label: string;
  value: number | undefined;
  placeholder: string;
  /** Starting point when stepping from an empty field */
  stepFrom: number;
  onChange: (v: number | undefined) => void;
}

function TempInput({
  label,
  value,
  placeholder,
  stepFrom,
  onChange,
}: TempInputProps) {
  const step = (delta: number) => {
    onChange((value ?? stepFrom) + (value === undefined ? 0 : delta));
  };
  return (
    <div className='temp-input'>
      <button
        type='button'
        className='temp-input__step'
        onClick={() => step(-TEMP_STEP)}
        aria-label={`${label} down`}
      >
        −
      </button>
      <input
        type='number'
        inputMode='numeric'
        aria-label={label}
        placeholder={placeholder}
        value={value ?? ''}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === '' ? undefined : Number(raw));
        }}
      />
      <button
        type='button'
        className='temp-input__step'
        onClick={() => step(TEMP_STEP)}
        aria-label={`${label} up`}
      >
        +
      </button>
    </div>
  );
}

function FilterSheet({
  isOpen,
  onClose,
  criteria,
  onChange,
  countText,
  showText,
}: FilterSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useModal(isOpen, sheetRef, onClose);
  const drag = useDragToDismiss(sheetRef, onClose);

  const set = (patch: Partial<WeatherCriteria>) =>
    onChange({ ...criteria, ...patch });

  const chance = criteria.maxPrecipChance;

  return createPortal(
    <div
      className={`filter-backdrop ${isOpen ? 'open' : ''}`}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-hidden={!isOpen}
    >
      <div
        ref={sheetRef}
        className='filter-sheet'
        role='dialog'
        aria-modal='true'
        aria-label='Filter by weather'
        tabIndex={-1}
      >
        {/* Drag down here to close */}
        <div className='filter-sheet__handle' {...drag}>
          <div className='filter-sheet__grabber' />
          <div className='filter-sheet__header'>
            <h2>Filter by weather</h2>
            <span className='filter-sheet__count' aria-live='polite'>
              {countText}
            </span>
          </div>
        </div>

        <div className='filter-sheet__body'>
          <div className='filter-presets'>
            {CRITERIA_PRESETS.map((p) => (
              <button
                key={p.label}
                type='button'
                className='filter-chip'
                onClick={() => onChange({ ...p.criteria })}
              >
                {p.label}
              </button>
            ))}
          </div>

          <fieldset className='filter-group'>
            <legend>High temp (°F)</legend>
            <div className='filter-range'>
              <TempInput
                label='High at least'
                placeholder='min'
                stepFrom={60}
                value={criteria.highMin}
                onChange={(v) => set({ highMin: v })}
              />
              <span className='filter-range__to'>to</span>
              <TempInput
                label='High at most'
                placeholder='max'
                stepFrom={85}
                value={criteria.highMax}
                onChange={(v) => set({ highMax: v })}
              />
            </div>
          </fieldset>

          <fieldset className='filter-group'>
            <legend>Low temp (°F)</legend>
            <div className='filter-range'>
              <TempInput
                label='Low at least'
                placeholder='min'
                stepFrom={32}
                value={criteria.lowMin}
                onChange={(v) => set({ lowMin: v })}
              />
              <span className='filter-range__to'>to</span>
              <TempInput
                label='Low at most'
                placeholder='max'
                stepFrom={60}
                value={criteria.lowMax}
                onChange={(v) => set({ lowMax: v })}
              />
            </div>
          </fieldset>

          <fieldset className='filter-group'>
            <legend>
              Max chance of rain/snow
              <span className='filter-group__value'>
                {chance === undefined ? 'Any' : `≤${chance}%`}
              </span>
            </legend>
            <input
              type='range'
              className='filter-slider'
              min={0}
              max={100}
              step={5}
              value={chance ?? 100}
              aria-label='Max chance of precipitation'
              onChange={(e) => {
                const v = Number(e.target.value);
                set({ maxPrecipChance: v >= 100 ? undefined : v });
              }}
            />
          </fieldset>

          <fieldset className='filter-group'>
            <legend>Max amount</legend>
            <div className='filter-chips'>
              {AMOUNT_OPTIONS.map((o) => (
                <button
                  key={o.label}
                  type='button'
                  className={`filter-chip ${
                    criteria.maxPrecipAmount === o.value ? 'selected' : ''
                  }`}
                  aria-pressed={criteria.maxPrecipAmount === o.value}
                  onClick={() => set({ maxPrecipAmount: o.value })}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className='filter-sheet__footer'>
          <button
            type='button'
            className='filter-btn filter-btn--secondary'
            onClick={() => onChange({ ...EMPTY_CRITERIA })}
          >
            Reset
          </button>
          <button
            type='button'
            className='filter-btn filter-btn--primary'
            onClick={onClose}
          >
            {showText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default FilterSheet;
