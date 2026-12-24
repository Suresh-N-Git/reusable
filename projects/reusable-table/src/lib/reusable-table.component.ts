import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  ChangeDetectorRef,
} from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

import { TableExportService } from './table-export.service';


export interface ReUsableTableColumn {
  [x: string]: any;
  id: string;
  name: string;
  width?: string;
  type?: 'text' | 'integer' | 'number' | 'currency' | 'date' | 'actions' | 'chip' | 'multiline' | 'link';
  exportFormatter?: (value: any) => string;
  align?: 'left' | 'center' | 'right';
  digits?: string;
  style?: Record<string, any>;
  chipStyle?: Record<string, any>;
  chipStyleFn?: (value: any) => Record<string, any>;
  displayField?: string;
  linkField?: string;
  cellColor?: (value: any) => string;
  cellFontSize?: (value: any) => string;
  searchTextMode?: 'displayed' | 'all';

  actions?: {
    select?: { show?: boolean; tooltipText?: string; color?: 'primary' | 'accent' | 'warn'; disableWhen?: { key: string; equals: any }; hideWhen?: { key: string; equals: any } }; // disable on some key value
    edit?: { show?: boolean; tooltipText?: string; color?: 'primary' | 'accent' | 'warn'; disableWhen?: { key: string; equals: any }; hideWhen?: { key: string; equals: any } };
    delete?: { show?: boolean; tooltipText?: string; color?: 'primary' | 'accent' | 'warn'; disableWhen?: { key: string; equals: any }; hideWhen?: { key: string; equals: any } };
    settings?: { show?: boolean; tooltipText?: string; color?: 'primary' | 'accent' | 'warn'; disableWhen?: { key: string; equals: any }; hideWhen?: { key: string; equals: any } };
  };
  footer?:
  | { type: 'sum' | 'avg' | 'min' | 'max' | 'count' }
  | { type: 'text'; value: string }
  | { type: 'custom'; formatter: (rows: any[]) => string };
}

export interface ReusableTableConfig {
  searchTextMode?: 'displayed' | 'all';
  appearance?: {
    zebraColor?: string;
    hoverColor?: string;
    selectedRowColor?: string;
    headingToPrint?: string;
  };
  typography?: {
    heading: string;
    cell: string;
  };
  pagination?: {
    enabled?: boolean;
    defaultPageSize?: 5 | 10 | 25 | 100;
  };
  sorting?: {
    enabled?: boolean;
  };
  toolbar?: {
    showSearch?: boolean;
    showColumnToggle?: boolean;
    showCsv?: boolean;
    showExcel?: boolean;
    showPdf?: boolean;
    showPrint?: boolean;
  };
  footer?: {
    enabled?: boolean;
    sticky?: boolean;
  };
  selection?: {
    multiSelect?: boolean;     // default false
  };
}

const DEFAULT_TABLE_CONFIG: Required<ReusableTableConfig> = {
  searchTextMode: 'all',
  appearance: {
    zebraColor: '#f5f5f5',
    hoverColor: '#e3f2fd',
    selectedRowColor: '#ffe0b2',
    headingToPrint: 'Print Table'
  },
  typography: {
    heading: '1rem',
    cell: '1rem',
  },
  pagination: {
    enabled: true,
    defaultPageSize: 25,
  },
  sorting: {
    enabled: true,
  },
  toolbar: {
    showSearch: true,
    showColumnToggle: true,
    showCsv: true,
    showExcel: true,
    showPdf: true,
    showPrint: true,
  },
  footer: {
    enabled: false,
    sticky: false,
  },
  selection: {
    multiSelect: false,
  }
};

@Component({
  selector: 'app-reusabletable',
  templateUrl: './reusable-table.component.html',
  styleUrls: ['./reusable-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})


export class ReusableTableComponent implements OnInit, OnChanges, AfterViewInit {

  constructor(
    private readonly exportService: TableExportService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  @Input() columns: ReUsableTableColumn[] = [];
  @Input() tableConfig: ReusableTableConfig = {};
  @Input() data: any[] = [];

  @ViewChild(MatPaginator) paginator?: MatPaginator;
  @ViewChild(MatSort) sort?: MatSort;
  @ViewChild('printSection') printSection?: ElementRef;

  @Output() rowEdit = new EventEmitter<any>();
  @Output() rowSelect = new EventEmitter<any>();
  @Output() rowDelete = new EventEmitter<any>();
  @Output() rowSettings = new EventEmitter<any>();
  // @Output() selectionChange = new EventEmitter<any[]>();
  // Pass true when you want to hide actions on the last row
  @Input() hideActionOnLastRow: boolean = false;
  @Input() tableHeight: string = '500px'
  @Input() showPrintrMessage: boolean = false;

  @Input() selectedRows: any[] = [];
  @Output() selectedRowsChange = new EventEmitter<any[]>();

  resolvedConfig: Required<ReusableTableConfig> = DEFAULT_TABLE_CONFIG;
  isMobileView = false;
  displayedColumnIds: string[] = [];
  displayedColumnsExtended: ReUsableTableColumn[] = [];
  visibleColumnIds: string[] = [];
  dataSource = new MatTableDataSource<any>([]);
  selectedRow: any = null;  // For Single Row Click
  // selectedRows: any[] = []; // For Multi Row Click
  currentFilter = '';
  headingForCtrlP: string = "Print Table";

  footerValues: Record<string, string> = {};

  cellStyles: Record<string, Record<string, any>> = {};

  linkClick?: (item: any, event: Event) => void;

  private tableInitialized = false;

  ngOnInit(): void {
    this.updateViewMode();
  }

  @HostListener('window:resize')
  updateViewMode(): void {
    this.isMobileView = window.innerWidth <= 768;
  }

  ngOnChanges(changes: SimpleChanges): void {

    this.resolvedConfig = this.mergeConfig(this.tableConfig);

    // First input initialisation
    if (!this.tableInitialized) {
      this.initializeTable();
      this.tableInitialized = true;
      return;
    }

    // Update columns only when columns actually change
    if (changes['columns']) {
      this.updateColumns();
    }

    // Update data without recreating MatTableDataSource
    if (changes['data']) {
      this.dataSource.data = this.data ?? [];
      this.prepareCellStyles();
      this.clearSelection();
      this.computeFooterValues();
    }

    // Update configuration-dependent behaviour
    if (changes['tableConfig']) {
      this.updateTableConfig();
    }

    this.cdr.markForCheck();
  }

  private updateColumns(): void {

    const previousColumnIds = new Set(
      this.displayedColumnsExtended.map(col => col.id)
    );

    const previousVisibleIds = new Set(this.visibleColumnIds);

    this.displayedColumnsExtended = [...(this.columns ?? [])];

    this.visibleColumnIds = this.displayedColumnsExtended
      .filter(col =>
        previousColumnIds.has(col.id)
          ? previousVisibleIds.has(col.id)
          : true
      )
      .map(col => col.id);

    this.updateVisibleColumns();
    this.prepareCellStyles();

    if (this.dataSource.filter) {
      this.dataSource.filter = this.dataSource.filter;
    }

    this.computeFooterValues();
  }

  // private updateColumns(): void {

  //   const previousVisibleIds = [...this.visibleColumnIds];

  //   this.displayedColumnsExtended = [...this.columns];

  //   this.visibleColumnIds = this.columns
  //     .filter(col =>
  //       previousVisibleIds.includes(col.id) ||
  //       !this.displayedColumnIds.includes(col.id)
  //     )
  //     .map(col => col.id);

  //   this.updateVisibleColumns();
  //   this.prepareCellStyles();
  //   this.computeFooterValues();
  // }

  private updateTableConfig(): void {
    this.dataSource.filterPredicate = (data: any, filter: string) =>
      this.buildSearchableText(data).includes(filter);

    if (this.dataSource.filter) {
      this.dataSource.filter = this.dataSource.filter;
    }

    if (!this.resolvedConfig.pagination.enabled) {
      this.dataSource.paginator = null;
    } else if (this.paginator) {
      this.dataSource.paginator = this.paginator;
    }

    if (!this.resolvedConfig.sorting.enabled) {
      this.dataSource.sort = null;
    } else if (this.sort) {
      this.dataSource.sort = this.sort;
    }

    this.computeFooterValues();
  }

  // ngOnChanges(changes: SimpleChanges): void {
  //   this.resolvedConfig = this.mergeConfig(this.tableConfig);
  //   if (changes['data']) {
  //     this.clearSelection();
  //   }
  //   this.initializeTable();
  // }

  private initializeTable(): void {

    this.displayedColumnsExtended = [...this.columns];
    this.displayedColumnIds = this.columns.map(column => column.id);
    this.visibleColumnIds = [...this.displayedColumnIds];

    this.prepareCellStyles();

    this.dataSource = new MatTableDataSource(this.data ?? []);

    this.dataSource.filterPredicate = (data: any, filter: string) =>
      this.buildSearchableText(data).includes(filter);

    this.updateVisibleColumns();
    this.attachMaterialControllers();
    this.computeFooterValues();
  }

  // private initializeTable(): void {

  //   this.displayedColumnsExtended = [...this.columns];
  //   this.displayedColumnIds = this.columns.map(column => column.id);
  //   this.visibleColumnIds = [...this.displayedColumnIds];

  //   this.prepareCellStyles();

  //   this.dataSource = new MatTableDataSource(this.data ?? []);

  //   this.dataSource.filterPredicate = (data: any, filter: string) =>
  //     this.buildSearchableText(data).includes(filter);

  //   this.updateVisibleColumns();
  //   this.attachMaterialControllers();
  //   this.computeFooterValues();
  // }

  // private initializeTable(): void {
  //   this.displayedColumnsExtended = [...this.columns];
  //   this.displayedColumnIds = this.columns.map(column => column.id);
  //   this.visibleColumnIds = [...this.displayedColumnIds];
  //   this.dataSource = new MatTableDataSource(this.data ?? []);
  //   this.dataSource.filterPredicate = (data: any, filter: string) =>
  //     this.buildSearchableText(data).includes(filter);

  //   this.updateVisibleColumns();
  //   this.attachMaterialControllers();
  //   this.computeFooterValues();
  // }

  private prepareCellStyles(): void {

    for (const row of this.data ?? []) {

      const styles: Record<string, Record<string, any>> = {};

      for (const col of this.columns) {

        const style: Record<string, any> = {
          textAlign: col.align || 'left',
          verticalAlign: 'middle',
          ...col.style
        };

        if (row && col.cellColor) {
          const color = col.cellColor(row[col.id]);

          if (color) {
            style['color'] = color;
          }
        }

        if (row && col.cellFontSize) {
          const fontSize = col.cellFontSize(row[col.id]);

          if (fontSize) {
            style['fontSize'] = fontSize;
          }
        }

        // Store the style for every column
        styles[col.id] = style;
      }

      // Store all cell styles for this row
      row.__cellStyles = styles;
    }
  }



  ngAfterViewInit(): void {
    this.attachMaterialControllers();
  }

  // Select button — manages the multi-select set

  setSelectedRow(row: any): void {
    if (this.resolvedConfig.selection?.multiSelect) {
      const idx = this.selectedRows.indexOf(row);
      const next = idx >= 0
        ? this.selectedRows.filter((_, i) => i !== idx)
        : [...this.selectedRows, row];
      this.selectedRowsChange.emit(next);       // emit, parent updates its array
    } else {
      this.selectedRow = row;                   // single-mode internal highlight
    }
  }

  markRow(row: any): void {
    if (!this.resolvedConfig.selection?.multiSelect) {
      this.selectedRow = row;
    }
    // multi-mode: do nothing — edit/delete don't affect the highlight set
  }


  isRowSelected(row: any): boolean {
    if (this.resolvedConfig.selection?.multiSelect) {
      return this.selectedRows.includes(row);   // reads from input
    }
    return row === this.selectedRow;            // internal single-mode highlight
  }

  isActionDisabled(
    row: any,
    action?: { disableWhen?: { key: string; equals: any } }
  ): boolean {
    const rule = action?.disableWhen;
    if (!rule) return false;
    return row[rule.key] === rule.equals;
  }


  isActionHide(
    row: any,
    action?: { hideWhen?: { key: string; equals: any } }
  ): boolean {
    const rule = action?.hideWhen;
    if (!rule) return false;
    return row[rule.key] === rule.equals;
  }

  getCellStyle(
    col: ReUsableTableColumn,
    row?: any
  ): Record<string, any> {

    const style: Record<string, any> = {
      textAlign: col.align || 'left',
      verticalAlign: 'middle',
      ...col.style
    };

    if (row && col.cellColor) {
      const value = row[col.id];
      const color = col.cellColor(value);

      if (color) {
        style['color'] = color;
      }
    }

    return style;
  }


  getChipContainerStyle(col: ReUsableTableColumn, value?: any): Record<string, any> | null {
    const style = col.chipStyleFn ? col.chipStyleFn(value) : col.chipStyle;
    if (!style) return null;
    return { backgroundColor: style['backgroundColor'] };
  }

  getChipTextStyle(col: ReUsableTableColumn, value?: any): Record<string, any> | null {
    const style = col.chipStyleFn ? col.chipStyleFn(value) : col.chipStyle;
    if (!style) return null;
    const { backgroundColor, ...rest } = style;
    return rest;
  }

  getDisplayValue(obj: any, col: ReUsableTableColumn): any {
    if (!obj) return '';

    if (col.displayField) {
      return obj[col.displayField];
    }

    return Object.values(obj).find(value => value != null) ?? '';
  }

  getLinkValue(obj: any, col: ReUsableTableColumn): string {
    if (!obj) return '';

    return col.linkField ? obj[col.linkField] : obj;
  }

  toggleColumn(columnId: string): void {
    const index = this.visibleColumnIds.indexOf(columnId);

    if (index >= 0) {
      this.visibleColumnIds.splice(index, 1);
    } else {
      this.visibleColumnIds.push(columnId);
    }

    this.updateVisibleColumns();
    this.computeFooterValues();
  }

  onEdit(row: any, index?: number): void {
    if (!row) return;
    // remove the __cellStyles property from the row object before emitting the event
    const { __cellStyles, ...cleanRow } = row;
    // Preserves 'row' as the top-level object, adding 'rowIndex' if provided
    const payload = index !== undefined ? { ...cleanRow, rowIndex: index } : cleanRow;

    // const payload = index !== undefined ? { ...row, rowIndex: index } : row;
    this.rowEdit.emit(payload);
  }

  onSelect(row: any, index?: number): void {
    if (!row) return;
    // remove the __cellStyles property from the row object before emitting the event
    const { __cellStyles, ...cleanRow } = row;
    // Preserves 'row' as the top-level object, adding 'rowIndex' if provided
    const payload = index !== undefined ? { ...cleanRow, rowIndex: index } : cleanRow;
    //  const payload = index !== undefined ? { ...row, rowIndex: index } : row;
    this.rowSelect.emit(payload);
  }

  onDelete(row: any, index?: number): void {
    if (!row) return;
    // remove the __cellStyles property from the row object before emitting the event
    const { __cellStyles, ...cleanRow } = row;
    // Preserves 'row' as the top-level object, adding 'rowIndex' if provided
    const payload = index !== undefined ? { ...cleanRow, rowIndex: index } : cleanRow;
    // const payload = index !== undefined ? { ...row, rowIndex: index } : row;
    this.rowDelete.emit(payload);
  }

  onSettings(row: any, index?: number): void {
    if (!row) return;
    // remove the __cellStyles property from the row object before emitting the event
    const { __cellStyles, ...cleanRow } = row;
    // Preserves 'row' as the top-level object, adding 'rowIndex' if provided
    const payload = index !== undefined ? { ...cleanRow, rowIndex: index } : cleanRow;
    // const payload = index !== undefined ? { ...row, rowIndex: index } : row;
    this.rowSettings.emit(payload);
  }

  applyGlobalFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.trim().toLowerCase();

    this.currentFilter = value;
    this.dataSource.filter = value;
    this.dataSource.paginator?.firstPage();
    this.computeFooterValues();
  }


  //  A few notes onn highlightSearchedText
  // Order matters in escapeHtml. & has to be replaced first — otherwise escaping < to &lt; would double-encode any existing & in later passes.
  // escapeRegex covers every regex metacharacter (. * + ? ^ $ { } ( ) | [ ] \). After this, a user typing (abc or . in the search box matches literal text instead of exploding or matching everything.
  // Guard clause widened a bit. The old if (!value ...) treated 0 and '' as "nothing to do" and returned them unchanged, which then got run through [innerHTML]. The new check is explicit about null/undefined and always returns a string-safe result.
  // Both helpers are private because they're implementation details, not part of the public API.
  // The template binding stays the same. You don't need to touch any [innerHTML]="highlightSearchedText(...)" in the HTML — they just start emitting safe content.


  highlightSearchedText(value: any): string {
    if (value === null || value === undefined || !this.currentFilter) {
      return value ?? '';
    }

    const escapedValue = this.escapeHtml(String(value));
    const escapedFilter = this.escapeRegex(this.currentFilter);
    const regex = new RegExp(`(${escapedFilter})`, 'gi');

    return escapedValue.replace(regex, '<mark>$1</mark>');
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')   // must be first
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  getFormatOfValue(value: any, col: ReUsableTableColumn): string {
    if (value === null || value === undefined) return '';

    switch (col.type) {
      case 'integer':
        return Number(value).toLocaleString(undefined, {
          maximumFractionDigits: 0,
        });
      case 'number': {
        if (!col.digits) return Number(value).toLocaleString();

        const parts = col.digits.split('.');
        const fraction = parts[1]?.split('-');
        const minFraction = Number(fraction?.[0] ?? 0);
        const maxFraction = Number(fraction?.[1] ?? minFraction);

        return Number(value).toLocaleString(undefined, {
          minimumFractionDigits: minFraction,
          maximumFractionDigits: maxFraction,
        });
      }
      default:
        return String(value);
    }
  }

  printTable(): void {

    const { rows } = this.getExportData();
    if (!this.assertHasRowsToExport(rows)) return;

    const savedPaginator = this.dataSource.paginator;
    this.dataSource.paginator = null; // Set it to null so that the whole data source gets printed
    this.cdr.detectChanges();  // Needed to make the full table data available in the html


    const html = this.printSection?.nativeElement?.innerHTML;

    this.dataSource.paginator = savedPaginator; // Put back the original state of the paginator
    this.cdr.detectChanges(); // Change detection then puts back the no of rows originally visible

    if (!html) return;

    this.exportService.printTable(this.resolvedConfig.appearance.headingToPrint!, html);
  }

  private mergeConfig(config: ReusableTableConfig): Required<ReusableTableConfig> {
    return {
      searchTextMode: config.searchTextMode ?? DEFAULT_TABLE_CONFIG.searchTextMode,
      appearance: {
        ...DEFAULT_TABLE_CONFIG.appearance,
        ...(config.appearance ?? {}),
      },
      typography: {
        ...DEFAULT_TABLE_CONFIG.typography,
        ...(config.typography ?? {})
      },
      pagination: {
        ...DEFAULT_TABLE_CONFIG.pagination,
        ...(config.pagination ?? {}),
      },
      sorting: {
        ...DEFAULT_TABLE_CONFIG.sorting,
        ...(config.sorting ?? {}),
      },
      toolbar: {
        ...DEFAULT_TABLE_CONFIG.toolbar,
        ...(config.toolbar ?? {}),
      },
      footer: {
        ...DEFAULT_TABLE_CONFIG.footer,
        ...(config.footer ?? {}),
      },


      selection: {
        ...DEFAULT_TABLE_CONFIG.selection,
        ...(config.selection ?? {}),
      },
    };
  }



  private buildSearchableText(row: any): string {
    return this.displayedColumnsExtended
      .map(column => this.getSearchableCellText(row?.[column.id], column))
      .join(' ')
      .toLowerCase();
  }

  private getSearchableCellText(value: any, col: ReUsableTableColumn): string {
    if (value === null || value === undefined) return '';

    if (Array.isArray(value)) {
      return value
        .map(item => {
          if (item && typeof item === 'object') {
            return this.getSearchTextForObject(item, col);
          }

          return String(item);
        })
        .join(' ');
    }

    if (value && typeof value === 'object') {
      return this.getSearchTextForObject(value, col);
    }

    return String(value);
  }

  private getSearchTextForObject(obj: any, col: ReUsableTableColumn): string {
    const displayedText = String(this.getDisplayValue(obj, col) ?? '');
    const hiddenText = String(this.getLinkValue(obj, col) ?? '');

    if (this.resolvedConfig.searchTextMode === 'displayed') {
      return displayedText;
    }

    return [displayedText, hiddenText].filter(Boolean).join(' ');
  }

  private attachMaterialControllers(): void {
    if (this.paginator && this.resolvedConfig.pagination.enabled) {
      this.dataSource.paginator = this.paginator;

      const len = this.dataSource.data.length;
      const pageSize = this.resolvedConfig.pagination.defaultPageSize ?? 25;

      this.paginator.pageSize = len < pageSize ? (len || 1) : pageSize;
      this.paginator.firstPage();
    }

    if (this.sort && this.resolvedConfig.sorting.enabled) {
      this.dataSource.sort = this.sort;
    }
  }

  private updateVisibleColumns(): void {
    const actionsCol = this.displayedColumnsExtended.find(col => col.type === 'actions');
    if (actionsCol && !this.visibleColumnIds.includes(actionsCol.id)) {
      this.visibleColumnIds.push(actionsCol.id);
    }

    this.displayedColumnIds = this.displayedColumnsExtended
      .filter(column => this.visibleColumnIds.includes(column.id))
      .map(column => column.id);
  }

  public clearSelection(): void {
    this.selectedRow = null;

    if (this.selectedRows.length > 0) {
      this.selectedRows = [];
      this.selectedRowsChange.emit([]);
    }
    // this.cdr.detectChanges();
    this.cdr.markForCheck();
  }

  private getExportData(): { columns: ReUsableTableColumn[]; rows: any[] } {
    const columns = this.displayedColumnsExtended.filter(
      column => this.displayedColumnIds.includes(column.id) && column.type !== 'actions'
    );

    const rows = this.dataSource.filteredData;

    return { columns, rows };
  }

  private computeFooterValues(): void {
    if (!this.resolvedConfig.footer.enabled) {
      this.footerValues = {};
      return;
    }

    const rows = this.dataSource.filteredData ?? [];
    const next: Record<string, string> = {};

    for (const col of this.displayedColumnsExtended) {
      next[col.id] = this.calcFooterValue(col, rows);
    }

    this.footerValues = next;
  }


  private calcFooterValue(col: ReUsableTableColumn, rows: any[]): string {
    if (!col.footer) return '';

    switch (col.footer.type) {
      case 'text':
        return col.footer.value;

      case 'custom':
        return col.footer.formatter(rows);

      case 'count':
        return String(rows.length);

      case 'sum':
      case 'avg':
      case 'min':
      case 'max': {
        const nums = rows
          .map(r => Number(r?.[col.id]))
          .filter(n => Number.isFinite(n));

        // if (!nums.length) return '';

        if (!nums.length) {
          console.warn(
            `[ReusableTable] footer type "${col.footer.type}" on column "${col.id}" ` +
            `found no numeric values — rendering empty. Check if the column holds numeric data.`
          );
          return '';

        }
        let result: number;
        switch (col.footer.type) {
          case 'sum': result = nums.reduce((a, b) => a + b, 0); break;
          case 'avg': result = nums.reduce((a, b) => a + b, 0) / nums.length; break;
          case 'min': result = Math.min(...nums); break;
          case 'max': result = Math.max(...nums); break;
        }

        return this.getFormatOfValue(result, col);
      }
    }
  }

  private getFooterRowForExport(columns: ReUsableTableColumn[]): string[] | null {
    if (!this.resolvedConfig.footer.enabled) return null;
    return columns.map(col => this.footerValues[col.id] ?? '');
  }

  downloadCSV(): void {
    const { columns, rows } = this.getExportData();
    if (!this.assertHasRowsToExport(rows)) return;
    const footerRow = this.getFooterRowForExport(columns);
    this.exportService.exportCsv(columns, rows, footerRow);
  }

  downloadExcel(): void {
    const { columns, rows } = this.getExportData();
    if (!this.assertHasRowsToExport(rows)) return;
    const footerRow = this.getFooterRowForExport(columns);
    this.exportService.exportExcel(columns, rows, footerRow);
  }

  downloadPdf(): void {
    const { columns, rows } = this.getExportData();
    if (!this.assertHasRowsToExport(rows)) return;
    const footerRow = this.getFooterRowForExport(columns);

    this.exportService.exportPdf(
      columns,
      rows,
      this.resolvedConfig.appearance.headingToPrint!,
      (value, col) => this.getFormatOfValue(value, col),
      footerRow
    );
  }

  private assertHasRowsToExport(rows: any[]): boolean {
    if (rows.length === 0) {
      alert('No Data Found.');
      return false;
    }
    return true;
  }
}