// RegionTabs.tsx - Tab interface for regional views

import './RegionTabs.scss';

export type RegionTabType = 'forecast' | 'cams' | 'tripreports';

export interface RegionTabsProps {
  activeTab: RegionTabType;
  onTabChange: (tab: RegionTabType) => void;
  /** The region has webcams */
  hasCams: boolean;
}

function RegionTabs({ activeTab, onTabChange, hasCams }: RegionTabsProps) {
  return (
    <div className='region-tabs'>
      <div className='tabs'>
        <button
          type='button'
          className={`tab ${activeTab === 'forecast' ? 'active' : ''}`}
          onClick={() => onTabChange('forecast')}
        >
          Forecast
        </button>
        {hasCams && (
          <button
            type='button'
            className={`tab ${activeTab === 'cams' ? 'active' : ''}`}
            onClick={() => onTabChange('cams')}
          >
            Cams
          </button>
        )}
        <button
          type='button'
          className={`tab ${activeTab === 'tripreports' ? 'active' : ''}`}
          onClick={() => onTabChange('tripreports')}
        >
          Trip Reports
        </button>
      </div>
    </div>
  );
}

export default RegionTabs;
