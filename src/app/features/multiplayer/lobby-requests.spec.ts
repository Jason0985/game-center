import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AppErrorService } from '../../services/app-error.service';
import { NotificationsService } from '../../services/notifications.service';
import { ToastService } from '../../services/toast.service';
import { NotificationItem } from '../notifications/notification.model';
import { LobbyRequests } from './lobby-requests';
import { LobbySwitch } from './lobby-switch';
import { MultiplayerLobbyService } from './multiplayer-lobby.service';

describe('LobbyRequests', () => {
  function setup(url = '/multiplayer') {
    const incoming = new Subject<NotificationItem>();
    const lobbyService = {
      requestJoin: vi.fn().mockResolvedValue({ ok: true }),
      acceptJoinRequest: vi.fn().mockResolvedValue({ ok: true, value: true }),
      acceptInvite: vi.fn().mockResolvedValue({ ok: true, value: 'l1' }),
    };
    const router = { url, navigate: vi.fn() };
    const toast = { success: vi.fn(), show: vi.fn() };
    const notifications = {
      incoming,
      reload: vi.fn(),
      dismiss: vi.fn().mockResolvedValue({ ok: true }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: MultiplayerLobbyService, useValue: lobbyService },
        { provide: LobbySwitch, useValue: { join: (action: () => unknown) => action() } },
        { provide: NotificationsService, useValue: notifications },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast },
        { provide: AppErrorService, useValue: { report: vi.fn() } },
      ],
    });
    const invite = (lobbyId: string) =>
      incoming.next({ id: 'n1', type: 'game_invite', related_id: lobbyId } as NotificationItem);
    return {
      requests: TestBed.inject(LobbyRequests),
      lobbyService,
      router,
      toast,
      notifications,
      invite,
    };
  }

  it('enters the lobby as soon as the host agrees', async () => {
    const { requests, lobbyService, router, invite } = setup();
    await requests.request('l1');
    expect(requests.requested().has('l1')).toBe(true);

    invite('other');
    expect(lobbyService.acceptInvite).not.toHaveBeenCalled();
    invite('l1');

    await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith(['/multiplayer', 'l1']));
    expect(requests.requested().has('l1')).toBe(false);
  });

  it('leaves the invitation alone elsewhere in the app', async () => {
    const { requests, lobbyService, invite } = setup('/home');
    await requests.request('l1');
    invite('l1');
    expect(lobbyService.acceptInvite).not.toHaveBeenCalled();
  });

  it('lets the host accept or decline', async () => {
    const { requests, lobbyService, toast, notifications } = setup();
    const item = { id: 'r1', sender_name: 'Anna' } as NotificationItem;
    await requests.respond(item, false);
    expect(notifications.dismiss).toHaveBeenCalledWith('r1');
    expect(lobbyService.acceptJoinRequest).not.toHaveBeenCalled();

    await requests.respond(item, true);
    expect(toast.success).toHaveBeenCalledWith('Zugesagt', 'Anna kann jetzt in deine Lobby.');
  });
});
