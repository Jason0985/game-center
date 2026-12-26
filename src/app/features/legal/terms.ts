import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BackLink } from '../../ui/back-link';
import { LEGAL_INFO } from './legal-info';

@Component({
  selector: 'app-terms',
  imports: [MatIconModule, BackLink],
  templateUrl: './terms.html',
  styleUrl: './legal.scss',
})
export class Terms {
  readonly info = LEGAL_INFO;
}
