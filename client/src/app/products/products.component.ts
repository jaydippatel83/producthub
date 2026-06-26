import { Component, inject, signal, PLATFORM_ID } from "@angular/core";
import { CommonModule, isPlatformBrowser } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ProductService } from "../product.service";

@Component({
  selector: "app-products",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="toolbar">
      <input [(ngModel)]="search"   placeholder="Search product…" (input)="reload(1)" />
      <input [(ngModel)]="category" placeholder="Category…"       (input)="reload(1)" />
      <button (click)="toggleSort()">Price {{ sort() === 'asc' ? '↑' : '↓' }}</button>
      <a [href]="reportUrl('csv')">Export CSV</a>
      <a [href]="reportUrl('xlsx')">Export XLSX</a>
    </div>

    <table>
      <tr *ngFor="let p of rows()">
        <td>{{ p.name }}</td><td>{{ p.price | currency }}</td><td>{{ p.category?.name }}</td>
      </tr>
    </table>

    <div class="pager">
      <button [disabled]="page() <= 1" (click)="reload(page() - 1)">Prev</button>
      <span>Page {{ page() }} / {{ totalPages() }}</span>
      <button [disabled]="page() >= totalPages()" (click)="reload(page() + 1)">Next</button>
    </div>
  `,
})
export class ProductsComponent {
  private svc = inject(ProductService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  rows = signal<any[]>([]);
  page = signal(1);
  totalPages = signal(1);
  sort = signal<"asc" | "desc">("asc");
  search = ""; category = "";

  ngOnInit() { if (this.isBrowser) this.reload(1); }
  toggleSort() { this.sort.set(this.sort() === "asc" ? "desc" : "asc"); this.reload(1); }

  reload(page: number) {
    this.svc.list({ page, limit: 20, sort: this.sort(), search: this.search, category: this.category })
      .subscribe((res) => {
        this.rows.set(res.data);
        this.page.set(res.meta.page);
        this.totalPages.set(res.meta.totalPages);
      });
  }

  // Streaming report: just point the browser at the endpoint (token via interceptor
  // won't apply to <a>, so for protected downloads fetch as a blob — see note below).
  reportUrl(fmt: "csv" | "xlsx") { return `${"http://localhost:4000/api"}/products/report.${fmt}`; }
}