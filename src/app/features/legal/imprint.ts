import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BackLink } from '../../ui/back-link';
import { LEGAL_INFO } from './legal-info';

@Component({
  selector: 'app-imprint',
  imports: [MatIconModule, BackLink],
  templateUrl: './imprint.html',
  styleUrl: './legal.scss',
})
export class Imprint {
  readonly info = LEGAL_INFO;
}
