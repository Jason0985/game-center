import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { EmailStatusService } from '../../services/email-status.service';

// Bestätigungslink schicken; bei einem Tippfehler die Adresse vorher korrigieren
@Component({
  selector: 'app-email-confirm-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './email-confirm-dialog.html',
  styleUrl: './email-confirm-dialog.scss',
})
export class EmailConfirmDialog {
  private readonly dialogRef = inject(MatDialogRef<EmailConfirmDialog>);
  private readonly emailStatus = inject(EmailStatusService);

  readonly email = computed(() => this.emailStatus.status()?.email ?? '');
  readonly confirmed = computed(() => this.emailStatus.status()?.confirmed === true);
  readonly editing = signal(false);
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly errorMessage = signal('');

  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  close(): void {
    this.dialogRef.close();
  }

  edit(): void {
    this.errorMessage.set('');
    this.sent.set(false);
    this.form.setValue({ email: this.email(), password: '' });
    this.editing.set(true);
  }

  async submit(): Promise<void> {
    if (this.busy()) return;
    if (this.editing() && this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');
    if (this.editing()) {
      const { email, password } = this.form.getRawValue();
      if (email.trim().toLowerCase() !== this.email().toLowerCase()) {
        const changed = await this.emailStatus.changeEmail(email.trim(), password);
        if (!changed.ok) {
          this.busy.set(false);
          this.errorMessage.set(changed.message);
          return;
        }
      }
      this.editing.set(false);
    }
    const result = await this.emailStatus.sendLink(this.email());
    this.busy.set(false);
    this.sent.set(result.ok);
    if (!result.ok) this.errorMessage.set(result.message);
  }
}
