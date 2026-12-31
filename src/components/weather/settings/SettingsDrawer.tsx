import React, { useRef } from 'react';
import {
  THEME_DARK,
  THEME_LIGHT,
  FONT_SIZE_MIN,
  FONT_SIZE_MAX,
} from '../Constants';
import { getCacheAge } from '../../../utils/forecastCache';
import { MyLocationSetting } from '../my_location/MyLocation';
import AboutSection from './AboutSection';
import { AvalancheConsentSetting } from '../avalanche/AvalancheConsent';
import AccountSetting from '../account/AccountSetting';
import { useAccount } from '../../../utils/useAccount';
import './SettingsDrawer.scss';
import RefreshButton from '../../ui/RefreshButton';
import ShareButton from '../common/ShareButton';
import useModal from '../../../utils/useModal';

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

  const drawerRef = useRef<HTMLDivElement>(null);
  useModal(isOpen, drawerRef, onClose);
  const { can } = useAccount();

  return (
    <div
      className={`settings-backdrop ${isOpen ? 'open' : ''}`}
      onClick={handleBackdropClick}
      aria-hidden={!isOpen}
    >
      <div
        ref={drawerRef}
        className='settings-drawer'
        role='dialog'
        aria-modal='true'
        aria-label='Settings'
        tabIndex={-1}
      >
        <div className='settings-header'>
          <h2>Settings</h2>
          {/* Shares the page under the drawer */}
          <ShareButton className='settings-share' />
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
            <span className='setting-label'>Forecast data</span>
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
              Font size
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

          <div className='setting-group'>
            <AccountSetting onNavigate={onClose} />
          </div>

          {/* Avalanche danger shows only to members (Trip Reports tab) */}
          {can('tripReports') && (
            <div className='setting-group'>
              <AvalancheConsentSetting />
            </div>
          )}

          {/* AQI Legend */}
          {showAqi && (
            <div className='setting-group aqi-legend'>
              <span className='setting-label'>AQI color scale</span>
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

          <AboutSection isOpen={isOpen} onNavigate={onClose} />
        </div>
      </div>
    </div>
  );
};
