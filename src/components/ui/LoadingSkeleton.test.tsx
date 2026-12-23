import { render, screen } from '@testing-library/react';
import LoadingSkeleton from './LoadingSkeleton';

it('says the forecast is loading and hides the placeholders from screen readers', () => {
  const { container } = render(<LoadingSkeleton />);
  expect(screen.getByRole('status').textContent).toBe('Loading forecast…');
  expect(container.querySelector('img')).toBeNull();
  expect(
    container
      .querySelector('.loading-skeleton__grid')
      ?.getAttribute('aria-hidden'),
  ).toBe('true');
});
