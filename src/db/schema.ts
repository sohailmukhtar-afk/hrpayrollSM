import {
  pgTable,
  pgEnum,
  serial,
  text,
  varchar,
  timestamp,
  date,
  boolean,
  integer,
  numeric,
  jsonb,
  time,
  uniqueIndex,
  index,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ============================================================
// ENUMS
// ============================================================
export const roleEnum = pgEnum("role", [
  "COMPANY_ADMIN",
  "HR_MANAGER",
  "PAYROLL_MANAGER",
  "MANAGER",
  "EMPLOYEE",
]);

export const membershipStatusEnum = pgEnum("membership_status", ["ACTIVE", "SUSPENDED"]);

export const employmentStatusEnum = pgEnum("employment_status", [
  "ACTIVE",
  "ON_LEAVE",
  "SUSPENDED",
  "TERMINATED",
  "RESIGNED",
]);

export const contractTypeEnum = pgEnum("contract_type", ["LIMITED", "UNLIMITED"]);

export const genderEnum = pgEnum("gender", ["MALE", "FEMALE", "OTHER"]);

export const positionChangeReasonEnum = pgEnum("position_change_reason", [
  "INITIAL",
  "PROMOTION",
  "INCREMENT",
  "TRANSFER",
  "DEMOTION",
  "CORRECTION",
]);

export const leaveAccrualEnum = pgEnum("leave_accrual", [
  "FIXED_ANNUAL",
  "MONTHLY_ACCRUAL",
  "UNPAID",
]);

export const leaveRequestStatusEnum = pgEnum("leave_request_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "PRESENT",
  "LATE",
  "ABSENT",
  "ON_LEAVE",
  "HOLIDAY",
  "WEEKEND",
]);

export const docStatusEnum = pgEnum("doc_status", ["VALID", "EXPIRING_SOON", "EXPIRED"]);

export const letterTypeEnum = pgEnum("letter_type", [
  "EXPERIENCE",
  "SALARY_CERTIFICATE",
  "BANK_LETTER",
  "NOC",
  "OFFER",
  "WARNING",
  "TERMINATION",
  "CUSTOM",
]);

export const ticketProviderEnum = pgEnum("ticket_provider", ["COMPANY", "EMPLOYEE_REIMBURSED", "SELF"]);

export const componentCategoryEnum = pgEnum("component_category", ["ALLOWANCE", "DEDUCTION"]);
export const calcTypeEnum = pgEnum("calc_type", ["FIXED", "PERCENT_OF_BASIC", "PERCENT_OF_GROSS"]);

export const payrollStatusEnum = pgEnum("payroll_status", ["DRAFT", "PROCESSED", "APPROVED", "PAID"]);

export const loanStatusEnum = pgEnum("loan_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ACTIVE",
  "CLOSED",
  "CANCELLED",
]);

export const installmentStatusEnum = pgEnum("installment_status", ["PENDING", "DEDUCTED", "WAIVED"]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "DOCUMENT_EXPIRY",
  "LEAVE_REQUEST",
  "LEAVE_APPROVED",
  "LEAVE_REJECTED",
  "PAYROLL_PROCESSED",
  "LOAN_APPROVED",
  "GENERAL",
]);

// ============================================================
// PLATFORM / TENANCY
// ============================================================
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  legalName: varchar("legal_name", { length: 255 }),
  tradeLicenseNo: varchar("trade_license_no", { length: 100 }),
  address: text("address"),
  logoUrl: text("logo_url"),
  documentNoticeDays: integer("document_notice_days").notNull().default(30),
  workWeekStart: integer("work_week_start").notNull().default(1), // 0=Sun
  weekendDays: jsonb("weekend_days").$type<number[]>().notNull().default([5, 6]), // Fri/Sat default UAE
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const companyMemberships = pgTable(
  "company_memberships",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull().default("EMPLOYEE"),
    permissions: jsonb("permissions").$type<Record<string, boolean>>().notNull().default({}),
    status: membershipStatusEnum("status").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uniq_user_company").on(t.userId, t.companyId)]
);

// ============================================================
// ORG STRUCTURE
// ============================================================
export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
});

export const positions = pgTable("positions", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 150 }).notNull(),
});

export const workplaces = pgTable("workplaces", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
  address: text("address"),
});

// ============================================================
// EMPLOYEES
// ============================================================
export const employees = pgTable(
  "employees",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    employeeCode: varchar("employee_code", { length: 50 }).notNull(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    gender: genderEnum("gender"),
    dob: date("dob"),
    nationality: varchar("nationality", { length: 100 }),
    maritalStatus: varchar("marital_status", { length: 50 }),
    personalEmail: varchar("personal_email", { length: 255 }),
    phone: varchar("phone", { length: 50 }),
    emergencyContactName: varchar("emergency_contact_name", { length: 150 }),
    emergencyContactPhone: varchar("emergency_contact_phone", { length: 50 }),
    joiningDate: date("joining_date").notNull(),
    exitDate: date("exit_date"),
    contractType: contractTypeEnum("contract_type").notNull().default("LIMITED"),
    employmentStatus: employmentStatusEnum("employment_status").notNull().default("ACTIVE"),
    departmentId: integer("department_id").references(() => departments.id, { onDelete: "set null" }),
    positionId: integer("position_id").references(() => positions.id, { onDelete: "set null" }),
    workplaceId: integer("workplace_id").references(() => workplaces.id, { onDelete: "set null" }),
    managerId: integer("manager_id").references((): AnyPgColumn => employees.id, { onDelete: "set null" }),
    basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).notNull().default("0"),
    bankName: varchar("bank_name", { length: 150 }),
    bankAccountNo: varchar("bank_account_no", { length: 100 }),
    iban: varchar("iban", { length: 100 }),
    photoUrl: text("photo_url"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uniq_company_employee_code").on(t.companyId, t.employeeCode),
    index("idx_employee_company").on(t.companyId),
  ]
);

export const employeePositionHistory = pgTable("employee_position_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  effectiveDate: date("effective_date").notNull(),
  departmentId: integer("department_id").references(() => departments.id, { onDelete: "set null" }),
  positionId: integer("position_id").references(() => positions.id, { onDelete: "set null" }),
  basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).notNull(),
  reason: positionChangeReasonEnum("reason").notNull().default("INCREMENT"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// SHIFTS + ATTENDANCE
// ============================================================
export const shiftTypes = pgTable("shift_types", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  workplaceId: integer("workplace_id").references(() => workplaces.id, { onDelete: "set null" }),
  name: varchar("name", { length: 150 }).notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  breakMinutes: integer("break_minutes").notNull().default(60),
  workingDays: jsonb("working_days").$type<number[]>().notNull().default([0, 1, 2, 3, 4]),
});

export const shiftAssignments = pgTable("shift_assignments", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  shiftTypeId: integer("shift_type_id").notNull().references(() => shiftTypes.id, { onDelete: "cascade" }),
  effectiveFrom: date("effective_from").notNull(),
  effectiveTo: date("effective_to"),
});

export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    checkIn: timestamp("check_in"),
    checkOut: timestamp("check_out"),
    status: attendanceStatusEnum("status").notNull().default("PRESENT"),
    notes: text("notes"),
  },
  (t) => [uniqueIndex("uniq_employee_date").on(t.employeeId, t.date)]
);

// ============================================================
// LEAVE
// ============================================================
export const leaveTypes = pgTable("leave_types", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  code: varchar("code", { length: 30 }).notNull(),
  accrualType: leaveAccrualEnum("accrual_type").notNull().default("FIXED_ANNUAL"),
  defaultDaysPerYear: numeric("default_days_per_year", { precision: 6, scale: 2 }).notNull().default("0"),
  carryForwardAllowed: boolean("carry_forward_allowed").notNull().default(false),
  maxCarryForward: numeric("max_carry_forward", { precision: 6, scale: 2 }).notNull().default("0"),
  requiresApproval: boolean("requires_approval").notNull().default(true),
  paid: boolean("paid").notNull().default(true),
});

export const leaveBalances = pgTable(
  "leave_balances",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
    leaveTypeId: integer("leave_type_id").notNull().references(() => leaveTypes.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    opening: numeric("opening", { precision: 6, scale: 2 }).notNull().default("0"),
    accrued: numeric("accrued", { precision: 6, scale: 2 }).notNull().default("0"),
    taken: numeric("taken", { precision: 6, scale: 2 }).notNull().default("0"),
    adjustment: numeric("adjustment", { precision: 6, scale: 2 }).notNull().default("0"),
  },
  (t) => [uniqueIndex("uniq_emp_leavetype_year").on(t.employeeId, t.leaveTypeId, t.year)]
);

export const leaveRequests = pgTable("leave_requests", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  leaveTypeId: integer("leave_type_id").notNull().references(() => leaveTypes.id, { onDelete: "cascade" }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  days: numeric("days", { precision: 6, scale: 2 }).notNull(),
  reason: text("reason"),
  status: leaveRequestStatusEnum("status").notNull().default("PENDING"),
  approvedBy: integer("approved_by").references(() => users.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  appliedAt: timestamp("applied_at").notNull().defaultNow(),
});

// ============================================================
// DOCUMENTS
// ============================================================
export const documentTypes = pgTable("document_types", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
  hasExpiry: boolean("has_expiry").notNull().default(true),
});

export const employeeDocuments = pgTable("employee_documents", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  documentTypeId: integer("document_type_id").notNull().references(() => documentTypes.id, { onDelete: "cascade" }),
  documentNumber: varchar("document_number", { length: 150 }),
  issueDate: date("issue_date"),
  expiryDate: date("expiry_date"),
  fileUrl: text("file_url"),
  notifyDaysBefore: integer("notify_days_before"),
  notified: boolean("notified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// LETTERS
// ============================================================
export const letterTemplates = pgTable("letter_templates", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
  type: letterTypeEnum("type").notNull().default("CUSTOM"),
  bodyHtml: text("body_html").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const generatedLetters = pgTable("generated_letters", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  templateId: integer("template_id").notNull().references(() => letterTemplates.id, { onDelete: "cascade" }),
  generatedBy: integer("generated_by").references(() => users.id, { onDelete: "set null" }),
  content: text("content").notNull(),
  generatedAt: timestamp("generated_at").notNull().defaultNow(),
});

// ============================================================
// TRAVEL
// ============================================================
export const travelRecords = pgTable("travel_records", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  purpose: varchar("purpose", { length: 150 }).notNull().default("Annual Vacation"),
  destination: varchar("destination", { length: 150 }),
  travelDate: date("travel_date").notNull(),
  returnDate: date("return_date"),
  ticketProvider: ticketProviderEnum("ticket_provider").notNull().default("COMPANY"),
  ticketCost: numeric("ticket_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  currency: varchar("currency", { length: 10 }).notNull().default("AED"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// PAYROLL CONFIG
// ============================================================
export const allowanceDeductionTypes = pgTable("allowance_deduction_types", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
  category: componentCategoryEnum("category").notNull(),
  calcType: calcTypeEnum("calc_type").notNull().default("FIXED"),
  defaultValue: numeric("default_value", { precision: 12, scale: 2 }).notNull().default("0"),
  taxable: boolean("taxable").notNull().default(false),
  recurring: boolean("recurring").notNull().default(true),
  countsForGratuity: boolean("counts_for_gratuity").notNull().default(false),
});

export const employeeSalaryComponents = pgTable("employee_salary_components", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  typeId: integer("type_id").notNull().references(() => allowanceDeductionTypes.id, { onDelete: "cascade" }),
  value: numeric("value", { precision: 12, scale: 2 }).notNull().default("0"),
  effectiveFrom: date("effective_from").notNull(),
  effectiveTo: date("effective_to"),
});

// ============================================================
// PAYROLL RUNS
// ============================================================
export const payrollRuns = pgTable(
  "payroll_runs",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    periodMonth: integer("period_month").notNull(),
    periodYear: integer("period_year").notNull(),
    status: payrollStatusEnum("status").notNull().default("DRAFT"),
    processedAt: timestamp("processed_at"),
    processedBy: integer("processed_by").references(() => users.id, { onDelete: "set null" }),
    totalGross: numeric("total_gross", { precision: 14, scale: 2 }).notNull().default("0"),
    totalDeductions: numeric("total_deductions", { precision: 14, scale: 2 }).notNull().default("0"),
    totalNet: numeric("total_net", { precision: 14, scale: 2 }).notNull().default("0"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uniq_company_period").on(t.companyId, t.periodMonth, t.periodYear)]
);

export const payslips = pgTable("payslips", {
  id: serial("id").primaryKey(),
  payrollRunId: integer("payroll_run_id").notNull().references(() => payrollRuns.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).notNull(),
  totalAllowances: numeric("total_allowances", { precision: 12, scale: 2 }).notNull().default("0"),
  totalDeductions: numeric("total_deductions", { precision: 12, scale: 2 }).notNull().default("0"),
  loanDeduction: numeric("loan_deduction", { precision: 12, scale: 2 }).notNull().default("0"),
  grossSalary: numeric("gross_salary", { precision: 12, scale: 2 }).notNull().default("0"),
  netSalary: numeric("net_salary", { precision: 12, scale: 2 }).notNull().default("0"),
});

export const payslipLines = pgTable("payslip_lines", {
  id: serial("id").primaryKey(),
  payslipId: integer("payslip_id").notNull().references(() => payslips.id, { onDelete: "cascade" }),
  typeId: integer("type_id").references(() => allowanceDeductionTypes.id, { onDelete: "set null" }),
  label: varchar("label", { length: 150 }).notNull(),
  category: componentCategoryEnum("category").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
});

// ============================================================
// LOANS
// ============================================================
export const loans = pgTable("loans", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  principal: numeric("principal", { precision: 12, scale: 2 }).notNull(),
  tenorMonths: integer("tenor_months").notNull(),
  monthlyInstallment: numeric("monthly_installment", { precision: 12, scale: 2 }).notNull(),
  disbursementDate: date("disbursement_date"),
  reason: text("reason"),
  status: loanStatusEnum("status").notNull().default("PENDING"),
  approvedBy: integer("approved_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loanInstallments = pgTable("loan_installments", {
  id: serial("id").primaryKey(),
  loanId: integer("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  installmentNo: integer("installment_no").notNull(),
  dueMonth: integer("due_month").notNull(),
  dueYear: integer("due_year").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  status: installmentStatusEnum("status").notNull().default("PENDING"),
  payslipId: integer("payslip_id").references(() => payslips.id, { onDelete: "set null" }),
});

// ============================================================
// NOTIFICATIONS
// ============================================================
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull().default("GENERAL"),
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  link: text("link"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// SAVED REPORTS
// ============================================================
export const savedReports = pgTable("saved_reports", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
  entity: varchar("entity", { length: 50 }).notNull(),
  config: jsonb("config").$type<{ columns: string[]; filters: Record<string, string> }>().notNull(),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// RELATIONS
// ============================================================
export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(companyMemberships),
}));

export const companiesRelations = relations(companies, ({ many }) => ({
  memberships: many(companyMemberships),
  employees: many(employees),
}));

export const companyMembershipsRelations = relations(companyMemberships, ({ one }) => ({
  user: one(users, { fields: [companyMemberships.userId], references: [users.id] }),
  company: one(companies, { fields: [companyMemberships.companyId], references: [companies.id] }),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  company: one(companies, { fields: [employees.companyId], references: [companies.id] }),
  user: one(users, { fields: [employees.userId], references: [users.id] }),
  department: one(departments, { fields: [employees.departmentId], references: [departments.id] }),
  position: one(positions, { fields: [employees.positionId], references: [positions.id] }),
  workplace: one(workplaces, { fields: [employees.workplaceId], references: [workplaces.id] }),
  manager: one(employees, { fields: [employees.managerId], references: [employees.id], relationName: "manager_reports" }),
  reports: many(employees, { relationName: "manager_reports" }),
  documents: many(employeeDocuments),
  leaveRequests: many(leaveRequests),
  leaveBalances: many(leaveBalances),
  salaryComponents: many(employeeSalaryComponents),
  positionHistory: many(employeePositionHistory),
  shiftAssignments: many(shiftAssignments),
  attendanceRecords: many(attendance),
  loans: many(loans),
  payslips: many(payslips),
  travelRecords: many(travelRecords),
  generatedLetters: many(generatedLetters),
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  company: one(companies, { fields: [departments.companyId], references: [companies.id] }),
  employees: many(employees),
}));

export const positionsRelations = relations(positions, ({ one, many }) => ({
  company: one(companies, { fields: [positions.companyId], references: [companies.id] }),
  employees: many(employees),
}));

export const workplacesRelations = relations(workplaces, ({ one, many }) => ({
  company: one(companies, { fields: [workplaces.companyId], references: [companies.id] }),
  employees: many(employees),
  shiftTypes: many(shiftTypes),
}));

export const employeePositionHistoryRelations = relations(employeePositionHistory, ({ one }) => ({
  employee: one(employees, { fields: [employeePositionHistory.employeeId], references: [employees.id] }),
  department: one(departments, { fields: [employeePositionHistory.departmentId], references: [departments.id] }),
  position: one(positions, { fields: [employeePositionHistory.positionId], references: [positions.id] }),
}));

export const shiftTypesRelations = relations(shiftTypes, ({ one, many }) => ({
  company: one(companies, { fields: [shiftTypes.companyId], references: [companies.id] }),
  workplace: one(workplaces, { fields: [shiftTypes.workplaceId], references: [workplaces.id] }),
  assignments: many(shiftAssignments),
}));

export const shiftAssignmentsRelations = relations(shiftAssignments, ({ one }) => ({
  employee: one(employees, { fields: [shiftAssignments.employeeId], references: [employees.id] }),
  shiftType: one(shiftTypes, { fields: [shiftAssignments.shiftTypeId], references: [shiftTypes.id] }),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  employee: one(employees, { fields: [attendance.employeeId], references: [employees.id] }),
}));

export const leaveTypesRelations = relations(leaveTypes, ({ one, many }) => ({
  company: one(companies, { fields: [leaveTypes.companyId], references: [companies.id] }),
  balances: many(leaveBalances),
  requests: many(leaveRequests),
}));

export const leaveBalancesRelations = relations(leaveBalances, ({ one }) => ({
  employee: one(employees, { fields: [leaveBalances.employeeId], references: [employees.id] }),
  leaveType: one(leaveTypes, { fields: [leaveBalances.leaveTypeId], references: [leaveTypes.id] }),
}));

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  employee: one(employees, { fields: [leaveRequests.employeeId], references: [employees.id] }),
  leaveType: one(leaveTypes, { fields: [leaveRequests.leaveTypeId], references: [leaveTypes.id] }),
  approver: one(users, { fields: [leaveRequests.approvedBy], references: [users.id] }),
}));

export const documentTypesRelations = relations(documentTypes, ({ one, many }) => ({
  company: one(companies, { fields: [documentTypes.companyId], references: [companies.id] }),
  documents: many(employeeDocuments),
}));

export const employeeDocumentsRelations = relations(employeeDocuments, ({ one }) => ({
  employee: one(employees, { fields: [employeeDocuments.employeeId], references: [employees.id] }),
  documentType: one(documentTypes, { fields: [employeeDocuments.documentTypeId], references: [documentTypes.id] }),
}));

export const letterTemplatesRelations = relations(letterTemplates, ({ one, many }) => ({
  company: one(companies, { fields: [letterTemplates.companyId], references: [companies.id] }),
  generated: many(generatedLetters),
}));

export const generatedLettersRelations = relations(generatedLetters, ({ one }) => ({
  employee: one(employees, { fields: [generatedLetters.employeeId], references: [employees.id] }),
  template: one(letterTemplates, { fields: [generatedLetters.templateId], references: [letterTemplates.id] }),
  generatedByUser: one(users, { fields: [generatedLetters.generatedBy], references: [users.id] }),
}));

export const travelRecordsRelations = relations(travelRecords, ({ one }) => ({
  employee: one(employees, { fields: [travelRecords.employeeId], references: [employees.id] }),
}));

export const allowanceDeductionTypesRelations = relations(allowanceDeductionTypes, ({ one, many }) => ({
  company: one(companies, { fields: [allowanceDeductionTypes.companyId], references: [companies.id] }),
  salaryComponents: many(employeeSalaryComponents),
  payslipLines: many(payslipLines),
}));

export const employeeSalaryComponentsRelations = relations(employeeSalaryComponents, ({ one }) => ({
  employee: one(employees, { fields: [employeeSalaryComponents.employeeId], references: [employees.id] }),
  type: one(allowanceDeductionTypes, { fields: [employeeSalaryComponents.typeId], references: [allowanceDeductionTypes.id] }),
}));

export const payrollRunsRelations = relations(payrollRuns, ({ one, many }) => ({
  company: one(companies, { fields: [payrollRuns.companyId], references: [companies.id] }),
  payslips: many(payslips),
  processedByUser: one(users, { fields: [payrollRuns.processedBy], references: [users.id] }),
}));

export const payslipsRelations = relations(payslips, ({ one, many }) => ({
  payrollRun: one(payrollRuns, { fields: [payslips.payrollRunId], references: [payrollRuns.id] }),
  employee: one(employees, { fields: [payslips.employeeId], references: [employees.id] }),
  lines: many(payslipLines),
}));

export const payslipLinesRelations = relations(payslipLines, ({ one }) => ({
  payslip: one(payslips, { fields: [payslipLines.payslipId], references: [payslips.id] }),
  type: one(allowanceDeductionTypes, { fields: [payslipLines.typeId], references: [allowanceDeductionTypes.id] }),
}));

export const loansRelations = relations(loans, ({ one, many }) => ({
  employee: one(employees, { fields: [loans.employeeId], references: [employees.id] }),
  company: one(companies, { fields: [loans.companyId], references: [companies.id] }),
  installments: many(loanInstallments),
  approver: one(users, { fields: [loans.approvedBy], references: [users.id] }),
}));

export const loanInstallmentsRelations = relations(loanInstallments, ({ one }) => ({
  loan: one(loans, { fields: [loanInstallments.loanId], references: [loans.id] }),
  payslip: one(payslips, { fields: [loanInstallments.payslipId], references: [payslips.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
  company: one(companies, { fields: [notifications.companyId], references: [companies.id] }),
}));

export const savedReportsRelations = relations(savedReports, ({ one }) => ({
  company: one(companies, { fields: [savedReports.companyId], references: [companies.id] }),
  createdByUser: one(users, { fields: [savedReports.createdBy], references: [users.id] }),
}));
