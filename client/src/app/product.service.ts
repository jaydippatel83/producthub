import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { environment } from "../environments/environment";

@Injectable({ providedIn: "root" })
export class ProductService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  list(params: { page: number; limit: number; sort: "asc" | "desc"; search?: string; category?: string }) {
    const q = new URLSearchParams();
    q.set("page", String(params.page));
    q.set("limit", String(params.limit));
    q.set("sort", params.sort);
    if (params.search) q.set("search", params.search);
    if (params.category) q.set("category", params.category);
    return this.http.get<{ data: any[]; meta: any }>(`${this.base}/products?${q}`);
  }

  bulkUpload(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    return this.http.post<{ jobId: string }>(`${this.base}/products/bulk`, fd);
  }

  jobStatus(jobId: string) {
    return this.http.get<any>(`${this.base}/products/bulk/${jobId}/status`);
  }
}