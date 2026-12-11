import type { AppRole } from "@/lib/use-auth";
import { isRoleOwnerIdentity } from "@/lib/role-owner";

export type NavItem = {
  url: string;
  labelKey: string;
  roles?: AppRole[]; // undefined = visible to anyone authenticated
};

export const NAV_ITEMS: NavItem[] = [
  { url: "/dashboard/daily-monitor", labelKey: "monitor.title", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/official-documents", labelKey: "documents.title", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/justifications", labelKey: "nav.justifications", roles: ["student", "parent"] },
  { url: "/dashboard/my-permits", labelKey: "nav.my_permits", roles: ["student", "parent", "class_rep", "class_rep_deputy"] },
  { url: "/dashboard/justification-review", labelKey: "nav.justification_review", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/push-broadcast", labelKey: "nav.push_broadcast", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/sms-alert", labelKey: "nav.notifications", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard", labelKey: "nav.dashboard" },
  { url: "/dashboard/inbox", labelKey: "nav.inbox" },
  { url: "/dashboard/push-preferences", labelKey: "nav.push_preferences" },
  { url: "/dashboard/scan", labelKey: "nav.quick_scan", roles: ["admin", "director", "supervisor", "digital_advisor", "teacher", "gate_monitor"] },
  { url: "/dashboard/class-rep-attendance", labelKey: "nav.class_kiosk", roles: ["class_rep", "class_rep_deputy"] },
  { url: "/dashboard/parent-phones", labelKey: "nav.parent_phones", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/claim-codes", labelKey: "nav.claim_codes", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/class-reps", labelKey: "nav.class_reps", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/teachers", labelKey: "nav.teachers_dir", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/my-attendance", labelKey: "nav.my_attendance", roles: ["parent", "student"] },
  { url: "/dashboard/today", labelKey: "nav.today", roles: ["teacher"] },
  { url: "/dashboard/class-attendance", labelKey: "nav.class_attendance", roles: ["teacher"] },
  { url: "/dashboard/my-sessions", labelKey: "nav.my_sessions", roles: ["teacher"] },
  { url: "/dashboard/class-groups", labelKey: "nav.class_groups", roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"] },
  { url: "/dashboard/teacher-space", labelKey: "nav.teacher_space", roles: ["teacher"] },
  { url: "/dashboard/my-teachers", labelKey: "nav.my_teachers", roles: ["parent", "student"] },
  { url: "/dashboard/weekly", labelKey: "nav.weekly", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  {
    url: "/dashboard/students",
    labelKey: "nav.students",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  {
    url: "/dashboard/attendance",
    labelKey: "nav.attendance",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  {
    url: "/dashboard/absence-report",
    labelKey: "nav.absence_report",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  { url: "/dashboard/entry-permits", labelKey: "nav.entry_permits", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/legal-notices", labelKey: "nav.legal_notices", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  { url: "/dashboard/free-periods", labelKey: "nav.free_periods", roles: ["admin", "director", "supervisor", "digital_advisor"] },
  {
    url: "/dashboard/cards",
    labelKey: "nav.cards",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/notifications",
    labelKey: "nav.notifications",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  {
    url: "/dashboard/decisions",
    labelKey: "nav.decisions",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/behavior",
    labelKey: "nav.behavior",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  {
    url: "/dashboard/library",
    labelKey: "nav.library",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/trips",
    labelKey: "nav.trips",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/exams",
    labelKey: "nav.exams",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  {
    url: "/dashboard/guidance",
    labelKey: "nav.guidance",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/reports",
    labelKey: "nav.reports",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  { url: "/dashboard/import", labelKey: "nav.import", roles: ["admin"] },
  { url: "/dashboard/users", labelKey: "nav.users", roles: ["admin", "developer"] },
  { url: "/dashboard/permissions", labelKey: "nav.permissions", roles: ["admin", "developer"] },
  { url: "/dashboard/activity", labelKey: "nav.activity", roles: ["admin", "developer"] },
  { url: "/dashboard/data", labelKey: "nav.data_explorer", roles: ["admin", "developer"] },
  {
    url: "/dashboard/schedule",
    labelKey: "nav.schedule",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },

  {
    url: "/dashboard/substitutions",
    labelKey: "nav.substitutions",
    roles: ["admin", "director", "supervisor", "digital_advisor", "teacher"],
  },
  {
    url: "/dashboard/meetings",
    labelKey: "nav.meetings",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  { url: "/dashboard/calendar", labelKey: "nav.calendar" },

  { url: "/dashboard/admin", labelKey: "roles.admin", roles: ["admin"] },
  {
    url: "/dashboard/director",
    labelKey: "roles.director",
    roles: ["director", "admin"],
  },
  {
    url: "/dashboard/supervisor",
    labelKey: "roles.supervisor",
    roles: ["supervisor", "digital_advisor", "admin"],
  },
  {
    url: "/dashboard/teacher",
    labelKey: "roles.teacher",
    roles: ["teacher", "admin"],
  },
  {
    url: "/dashboard/parent",
    labelKey: "roles.parent",
    roles: ["parent", "admin"],
  },
  {
    url: "/dashboard/student",
    labelKey: "roles.student",
    roles: ["student", "admin"],
  },
  {
    url: "/dashboard/gate",
    labelKey: "roles.gate_monitor",
    roles: ["gate_monitor", "admin"],
  },
  {
    url: "/dashboard/gate-log",
    labelKey: "nav.gate_log",
    roles: ["gate_monitor", "admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/me",
    labelKey: "nav.my_profile",
  },
  {
    url: "/dashboard/appearance",
    labelKey: "nav.appearance",
  },


  {
    url: "/dashboard/profile",
    labelKey: "nav.profile",
  },
  { url: "/dashboard/help", labelKey: "nav.help" },
  {
    url: "/dashboard/cards/print",
    labelKey: "nav.print_cards",
    roles: ["admin", "director", "supervisor", "digital_advisor"],
  },
  {
    url: "/dashboard/console",
    labelKey: "nav.console",
    roles: ["developer"],
  },
  {
    url: "/dashboard/diagnostics",
    labelKey: "nav.diagnostics",
    roles: ["developer"],
  },
  {
    url: "/dashboard/offline",
    labelKey: "nav.offline",
  },
  {
    url: "/dashboard/settings",
    labelKey: "nav.settings",
  },
];

/** Returns true if the user can access the given path based on their roles. */
export function canAccess(path: string, userRoles: AppRole[], userId?: string): boolean {
  if (["/dashboard/permissions", "/dashboard/activity"].includes(path.replace(/\/$/, ""))) return isRoleOwnerIdentity(userId);
  // Developer (technical maintainer) has unrestricted access to every page.
  if (userRoles.includes("developer")) return true;
  // Always allow dashboard root
  if (path === "/dashboard" || path === "/dashboard/") return true;
  const item = NAV_ITEMS.find((i) => i.url === path);
  // Default-deny: unknown sub-pages require an explicit entry in NAV_ITEMS.
  if (!item) return false;
  if (!item.roles) return true;
  return item.roles.some((r) => userRoles.includes(r));
}

/** Default landing page for a user given their roles. */
export function defaultLandingFor(userRoles: AppRole[]): string {
  const order: AppRole[] = [
    "developer",
    "admin",
    "director",
    "supervisor", "digital_advisor",
    "teacher",
    "gate_monitor",
    "class_rep",
    "class_rep_deputy",
    "parent",
    "student",
  ];
  const primary = order.find((r) => userRoles.includes(r));
  switch (primary) {
    case "developer":
      return "/dashboard/diagnostics";
    case "admin":
      return "/dashboard/admin";
    case "director":
      return "/dashboard/director";
    case "digital_advisor":
    case "supervisor":
      return "/dashboard/supervisor";
    case "teacher":
      return "/dashboard/teacher";
    case "gate_monitor":
      return "/dashboard/gate";
    case "class_rep":
    case "class_rep_deputy":
      return "/dashboard/class-rep-attendance";
    case "parent":
      return "/dashboard/parent";
    case "student":
      return "/dashboard/student";
    default:
      return "/dashboard";
  }
}
