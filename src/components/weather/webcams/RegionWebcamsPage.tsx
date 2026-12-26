// RegionWebcamsPage.tsx
// /cams/:regionSlug: one region's pass reports and webcams (opened from
// the 📷 link in a grid region heading). ‹ › and swipe step through the
// regions that have cameras, in home-grid order. Pull down for new pictures
// and pass reports.

import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectForecast } from '../../../features/forecast/selectors';
import { updatePassConditions } from '../../../app/passConditions';
import { PullToRefresh } from '../../ui/PullToRefresh';
import { toSlug } from '../../../utils/slug';
import { regionWebcams } from '../../../model/webcams';
import {
  usePageNavigation,
  usePageSwipe,
} from '../../../utils/useDayNavigation';
import DayNavHeader from '../common/DayNavHeader';
import { regionPath } from '../../../utils/region';
import { reloadWebcams } from './Webcams';
import CamsWithPasses from './CamsWithPasses';
import { PASSES_BY_REGION } from '../../../model/passes';
import { usePageTitle } from '../../../utils/usePageTitle';
import './RegionWebcamsPage.scss';

/** Path of a region's webcams page */
export const webcamsPath = (regionDescription: string) =>
  `/cams/${toSlug(regionDescription)}`;

function RegionWebcamsPage() {
  const dispatch = useAppDispatch();
  const { regionSlug } = useParams<{ regionSlug: string }>();
  const regions = useAppSelector(selectForecast)?.regions;

  // Regions with cameras, in home-grid order: slug → { name, description }
  const camRegions = useMemo(() => {
    const bySlug = new Map<string, { name: string; description: string }>();
    (regions?.allIds || []).forEach((id) => {
      const region = regions?.byId[id];
      if (region && regionWebcams(region.name).length > 0) {
        bySlug.set(toSlug(region.description), region);
      }
    });
    return bySlug;
  }, [regions]);
  const slugs = [...camRegions.keys()];

  const nav = usePageNavigation(slugs, regionSlug, (slug) => `/cams/${slug}`);
  const prevLabel =
    nav.prev && `Previous: ${camRegions.get(nav.prev)?.description}`;
  const nextLabel =
    nav.next && `Next: ${camRegions.get(nav.next)?.description}`;
  const { swipe, dragStyle, pageRef } = usePageSwipe({
    hasPrev: !!nav.prev,
    hasNext: !!nav.next,
    onPrev: () => nav.goTo(nav.prev),
    onNext: () => nav.goTo(nav.next),
  });

  const region = regionSlug ? camRegions.get(regionSlug) : undefined;
  usePageTitle([region && `${region.description} webcams`]);
  if (!region) {
    return (
      <div className='region-webcams-page'>
        <p className='webcams__note'>No webcams for this area.</p>
      </div>
    );
  }

  const refresh = () => {
    reloadWebcams();
    return updatePassConditions(dispatch);
  };

  return (
    <div
      ref={pageRef}
      className='region-webcams-page swipe-page'
      onTouchStart={swipe.onTouchStart}
      onTouchMove={swipe.onTouchMove}
      onTouchEnd={swipe.onTouchEnd}
    >
      <PullToRefresh onRefresh={refresh}>
        <DayNavHeader
          title={region.description}
          subtitle='Webcams'
          prevLabel={prevLabel}
          nextLabel={nextLabel}
          onPrev={() => nav.goTo(nav.prev)}
          onNext={() => nav.goTo(nav.next)}
          trail={[{ label: region.description, to: regionPath(region.name) }]}
        />
        <div
          key={regionSlug}
          className={`day-content${nav.dir ? ` day-content--from-${nav.dir}` : ''}`}
          style={dragStyle}
        >
          <CamsWithPasses
            cams={regionWebcams(region.name)}
            passIds={PASSES_BY_REGION[region.name] || []}
          />
        </div>
      </PullToRefresh>
    </div>
  );
}

export default RegionWebcamsPage;
