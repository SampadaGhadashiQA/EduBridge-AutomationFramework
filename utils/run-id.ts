import { randomUUID } from 'crypto';

export function generateUniqueName(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}