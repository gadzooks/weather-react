// AlertsBox.tsx
// The pieces every alert list is made of: a summary line (`AlertLine`: a
// letter or bolt, the event in bold, quieter lines under it, a chevron;
// the whole row is the tap target), the box that folds several alerts into
// one such line (`AlertsBox`), and "Back to top" for the home grid, where
// the alerts sit under the grid.

import type { ReactNode } from 'react';
import type { AlertInterface } from '../../../interfaces/AlertInterface';
import { scrollToTop } from '../../../utils/useDayNavigation';
import { hazardNames, untilLatest } from './alertText';
import './AlertDetail.scss';

/** The red bolt that starts a line standing for several alerts */
export function Bolt() {
  return <i className='wi wi-lightning alert-icon' aria-hidden='true' />;
}

/**
 * One summary line: `icon`, then `title` in bold over `children` (each a
 * quieter `.till`, `.alert-area` … span), then the chevron
 */
export function AlertLine({
  icon,
  title,
  expanded,
  onClick,
  children,
}: {
  icon?: ReactNode;
  title: ReactNode;
  /** aria-expanded; leave out for a line that opens something elsewhere */
  expanded?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type='button'
      className='alert-summary'
      aria-expanded={expanded}
      onClick={onClick}
    >
      {icon}
      <span className='alert-text'>
        <span className='alert-event'>{title}</span>
        {children}
      </span>
      <span className='alert-chevron' aria-hidden='true' />
    </button>
  );
}

/**
 * Scroll to the top of the page, and drop the #alert from the address so
 * tapping the same letter again opens and scrolls to it again.
 */
function backToTop() {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search);
  scrollToTop();
}

export function BackToTop() {
  return (
    <button type='button' className='alert-back-to-top' onClick={backToTop}>
      <span aria-hidden='true'>↑</span> Back to top
    </button>
  );
}

/**
 * All the alerts as one line, "3 weather alerts · until Sat 6pm" (and, with
 * `named`, what they are: "Winter Storm Warning, High Wind Watch"); a tap
 * shows `children`
 */
export function AlertsBox({
  id,
  alerts,
  open,
  onToggle,
  named,
  showBackToTop = false,
  children,
}: {
  /** The box's id, for links to it */
  id?: string;
  alerts: AlertInterface[];
  open: boolean;
  onToggle: () => void;
  named: boolean;
  showBackToTop?: boolean;
  children: ReactNode;
}) {
  return (
    <div id={id} className='alert-details alert-warning'>
      <div className='alert alert-group'>
        <AlertLine
          icon={<Bolt />}
          title={
            alerts.length === 1
              ? alerts[0].event
              : `${alerts.length} weather alerts`
          }
          expanded={open}
          onClick={onToggle}
        >
          <span className='till'>{untilLatest(alerts)}</span>
          {named && <span className='alert-area'>{hazardNames(alerts)}</span>}
        </AlertLine>
        {open && <div className='alert-group__list'>{children}</div>}
      </div>
      {showBackToTop && <BackToTop />}
    </div>
  );
}
