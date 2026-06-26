import { Component } from '@angular/core';
import { ProductsComponent } from './products/products.component';
import { BulkUploadComponent } from './bulk-upload/bulk-upload.component';

@Component({
  selector: 'app-root',
  imports: [ProductsComponent, BulkUploadComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {}
