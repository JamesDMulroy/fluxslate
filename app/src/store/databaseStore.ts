import { create } from 'zustand';
import type { Database, DatabaseColumn, DatabaseRow, DatabaseView, DatabaseFilter, DatabaseSort, ColumnType, RelationConfig, RollupConfig, FormulaConfig, ButtonColumnConfig } from '../types/database';
import { generateId } from '../lib/databaseEngine';
import { load } from "../lib/appState";

const STORE_FILE = 'fluxslate-databases.json';

let storeInstance: Awaited<ReturnType<typeof load>> | null = null;

async function getStore() {
  if (!storeInstance) {
    storeInstance = await load(STORE_FILE);
  }
  return storeInstance;
}

async function persistDatabases(databases: Database[]) {
  try {
    const store = await getStore();
    await store.set('databases', databases);
  } catch {
    // Non-fatal
  }
}

interface DatabaseState {
  databases: Database[];
  activeDatabaseId: string | null;
  initialized: boolean;

  init: () => Promise<void>;
  createDatabase: (name?: string) => string;
  deleteDatabase: (dbId: string) => void;
  setActiveDatabase: (dbId: string | null) => void;

  addColumn: (dbId: string, name: string, type: ColumnType, config?: { relationConfig?: RelationConfig; rollupConfig?: RollupConfig; formulaConfig?: FormulaConfig; buttonConfig?: ButtonColumnConfig }) => void;
  removeColumn: (dbId: string, columnId: string) => void;
  updateColumn: (dbId: string, columnId: string, patch: Partial<DatabaseColumn>) => void;
  resizeColumn: (dbId: string, columnId: string, width: number) => void;

  addRow: (dbId: string, cells?: Record<string, unknown>) => void;
  removeRow: (dbId: string, rowId: string) => void;
  updateCell: (dbId: string, rowId: string, columnId: string, value: unknown) => void;

  addView: (dbId: string, name: string, type: DatabaseView['type']) => void;
  removeView: (dbId: string, viewId: string) => void;
  setActiveView: (dbId: string, viewId: string) => void;
  updateView: (dbId: string, viewId: string, patch: Partial<DatabaseView>) => void;

  addFilter: (dbId: string, viewId: string, filter: DatabaseFilter) => void;
  removeFilter: (dbId: string, viewId: string, index: number) => void;
  addSort: (dbId: string, viewId: string, sort: DatabaseSort) => void;
  removeSort: (dbId: string, viewId: string, index: number) => void;
}

function updateDb(databases: Database[], dbId: string, updater: (db: Database) => Database): Database[] {
  return databases.map(db => db.id === dbId ? updater(db) : db);
}

function updateDbView(db: Database, viewId: string, updater: (v: DatabaseView) => DatabaseView): Database {
  return { ...db, views: db.views.map(v => v.id === viewId ? updater(v) : v) };
}

export const useDatabaseStore = create<DatabaseState>((set) => ({
  databases: [],
  activeDatabaseId: null,
  initialized: false,

  init: async () => {
    try {
      const store = await getStore();
      const databases = (await store.get<Database[]>('databases')) ?? [];
      set({ databases, initialized: true });
    } catch {
      set({ databases: [], initialized: true });
    }
  },

  createDatabase: (name) => {
    const id = generateId();
    const defaultCol: DatabaseColumn = {
      id: generateId(),
      name: 'Name',
      type: 'text',
      width: 200,
      visible: true,
    };
    const defaultView: DatabaseView = {
      id: generateId(),
      name: 'Table View',
      type: 'table',
      filters: [],
      sorts: [],
    };
    const db: Database = {
      id,
      name: name ?? 'Untitled Database',
      columns: [defaultCol],
      rows: [],
      views: [defaultView],
      activeViewId: defaultView.id,
    };
    set(s => {
      const databases = [...s.databases, db];
      persistDatabases(databases);
      return { databases, activeDatabaseId: id };
    });
    return id;
  },

  deleteDatabase: (dbId) => {
    set(s => {
      const databases = s.databases.filter(db => db.id !== dbId);
      const activeDatabaseId = s.activeDatabaseId === dbId ? null : s.activeDatabaseId;
      persistDatabases(databases);
      return { databases, activeDatabaseId };
    });
  },

  setActiveDatabase: (dbId) => {
    set({ activeDatabaseId: dbId });
  },

  addColumn: (dbId, name, type, config) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        columns: [...db.columns, {
          id: generateId(),
          name,
          type,
          width: type === 'checkbox' ? 80 : type === 'relation' ? 200 : type === 'rollup' ? 120 : 150,
          visible: true,
          ...(type === 'select' || type === 'multi-select' ? { options: ['Option 1', 'Option 2', 'Option 3'] } : {}),
          ...(config?.relationConfig ? { relationConfig: config.relationConfig } : {}),
          ...(config?.rollupConfig ? { rollupConfig: config.rollupConfig } : {}),
          ...(config?.formulaConfig ? { formulaConfig: config.formulaConfig } : {}),
          ...(config?.buttonConfig ? { buttonConfig: config.buttonConfig } : {}),
        }],
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  removeColumn: (dbId, columnId) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        columns: db.columns.filter(c => c.id !== columnId),
        rows: db.rows.map(r => {
          const cells = { ...r.cells };
          delete cells[columnId];
          return { ...r, cells };
        }),
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  updateColumn: (dbId, columnId, patch) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        columns: db.columns.map(c => c.id === columnId ? { ...c, ...patch } : c),
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  resizeColumn: (dbId, columnId, width) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        columns: db.columns.map(c => c.id === columnId ? { ...c, width: Math.max(60, width) } : c),
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  addRow: (dbId, cells) => {
    const now = Date.now();
    const row: DatabaseRow = {
      id: generateId(),
      cells: cells ?? {},
      createdAt: now,
      updatedAt: now,
    };
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        rows: [...db.rows, row],
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  removeRow: (dbId, rowId) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        rows: db.rows.filter(r => r.id !== rowId),
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  updateCell: (dbId, rowId, columnId, value) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        rows: db.rows.map(r => r.id === rowId ? {
          ...r,
          cells: { ...r.cells, [columnId]: value },
          updatedAt: Date.now(),
        } : r),
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  addView: (dbId, name, type) => {
    const view: DatabaseView = {
      id: generateId(),
      name,
      type,
      filters: [],
      sorts: [],
    };
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        views: [...db.views, view],
        activeViewId: view.id,
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  removeView: (dbId, viewId) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => {
        const views = db.views.filter(v => v.id !== viewId);
        return {
          ...db,
          views,
          activeViewId: db.activeViewId === viewId ? (views[0]?.id ?? '') : db.activeViewId,
        };
      });
      persistDatabases(databases);
      return { databases };
    });
  },

  setActiveView: (dbId, viewId) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => ({
        ...db,
        activeViewId: viewId,
      }));
      persistDatabases(databases);
      return { databases };
    });
  },

  updateView: (dbId, viewId, patch) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db => updateDbView(db, viewId, v => ({ ...v, ...patch })));
      persistDatabases(databases);
      return { databases };
    });
  },

  addFilter: (dbId, viewId, filter) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db =>
        updateDbView(db, viewId, v => ({ ...v, filters: [...v.filters, filter] }))
      );
      persistDatabases(databases);
      return { databases };
    });
  },

  removeFilter: (dbId, viewId, index) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db =>
        updateDbView(db, viewId, v => ({ ...v, filters: v.filters.filter((_, i) => i !== index) }))
      );
      persistDatabases(databases);
      return { databases };
    });
  },

  addSort: (dbId, viewId, sort) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db =>
        updateDbView(db, viewId, v => ({ ...v, sorts: [...v.sorts, sort] }))
      );
      persistDatabases(databases);
      return { databases };
    });
  },

  removeSort: (dbId, viewId, index) => {
    set(s => {
      const databases = updateDb(s.databases, dbId, db =>
        updateDbView(db, viewId, v => ({ ...v, sorts: v.sorts.filter((_, i) => i !== index) }))
      );
      persistDatabases(databases);
      return { databases };
    });
  },
}));
