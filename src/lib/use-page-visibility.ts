import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isRoleOwnerIdentity } from "@/lib/role-owner";
import { pageIsHidden, type VisibilityRule } from "@/lib/page-visibility-policy";

export function usePageVisibility(userId: string | undefined, roles: string[]) {
  const { data, isPending } = useQuery({
    queryKey: ["page-visibility", userId],
    enabled: !!userId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: "always",
    queryFn: async () => {
      if (!userId) return { rules: [] as VisibilityRule[], customRoles: [] as string[] };
      const fetchRules = async () => {
        const rules: VisibilityRule[] = [];
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await supabase.from("page_visibility_rules").select("page,target_type,target,hidden").order("id").range(offset, offset + 499);
          if (error) throw error;
          rules.push(...data);
          if (data.length < 500) return rules;
        }
      };
      const [rules, custom] = await Promise.all([
        fetchRules(),
        supabase.from("custom_user_roles").select("role_key").eq("user_id", userId).limit(100),
      ]);
      if (custom.error) throw custom.error;
      return { rules, customRoles: custom.data.map((r) => r.role_key) };
    },
  });
  return {
    loading: !!userId && isPending,
    isHidden: (page: string) => !!userId && pageIsHidden(page, data?.rules ?? [], userId, [...roles, ...(data?.customRoles ?? [])], isRoleOwnerIdentity(userId)),
  };
}
