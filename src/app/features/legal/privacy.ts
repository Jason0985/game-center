import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BackLink } from '../../ui/back-link';
import { LEGAL_INFO } from './legal-info';

@Component({
  selector: 'app-privacy',
  imports: [MatIconModule, BackLink],
  templateUrl: './privacy.html',
  styleUrl: './legal.scss',
})
export class Privacy {
  readonly info = LEGAL_INFO;
}
