export type ColumnType = 'text' | 'number' | 'date' | 'select' | 'multi-select' | 'checkbox' | 'url' | 'email' | 'relation' | 'rollup' | 'formula' | 'button';

export interface RelationConfig {
  targetDatabaseId: string;
  /** Allow linking multiple rows (default true) */
  multiple?: boolean;
}

export interface RollupConfig {
  /** The relation column in THIS database to traverse */
  relationColumnId: string;
  /** The column in the TARGET database to aggregate */
  targetColumnId: string;
  /** Aggregation operation */
  operation: 'count' | 'sum' | 'avg' | 'min' | 'max' | 'count_values' | 'percent_empty' | 'percent_filled' | 'show_original';
}

export interface FormulaConfig {
  /** Formula expression referencing column names, e.g. "prop(\"Price\") * prop(\"Quantity\")" */
  expression: string;
}

export type ButtonAutomationActionType = 'update' | 'create' | 'delete' | 'notify' | 'navigate' | 'copy';

export interface ButtonAutomationAction {
  id: string;
  type: ButtonAutomationActionType;
  target: string;
  value?: string;
}

export interface ButtonColumnConfig {
  label: string;
  actions: ButtonAutomationAction[];
}

export interface DatabaseColumn {
  id: string;
  name: string;
  type: ColumnType;
  width: number;
  options?: string[]; // for select/multi-select
  visible: boolean;
  /** Config for relation columns */
  relationConfig?: RelationConfig;
  /** Config for rollup columns */
  rollupConfig?: RollupConfig;
  /** Config for formula columns */
  formulaConfig?: FormulaConfig;
  /** Config for button columns */
  buttonConfig?: ButtonColumnConfig;
}

export interface DatabaseRow {
  id: string;
  cells: Record<string, unknown>; // columnId -> value
  createdAt: number;
  updatedAt: number;
}

export interface ConditionalColorRule {
  id: string;
  /** Which column should receive the styling */
  targetColumnId: string;
  columnId: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'is_empty' | 'is_not_empty' | 'gt' | 'lt';
  value: string;
  /** Optional formula expression, e.g. prop("Score") > 80 */
  expression?: string;
  /** CSS color for the cell background */
  bgColor: string;
  /** CSS color for the cell text */
  textColor: string;
}

export interface DatabaseView {
  id: string;
  name: string;
  type: 'table' | 'board' | 'calendar' | 'gallery' | 'gantt' | 'form';
  filters: DatabaseFilter[];
  sorts: DatabaseSort[];
  groupBy?: string; // columnId
  /** Gallery view: which column to use as the card cover/image */
  galleryCoverColumn?: string;
  /** Gantt view: start date column */
  ganttStartColumn?: string;
  /** Gantt view: end date column */
  ganttEndColumn?: string;
  /** Conditional coloring rules */
  colorRules?: ConditionalColorRule[];
}

export interface DatabaseFilter {
  columnId: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'is_empty' | 'is_not_empty' | 'gt' | 'lt';
  value: string;
}

export interface DatabaseSort {
  columnId: string;
  direction: 'asc' | 'desc';
}

export interface Database {
  id: string;
  name: string;
  columns: DatabaseColumn[];
  rows: DatabaseRow[];
  views: DatabaseView[];
  activeViewId: string;
}
