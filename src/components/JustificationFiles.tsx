import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { JUSTIFICATION_BUCKET, readEvidence } from "@/lib/digital-justifications";
import { friendlyError } from "@/lib/friendly-error";
import { useTranslation } from "react-i18next";
export function JustificationFiles({ value }: { value: unknown }) {
 const { t }=useTranslation(); const [busy,setBusy]=useState<string | null>(null);
 const open=async(path:string)=>{
  setBusy(path);
  try { const {data,error}=await supabase.storage.from(JUSTIFICATION_BUCKET).createSignedUrl(path,300); if(error) throw error; if(data?.signedUrl) window.open(data.signedUrl,"_blank","noopener,noreferrer"); }
  catch(e){toast.error(friendlyError(e));} finally{setBusy(null);}
 };
 return <div className="grid gap-2">{readEvidence(value).map(f=><div key={f.path} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t py-2"><span className="flex min-w-0 items-center gap-2 text-sm"><FileText className="h-4 w-4 shrink-0"/><span className="truncate">{f.name}</span></span><Button type="button" variant="outline" size="icon" aria-label={t("digital.open_file")} disabled={!!busy} onClick={()=>void open(f.path)}><Download className="h-4 w-4"/></Button></div>)}</div>;
}
