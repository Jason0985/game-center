import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BackLink } from '../../ui/back-link';
import { LEGAL_INFO } from './legal-info';

@Component({
  selector: 'app-licenses',
  imports: [MatIconModule, BackLink],
  templateUrl: './licenses.html',
  styleUrl: './legal.scss',
})
export class Licenses {
  readonly info = LEGAL_INFO;
}
