// Central permission catalogue for the platform.
// Each key is a module/action a Company Admin can toggle per-user.
// Role defaults below are applied when a membership is first created;
// after that the `permissions` jsonb on company_memberships is authoritative.

export const PERMISSION_KEYS = [
  "hr.employees.view",
  "hr.employees.manage",
  "hr.shifts.manage",
  "hr.attendance.view",
  "hr.leave.apply",
  "hr.leave.approve",
  "hr.documents.view",
  "hr.documents.manage",
  "hr.letters.view",
  "hr.letters.manage",
  "hr.travel.view",
  "hr.travel.manage",
  "payroll.types.manage",
  "payroll.salary.manage",
  "payroll.run.manage",
  "payroll.gratuity.view",
  "payroll.loans.view",
  "payroll.loans.manage",
  "reports.view",
  "admin.users.manage",
  "admin.company.manage",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type Role = "COMPANY_ADMIN" | "HR_MANAGER" | "PAYROLL_MANAGER" | "MANAGER" | "EMPLOYEE";

export const ROLE_LABELS: Record<Role, string> = {
  COMPANY_ADMIN: "Company Admin",
  HR_MANAGER: "HR Manager",
  PAYROLL_MANAGER: "Payroll Manager",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

const ALL_TRUE: Record<PermissionKey, boolean> = Object.fromEntries(
  PERMISSION_KEYS.map((k) => [k, true])
) as Record<PermissionKey, boolean>;

export function defaultPermissionsForRole(role: Role): Record<PermissionKey, boolean> {
  switch (role) {
    case "COMPANY_ADMIN":
      return { ...ALL_TRUE };
    case "HR_MANAGER":
      return {
        ...Object.fromEntries(PERMISSION_KEYS.map((k) => [k, false])),
        "hr.employees.view": true,
        "hr.employees.manage": true,
        "hr.shifts.manage": true,
        "hr.attendance.view": true,
        "hr.leave.apply": true,
        "hr.leave.approve": true,
        "hr.documents.view": true,
        "hr.documents.manage": true,
        "hr.letters.view": true,
        "hr.letters.manage": true,
        "hr.travel.view": true,
        "hr.travel.manage": true,
        "payroll.gratuity.view": true,
        "reports.view": true,
      } as Record<PermissionKey, boolean>;
    case "PAYROLL_MANAGER":
      return {
        ...Object.fromEntries(PERMISSION_KEYS.map((k) => [k, false])),
        "hr.employees.view": true,
        "hr.leave.apply": true,
        "hr.documents.view": true,
        "payroll.types.manage": true,
        "payroll.salary.manage": true,
        "payroll.run.manage": true,
        "payroll.gratuity.view": true,
        "payroll.loans.view": true,
        "payroll.loans.manage": true,
        "reports.view": true,
      } as Record<PermissionKey, boolean>;
    case "MANAGER":
      return {
        ...Object.fromEntries(PERMISSION_KEYS.map((k) => [k, false])),
        "hr.employees.view": true,
        "hr.leave.apply": true,
        "hr.leave.approve": true,
        "hr.documents.view": true,
        "hr.travel.view": true,
        "reports.view": true,
      } as Record<PermissionKey, boolean>;
    case "EMPLOYEE":
    default:
      return {
        ...Object.fromEntries(PERMISSION_KEYS.map((k) => [k, false])),
        "hr.leave.apply": true,
        "hr.documents.view": true,
        "hr.travel.view": true,
      } as Record<PermissionKey, boolean>;
  }
}

export function can(
  membership: { role: Role; permissions?: Record<string, boolean> | null } | null | undefined,
  key: PermissionKey
): boolean {
  if (!membership) return false;
  if (membership.role === "COMPANY_ADMIN") return true;
  return Boolean(membership.permissions?.[key]);
}

export const MODULE_GROUPS: { label: string; keys: PermissionKey[] }[] = [
  {
    label: "HR — Employees",
    keys: ["hr.employees.view", "hr.employees.manage"],
  },
  {
    label: "HR — Shifts & Attendance",
    keys: ["hr.shifts.manage", "hr.attendance.view"],
  },
  {
    label: "HR — Leave",
    keys: ["hr.leave.apply", "hr.leave.approve"],
  },
  {
    label: "HR — Documents",
    keys: ["hr.documents.view", "hr.documents.manage"],
  },
  {
    label: "HR — Letters",
    keys: ["hr.letters.view", "hr.letters.manage"],
  },
  {
    label: "HR — Travel",
    keys: ["hr.travel.view", "hr.travel.manage"],
  },
  {
    label: "Payroll — Setup",
    keys: ["payroll.types.manage", "payroll.salary.manage"],
  },
  {
    label: "Payroll — Processing",
    keys: ["payroll.run.manage", "payroll.gratuity.view"],
  },
  {
    label: "Payroll — Loans",
    keys: ["payroll.loans.view", "payroll.loans.manage"],
  },
  {
    label: "Reports",
    keys: ["reports.view"],
  },
  {
    label: "Administration",
    keys: ["admin.users.manage", "admin.company.manage"],
  },
];

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  "hr.employees.view": "View employee records",
  "hr.employees.manage": "Add / edit employee records",
  "hr.shifts.manage": "Manage shifts & assignments",
  "hr.attendance.view": "View attendance",
  "hr.leave.apply": "Apply for leave",
  "hr.leave.approve": "Approve / reject leave",
  "hr.documents.view": "View employee documents",
  "hr.documents.manage": "Manage employee documents",
  "hr.letters.view": "View HR letters",
  "hr.letters.manage": "Design templates & generate letters",
  "hr.travel.view": "View travel records",
  "hr.travel.manage": "Manage travel records",
  "payroll.types.manage": "Manage allowance / deduction types",
  "payroll.salary.manage": "Manage salary structures",
  "payroll.run.manage": "Run monthly payroll",
  "payroll.gratuity.view": "View gratuity calculations",
  "payroll.loans.view": "View loans",
  "payroll.loans.manage": "Approve & manage loans",
  "reports.view": "View & build reports",
  "admin.users.manage": "Add / remove users, assign roles",
  "admin.company.manage": "Manage company settings",
};
