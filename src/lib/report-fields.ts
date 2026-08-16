export type ReportEntity = "employees" | "leaveRequests" | "documents" | "loans" | "payslips";

export const REPORT_FIELDS: Record<ReportEntity, { key: string; label: string }[]> = {
  employees: [
    { key: "employeeCode", label: "Employee code" },
    { key: "firstName", label: "First name" },
    { key: "lastName", label: "Last name" },
    { key: "department", label: "Department" },
    { key: "position", label: "Position" },
    { key: "employmentStatus", label: "Status" },
    { key: "joiningDate", label: "Joining date" },
    { key: "basicSalary", label: "Basic salary" },
    { key: "nationality", label: "Nationality" },
  ],
  leaveRequests: [
    { key: "employeeName", label: "Employee" },
    { key: "leaveType", label: "Leave type" },
    { key: "startDate", label: "Start date" },
    { key: "endDate", label: "End date" },
    { key: "days", label: "Days" },
    { key: "status", label: "Status" },
  ],
  documents: [
    { key: "employeeName", label: "Employee" },
    { key: "documentType", label: "Document type" },
    { key: "documentNumber", label: "Number" },
    { key: "issueDate", label: "Issue date" },
    { key: "expiryDate", label: "Expiry date" },
  ],
  loans: [
    { key: "employeeName", label: "Employee" },
    { key: "principal", label: "Principal" },
    { key: "monthlyInstallment", label: "Monthly installment" },
    { key: "tenorMonths", label: "Tenor (months)" },
    { key: "status", label: "Status" },
  ],
  payslips: [
    { key: "employeeName", label: "Employee" },
    { key: "period", label: "Period" },
    { key: "basicSalary", label: "Basic" },
    { key: "totalAllowances", label: "Allowances" },
    { key: "totalDeductions", label: "Deductions" },
    { key: "netSalary", label: "Net pay" },
  ],
};
