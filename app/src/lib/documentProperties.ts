/**
 * Document Properties — structured per-document metadata.
 *
 * Each document (tab) can have a set of typed properties: status, owner,
 * due date, custom fields, etc.  Stored directly on the Tab object.
 */

import type { DocumentProperty, DocumentPropertyType } from '../types';

let propCounter = 1;

export function generatePropertyId(): string {
  return `prop-${Date.now()}-${propCounter++}`;
}

export function createProperty(
  name: string,
  type: DocumentPropertyType,
  options?: string[],
): DocumentProperty {
  return {
    id: generatePropertyId(),
    name,
    type,
    value: '',
    ...(options ? { options } : {}),
  };
}

/** Resolve display string for any property value */
export function getPropertyDisplayValue(prop: DocumentProperty): string {
  if (!prop.value) return '';
  if (prop.type === 'checkbox') return prop.value === 'true' ? 'Yes' : 'No';
  if (prop.type === 'date') {
    try {
      return new Date(prop.value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return prop.value;
    }
  }
  return prop.value;
}

/** Status color map for the "status" property type */
export const STATUS_COLORS: Record<string, string> = {
  'Not started': 'bg-fp-surface text-fp-text-muted',
  'In progress': 'bg-blue-500/15 text-blue-400',
  'Done': 'bg-emerald-500/15 text-emerald-400',
  'Blocked': 'bg-red-500/15 text-red-400',
  'Paused': 'bg-yellow-500/15 text-yellow-400',
  'Cancelled': 'bg-fp-surface text-fp-text-muted line-through',
};

export function getStatusColor(value: string): string {
  return STATUS_COLORS[value] ?? 'bg-fp-surface text-fp-text-secondary';
}

/** Update a property value by ID */
export function updatePropertyValue(
  properties: DocumentProperty[],
  propId: string,
  value: string,
): DocumentProperty[] {
  return properties.map((p) => (p.id === propId ? { ...p, value } : p));
}

/** Add a property, ensuring no duplicate names */
export function addProperty(
  properties: DocumentProperty[],
  prop: DocumentProperty,
): DocumentProperty[] {
  // De-duplicate by name: if same name exists, suffix with a number
  const existingNames = new Set(properties.map((p) => p.name));
  let name = prop.name;
  let idx = 2;
  while (existingNames.has(name)) {
    name = `${prop.name} ${idx++}`;
  }
  return [...properties, { ...prop, name }];
}

/** Remove a property by ID */
export function removeProperty(
  properties: DocumentProperty[],
  propId: string,
): DocumentProperty[] {
  return properties.filter((p) => p.id !== propId);
}
