# ReusableTable

A reusable, configurable Angular Material table component for Angular 18 applications.

ReusableTable provides a common table implementation with configurable columns, sorting, pagination, search, row actions, selection, footer calculations, and export/print support. It is designed to be integrated into multiple Angular applications without rebuilding table functionality for each screen.

## Features

- **Configurable columns** — text, integer, number, currency, date, actions, chip, multiline, and link column types.
- **Sorting and pagination** — Angular Material sorting and paginator support.
- **Search** — configurable search behavior, including column-level search text handling.
- **Row actions** — Select, Edit, Delete, and Settings actions with conditional visibility and enablement.
- **Row selection** — single-row selection and parent-managed multi-selection.
- **Conditional action display** — hide individual actions while preserving alignment, or suppress the action group on the last displayed row.
- **Cell presentation** — alignment, width, typography, cell colors, font sizes, and configurable chip styles.
- **Footer calculations** — sum, average, minimum, maximum, count, text, and custom footer values.
- **Export and print** — CSV, Excel, PDF, and print support.
- **Link columns** — delegate link-click behavior to the consuming application.
- **Configurable appearance** — table appearance, typography, pagination, sorting, toolbar, footer, and selection settings.

## Compatibility

The library is built for Angular 18 and uses Angular Material/CDK 18.

The consuming application should use compatible Angular, Angular Material, and Angular CDK versions. Review `projects/reusable-table/package.json` for the package's declared peer dependencies.

## Installation

### Build the library package locally

From the workspace root:

```bash
ng build reusable-table
```

Create the npm package from the generated library output:

```bash
cd dist/reusable-table
npm pack
```

This produces a `.tgz` package file. Install that package in the consuming Angular application:

```bash
npm install ../path-to-package/reusable-table-0.0.1.tgz
```

Adjust the path and package filename to match the generated file.

Install the library's peer dependencies in the consuming application if they are not already present. In particular, the application needs compatible Angular Material/CDK and Bootstrap dependencies. The exact peer dependency versions are declared in the library's `package.json`.

## Quick start

Import `ReusableTableModule` in the Angular module or standalone component that uses the table.

For a standalone component:

```typescript
import { Component } from '@angular/core';
import { ReusableTableModule } from 'reusable-table';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [ReusableTableModule],
  template: `
    <reusable-table
      [columns]="columns"
      [data]="data"
      [tableConfig]="tableConfig"
      (rowSelect)="onRowSelect($event)"
      (rowEdit)="onRowEdit($event)"
      (rowDelete)="onRowDelete($event)">
    </reusable-table>
  `
})
export class ExampleComponent {
  columns = [
    { id: 'name', name: 'Name', type: 'text' },
    { id: 'quantity', name: 'Quantity', type: 'integer', align: 'end' },
    { id: 'amount', name: 'Amount', type: 'currency', align: 'end' }
  ];

  data = [
    { name: 'Item A', quantity: 10, amount: 1250 },
    { name: 'Item B', quantity: 5, amount: 750 }
  ];

  tableConfig = {};

  onRowSelect(row: any): void {
    // Handle row selection.
  }

  onRowEdit(row: any): void {
    // Handle edit.
  }

  onRowDelete(row: any): void {
    // Handle delete.
  }
}
```

The example shows the basic integration pattern. Refer to the user guide for the complete column and configuration options.

## Component API overview

### Inputs

| Input | Purpose |
|---|---|
| `columns` | Defines the table columns and their behavior. |
| `data` | Supplies the rows to display. |
| `tableConfig` | Configures appearance, typography, pagination, sorting, toolbar, footer, and selection. |
| `hideActionOnLastRow` | Hides the action group on the last row in the displayed table order. |
| `tableHeight` | Sets the table height. |
| `showPrintrMessage` | Controls the print message option. Use the exact input spelling exposed by the component: `showPrintrMessage`. |
| `selectedRows` | Supplies the parent-managed selected rows for multi-selection. |

### Outputs

| Output | Purpose |
|---|---|
| `rowSelect` | Emits when the Select action is used. |
| `rowEdit` | Emits the row selected for editing. |
| `rowDelete` | Emits the row selected for deletion. |
| `rowSettings` | Emits the row for the Settings action. |
| `selectedRowsChange` | Emits the updated selected-row collection. |

The consuming application remains responsible for application-specific operations such as opening edit screens, confirming deletion, loading data, and handling link navigation or downloads.

## Documentation

Detailed documentation is available in the repository:

- [ReusableTable Summary](output/html/reusable-table-summary.html) — concise overview of the component, capabilities, and API.
- [ReusableTable User Guide](output/html/reusable-table-user-guide-v2.html) — setup, column definitions, configuration, actions, selection, footer, and export/print behavior.

## Development

The repository contains the Angular workspace, library source, and demo application.

Build the library:

```bash
ng build reusable-table
```

Run the Angular development server:

```bash
ng serve
```

Run unit tests:

```bash
ng test
```

The library build output is generated under:

```text
dist/reusable-table/
```

## Important integration notes

- Configure paginator, sorting, and toolbar behavior through `tableConfig`.
- `hideWhen` hides an action using CSS visibility, preserving its layout space. `disableWhen` keeps the action visible but disabled.
- `hideActionOnLastRow` suppresses the complete action group for the last displayed row.
- For link columns, provide the link-click callback and handle navigation or download behavior in the consuming application. Prevent the anchor's default behavior when handling the click yourself.
- With multi-selection enabled, maintain the `selectedRows` input in the parent component and process `selectedRowsChange`.

For detailed examples and the complete API, use the User Guide linked above.
