import { can, type PermissionKey, type Role } from "@/lib/permissions";

export interface NavItem {
  label: string;
  href: string;
  icon: string; // lucide icon name, resolved in client component
  permission?: PermissionKey;
}
export interface NavSection {
  label: string;
  items: NavItem[];
}

export function buildNav(
  membership: { role: Role; permissions?: Record<string, boolean> | null } | null,
  isPlatformAdmin: boolean,
  hasEmployeeRecord = false
): NavSection[] {
  const allow = (key: PermissionKey) => isPlatformAdmin || can(membership, key);

  const sections: NavSection[] = [
    {
      label: "",
      items: [{ label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" }],
    },
  ];

  const hrItems: NavItem[] = [];
  if (allow("hr.employees.view")) hrItems.push({ label: "Employees", href: "/hr/employees", icon: "Users" });
  if (allow("hr.shifts.manage") || allow("hr.attendance.view") || hasEmployeeRecord)
    hrItems.push({ label: "Shifts & Attendance", href: "/hr/attendance", icon: "CalendarClock" });
  hrItems.push({ label: "Leave", href: "/hr/leave", icon: "CalendarDays" });
  if (allow("hr.documents.view")) hrItems.push({ label: "Documents", href: "/hr/documents", icon: "FileWarning" });
  if (allow("hr.letters.view")) hrItems.push({ label: "Letters", href: "/hr/letters", icon: "FileText" });
  if (allow("hr.travel.view")) hrItems.push({ label: "Travel", href: "/hr/travel", icon: "Plane" });
  if (hrItems.length) sections.push({ label: "HR", items: hrItems });

  const payrollItems: NavItem[] = [];
  if (hasEmployeeRecord) payrollItems.push({ label: "My Payslips", href: "/payroll/payslips", icon: "Wallet" });
  if (allow("payroll.types.manage")) payrollItems.push({ label: "Allowances & Deductions", href: "/payroll/types", icon: "SlidersHorizontal" });
  if (allow("payroll.salary.manage")) payrollItems.push({ label: "Salary Structures", href: "/payroll/salary", icon: "Wallet" });
  if (allow("payroll.run.manage")) payrollItems.push({ label: "Payroll Runs", href: "/payroll/run", icon: "Banknote" });
  if (allow("payroll.gratuity.view")) payrollItems.push({ label: "Gratuity", href: "/payroll/gratuity", icon: "PiggyBank" });
  if (allow("payroll.loans.view") || hasEmployeeRecord) payrollItems.push({ label: "Loans", href: "/payroll/loans", icon: "HandCoins" });
  if (payrollItems.length) sections.push({ label: "Payroll", items: payrollItems });

  if (allow("reports.view")) {
    sections.push({ label: "", items: [{ label: "Reports", href: "/reports", icon: "BarChart3" }] });
  }

  const adminItems: NavItem[] = [];
  if (isPlatformAdmin) adminItems.push({ label: "Companies", href: "/admin/companies", icon: "Building2" });
  if (allow("admin.users.manage")) adminItems.push({ label: "Users & Roles", href: "/admin/users", icon: "ShieldCheck" });
  if (allow("admin.company.manage")) adminItems.push({ label: "Company Settings", href: "/admin/settings", icon: "Settings" });
  if (adminItems.length) sections.push({ label: "Administration", items: adminItems });

  return sections;
}
