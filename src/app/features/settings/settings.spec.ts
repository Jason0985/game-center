import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Settings } from './settings';
import { displayVersion } from '../../version';
import { PwaService } from '../../services/pwa.service';

describe('Settings', () => {
  let component: Settings;
  let fixture: ComponentFixture<Settings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Settings],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Settings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('zeigt im Status, wenn eine neue Version bereitliegt', async () => {
    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text()).not.toContain('Neue Version bereit');
    TestBed.inject(PwaService).updateReady.set(true);
    await fixture.whenStable();
    expect(text()).toContain('Neue Version bereit');
  });
});

describe('displayVersion', () => {
  it('zeigt Major.Minor und Patch nur bei Bugfix-Releases', () => {
    expect(displayVersion('6.0.0')).toBe('6.0');
    expect(displayVersion('6.1.0')).toBe('6.1');
    expect(displayVersion('6.1.2')).toBe('6.1.2');
  });
});
