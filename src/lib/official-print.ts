export type PaperSize = 'A4' | 'A5';
export function officialPageSize(size: PaperSize) { return size === 'A5' ? 'A5 portrait' : 'A4 portrait'; }
export function rollCallScope<T extends { subgroup: string | null }>(students: T[], scope: string) { return scope === 'g1' || scope === 'g2' ? students.filter(s => s.subgroup === scope) : students; }
