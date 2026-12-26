import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { GamePhase, GameService } from '../game.service';
import { Player } from '../../../player.model';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-end-score',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterLink],
  templateUrl: './end-score.html',
  styleUrl: '../_ranking.scss',
})
export class EndScore {
  players$: Observable<Player[]>;
  roundCount$: Observable<number>;
  phase$: Observable<GamePhase>;

  constructor(
    private game: GameService,
    private router: Router,
  ) {
    this.roundCount$ = this.game.roundCount$;
    this.phase$ = this.game.phase$;
    this.players$ = this.game.players$.pipe(
      map((players) => players.slice().sort((a, b) => b.score - a.score)),
    );
  }

  startNewGame() {
    this.game.resetScores();
    this.router.navigate(['/ranking']);
  }
}
