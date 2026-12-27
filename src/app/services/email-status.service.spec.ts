import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { OPENED_FROM_EMAIL_LINK, supabase } from '../supabase.client';
import { CaptchaService } from './captcha.service';
import { EmailStatusService } from './email-status.service';
import { SessionService } from './session.service';
import { ToastService } from './toast.service';

describe('EmailStatusService', () => {
  const user = signal<{ id: string } | null>(null);
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let answer: { email: string; confirmed: boolean };

  function setup(link: 'confirm' | 'error' | null = null): EmailStatusService {
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionService, useValue: { user } },
        { provide: ToastService, useValue: toast },
        { provide: CaptchaService, useValue: { token: async () => 'mensch' } },
        { provide: OPENED_FROM_EMAIL_LINK, useValue: link },
      ],
    });
    const service = TestBed.inject(EmailStatusService);
    TestBed.tick();
    return service;
  }

  beforeEach(() => {
    user.set({ id: 'user-1' });
    toast = { success: vi.fn(), error: vi.fn() };
    answer = { email: 'a@b.de', confirmed: false };
    vi.spyOn(supabase, 'rpc').mockImplementation((async () => ({
      data: answer,
      error: null,
    })) as never);
  });

  afterEach(() => vi.restoreAllMocks());

  it('reminds until the address is confirmed and forgets it after signing out', async () => {
    const service = setup();
    await vi.waitFor(() => expect(service.unconfirmed()).toBe(true));
    expect(toast.success).not.toHaveBeenCalled();

    answer = { email: 'a@b.de', confirmed: true };
    await service.load();
    expect(service.unconfirmed()).toBe(false);
    expect(toast.success).toHaveBeenCalledTimes(1);

    user.set(null);
    TestBed.tick();
    expect(service.status()).toBeNull();
  });

  it('reports success only when opened from the link', async () => {
    answer = { email: 'a@b.de', confirmed: true };
    const service = setup('confirm');
    await vi.waitFor(() => expect(service.status()?.confirmed).toBe(true));
    expect(toast.success).toHaveBeenCalledTimes(1);

    await service.load();
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('reports an expired link', () => {
    setup('error');
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('sends the link only to existing accounts', async () => {
    const send = vi
      .spyOn(supabase.auth, 'signInWithOtp')
      .mockResolvedValue({ data: {}, error: null } as never);
    await expect(setup().sendLink('a@b.de')).resolves.toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'a@b.de',
        options: expect.objectContaining({ shouldCreateUser: false, captchaToken: 'mensch' }),
      }),
    );
  });
});
