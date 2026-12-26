import { Component, computed, inject, Signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { ToastService } from '../../../services/toast.service';
import { LobbyDetail, rulesOf } from '../lobby.model';
import { GamePicker } from './game-picker';
import { LobbyChatStore } from './lobby-chat.store';

// Signale: Die Lobby lädt weiter, während das Sheet offen ist
export interface LobbySuggestSheetData {
  lobby: Signal<LobbyDetail | null>;
  recent: Signal<readonly string[]>;
}

// Dieselbe Spielauswahl wie beim Host, für die Mitspieler: Der Vorschlag landet als Karte im
// Lobby-Chat, der Host kann ihn übernehmen
@Component({
  selector: 'app-lobby-suggest-sheet',
  imports: [GamePicker],
  templateUrl: './lobby-suggest-sheet.html',
  styleUrl: './lobby-suggest-sheet.scss',
})
export class LobbySuggestSheet {
  private readonly chat = inject(LobbyChatStore);
  private readonly toast = inject(ToastService);
  readonly data = inject<LobbySuggestSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject(MatBottomSheetRef);
  readonly sending = this.chat.sending;
  readonly rules = computed(() =>
    rulesOf(this.data.lobby()?.game_key, this.data.lobby()?.game_settings),
  );

  async suggest(game: { key: string; name: string }): Promise<void> {
    if (await this.chat.send(`Lust auf ${game.name}?`, game.key)) {
      this.toast.success('Vorschlag gesendet', `${game.name} steht jetzt im Lobby-Chat.`);
      this.sheet.dismiss();
    }
  }
}
