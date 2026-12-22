// sharePage.ts
// Share the page you're on: the phone's share sheet where there is one
// (iPhone, Android), else copy the link.

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

export async function sharePage(
  url: string = window.location.href,
  title: string = document.title,
): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url });
      return 'shared';
    } catch (e) {
      // Closing the share sheet isn't a failure
      if (e instanceof DOMException && e.name === 'AbortError') {
        return 'cancelled';
      }
      // Some browsers have share() but refuse it here: copy instead
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
