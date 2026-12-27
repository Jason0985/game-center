import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CaptchaService, TURNSTILE_SITE_KEY } from './captcha.service';

type Options = Record<string, (value?: string) => unknown>;

describe('CaptchaService', () => {
  const host = window as { turnstile?: unknown };
  let options: Options;
  let remove: ReturnType<typeof vi.fn>;

  function setup(siteKey: string): CaptchaService {
    TestBed.configureTestingModule({
      providers: [{ provide: TURNSTILE_SITE_KEY, useValue: siteKey }],
    });
    return TestBed.inject(CaptchaService);
  }

  const layer = () => document.querySelector('.ui-captcha');

  // Das Skript von Cloudflare laden Tests nicht: Laden melden, sobald es im Kopf steht
  function mockScript(event: 'load' | 'error') {
    return vi.spyOn(document.head, 'append').mockImplementation((script) => {
      queueMicrotask(() => (script as HTMLElement).dispatchEvent(new Event(event)));
    });
  }

  beforeEach(() => {
    remove = vi.fn();
    host.turnstile = {
      render: (_box: HTMLElement, given: Options) => {
        options = given;
        return 'w1';
      },
      remove,
    };
  });

  afterEach(() => {
    delete host.turnstile;
    vi.restoreAllMocks();
  });

  it('does nothing without a site key', async () => {
    const append = mockScript('load');
    await expect(setup('').token()).resolves.toBeUndefined();
    expect(append).not.toHaveBeenCalled();
  });

  it('returns a fresh token each time, loads the script once and cleans up', async () => {
    const append = mockScript('load');
    const service = setup('key');
    for (const token of ['a', 'b']) {
      const result = service.token();
      await vi.waitFor(() => expect(layer()).not.toBeNull());
      expect(layer()!.classList).not.toContain('active');
      options['callback'](token);
      await expect(result).resolves.toBe(token);
      expect(layer()).toBeNull();
    }
    expect(append).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('shows the box only when the visitor has to tap, and can be closed', async () => {
    mockScript('load');
    const result = setup('key').token();
    await vi.waitFor(() => expect(layer()).not.toBeNull());
    options['before-interactive-callback']();
    expect(layer()!.classList).toContain('active');
    layer()!.querySelector<HTMLElement>('.ui-close')!.click();
    await expect(result).resolves.toBeUndefined();
    expect(layer()).toBeNull();
  });

  it('gives up after repeated errors', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    mockScript('load');
    const result = setup('key').token();
    await vi.waitFor(() => expect(layer()).not.toBeNull());
    options['error-callback']('300030');
    expect(layer()).not.toBeNull();
    options['error-callback']('300030');
    await expect(result).resolves.toBeUndefined();
  });

  it('lets the server decide when the script is blocked, and tries again next time', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const append = mockScript('error');
    const service = setup('key');
    await expect(service.token()).resolves.toBeUndefined();
    await expect(service.token()).resolves.toBeUndefined();
    expect(append).toHaveBeenCalledTimes(2);
  });
});
