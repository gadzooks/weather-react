// The landing page is static HTML (welcome/index.html): check what it says
// and that every screenshot it shows is a committed file.

import html from '../../welcome/index.html?raw';

// The screenshots in the repo, as /src/welcome/shots/….webp
const committed = Object.keys(import.meta.glob('./shots/*.webp')).map(
  (path) => `/src/welcome${path.slice(1)}`,
);
const doc = new DOMParser().parseFromString(html, 'text/html');

it('asks the question the app answers', () => {
  expect(doc.querySelector('h1')?.textContent).toBe(
    'Where and when to go outside this week',
  );
  expect(doc.title).toBe('Welcome · Weather');
});

it('shows each main feature with a committed screenshot', () => {
  const headings = [...doc.querySelectorAll('.welcome-feature h2')].map(
    (h) => h.textContent,
  );
  expect(headings).toEqual([
    'The whole week at a glance',
    'The next 24 hours, in detail',
    'Live webcams and pass reports',
    'Weather alerts you won’t miss',
  ]);
  const shots = [...doc.querySelectorAll('img.welcome-shot')];
  expect(shots).toHaveLength(4);
  shots.forEach((img) => {
    expect(img.getAttribute('alt')?.length).toBeGreaterThan(30);
    const src = img.getAttribute('src') ?? '';
    expect(src).toMatch(/^\/src\/welcome\/shots\/\w+\.webp$/);
    expect(committed).toContain(src);
  });
});

it('starts on the forecast or Near me, and links the privacy page', () => {
  const starts = [...doc.querySelectorAll('.welcome-actions a')].map((a) =>
    a.getAttribute('href'),
  );
  expect(starts).toEqual(['/', '/near-me', '/', '/near-me']);
  expect(doc.querySelector('.welcome-footer a')?.getAttribute('href')).toBe(
    '/privacy',
  );
});

it('has a way out on every screen', () => {
  const close = doc.querySelector('a.welcome-close');
  expect(close?.getAttribute('aria-label')).toBe('Close');
  expect(close?.getAttribute('href')).toBe('/');
});

it('says nothing about members-only features', () => {
  const text = doc.body.textContent?.toLowerCase() ?? '';
  expect(text).not.toContain('trip report');
  expect(text).not.toContain('avalanche');
});
