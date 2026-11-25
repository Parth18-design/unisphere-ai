import { describe, expect, it } from "vitest";
import {
  analyzeAcademicTrend,
  calculateAttendancePercentage,
  calculateFeeStatus,
  calculateGrade,
  calculateNetSalary,
  predictStudentRisk,
} from "@/lib/ml-risk";

describe("UniSphere AI — Core Academic & ML Risk Rules", () => {
  it("classifies a high-performing student as Low Risk with explainable factors", () => {
    const result = predictStudentRisk({
      attendancePct: 92,
      examAvgPct: 86,
      assignmentAvgPct: 90,
      previousGpa: 8.8,
    });
    expect(result.riskLevel).toBe("Low Risk");
    expect(result.riskProbability).toBeLessThan(35);
    expect(result.factors).toHaveLength(4);
  });

  it("classifies a student with low attendance and low exam scores as High Risk", () => {
    const result = predictStudentRisk({
      attendancePct: 48,
      examAvgPct: 38,
      assignmentAvgPct: 45,
      previousGpa: 4.5,
    });
    expect(result.riskLevel).toBe("High Risk");
    expect(result.riskProbability).toBeGreaterThanOrEqual(60);
    const attFactor = result.factors.find((f) => f.label === "Attendance Rate");
    expect(attFactor?.impact).toBe("negative");
  });

  it("calculates attendance percentage with late weighted at 0.75 credit", () => {
    const summary = calculateAttendancePercentage([
      { status: "present" },
      { status: "present" },
      { status: "late" },
      { status: "absent" },
    ]);
    expect(summary.total).toBe(4);
    expect(summary.present).toBe(2);
    expect(summary.late).toBe(1);
    expect(summary.absent).toBe(1);
    // (2 + 0.75) / 4 = 68.75 -> 68.8%
    expect(summary.percentage).toBe(68.8);
  });

  it("assigns accurate grades for internal + external total marks", () => {
    expect(calculateGrade(94)).toEqual({ grade: "A+", gradePoint: 10, passed: true });
    expect(calculateGrade(75)).toEqual({ grade: "B+", gradePoint: 8, passed: true });
    expect(calculateGrade(35)).toEqual({ grade: "F", gradePoint: 0, passed: false });
  });

  it("computes fee pending balance and status correctly", () => {
    expect(calculateFeeStatus(65000, 65000)).toEqual({ pendingAmount: 0, status: "paid" });
    expect(calculateFeeStatus(65000, 25000)).toEqual({ pendingAmount: 40000, status: "partial" });
    expect(calculateFeeStatus(65000, 0, "2020-01-01")).toEqual({ pendingAmount: 65000, status: "overdue" });
  });

  it("computes HR payroll net salary cleanly without negative overflow", () => {
    expect(calculateNetSalary(65000, 12000, 5500)).toBe(71500);
    expect(calculateNetSalary(10000, 0, 20000)).toBe(0);
  });

  it("identifies improving and declining semester academic trends", () => {
    const up = analyzeAcademicTrend([
      { semester: 1, average: 64 },
      { semester: 2, average: 72 },
    ]);
    expect(up.trend).toBe("improving");
    expect(up.delta).toBe(8);

    const down = analyzeAcademicTrend([
      { semester: 1, average: 80 },
      { semester: 2, average: 71 },
    ]);
    expect(down.trend).toBe("declining");
    expect(down.delta).toBe(-9);
  });
});