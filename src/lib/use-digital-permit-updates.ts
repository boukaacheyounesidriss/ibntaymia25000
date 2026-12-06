import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
/** Data-free private signals; only the authorized account topic can be joined. */
export function useDigitalPermitUpdates(userId: string | undefined, key: readonly unknown[]) {
 const qc=useQueryClient(); const serialized=JSON.stringify(key);
 useEffect(()=>{
  if(!userId)return;
  const queryKey:unknown[]=JSON.parse(serialized);let joined=false;let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>void qc.invalidateQueries({queryKey}),150);};
  const channel=supabase.channel(`digital-permits:${userId}`,{config:{private:true}}).on("broadcast",{event:"changed"},refresh).subscribe(status=>{
   if(status==="SUBSCRIBED") {const state=qc.getQueryState(queryKey);if(joined||(state&&Date.now()-state.dataUpdatedAt>10_000&&state.fetchStatus!=="fetching"))refresh();joined=true;}
  });
  return ()=>{if(timer)clearTimeout(timer);void supabase.removeChannel(channel);};
 },[qc,userId,serialized]);
}
