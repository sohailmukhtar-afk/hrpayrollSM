import type { schema } from "@/db";
import { formatCurrency, formatDate } from "@/lib/utils";

type Employee = typeof schema.employees.$inferSelect & {
  department?: { name: string } | null;
  position?: { title: string } | null;
};
type Company = typeof schema.companies.$inferSelect;

export function buildLetterContext(employee: Employee, company: Company) {
  return {
    "employee.firstName": employee.firstName,
    "employee.lastName": employee.lastName,
    "employee.fullName": `${employee.firstName} ${employee.lastName}`,
    "employee.employeeCode": employee.employeeCode,
    "employee.position": employee.position?.title ?? "",
    "employee.department": employee.department?.name ?? "",
    "employee.joiningDate": formatDate(employee.joiningDate),
    "employee.basicSalary": formatCurrency(employee.basicSalary),
    "employee.nationality": employee.nationality ?? "",
    "employee.eid": "",
    "company.name": company.name,
    "company.address": company.address ?? "",
    today: formatDate(new Date()),
  };
}

export function renderTemplate(bodyHtml: string, context: Record<string, string>) {
  return bodyHtml.replace(/{{\s*([\w.]+)\s*}}/g, (match, key) => context[key] ?? match);
}
