// Breadcrumbs.tsx
// Where a page sits: "Places / North Cascades". Two looks:
// - full (one-region grid): the last item is the page's title
// - compact (`compact`): one small line of links above a DayNavHeader, whose
//   title already names the page, so every item is a link

import React from 'react';
import { Link } from 'react-router-dom';
import './Breadcrumbs.scss';

export interface BreadcrumbItem {
  label: string;
  to?: string; // If undefined, this is the current page (no link)
  /** Instead of following `to` (e.g. Places going back to the grid) */
  onClick?: () => void;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  compact?: boolean;
}

function Breadcrumbs({ items, compact = false }: BreadcrumbsProps) {
  // Prevent swipe gestures from interfering with breadcrumb clicks on iOS
  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
  };

  return (
    <nav
      className={`breadcrumbs${compact ? ' breadcrumbs--compact' : ''}`}
      aria-label='Breadcrumb'
      onTouchStart={handleTouchStart}
    >
      <ol>
        {items.map((item, index) => {
          const isLast = !compact && index === items.length - 1;
          const { onClick } = item;

          return (
            <li key={item.label} aria-current={isLast ? 'page' : undefined}>
              {item.to ? (
                <Link
                  to={item.to}
                  onClick={
                    onClick
                      ? (e) => {
                          e.preventDefault();
                          onClick();
                        }
                      : undefined
                  }
                >
                  {item.label}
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
