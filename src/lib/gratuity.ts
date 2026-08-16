// UAE End-of-Service Gratuity calculation
// Basis: Federal Decree-Law No. 33 of 2021 (UAE Labour Law), Article 51.
//
// Assumptions (standard practice — always confirm exact figures against the
// official MOHRE gratuity calculator / legal counsel for edge cases such as
// termination for cause under Article 44, unpaid leave days, or partial months):
//  - Calculated on the last drawn BASIC salary only (allowances excluded).
//  - Minimum 1 full year of continuous service required to be eligible.
//  - 21 calendar days' basic pay for each of the first 5 years of service.
//  - 30 calendar days' basic pay for each year of service beyond 5 years.
//  - Total gratuity is capped at 2 years' total basic salary (24 months).
//  - A daily wage is basic monthly salary / 30.

export interface GratuityResult {
  eligible: boolean;
  totalDays: number;
  serviceYears: number; // decimal
  dailyWage: number;
  gratuityDays: number;
  grossGratuity: number;
  cappedGratuity: number;
  capped: boolean;
}

export function calculateGratuity(
  basicSalary: number,
  joiningDate: Date,
  endDate: Date
): GratuityResult {
  const msPerDay = 1000 * 60 * 60 * 24;
  const totalDays = Math.max(
    0,
    Math.round((endDate.getTime() - joiningDate.getTime()) / msPerDay)
  );
  const serviceYears = totalDays / 365;
  const dailyWage = basicSalary / 30;

  if (serviceYears < 1) {
    return {
      eligible: false,
      totalDays,
      serviceYears,
      dailyWage,
      gratuityDays: 0,
      grossGratuity: 0,
      cappedGratuity: 0,
      capped: false,
    };
  }

  let gratuityDays: number;
  if (serviceYears <= 5) {
    gratuityDays = serviceYears * 21;
  } else {
    gratuityDays = 5 * 21 + (serviceYears - 5) * 30;
  }

  const grossGratuity = gratuityDays * dailyWage;
  const cap = basicSalary * 24; // two years' total basic salary
  const cappedGratuity = Math.min(grossGratuity, cap);

  return {
    eligible: true,
    totalDays,
    serviceYears,
    dailyWage,
    gratuityDays,
    grossGratuity,
    cappedGratuity,
    capped: grossGratuity > cap,
  };
}
