import { Component, inject, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ProductService } from "../product.service";
import { interval, switchMap, takeWhile } from "rxjs";

@Component({
  selector: "app-bulk-upload",
  standalone: true,
  imports: [CommonModule],
  template: `
    <input type="file" accept=".csv" (change)="onFile($event)" />
    <div *ngIf="state()">
      State: {{ state() }} — {{ progress() }}%
      <div class="bar"><div class="fill" [style.width.%]="progress()"></div></div>
      <p *ngIf="result()">Inserted {{ result().inserted }}, failed {{ result().failed }}</p>
    </div>
  `,
})
export class BulkUploadComponent {
  private svc = inject(ProductService);
  state = signal<string>(""); progress = signal(0); result = signal<any>(null);

  onFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.svc.bulkUpload(file).subscribe(({ jobId }) => this.poll(jobId));
  }

  // Poll every 1.5s until the job finishes — the upload request itself returned instantly.
  poll(jobId: string) {
    interval(1500).pipe(
      switchMap(() => this.svc.jobStatus(jobId)),
      takeWhile((s) => s.state !== "completed" && s.state !== "failed", true),
    ).subscribe((s) => {
      this.state.set(s.state);
      this.progress.set(Number(s.progress) || 0);
      if (s.result) this.result.set(s.result);
    });
  }
}