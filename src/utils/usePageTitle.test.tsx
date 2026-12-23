import { render } from '@testing-library/react';
import { PageTitle, pageTitle } from './usePageTitle';

it('joins the parts that are there and ends with the app name', () => {
  expect(pageTitle([])).toBe('Weather');
  expect(pageTitle(['Snoqualmie Pass', false, undefined, 'Cams'])).toBe(
    'Snoqualmie Pass · Cams · Weather',
  );
});

it('sets the page title, follows changes and resets it when the page goes', () => {
  const { rerender, unmount } = render(<PageTitle parts={['Near me']} />);
  expect(document.title).toBe('Near me · Weather');
  rerender(<PageTitle parts={['Sat, Dec 27']} />);
  expect(document.title).toBe('Sat, Dec 27 · Weather');
  unmount();
  expect(document.title).toBe('Weather');
});
