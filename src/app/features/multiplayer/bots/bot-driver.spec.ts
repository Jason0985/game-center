import { vi } from 'vitest';
import { supabase } from '../../../supabase.client';
import { driveBots } from './bot-driver';

describe('driveBots', () => {
  let changed: () => void;
  let invoke: ReturnType<typeof vi.fn>;
  let stop: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(supabase, 'channel').mockImplementation(() => {
      const channel = {
        on: (_: string, __: unknown, callback: () => void) => {
          changed = callback;
          return channel;
        },
        subscribe: () => channel,
      };
      return channel as unknown as ReturnType<typeof supabase.channel>;
    });
    vi.spyOn(supabase, 'removeChannel').mockResolvedValue('ok');
    invoke = vi.fn().mockResolvedValue({ data: { next: null }, error: null });
    // functions ist ein Getter, der jedes Mal einen neuen Client baut
    vi.spyOn(supabase, 'functions', 'get').mockReturnValue({ invoke } as never);
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('asks right after a change on the phone of the host', async () => {
    stop = driveBots('l', 'uno', true);
    changed();
    await vi.advanceTimersByTimeAsync(1000);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('bot-move', { body: { lobby_id: 'l' } });
  });

  it('comes back when the server names a time', async () => {
    invoke.mockResolvedValueOnce({ data: { next: 4000 }, error: null });
    stop = driveBots('l', 'uno', true);
    changed();
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(4000);
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('lets the others step in only after a while', async () => {
    stop = driveBots('l', 'uno', false);
    changed();
    await vi.advanceTimersByTimeAsync(8000);
    expect(invoke).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(6000);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('tries again after an error and stops when told', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    invoke.mockResolvedValue({ data: null, error: new Error('offline') });
    stop = driveBots('l', 'uno', true);
    changed();
    await vi.advanceTimersByTimeAsync(3500);
    expect(invoke).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(invoke).toHaveBeenCalledTimes(2);
  });
});
