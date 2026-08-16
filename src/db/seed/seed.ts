import "dotenv/config";
import { db, schema } from "@/db";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { calculateGratuity } from "@/lib/gratuity";

const DEMO_PASSWORD = "Passw0rd!";

function addDays(d: Date, days: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}
function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}
const today = new Date();

async function main() {
  console.log("Seeding database…");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // ---------------- USERS ----------------
  const [superadmin] = await db
    .insert(schema.users)
    .values({ email: "superadmin@demo.com", name: "Sohail Mukhtar", passwordHash, isPlatformAdmin: true })
    .returning();

  const [falconAdmin] = await db
    .insert(schema.users)
    .values({ email: "falcon.admin@demo.com", name: "Ahmed Al Falasi", passwordHash })
    .returning();
  const [oasisAdmin] = await db
    .insert(schema.users)
    .values({ email: "oasis.admin@demo.com", name: "Mariam Al Suwaidi", passwordHash })
    .returning();
  const [hrUser] = await db
    .insert(schema.users)
    .values({ email: "hr@demo.com", name: "Fatima Noor", passwordHash })
    .returning();
  const [payrollUser] = await db
    .insert(schema.users)
    .values({ email: "payroll@demo.com", name: "Rashid Iqbal", passwordHash })
    .returning();
  const [managerUser] = await db
    .insert(schema.users)
    .values({ email: "manager@demo.com", name: "Sara Thompson", passwordHash })
    .returning();

  const employeeUsers = [];
  const empNames = [
    ["John", "Carter"],
    ["Priya", "Sharma"],
    ["Omar", "Khalid"],
    ["Elena", "Petrova"],
    ["Michael", "Santos"],
    ["Aisha", "Rahman"],
  ];
  for (const [fn, ln] of empNames) {
    const [u] = await db
      .insert(schema.users)
      .values({ email: `${fn.toLowerCase()}.${ln.toLowerCase()}@demo.com`, name: `${fn} ${ln}`, passwordHash })
      .returning();
    employeeUsers.push(u);
  }

  const [oasisEmpUser] = await db
    .insert(schema.users)
    .values({ email: "oasis.employee1@demo.com", name: "Yousef Hamdan", passwordHash })
    .returning();

  // A user who belongs to BOTH companies with different roles (demonstrates company switcher)
  const [multiUser] = await db
    .insert(schema.users)
    .values({ email: "multi@demo.com", name: "Layla Haddad", passwordHash })
    .returning();

  // ---------------- COMPANIES ----------------
  const [falcon] = await db
    .insert(schema.companies)
    .values({
      name: "Falcon Trading LLC",
      legalName: "Falcon Trading LLC",
      tradeLicenseNo: "DXB-778812",
      address: "Sheikh Zayed Road, Dubai, UAE",
      documentNoticeDays: 30,
      weekendDays: [5, 6],
    })
    .returning();

  const [oasis] = await db
    .insert(schema.companies)
    .values({
      name: "Oasis Facilities Management LLC",
      legalName: "Oasis Facilities Management LLC",
      tradeLicenseNo: "AUH-441290",
      address: "Al Khaleej Al Arabi St, Abu Dhabi, UAE",
      documentNoticeDays: 45,
      weekendDays: [5, 6],
    })
    .returning();

  // ---------------- MEMBERSHIPS ----------------
  const { defaultPermissionsForRole } = await import("@/lib/permissions");
  async function addMember(userId: number, companyId: number, role: (typeof schema.roleEnum.enumValues)[number]) {
    await db.insert(schema.companyMemberships).values({
      userId,
      companyId,
      role,
      permissions: defaultPermissionsForRole(role),
    });
  }

  await addMember(falconAdmin.id, falcon.id, "COMPANY_ADMIN");
  await addMember(oasisAdmin.id, oasis.id, "COMPANY_ADMIN");
  await addMember(hrUser.id, falcon.id, "HR_MANAGER");
  await addMember(payrollUser.id, falcon.id, "PAYROLL_MANAGER");
  await addMember(managerUser.id, falcon.id, "MANAGER");
  for (const u of employeeUsers) await addMember(u.id, falcon.id, "EMPLOYEE");
  await addMember(oasisEmpUser.id, oasis.id, "EMPLOYEE");
  await addMember(multiUser.id, falcon.id, "COMPANY_ADMIN");
  await addMember(multiUser.id, oasis.id, "EMPLOYEE");

  // ---------------- ORG STRUCTURE (Falcon) ----------------
  const deptNames = ["Operations", "Finance", "Sales", "Human Resources", "Information Technology"];
  const depts: Record<string, number> = {};
  for (const name of deptNames) {
    const [d] = await db.insert(schema.departments).values({ companyId: falcon.id, name }).returning();
    depts[name] = d.id;
  }
  const posTitles = ["Operations Manager", "Accountant", "Sales Executive", "HR Officer", "IT Support Engineer", "Software Developer"];
  const positions: Record<string, number> = {};
  for (const title of posTitles) {
    const [p] = await db.insert(schema.positions).values({ companyId: falcon.id, title }).returning();
    positions[title] = p.id;
  }
  const [hq] = await db.insert(schema.workplaces).values({ companyId: falcon.id, name: "Head Office", address: "Sheikh Zayed Road, Dubai" }).returning();
  const [warehouse] = await db.insert(schema.workplaces).values({ companyId: falcon.id, name: "Warehouse - Al Quoz", address: "Al Quoz Industrial Area 3, Dubai" }).returning();

  // Oasis minimal org structure
  const [oasisDept] = await db.insert(schema.departments).values({ companyId: oasis.id, name: "Facilities Operations" }).returning();
  const [oasisPos] = await db.insert(schema.positions).values({ companyId: oasis.id, title: "Facilities Technician" }).returning();
  const [oasisWp] = await db.insert(schema.workplaces).values({ companyId: oasis.id, name: "Client Site - Reem Island", address: "Reem Island, Abu Dhabi" }).returning();

  // ---------------- SHIFT TYPES ----------------
  const [generalShift] = await db
    .insert(schema.shiftTypes)
    .values({
      companyId: falcon.id,
      workplaceId: hq.id,
      name: "General Shift (9AM - 6PM)",
      startTime: "09:00:00",
      endTime: "18:00:00",
      breakMinutes: 60,
      workingDays: [0, 1, 2, 3, 4],
    })
    .returning();
  const [warehouseShift] = await db
    .insert(schema.shiftTypes)
    .values({
      companyId: falcon.id,
      workplaceId: warehouse.id,
      name: "Warehouse Shift (7AM - 4PM)",
      startTime: "07:00:00",
      endTime: "16:00:00",
      breakMinutes: 45,
      workingDays: [0, 1, 2, 3, 4],
    })
    .returning();
  await db.insert(schema.shiftTypes).values({
    companyId: oasis.id,
    workplaceId: oasisWp.id,
    name: "Site Shift (8AM - 5PM)",
    startTime: "08:00:00",
    endTime: "17:00:00",
    breakMinutes: 60,
    workingDays: [0, 1, 2, 3, 4],
  });

  // ---------------- LEAVE TYPES ----------------
  async function addLeaveType(companyId: number, name: string, code: string, days: number, accrual: "FIXED_ANNUAL" | "MONTHLY_ACCRUAL" | "UNPAID", carry = false, paid = true) {
    const [lt] = await db
      .insert(schema.leaveTypes)
      .values({
        companyId,
        name,
        code,
        accrualType: accrual,
        defaultDaysPerYear: String(days),
        carryForwardAllowed: carry,
        maxCarryForward: carry ? "5" : "0",
        requiresApproval: true,
        paid,
      })
      .returning();
    return lt;
  }
  const annualLeave = await addLeaveType(falcon.id, "Annual Leave", "ANNUAL", 30, "FIXED_ANNUAL", true);
  const sickLeave = await addLeaveType(falcon.id, "Sick Leave", "SICK", 15, "FIXED_ANNUAL", false);
  const maternityLeave = await addLeaveType(falcon.id, "Maternity Leave", "MATERNITY", 60, "FIXED_ANNUAL", false);
  const paternityLeave = await addLeaveType(falcon.id, "Paternity Leave", "PATERNITY", 5, "FIXED_ANNUAL", false);
  const compassionateLeave = await addLeaveType(falcon.id, "Compassionate Leave", "COMPASSIONATE", 5, "FIXED_ANNUAL", false);
  const unpaidLeave = await addLeaveType(falcon.id, "Unpaid Leave", "UNPAID", 0, "UNPAID", false, false);

  await addLeaveType(oasis.id, "Annual Leave", "ANNUAL", 30, "FIXED_ANNUAL", true);
  await addLeaveType(oasis.id, "Sick Leave", "SICK", 15, "FIXED_ANNUAL", false);

  // ---------------- DOCUMENT TYPES ----------------
  async function addDocType(companyId: number, name: string) {
    const [dt] = await db.insert(schema.documentTypes).values({ companyId, name, hasExpiry: true }).returning();
    return dt;
  }
  const passportType = await addDocType(falcon.id, "Passport");
  const visaType = await addDocType(falcon.id, "UAE Residence Visa");
  const eidType = await addDocType(falcon.id, "Emirates ID");
  const labourCardType = await addDocType(falcon.id, "Labour Card");
  const insuranceType = await addDocType(falcon.id, "Health Insurance");
  await addDocType(oasis.id, "Passport");
  await addDocType(oasis.id, "Emirates ID");

  // ---------------- ALLOWANCE / DEDUCTION TYPES ----------------
  async function addComponentType(
    companyId: number,
    name: string,
    category: "ALLOWANCE" | "DEDUCTION",
    calcType: "FIXED" | "PERCENT_OF_BASIC" | "PERCENT_OF_GROSS",
    defaultValue: number,
    opts?: { taxable?: boolean; recurring?: boolean; countsForGratuity?: boolean }
  ) {
    const [t] = await db
      .insert(schema.allowanceDeductionTypes)
      .values({
        companyId,
        name,
        category,
        calcType,
        defaultValue: String(defaultValue),
        taxable: opts?.taxable ?? false,
        recurring: opts?.recurring ?? true,
        countsForGratuity: opts?.countsForGratuity ?? false,
      })
      .returning();
    return t;
  }
  const housing = await addComponentType(falcon.id, "Housing Allowance", "ALLOWANCE", "FIXED", 2500);
  const transport = await addComponentType(falcon.id, "Transport Allowance", "ALLOWANCE", "FIXED", 500);
  const otherAllow = await addComponentType(falcon.id, "Other Allowance", "ALLOWANCE", "FIXED", 0);
  const advanceDeduction = await addComponentType(falcon.id, "Salary Advance Recovery", "DEDUCTION", "FIXED", 0, { recurring: false });
  const absenceDeduction = await addComponentType(falcon.id, "Absence Deduction", "DEDUCTION", "FIXED", 0, { recurring: false });
  await addComponentType(oasis.id, "Housing Allowance", "ALLOWANCE", "FIXED", 2000);
  await addComponentType(oasis.id, "Transport Allowance", "ALLOWANCE", "FIXED", 400);

  // ---------------- LETTER TEMPLATES ----------------
  async function addTemplate(companyId: number, name: string, type: (typeof schema.letterTypeEnum.enumValues)[number], body: string) {
    await db.insert(schema.letterTemplates).values({ companyId, name, type, bodyHtml: body });
  }
  await addTemplate(
    falcon.id,
    "Experience Certificate",
    "EXPERIENCE",
    `<p>This is to certify that <strong>{{employee.firstName}} {{employee.lastName}}</strong> (Employee Code: {{employee.employeeCode}}) worked with <strong>{{company.name}}</strong> as <strong>{{employee.position}}</strong> from {{employee.joiningDate}} to {{today}}.</p>
<p>During this period, we found {{employee.firstName}} to be sincere, hardworking and professional. We wish {{employee.firstName}} success in future endeavours.</p>`
  );
  await addTemplate(
    falcon.id,
    "Salary Certificate",
    "SALARY_CERTIFICATE",
    `<p>This is to certify that <strong>{{employee.firstName}} {{employee.lastName}}</strong> is employed with <strong>{{company.name}}</strong> as <strong>{{employee.position}}</strong> since {{employee.joiningDate}}, drawing a monthly basic salary of <strong>{{employee.basicSalary}}</strong>.</p>
<p>This certificate is issued upon the employee's request for official purposes.</p>`
  );
  await addTemplate(
    falcon.id,
    "Bank Letter (Salary Transfer)",
    "BANK_LETTER",
    `<p>To Whom It May Concern,</p>
<p>We confirm that <strong>{{employee.firstName}} {{employee.lastName}}</strong>, holding Emirates ID {{employee.eid}}, is a full-time employee of <strong>{{company.name}}</strong> since {{employee.joiningDate}}, currently working as {{employee.position}} with a monthly basic salary of {{employee.basicSalary}}.</p>
<p>This letter is issued for bank account opening / salary transfer purposes.</p>`
  );
  await addTemplate(
    falcon.id,
    "No Objection Certificate (NOC)",
    "NOC",
    `<p><strong>{{company.name}}</strong> has no objection to <strong>{{employee.firstName}} {{employee.lastName}}</strong> ({{employee.employeeCode}}) applying for the purpose requested.</p>`
  );

  // ---------------- EMPLOYEES (Falcon) ----------------
  type SeedEmp = {
    user?: { id: number };
    code: string;
    firstName: string;
    lastName: string;
    gender: "MALE" | "FEMALE";
    dob: string;
    nationality: string;
    joiningDate: string;
    departmentId: number;
    positionId: number;
    workplaceId: number;
    basicSalary: number;
    managerFlag?: boolean;
  };

  const seedEmployees: SeedEmp[] = [
    { user: falconAdmin, code: "FAL-0001", firstName: "Ahmed", lastName: "Al Falasi", gender: "MALE", dob: "1982-04-12", nationality: "UAE", joiningDate: "2016-01-10", departmentId: depts["Operations"], positionId: positions["Operations Manager"], workplaceId: hq.id, basicSalary: 22000 },
    { user: hrUser, code: "FAL-0002", firstName: "Fatima", lastName: "Noor", gender: "FEMALE", dob: "1990-07-22", nationality: "Pakistan", joiningDate: "2019-03-01", departmentId: depts["Human Resources"], positionId: positions["HR Officer"], workplaceId: hq.id, basicSalary: 9000 },
    { user: payrollUser, code: "FAL-0003", firstName: "Rashid", lastName: "Iqbal", gender: "MALE", dob: "1988-11-02", nationality: "Pakistan", joiningDate: "2018-06-15", departmentId: depts["Finance"], positionId: positions["Accountant"], workplaceId: hq.id, basicSalary: 10000 },
    { user: managerUser, code: "FAL-0004", firstName: "Sara", lastName: "Thompson", gender: "FEMALE", dob: "1985-02-18", nationality: "United Kingdom", joiningDate: "2017-09-05", departmentId: depts["Sales"], positionId: positions["Operations Manager"], workplaceId: hq.id, basicSalary: 16000, managerFlag: true },
    { user: employeeUsers[0], code: "FAL-0005", firstName: "John", lastName: "Carter", gender: "MALE", dob: "1993-05-30", nationality: "South Africa", joiningDate: "2021-02-01", departmentId: depts["Sales"], positionId: positions["Sales Executive"], workplaceId: hq.id, basicSalary: 7000 },
    { user: employeeUsers[1], code: "FAL-0006", firstName: "Priya", lastName: "Sharma", gender: "FEMALE", dob: "1995-09-14", nationality: "India", joiningDate: "2020-08-12", departmentId: depts["Information Technology"], positionId: positions["Software Developer"], workplaceId: hq.id, basicSalary: 12000 },
    { user: employeeUsers[2], code: "FAL-0007", firstName: "Omar", lastName: "Khalid", gender: "MALE", dob: "1991-12-25", nationality: "Jordan", joiningDate: "2022-01-20", departmentId: depts["Information Technology"], positionId: positions["IT Support Engineer"], workplaceId: hq.id, basicSalary: 8000 },
    { user: employeeUsers[3], code: "FAL-0008", firstName: "Elena", lastName: "Petrova", gender: "FEMALE", dob: "1994-03-08", nationality: "Russia", joiningDate: "2023-05-15", departmentId: depts["Finance"], positionId: positions["Accountant"], workplaceId: hq.id, basicSalary: 8500 },
    { user: employeeUsers[4], code: "FAL-0009", firstName: "Michael", lastName: "Santos", gender: "MALE", dob: "1989-06-19", nationality: "Philippines", joiningDate: "2015-04-01", departmentId: depts["Operations"], positionId: positions["Operations Manager"], workplaceId: warehouse.id, basicSalary: 9500 },
    { user: employeeUsers[5], code: "FAL-0010", firstName: "Aisha", lastName: "Rahman", gender: "FEMALE", dob: "1996-10-11", nationality: "Bangladesh", joiningDate: "2024-01-08", departmentId: depts["Human Resources"], positionId: positions["HR Officer"], workplaceId: hq.id, basicSalary: 7500 },
  ];

  const employeeIds: Record<string, number> = {};
  const managerRecord = { id: 0 };
  for (const e of seedEmployees) {
    const [row] = await db
      .insert(schema.employees)
      .values({
        companyId: falcon.id,
        userId: e.user?.id,
        employeeCode: e.code,
        firstName: e.firstName,
        lastName: e.lastName,
        gender: e.gender,
        dob: e.dob,
        nationality: e.nationality,
        maritalStatus: "Married",
        personalEmail: `${e.firstName.toLowerCase()}.${e.lastName.toLowerCase()}@personal-demo.com`,
        phone: "+971-50-1234567",
        emergencyContactName: "Emergency Contact",
        emergencyContactPhone: "+971-50-7654321",
        joiningDate: e.joiningDate,
        contractType: "LIMITED",
        employmentStatus: "ACTIVE",
        departmentId: e.departmentId,
        positionId: e.positionId,
        workplaceId: e.workplaceId,
        basicSalary: String(e.basicSalary),
        bankName: "Emirates NBD",
        bankAccountNo: "1234567890",
        iban: "AE070331234567890123456",
      })
      .returning();
    employeeIds[e.code] = row.id;
    if (e.managerFlag) managerRecord.id = row.id;

    await db.insert(schema.employeePositionHistory).values({
      employeeId: row.id,
      effectiveDate: e.joiningDate,
      departmentId: e.departmentId,
      positionId: e.positionId,
      basicSalary: String(e.basicSalary),
      reason: "INITIAL",
      notes: "Joining salary",
    });

    // Shift assignment
    await db.insert(schema.shiftAssignments).values({
      employeeId: row.id,
      shiftTypeId: e.workplaceId === warehouse.id ? warehouseShift.id : generalShift.id,
      effectiveFrom: e.joiningDate,
    });

    // Salary components
    await db.insert(schema.employeeSalaryComponents).values([
      { employeeId: row.id, typeId: housing.id, value: String(Math.round(e.basicSalary * 0.35)), effectiveFrom: e.joiningDate },
      { employeeId: row.id, typeId: transport.id, value: "500", effectiveFrom: e.joiningDate },
    ]);

    // Leave balances (current year)
    const year = today.getFullYear();
    await db.insert(schema.leaveBalances).values([
      { employeeId: row.id, leaveTypeId: annualLeave.id, year, opening: "5", accrued: "30", taken: "3" },
      { employeeId: row.id, leaveTypeId: sickLeave.id, year, opening: "0", accrued: "15", taken: "1" },
    ]);
  }

  // set manager for the sales/IT/finance staff to Sara Thompson
  for (const code of ["FAL-0005", "FAL-0006", "FAL-0007", "FAL-0008"]) {
    await db.update(schema.employees).set({ managerId: managerRecord.id }).where(eq(schema.employees.id, employeeIds[code]));
  }

  // A promotion/increment example for Priya Sharma
  await db.insert(schema.employeePositionHistory).values({
    employeeId: employeeIds["FAL-0006"],
    effectiveDate: "2023-08-01",
    departmentId: depts["Information Technology"],
    positionId: positions["Software Developer"],
    basicSalary: "12000",
    reason: "INCREMENT",
    notes: "Annual performance increment (+15%)",
  });
  await db.update(schema.employees).set({ basicSalary: "12000" }).where(eq(schema.employees.id, employeeIds["FAL-0006"]));

  // ---------------- DOCUMENTS ----------------
  async function addDoc(employeeId: number, typeId: number, number_: string, issue: string, expiry: string) {
    await db.insert(schema.employeeDocuments).values({
      employeeId,
      documentTypeId: typeId,
      documentNumber: number_,
      issueDate: issue,
      expiryDate: expiry,
    });
  }
  for (const code of Object.keys(employeeIds)) {
    const id = employeeIds[code];
    await addDoc(id, passportType.id, `P${id}23456`, "2019-01-01", iso(addDays(today, 400)));
    await addDoc(id, eidType.id, `784-19${id}-1234567-1`, "2022-01-01", iso(addDays(today, 800)));
  }
  // A few documents deliberately expiring soon / already expired for demo purposes
  await addDoc(employeeIds["FAL-0005"], visaType.id, "VISA-88213", "2024-01-01", iso(addDays(today, 12)));
  await addDoc(employeeIds["FAL-0007"], labourCardType.id, "LC-99021", "2023-01-01", iso(addDays(today, -5)));
  await addDoc(employeeIds["FAL-0009"], insuranceType.id, "INS-44521", "2024-06-01", iso(addDays(today, 25)));

  // ---------------- TRAVEL RECORDS ----------------
  await db.insert(schema.travelRecords).values([
    {
      employeeId: employeeIds["FAL-0001"],
      purpose: "Annual Vacation",
      destination: "Cairo, Egypt",
      travelDate: iso(addDays(today, -60)),
      returnDate: iso(addDays(today, -46)),
      ticketProvider: "COMPANY",
      ticketCost: "1850",
      currency: "AED",
    },
    {
      employeeId: employeeIds["FAL-0006"],
      purpose: "Annual Vacation",
      destination: "Mumbai, India",
      travelDate: iso(addDays(today, 20)),
      returnDate: iso(addDays(today, 34)),
      ticketProvider: "COMPANY",
      ticketCost: "1200",
      currency: "AED",
    },
  ]);

  // ---------------- LEAVE REQUESTS ----------------
  await db.insert(schema.leaveRequests).values([
    {
      employeeId: employeeIds["FAL-0005"],
      leaveTypeId: annualLeave.id,
      startDate: iso(addDays(today, 10)),
      endDate: iso(addDays(today, 14)),
      days: "5",
      reason: "Family trip",
      status: "PENDING",
    },
    {
      employeeId: employeeIds["FAL-0007"],
      leaveTypeId: sickLeave.id,
      startDate: iso(addDays(today, -3)),
      endDate: iso(addDays(today, -3)),
      days: "1",
      reason: "Flu",
      status: "APPROVED",
      approvedBy: hrUser.id,
      approvedAt: new Date(),
    },
  ]);

  // ---------------- ATTENDANCE (last 10 days) ----------------
  for (let i = 1; i <= 10; i++) {
    const d = addDays(today, -i);
    const dow = d.getDay();
    if (dow === 5 || dow === 6) continue; // weekend
    for (const code of ["FAL-0005", "FAL-0006", "FAL-0007"]) {
      const late = i === 3 && code === "FAL-0006";
      const absent = i === 5 && code === "FAL-0007";
      if (absent) {
        await db.insert(schema.attendance).values({ employeeId: employeeIds[code], date: iso(d), status: "ABSENT" });
        continue;
      }
      const checkIn = new Date(d);
      checkIn.setHours(late ? 10 : 9, late ? 15 : 2, 0, 0);
      const checkOut = new Date(d);
      checkOut.setHours(18, 5, 0, 0);
      await db.insert(schema.attendance).values({
        employeeId: employeeIds[code],
        date: iso(d),
        checkIn,
        checkOut,
        status: late ? "LATE" : "PRESENT",
      });
    }
  }

  // ---------------- LOAN ----------------
  const [loan] = await db
    .insert(schema.loans)
    .values({
      employeeId: employeeIds["FAL-0007"],
      companyId: falcon.id,
      principal: "6000",
      tenorMonths: 6,
      monthlyInstallment: "1000",
      disbursementDate: iso(addDays(today, -70)),
      reason: "Personal loan - medical expense",
      status: "ACTIVE",
      approvedBy: falconAdmin.id,
    })
    .returning();

  const loanStart = addDays(today, -70);
  for (let i = 1; i <= 6; i++) {
    const dueDate = addDays(loanStart, 30 * i);
    await db.insert(schema.loanInstallments).values({
      loanId: loan.id,
      installmentNo: i,
      dueMonth: dueDate.getMonth() + 1,
      dueYear: dueDate.getFullYear(),
      amount: "1000",
      status: i <= 2 ? "DEDUCTED" : "PENDING",
    });
  }

  // ---------------- PAYROLL RUN (previous month, processed) ----------------
  const prevMonthDate = addDays(new Date(today.getFullYear(), today.getMonth(), 1), -1);
  const periodMonth = prevMonthDate.getMonth() + 1;
  const periodYear = prevMonthDate.getFullYear();

  const [run] = await db
    .insert(schema.payrollRuns)
    .values({
      companyId: falcon.id,
      periodMonth,
      periodYear,
      status: "PROCESSED",
      processedAt: new Date(),
      processedBy: payrollUser.id,
    })
    .returning();

  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;

  for (const e of seedEmployees) {
    const empId = employeeIds[e.code];
    const housingAmt = Math.round(e.basicSalary * 0.35);
    const transportAmt = 500;
    const isLoanEmployee = e.code === "FAL-0007";
    const loanDeductionAmt = isLoanEmployee ? 1000 : 0;
    const gross = e.basicSalary + housingAmt + transportAmt;
    const deductions = loanDeductionAmt;
    const net = gross - deductions;

    const [payslip] = await db
      .insert(schema.payslips)
      .values({
        payrollRunId: run.id,
        employeeId: empId,
        basicSalary: String(e.basicSalary),
        totalAllowances: String(housingAmt + transportAmt),
        totalDeductions: String(deductions),
        loanDeduction: String(loanDeductionAmt),
        grossSalary: String(gross),
        netSalary: String(net),
      })
      .returning();

    await db.insert(schema.payslipLines).values([
      { payslipId: payslip.id, typeId: housing.id, label: "Housing Allowance", category: "ALLOWANCE", amount: String(housingAmt) },
      { payslipId: payslip.id, typeId: transport.id, label: "Transport Allowance", category: "ALLOWANCE", amount: String(transportAmt) },
      ...(isLoanEmployee ? [{ payslipId: payslip.id, label: "Loan Installment", category: "DEDUCTION" as const, amount: String(loanDeductionAmt) }] : []),
    ]);

    totalGross += gross;
    totalDeductions += deductions;
    totalNet += net;
  }

  await db
    .update(schema.payrollRuns)
    .set({ totalGross: String(totalGross), totalDeductions: String(totalDeductions), totalNet: String(totalNet) })
    .where(eq(schema.payrollRuns.id, run.id));

  // ---------------- NOTIFICATIONS ----------------
  await db.insert(schema.notifications).values([
    {
      userId: falconAdmin.id,
      companyId: falcon.id,
      type: "DOCUMENT_EXPIRY",
      title: "Document expiring soon",
      message: "John Carter's UAE Residence Visa expires in 12 days.",
      link: "/hr/documents",
    },
    {
      userId: falconAdmin.id,
      companyId: falcon.id,
      type: "DOCUMENT_EXPIRY",
      title: "Document expired",
      message: "Omar Khalid's Labour Card has expired.",
      link: "/hr/documents",
    },
    {
      userId: hrUser.id,
      companyId: falcon.id,
      type: "LEAVE_REQUEST",
      title: "New leave request",
      message: "John Carter applied for 5 days of Annual Leave.",
      link: "/hr/leave",
    },
  ]);

  // ---------------- OASIS employee (multi-tenant demo) ----------------
  const [oasisEmp] = await db
    .insert(schema.employees)
    .values({
      companyId: oasis.id,
      userId: oasisEmpUser.id,
      employeeCode: "OAS-0001",
      firstName: "Yousef",
      lastName: "Hamdan",
      gender: "MALE",
      dob: "1992-01-15",
      nationality: "Jordan",
      joiningDate: "2021-03-01",
      contractType: "LIMITED",
      employmentStatus: "ACTIVE",
      departmentId: oasisDept.id,
      positionId: oasisPos.id,
      workplaceId: oasisWp.id,
      basicSalary: "6500",
      bankName: "ADCB",
      bankAccountNo: "9988776655",
    })
    .returning();
  await db.insert(schema.employeePositionHistory).values({
    employeeId: oasisEmp.id,
    effectiveDate: "2021-03-01",
    departmentId: oasisDept.id,
    positionId: oasisPos.id,
    basicSalary: "6500",
    reason: "INITIAL",
  });

  console.log("\n✅ Seed complete.\n");
  console.log("Demo login password for ALL users:", DEMO_PASSWORD);
  console.log(`
  Platform Admin  : superadmin@demo.com
  Falcon Admin    : falcon.admin@demo.com
  Oasis Admin     : oasis.admin@demo.com
  HR Manager      : hr@demo.com
  Payroll Manager : payroll@demo.com
  Manager         : manager@demo.com
  Employee (multi-company) : multi@demo.com
  Employees       : john.carter@demo.com, priya.sharma@demo.com, omar.khalid@demo.com,
                     elena.petrova@demo.com, michael.santos@demo.com, aisha.rahman@demo.com
  Oasis Employee  : oasis.employee1@demo.com
  `);

  // gratuity sanity check log
  const g = calculateGratuity(9500, new Date("2015-04-01"), today);
  console.log("Sample gratuity calc (Michael Santos, joined 2015-04-01):", g);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
