import { afterEach, describe, expect, it, vi } from 'vitest';
import { sharePage } from './sharePage';

const URL = 'https://example.test/location/stevens-pass';

function stubNavigator(nav: Partial<Navigator>) {
  vi.stubGlobal('navigator', { ...nav });
}

describe('sharePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the share sheet when there is one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigator({ share });
    expect(await sharePage(URL, 'Stevens Pass')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Stevens Pass', url: URL });
  });

  it('treats closing the share sheet as cancelled', async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException('closed', 'AbortError'));
    const writeText = vi.fn();
    stubNavigator({
      share,
      clipboard: { writeText } as unknown as Navigator['clipboard'],
    });
    expect(await sharePage(URL)).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link without a share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({
      clipboard: { writeText } as unknown as Navigator['clipboard'],
    });
    expect(await sharePage(URL)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(URL);
  });

  it('copies the link when sharing is refused', async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator({
      share,
      clipboard: { writeText } as unknown as Navigator['clipboard'],
    });
    expect(await sharePage(URL)).toBe('copied');
  });

  it('says when it could do neither', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    stubNavigator({
      clipboard: { writeText } as unknown as Navigator['clipboard'],
    });
    expect(await sharePage(URL)).toBe('failed');
  });
});
