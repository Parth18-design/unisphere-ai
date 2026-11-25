import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, Info } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { calculateAttendancePercentage, predictStudentRisk } from "@/lib/ml-risk";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "ML & Analytics — UniSphere AI" },
      { name: "description", content: "Explainable ML student academic risk prediction, faculty workload, and department analytics." },
      { property: "og:title", content: "ML & Analytics — UniSphere AI" },
      { property: "og:description", content: "Explainable ML student academic risk prediction, faculty workload, and department analytics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  // Interactive What-If ML Risk Simulator state
  const [simAttendance, setSimAttendance] = useState("64");
  const [simExam, setSimExam] = useState("52");
  const [simAssign, setSimAssign] = useState("60");
  const [simGpa, setSimGpa] = useState("6.2");

  const simResult = predictStudentRisk({
    attendancePct: Number(simAttendance) || 0,
    examAvgPct: Number(simExam) || 0,
    assignmentAvgPct: Number(simAssign) || 0,
    previousGpa: Number(simGpa) || 0,
  });

  const { data } = useQuery({
    queryKey: ["ml-analytics-full"],
    queryFn: async () => {
      const [deptsRes, studentsRes, facultyRes, subjectsRes, attRes, assignRes, subRes, resRes] = await Promise.all([
        supabase.from("departments").select("id, code, name"),
        supabase.from("student_profiles").select("id, enrollment_number, semester, department_id, previous_gpa, profiles(full_name)"),
        supabase.from("faculty_profiles").select("id, employee_id, designation, department_id, profiles(full_name)"),
        supabase.from("subjects").select("id, code, name, faculty_id, department_id"),
        supabase.from("attendance_records").select("student_id, status"),
        supabase.from("assignments").select("id, subject_id"),
        supabase.from("assignment_submissions").select("student_id, marks_obtained"),
        supabase.from("exam_results").select("student_id, total_marks, examinations(semester)"),
      ]);
      return {
        departments: deptsRes.data ?? [],
        students: studentsRes.data ?? [],
        faculty: facultyRes.data ?? [],
        subjects: subjectsRes.data ?? [],
        attendance: attRes.data ?? [],
        assignments: assignRes.data ?? [],
        submissions: subRes.data ?? [],
        results: resRes.data ?? [],
      };
    },
  });

  const studentRisks = (data?.students ?? []).map((st) => {
    const att = calculateAttendancePercentage((data?.attendance ?? []).filter((a) => a.student_id === st.id));
    const res = (data?.results ?? []).filter((r) => r.student_id === st.id);
    const examAvg = res.length > 0 ? res.reduce((acc, r) => acc + Number(r.total_marks ?? 0), 0) / res.length : 70;
    const subs = (data?.submissions ?? []).filter((s) => s.student_id === st.id && s.marks_obtained != null);
    const assignAvg =
      subs.length > 0 ? subs.reduce((acc, s) => acc + Number(s.marks_obtained ?? 0), 0) / subs.length : 72;

    const prediction = predictStudentRisk({
      attendancePct: att.percentage,
      examAvgPct: examAvg,
      assignmentAvgPct: assignAvg,
      previousGpa: Number(st.previous_gpa ?? 7.5),
    });

    return {
      id: st.id,
      name: st.profiles?.full_name ?? "Student",
      enrollment: st.enrollment_number,
      departmentId: st.department_id,
      attendancePct: att.percentage,
      examAvg: Math.round(examAvg * 10) / 10,
      prediction,
    };
  });

  const riskDistribution = [
    { name: "Low Risk", value: studentRisks.filter((s) => s.prediction.riskLevel === "Low Risk").length, color: "var(--color-risk-low)" },
    { name: "Medium Risk", value: studentRisks.filter((s) => s.prediction.riskLevel === "Medium Risk").length, color: "var(--color-risk-medium)" },
    { name: "High Risk", value: studentRisks.filter((s) => s.prediction.riskLevel === "High Risk").length, color: "var(--color-risk-high)" },
  ];

  const deptAnalytics = (data?.departments ?? []).map((d) => {
    const deptStudents = studentRisks.filter((s) => s.departmentId === d.id);
    const avgAttendance =
      deptStudents.length > 0
        ? Math.round((deptStudents.reduce((acc, s) => acc + s.attendancePct, 0) / deptStudents.length) * 10) / 10
        : 0;
    const avgMarks =
      deptStudents.length > 0
        ? Math.round((deptStudents.reduce((acc, s) => acc + s.examAvg, 0) / deptStudents.length) * 10) / 10
        : 0;
    return {
      code: d.code,
      students: deptStudents.length,
      avgAttendance,
      avgMarks,
      highRisk: deptStudents.filter((s) => s.prediction.riskLevel === "High Risk").length,
    };
  });

  const facultyWorkload = (data?.faculty ?? []).map((f) => {
    const assignedSubs = (data?.subjects ?? []).filter((sub) => sub.faculty_id === f.id);
    const subIds = new Set(assignedSubs.map((s) => s.id));
    const assignmentCount = (data?.assignments ?? []).filter((a) => subIds.has(a.subject_id)).length;
    return {
      id: f.id,
      name: f.profiles?.full_name ?? f.employee_id,
      designation: f.designation,
      subjects: assignedSubs.length,
      assignments: assignmentCount,
    };
  });

  return (
    <AppShell title="ML Decision Support & Analytics" subtitle="Explainable traditional ML risk prediction, workload, and department insights">
      <Alert>
        <Info className="size-4" />
        <AlertTitle>Traditional Machine Learning Disclosure (No LLMs / No Generative AI)</AlertTitle>
        <AlertDescription className="text-xs">
          Risk predictions use a deterministic logistic-regression multi-factor scoring classifier calibrated on synthetic academic demonstration weights. Results are decision-support indicators for early student mentoring—not scientifically validated or definitive judgments.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="risk" className="space-y-4">
        <TabsList>
          <TabsTrigger value="risk">Student Risk Prediction</TabsTrigger>
          <TabsTrigger value="departments">Department Analytics</TabsTrigger>
          <TabsTrigger value="workload">Faculty Workload</TabsTrigger>
        </TabsList>

        <TabsContent value="risk" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Interactive Risk Classifier Simulator</CardTitle>
                <CardDescription>Adjust student metrics to inspect how each factor contributes to the logistic risk score</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Attendance (%)</Label>
                    <Input type="number" min={0} max={100} value={simAttendance} onChange={(e) => setSimAttendance(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Exam Avg (%)</Label>
                    <Input type="number" min={0} max={100} value={simExam} onChange={(e) => setSimExam(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Assignments (%)</Label>
                    <Input type="number" min={0} max={100} value={simAssign} onChange={(e) => setSimAssign(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Prior GPA (0-10)</Label>
                    <Input type="number" min={0} max={10} step="0.1" value={simGpa} onChange={(e) => setSimGpa(e.target.value)} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-5 text-primary" />
                    <div>
                      <p className="text-sm font-semibold">Predicted Classification: {simResult.riskLevel}</p>
                      <p className="text-xs text-muted-foreground">{simResult.recommendation}</p>
                    </div>
                  </div>
                  <Badge
                    className={
                      simResult.riskLevel === "High Risk"
                        ? "bg-risk-high-bg text-risk-high"
                        : simResult.riskLevel === "Medium Risk"
                          ? "bg-risk-medium-bg text-risk-medium"
                          : "bg-risk-low-bg text-risk-low"
                    }
                  >
                    Risk Index: {simResult.riskProbability}%
                  </Badge>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {simResult.factors.map((f) => (
                    <div key={f.label} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{f.label}</span>
                        <span className="font-mono font-semibold">{f.value} · {f.contribution}% weight</span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{f.detail}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Live Risk Distribution</CardTitle>
                <CardDescription>Across {studentRisks.length} registered students</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={riskDistribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                        {riskDistribution.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex justify-around text-xs">
                  {riskDistribution.map((r) => (
                    <div key={r.name} className="text-center">
                      <p className="font-semibold">{r.value}</p>
                      <p className="text-muted-foreground">{r.name}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Live Student Risk Assessment Table</CardTitle>
              <CardDescription>Computed directly from database attendance, exam results, submissions, and prior GPA</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Attendance</TableHead>
                      <TableHead>Exam Avg</TableHead>
                      <TableHead>Risk Index</TableHead>
                      <TableHead>Classification</TableHead>
                      <TableHead>Primary Factor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {studentRisks.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                          No student records available yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      studentRisks.map((sr) => {
                        const topFactor = [...sr.prediction.factors].sort((a, b) => b.contribution - a.contribution)[0];
                        return (
                          <TableRow key={sr.id}>
                            <TableCell>
                              <p className="font-medium">{sr.name}</p>
                              <p className="text-xs text-muted-foreground">{sr.enrollment}</p>
                            </TableCell>
                            <TableCell>{sr.attendancePct}%</TableCell>
                            <TableCell>{sr.examAvg}%</TableCell>
                            <TableCell className="font-mono text-xs">{sr.prediction.riskProbability}%</TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  sr.prediction.riskLevel === "High Risk"
                                    ? "bg-risk-high-bg text-risk-high"
                                    : sr.prediction.riskLevel === "Medium Risk"
                                      ? "bg-risk-medium-bg text-risk-medium"
                                      : "bg-risk-low-bg text-risk-low"
                                }
                              >
                                {sr.prediction.riskLevel}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {topFactor ? `${topFactor.label} (${topFactor.detail})` : "—"}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="size-4 text-primary" />
                Department Attendance & Academic Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptAnalytics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="code" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="avgAttendance" name="Avg Attendance %" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avgMarks" name="Avg Exam %" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workload">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Faculty Teaching & Assignment Workload</CardTitle>
              <CardDescription>Allocated subjects and published assignments per faculty member</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Faculty Member</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Assigned Subjects</TableHead>
                    <TableHead>Assignments Managed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {facultyWorkload.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                        No faculty workload records yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    facultyWorkload.map((fw) => (
                      <TableRow key={fw.id}>
                        <TableCell className="font-medium">{fw.name}</TableCell>
                        <TableCell>{fw.designation}</TableCell>
                        <TableCell>{fw.subjects}</TableCell>
                        <TableCell>{fw.assignments}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}