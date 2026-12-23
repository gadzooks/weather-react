// Breadcrumbs.tsx
// Where a page sits: "⌂ / North Cascades". Places (the home grid) is always a
// home icon (`home`), labelled "Places" for screen readers. Three looks:
// - full (one-region grid): the last item is the page's title
// - compact (`compact`): one small line of links above a DayNavHeader, whose
//   title already names the page, so every item is a link
// - title (`variant='title'`): the trail is a DayNavHeader's title
//   ("⌂ › Cities › Bonney Lake"); the last item is the page's place, larger,
//   and still a link

import React, { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './Breadcrumbs.scss';

export interface BreadcrumbItem {
  label: string;
  to?: string; // If undefined, this is the current page (no link)
  /** Instead of following `to` (e.g. Places going back to the grid) */
  onClick?: () => void;
  /** Shown instead of the label, which becomes its aria-label */
  icon?: ReactNode;
  /** Places, the home grid: shown as a home icon */
  home?: boolean;
}

function HomeIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M3.5 11 12 4l8.5 7M6 9v10.5h4.5V14h3v5.5H18V9' />
    </svg>
  );
}

/** The first crumb of every trail: Places, as a home icon */
export function placesCrumb(onClick?: () => void): BreadcrumbItem {
  return { label: 'Places', to: '/', onClick, home: true };
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  compact?: boolean;
  variant?: 'title';
}

function Breadcrumbs({ items, compact = false, variant }: BreadcrumbsProps) {
  // Prevent swipe gestures from interfering with breadcrumb clicks on iOS
  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
  };

  return (
    <nav
      className={`breadcrumbs${compact ? ' breadcrumbs--compact' : ''}${
        variant === 'title' ? ' breadcrumbs--title' : ''
      }`}
      aria-label='Breadcrumb'
      onTouchStart={handleTouchStart}
    >
      <ol>
        {items.map((item, index) => {
          const isLast = !compact && !variant && index === items.length - 1;
          const { onClick } = item;
          const icon = item.icon ?? (item.home ? <HomeIcon /> : undefined);

          return (
            <li key={item.label} aria-current={isLast ? 'page' : undefined}>
              {item.to ? (
                <Link
                  to={item.to}
                  aria-label={icon ? item.label : undefined}
                  className={icon ? 'breadcrumbs__icon' : undefined}
                  onClick={
                    onClick
                      ? (e) => {
                          e.preventDefault();
                          onClick();
                        }
                      : undefined
                  }
                >
                  {icon ?? item.label}
                </Link>
              ) : (
                <span>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumbs;
