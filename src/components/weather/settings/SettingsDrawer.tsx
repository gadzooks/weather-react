import React, { useEffect, useRef, useState } from 'react';
import {
  THEME_DARK,
  THEME_LIGHT,
  FONT_SIZE_MIN,
  FONT_SIZE_MAX,
} from '../Constants';
import { getCacheAge } from '../../../utils/forecastCache';
import { MyLocationSetting } from '../my_location/MyLocation';
import AboutSection from './AboutSection';
import './SettingsDrawer.scss';
import RefreshButton from '../../ui/RefreshButton';
import { sharePage, type ShareResult } from '../../../utils/sharePage';

const SHARE_NOTE_MS = 3000;
const SHARE_NOTE: Partial<Record<ShareResult, string>> = {
  copied: 'Link copied',
  failed: "Couldn't copy the link",
};

/** Share the page under the drawer; says so when it copied the link instead */
function ShareButton() {
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const result = await sharePage();
    clearTimeout(timer.current);
    setNote(SHARE_NOTE[result] ?? '');
    timer.current = setTimeout(() => setNote(''), SHARE_NOTE_MS);
  };

  return (
    <>
      <span className='share-note' role='status'>
        {note}
      </span>
      <button
        className='close-button share-button'
        onClick={share}
        aria-label='Share this page'
        title='Share this page'
        type='button'
      >
        <svg
          viewBox='0 0 24 24'
          width='22'
          height='22'
          aria-hidden='true'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <path d='M12 3v12' />
          <path d='M7.5 7.5 12 3l4.5 4.5' />
          <path d='M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2' />
        </svg>
      </button>
    </>
  );
}

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  theme: string;
  onThemeChange: (theme: string) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  showAqi: boolean;
  onShowAqiChange: (show: boolean) => void;
  cacheTimestamp?: number;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  onClose,
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  showAqi,
  onShowAqiChange,
  cacheTimestamp,
  onRefresh,
  isRefreshing = false,
}) => {
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFontSizeChange(Number(e.target.value));
  };

  // Handle Escape key to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <div
      className={`settings-backdrop ${isOpen ? 'open' : ''}`}
      onClick={handleBackdropClick}
      aria-hidden={!isOpen}
    >
      <div className='settings-drawer' role='dialog' aria-label='Settings'>
        <div className='settings-header'>
          <h2>Settings</h2>
          <ShareButton />
          <button
            className='close-button'
            onClick={onClose}
            aria-label='Close settings'
            type='button'
          >
            ✕
          </button>
        </div>

        <div className='settings-content'>
          {/* Forecast update info */}
          <div className='setting-group'>
            <span className='setting-label'>Forecast Data</span>
            <div className='forecast-info'>
              <div className='forecast-timestamp'>
                <span className='timestamp-label'>Last updated:</span>
                <span className='timestamp-value'>
                  {cacheTimestamp ? getCacheAge(cacheTimestamp) : 'Never'}
                </span>
              </div>
              {onRefresh && (
                <RefreshButton
                  className='refresh-button'
                  label='Refresh forecast'
                  isBusy={isRefreshing}
                  onClick={onRefresh}
                />
              )}
            </div>
          </div>

          <div className='setting-group'>
            <label className='setting-label' htmlFor='font-size-slider'>
              Font Size
            </label>
            <div className='slider-container'>
              <input
                id='font-size-slider'
                type='range'
                min={FONT_SIZE_MIN}
                max={FONT_SIZE_MAX}
                value={fontSize}
                onChange={handleSliderChange}
                className='font-size-slider'
              />
              <span className='font-size-value'>{fontSize}px</span>
            </div>
            <div className='slider-labels'>
              <span>{FONT_SIZE_MIN}px</span>
              <span>{FONT_SIZE_MAX}px</span>
            </div>
          </div>

          <div className='setting-group'>
            <span className='setting-label'>Theme</span>
            <div className='theme-options'>
              <button
                className={`theme-option ${theme === THEME_DARK ? 'active' : ''}`}
                onClick={() => onThemeChange(THEME_DARK)}
                type='button'
              >
                🌙 Dark
              </button>
              <button
                className={`theme-option ${theme === THEME_LIGHT ? 'active' : ''}`}
                onClick={() => onThemeChange(THEME_LIGHT)}
                type='button'
              >
                ☀️ Light
              </button>
            </div>
          </div>

          <div className='setting-group'>
            <label
              className='setting-label checkbox-label'
              htmlFor='show-aqi-checkbox'
            >
              <input
                id='show-aqi-checkbox'
                type='checkbox'
                checked={showAqi}
                onChange={(e) => onShowAqiChange(e.target.checked)}
                className='aqi-checkbox'
              />
              <span>Show Air Quality Index (AQI)</span>
            </label>
          </div>

          <div className='setting-group'>
            <MyLocationSetting />
          </div>

          {/* AQI Legend */}
          {showAqi && (
            <div className='setting-group aqi-legend'>
              <span className='setting-label'>AQI Color Scale</span>
              <div className='aqi-legend-grid'>
                <div className='aqi-legend-item'>
                  <div className='aqi-legend-dot aqi-legend-dot--good' />
                  <span className='aqi-legend-text'>Good (0-50)</span>
                </div>
                <div className='aqi-legend-item'>
                  <div className='aqi-legend-dot aqi-legend-dot--moderate' />
                  <span className='aqi-legend-text'>Moderate (51-100)</span>
                </div>
                <div className='aqi-legend-item'>
                  <div className='aqi-legend-dot aqi-legend-dot--sensitive' />
                  <span className='aqi-legend-text'>Unhealthy (101-150)</span>
                </div>
                <div className='aqi-legend-item'>
                  <div className='aqi-legend-dot aqi-legend-dot--unhealthy' />
                  <span className='aqi-legend-text'>Very Unhealthy (151+)</span>
                </div>
              </div>
            </div>
          )}

          <AboutSection isOpen={isOpen} />
        </div>
      </div>
    </div>
  );
};
