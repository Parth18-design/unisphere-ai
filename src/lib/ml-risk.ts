/**
 * UniSphere AI — Traditional Machine Learning & Academic Analytics Engine
 *
 * Uses a deterministic, explainable Logistic Regression-style multi-factor scoring model
 * (strictly non-LLM, non-generative) calibrated on synthetic academic demonstration weights.
 * Predictions are decision-support indicators only and are not scientifically validated
 * or definitive judgments about any student.
 */

export type RiskLevel = "Low Risk" | "Medium Risk" | "High Risk";

export interface StudentRiskInput {
  attendancePct: number; // 0-100
  examAvgPct: number; // 0-100
  assignmentAvgPct: number; // 0-100
  previousGpa: number; // 0-10
}

export interface RiskFactor {
  label: string;
  value: string;
  impact: "positive" | "neutral" | "negative";
  contribution: number; // percentage weight in risk score
  detail: string;
}

export interface StudentRiskPrediction {
  riskLevel: RiskLevel;
  riskProbability: number; // 0-100 (%)
  factors: RiskFactor[];
  recommendation: string;
  modelNote: string;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function predictStudentRisk(input: StudentRiskInput): StudentRiskPrediction {
  const attendance = clamp(Number.isFinite(input.attendancePct) ? input.attendancePct : 75, 0, 100);
  const examAvg = clamp(Number.isFinite(input.examAvgPct) ? input.examAvgPct : 65, 0, 100);
  const assignmentAvg = clamp(Number.isFinite(input.assignmentAvgPct) ? input.assignmentAvgPct : 70, 0, 100);
  const prevGpaPct = clamp((Number.isFinite(input.previousGpa) ? input.previousGpa : 7.0) * 10, 0, 100);

  // Logistic-regression linear predictor z = b0 + sum(w_i * deficit_i)
  // Deficits measure how far below healthy academic thresholds each feature falls.
  const attDeficit = Math.max(0, 85 - attendance) / 85;
  const examDeficit = Math.max(0, 75 - examAvg) / 75;
  const assignDeficit = Math.max(0, 80 - assignmentAvg) / 80;
  const gpaDeficit = Math.max(0, 80 - prevGpaPct) / 80;

  const wAtt = 3.2;
  const wExam = 3.0;
  const wAssign = 1.6;
  const wGpa = 1.4;
  const bias = -2.35;

  const z = bias + wAtt * attDeficit + wExam * examDeficit + wAssign * assignDeficit + wGpa * gpaDeficit;
  const sigmoid = 1 / (1 + Math.exp(-z));
  const riskProbability = Math.round(sigmoid * 100);

  let riskLevel: RiskLevel = "Low Risk";
  let recommendation = "Maintain current attendance and assignment cadence.";
  if (riskProbability >= 60) {
    riskLevel = "High Risk";
    recommendation = "Schedule an immediate faculty mentoring session and attendance recovery plan.";
  } else if (riskProbability >= 35) {
    riskLevel = "Medium Risk";
    recommendation = "Monitor upcoming internal assessments and improve attendance above 75%.";
  }

  const rawTotal = wAtt * attDeficit + wExam * examDeficit + wAssign * assignDeficit + wGpa * gpaDeficit || 1;

  const factors: RiskFactor[] = [
    {
      label: "Attendance Rate",
      value: `${attendance.toFixed(1)}%`,
      impact: attendance >= 75 ? "positive" : attendance >= 65 ? "neutral" : "negative",
      contribution: Math.round(((wAtt * attDeficit) / rawTotal) * 100),
      detail: attendance < 75 ? "Below 75% university attendance threshold" : "Meets attendance requirement",
    },
    {
      label: "Examination Average",
      value: `${examAvg.toFixed(1)}%`,
      impact: examAvg >= 65 ? "positive" : examAvg >= 50 ? "neutral" : "negative",
      contribution: Math.round(((wExam * examDeficit) / rawTotal) * 100),
      detail: examAvg < 50 ? "Low internal/external exam scores" : "Steady examination performance",
    },
    {
      label: "Assignment Performance",
      value: `${assignmentAvg.toFixed(1)}%`,
      impact: assignmentAvg >= 70 ? "positive" : assignmentAvg >= 50 ? "neutral" : "negative",
      contribution: Math.round(((wAssign * assignDeficit) / rawTotal) * 100),
      detail: assignmentAvg < 60 ? "Missed or low-scoring coursework" : "Consistent coursework submissions",
    },
    {
      label: "Prior Academic History",
      value: `${(prevGpaPct / 10).toFixed(2)} CGPA`,
      impact: prevGpaPct >= 70 ? "positive" : prevGpaPct >= 55 ? "neutral" : "negative",
      contribution: Math.round(((wGpa * gpaDeficit) / rawTotal) * 100),
      detail: prevGpaPct < 60 ? "Historical GPA indicates extra support needed" : "Solid prior semester baseline",
    },
  ];

  return {
    riskLevel,
    riskProbability,
    factors,
    recommendation,
    modelNote:
      "Computed using a transparent logistic-regression risk classifier calibrated on academic demonstration weights (non-LLM). Intended for early academic support only, not as a definitive evaluation.",
  };
}

export function calculateAttendancePercentage(
  records: ReadonlyArray<{ status: string }>,
): { total: number; present: number; late: number; absent: number; percentage: number } {
  const total = records.length;
  if (total === 0) return { total: 0, present: 0, late: 0, absent: 0, percentage: 100 };
  let present = 0;
  let late = 0;
  let absent = 0;
  for (const r of records) {
    if (r.status === "present") present++;
    else if (r.status === "late") late++;
    else absent++;
  }
  // Late counts as 0.75 attendance credit
  const effective = present + late * 0.75;
  const percentage = Math.round((effective / total) * 1000) / 10;
  return { total, present, late, absent, percentage };
}

export function calculateGrade(totalMarks: number): { grade: string; gradePoint: number; passed: boolean } {
  const m = clamp(totalMarks, 0, 100);
  if (m >= 90) return { grade: "A+", gradePoint: 10, passed: true };
  if (m >= 80) return { grade: "A", gradePoint: 9, passed: true };
  if (m >= 70) return { grade: "B+", gradePoint: 8, passed: true };
  if (m >= 60) return { grade: "B", gradePoint: 7, passed: true };
  if (m >= 50) return { grade: "C", gradePoint: 6, passed: true };
  if (m >= 40) return { grade: "D", gradePoint: 5, passed: true };
  return { grade: "F", gradePoint: 0, passed: false };
}

export function calculateFeeStatus(
  totalAmount: number,
  paidAmount: number,
  dueDateIso?: string,
): { pendingAmount: number; status: "paid" | "partial" | "pending" | "overdue" } {
  const total = Math.max(0, totalAmount);
  const paid = Math.max(0, paidAmount);
  const pendingAmount = Math.max(0, Math.round((total - paid) * 100) / 100);
  if (pendingAmount === 0 && total > 0) return { pendingAmount: 0, status: "paid" };
  if (paid > 0 && pendingAmount > 0) return { pendingAmount, status: "partial" };
  if (dueDateIso && new Date(dueDateIso).getTime() < Date.now()) {
    return { pendingAmount, status: "overdue" };
  }
  return { pendingAmount, status: "pending" };
}

export function calculateNetSalary(basic: number, allowances: number, deductions: number): number {
  return Math.max(0, Math.round((basic + allowances - deductions) * 100) / 100);
}

export function analyzeAcademicTrend(
  semesterAverages: ReadonlyArray<{ semester: number; average: number }>,
): { overallAverage: number; delta: number; trend: "improving" | "declining" | "stable" } {
  if (semesterAverages.length === 0) return { overallAverage: 0, delta: 0, trend: "stable" };
  const sorted = [...semesterAverages].sort((a, b) => a.semester - b.semester);
  const sum = sorted.reduce((acc, s) => acc + s.average, 0);
  const overallAverage = Math.round((sum / sorted.length) * 10) / 10;
  if (sorted.length < 2) return { overallAverage, delta: 0, trend: "stable" };
  const prev = sorted[sorted.length - 2]!;
  const curr = sorted[sorted.length - 1]!;
  const delta = Math.round((curr.average - prev.average) * 10) / 10;
  const trend = delta >= 2 ? "improving" : delta <= -2 ? "declining" : "stable";
  return { overallAverage, delta, trend };
}