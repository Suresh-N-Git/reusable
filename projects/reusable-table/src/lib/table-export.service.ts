import { Injectable } from '@angular/core';
import { ReUsableTableColumn } from './reusable-table.component';

import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Injectable({
  providedIn: 'root',
})
export class TableExportService {

  exportCsv(
    columns: ReUsableTableColumn[],
    rows: any[],
    footerRow?: string[] | null
  ): void {

    const formatCsvValue = (value: any): string => {

      if (value === null || value === undefined) return '';

      // Preserve genuine numeric values
      if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value);
      }

      let text = String(value);

      // Prevent spreadsheet formula injection
      if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) {
        text = `'${text}`;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const header = columns
      .map(col => formatCsvValue(col.name))
      .join(',');

    const csvRows = rows.map(row =>
      columns
        .map(col => {
          let value = row[col.id];

          if (col.exportFormatter) {
            value = col.exportFormatter(value);
          }

          return formatCsvValue(value);
        })
        .join(',')
    );

    const allLines = [header, ...csvRows];

    if (footerRow?.length) {
      allLines.push(
        footerRow.map(value => formatCsvValue(value)).join(',')
      );
    }

    const csvContent = allLines.join('\n');

    const blob = new Blob([csvContent], {
      type: 'text/csv;charset=utf-8;'
    });

    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.href = url;
    link.download = 'table-export.csv';
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportExcel(
    columns: ReUsableTableColumn[],
    rows: any[],
    footerRow?: string[] | null
  ): void {
    const exportData = rows.map(row => {
      const obj: any = {};

      columns.forEach(col => {
        let value = row[col.id];

        if (col.exportFormatter) {
          value = col.exportFormatter(value);
        } else if (Array.isArray(value)) {
          value = value.join(', ');
        } else if (value && typeof value === 'object') {
          value = JSON.stringify(value);
        }

        obj[col.name] = value;
      });

      return obj;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);

    if (footerRow && footerRow.length) {
      XLSX.utils.sheet_add_aoa(worksheet, [footerRow], { origin: -1 });
    }

    const workbook = {
      Sheets: { Data: worksheet },
      SheetNames: ['Data'],
    };

    const excelBuffer = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
    });

    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const link = document.createElement('a');

    const url = URL.createObjectURL(blob);

    link.href = url;
    link.download = 'table-export.xlsx';
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportPdf(
    columns: ReUsableTableColumn[],
    rows: any[],
    headingToPrint: string,
    formatter?: (value: any, col: ReUsableTableColumn) => string,
    footerRow?: string[] | null
  ): void {
    const head = [columns.map(c => c.name)];

    const body = rows.map(row =>
      columns.map(col => {
        const raw = row[col.id];

        let value = raw;

        if (col.exportFormatter) {
          value = col.exportFormatter(raw);
        } else if (formatter) {
          value = formatter(raw, col);
        } else if (Array.isArray(raw)) {
          value = raw.join(', ');
        } else if (raw && typeof raw === 'object') {
          value = JSON.stringify(raw);
        } else {
          value = raw ?? '';
        }

        return value;
      })
    );

    const doc = new jsPDF({
      orientation: columns.length > 6 ? 'landscape' : 'portrait',
    });

    const columnStyles: any = {};

    columns.forEach((col, index) => {
      columnStyles[index] = {
        halign: col.align || 'left',
      };
    });

    autoTable(doc, {
      head,
      body,
      foot: footerRow && footerRow.length ? [footerRow] : undefined,
      styles: { fontSize: 9 },
      columnStyles,
      headStyles: {
        fillColor: [41, 128, 185],
      },
      footStyles: {
        fillColor: [220, 220, 220],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
      },
      margin: { top: 20 },
      didParseCell: (data: any) => {
        if (data.section === 'head' || data.section === 'foot') {
          const colIndex = data.column.index;
          data.cell.styles.halign = columnStyles[colIndex]?.halign || 'left';
        }
      },
      didDrawPage: () => {
        doc.setFontSize(12);
        doc.text(headingToPrint ?? '', 14, 15);
      },
    });

    doc.save('table-export.pdf');
  }

  printTable(headingToPrint: string, html: string): void {

    const popup = window.open('', '_blank', 'width=1000,height=700');

    if (!popup) return;

    const doc = popup.document;

    // Create document structure
    const htmlElement = doc.createElement('html');
    const head = doc.createElement('head');
    const body = doc.createElement('body');

    const meta = doc.createElement('meta');
    meta.setAttribute('charset', 'UTF-8');

    // Set document title safely
    const title = doc.createElement('title');
    title.textContent = headingToPrint ?? '';

    // Print styles
    const style = doc.createElement('style');
    style.textContent = `
    body {
      font-family: Arial;
      margin: 20px;
    }

    table {
      border-collapse: collapse;
      width: 100%;
    }

    th, td {
      border: 1px solid #ccc;
      padding: 6px;
    }

    .mat-column-rowOps,
    .mat-column-actions {
      display: none !important;
    }
  `;

    head.append(meta, title, style);

    // Insert the already-rendered table HTML
    body.innerHTML = html;

    htmlElement.append(head, body);

    doc.replaceChild(htmlElement, doc.documentElement);

    // Register print completion handler
    popup.onafterprint = () => popup.close();

    // Print after the document has been constructed
    popup.focus();
    popup.print();


  }

}
