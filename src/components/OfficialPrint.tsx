import type { ReactNode } from 'react';
import { Printer, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InstitutionLetterhead } from '@/components/InstitutionLetterhead';
import { useInstitution } from '@/lib/use-institution';
import { officialPageSize, type PaperSize } from '@/lib/official-print';

export function OfficialPrint({ size, title, children, onClose }: { size: PaperSize; title: string; children: ReactNode; onClose?: () => void }) {
  const { data: institution } = useInstitution();
  return <div dir="rtl" className="space-y-4">
    <div className="flex flex-wrap gap-2 print:hidden"><Button disabled={!institution?.name} onClick={() => window.print()}><Printer className="size-4" />طباعة {size}</Button>{onClose && <Button variant="outline" onClick={onClose}><ArrowRight className="size-4" />رجوع</Button>}</div>
    <article className={`official-document ${size === 'A5' ? 'official-a5' : 'official-a4'} mx-auto space-y-5 border border-border bg-background p-5 text-foreground sm:p-8`}><InstitutionLetterhead/><h2 className="text-center text-xl font-bold">{title}</h2>{children}</article>
    <style>{`.official-a4 { max-width: 186mm; } .official-a5 { max-width: 124mm; } @page { size: ${officialPageSize(size)}; margin: 12mm; } @media print { body:has(.official-document) * { visibility: hidden; } body:has(.official-document) .official-document, body:has(.official-document) .official-document * { visibility: visible; } .official-document { position: absolute; top: 0; right: 0; width: 100%; max-width: none; margin: 0; padding: 0; border: 0; color: var(--paper-ink); background: var(--paper); } .official-document th, .official-document td { border-color: var(--paper-border) !important; } .official-document table { font-size: 10pt; } .official-document tr { break-inside: avoid; } .official-document thead { display: table-header-group; } }`}</style>
  </div>;
}
