import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABELS, useAuth } from "@/lib/auth";
import { calculateAttendancePercentage, predictStudentRisk } from "@/lib/ml-risk";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — UniSphere AI" },
      { name: "description", content: "Role-specific university dashboard with real-time metrics and ML insights." },
      { property: "og:title", content: "Dashboard — UniSphere AI" },
      { property: "og:description", content: "Role-specific university dashboard with real-time metrics and ML insights." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof Users;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <div className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardPage() {
  const { primaryRole, profile, studentProfile, facultyProfile } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["role-dashboard", primaryRole, profile?.id, studentProfile?.id, facultyProfile?.id],
    queryFn: async () => {
      const [
        deptsRes,
        studentsRes,
        facultyRes,
        subjectsRes,
        attendanceRes,
        assignmentsRes,
        submissionsRes,
        resultsRes,
        feesRes,
        payrollRes,
        requestsRes,
        announcementsRes,
      ] = await Promise.all([
        supabase.from("departments").select("id, code, name"),
        supabase.from("student_profiles").select("id, department_id, semester, previous_gpa, enrollment_number"),
        supabase.from("faculty_profiles").select("id, department_id, designation, employee_id"),
        supabase.from("subjects").select("id, code, name, department_id, faculty_id"),
        supabase.from("attendance_records").select("student_id, status"),
        supabase.from("assignments").select("id, title, due_date, max_marks, subject_id").order("due_date"),
        supabase.from("assignment_submissions").select("student_id, marks_obtained, status, assignment_id"),
        supabase.from("exam_results").select("student_id, total_marks, grade"),
        supabase.from("fee_records").select("student_id, total_amount, paid_amount, status"),
        primaryRole === "hr" || primaryRole === "admin"
          ? supabase.from("hr_payroll").select("id, net_salary, status, pay_month")
          : Promise.resolve({ data: [] as Array<{ id: string; net_salary: number; status: string; pay_month: string }> }),
        supabase.from("complaints_requests").select("id, status, subject, request_type"),
        supabase.from("announcements").select("id, title, category, created_at").order("created_at", { ascending: false }).limit(5),
      ]);

      return {
        departments: deptsRes.data ?? [],
        students: studentsRes.data ?? [],
        faculty: facultyRes.data ?? [],
        subjects: subjectsRes.data ?? [],
        attendance: attendanceRes.data ?? [],
        assignments: assignmentsRes.data ?? [],
        submissions: submissionsRes.data ?? [],
        results: resultsRes.data ?? [],
        fees: feesRes.data ?? [],
        payroll: payrollRes.data ?? [],
        requests: requestsRes.data ?? [],
        announcements: announcementsRes.data ?? [],
      };
    },
  });

  if (isLoading || !data) {
    return (
      <AppShell title={`${ROLE_LABELS[primaryRole]} Dashboard`} subtitle="Loading live university metrics">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </AppShell>
    );
  }

  const overallAtt = calculateAttendancePercentage(data.attendance);
  const deptChartData = data.departments.map((d) => ({
    code: d.code,
    students: data.students.filter((s) => s.department_id === d.id).length,
    faculty: data.faculty.filter((f) => f.department_id === d.id).length,
  }));

  // Student-specific computation
  const myAttendance = studentProfile
    ? calculateAttendancePercentage(data.attendance.filter((a) => a.student_id === studentProfile.id))
    : null;
  const myResults = studentProfile ? data.results.filter((r) => r.student_id === studentProfile.id) : [];
  const myExamAvg =
    myResults.length > 0 ? myResults.reduce((sum, r) => sum + Number(r.total_marks ?? 0), 0) / myResults.length : 72;
  const mySubs = studentProfile ? data.submissions.filter((s) => s.student_id === studentProfile.id) : [];
  const gradedSubs = mySubs.filter((s) => s.marks_obtained != null);
  const myAssignAvg =
    gradedSubs.length > 0
      ? gradedSubs.reduce((sum, s) => sum + Number(s.marks_obtained ?? 0), 0) / gradedSubs.length
      : 75;
  const myRisk = studentProfile
    ? predictStudentRisk({
        attendancePct: myAttendance?.percentage ?? 100,
        examAvgPct: myExamAvg,
        assignmentAvgPct: myAssignAvg,
        previousGpa: Number(studentProfile.previous_gpa ?? 7.5),
      })
    : null;
  const myFees = studentProfile ? data.fees.filter((f) => f.student_id === studentProfile.id) : [];
  const myPendingFees = myFees.reduce((sum, f) => sum + Math.max(0, Number(f.total_amount) - Number(f.paid_amount)), 0);

  // Accounts totals
  const totalFeeBilled = data.fees.reduce((sum, f) => sum + Number(f.total_amount), 0);
  const totalFeeCollected = data.fees.reduce((sum, f) => sum + Number(f.paid_amount), 0);
  const totalFeePending = Math.max(0, totalFeeBilled - totalFeeCollected);

  // HR payroll totals
  const totalPayrollNet = data.payroll.reduce((sum, p) => sum + Number(p.net_salary ?? 0), 0);

  // Faculty subjects
  const mySubjects = facultyProfile ? data.subjects.filter((s) => s.faculty_id === facultyProfile.id) : [];

  return (
    <AppShell
      title={`${ROLE_LABELS[primaryRole]} Dashboard`}
      subtitle={`Welcome back, ${profile?.full_name || "University Member"} — live institutional metrics`}
    >
      {/* Role-specific KPI row */}
      {primaryRole === "student" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Attendance Rate"
            value={`${myAttendance?.percentage ?? 100}%`}
            hint={`${myAttendance?.total ?? 0} sessions recorded`}
            icon={CalendarCheck}
          />
          <StatCard
            label="Exam Average"
            value={myResults.length > 0 ? `${myExamAvg.toFixed(1)}%` : "No exams yet"}
            hint={`${myResults.length} subject results`}
            icon={FileSpreadsheet}
          />
          <StatCard
            label="Pending Fees"
            value={`₹${myPendingFees.toLocaleString("en-IN")}`}
            hint={`${myFees.length} fee ledger items`}
            icon={CreditCard}
          />
          <StatCard
            label="ML Academic Risk"
            value={myRisk?.riskLevel ?? "Low Risk"}
            hint={`${myRisk?.riskProbability ?? 0}% risk index (demo model)`}
            icon={AlertTriangle}
          />
        </div>
      )}

      {primaryRole === "faculty" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Assigned Subjects" value={mySubjects.length} hint={`${data.subjects.length} total courses`} icon={BookOpen} />
          <StatCard label="Active Students" value={data.students.length} hint="Across departments" icon={GraduationCap} />
          <StatCard label="Assignments" value={data.assignments.length} hint={`${data.submissions.length} student submissions`} icon={FileSpreadsheet} />
          <StatCard label="Campus Attendance" value={`${overallAtt.percentage}%`} hint={`${overallAtt.total} entries logged`} icon={CalendarCheck} />
        </div>
      )}

      {(primaryRole === "admin" || primaryRole === "dean" || primaryRole === "hod") && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Students" value={data.students.length} hint="Registered in database" icon={GraduationCap} />
          <StatCard label="Total Faculty" value={data.faculty.length} hint={`${data.subjects.length} subjects active`} icon={Users} />
          <StatCard label="Departments" value={data.departments.length} hint="Academic units" icon={Building2} />
          <StatCard label="Overall Attendance" value={`${overallAtt.percentage}%`} hint={`${overallAtt.total} records tracked`} icon={CalendarCheck} />
        </div>
      )}

      {primaryRole === "hr" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Faculty & Staff" value={data.faculty.length} hint="Active employee profiles" icon={Users} />
          <StatCard label="Payroll Records" value={data.payroll.length} hint="Monthly salary sheets" icon={Wallet} />
          <StatCard label="Total Net Payroll" value={`₹${totalPayrollNet.toLocaleString("en-IN")}`} hint="Processed & draft" icon={CreditCard} />
          <StatCard label="Open Requests" value={data.requests.filter((r) => r.status === "open").length} hint="Leave & staff requests" icon={ShieldCheck} />
        </div>
      )}

      {primaryRole === "accounts" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Billed" value={`₹${totalFeeBilled.toLocaleString("en-IN")}`} hint={`${data.fees.length} fee ledgers`} icon={CreditCard} />
          <StatCard label="Fees Collected" value={`₹${totalFeeCollected.toLocaleString("en-IN")}`} hint="Simulated payments" icon={Wallet} />
          <StatCard label="Pending Dues" value={`₹${totalFeePending.toLocaleString("en-IN")}`} hint="Outstanding balance" icon={AlertTriangle} />
          <StatCard label="Enrolled Students" value={data.students.length} hint="Active fee accounts" icon={GraduationCap} />
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {primaryRole === "student" && myRisk ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">ML Academic Risk Insight</CardTitle>
                  <CardDescription>Explainable multi-factor risk estimate from your live records</CardDescription>
                </div>
                <Badge
                  className={
                    myRisk.riskLevel === "High Risk"
                      ? "bg-risk-high-bg text-risk-high"
                      : myRisk.riskLevel === "Medium Risk"
                        ? "bg-risk-medium-bg text-risk-medium"
                        : "bg-risk-low-bg text-risk-low"
                  }
                >
                  {myRisk.riskLevel} ({myRisk.riskProbability}%)
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {myRisk.factors.map((f) => (
                  <div key={f.label} className="rounded-lg border bg-muted/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">{f.label}</span>
                      <span className="text-sm font-semibold">{f.value}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{f.detail}</p>
                  </div>
                ))}
              </div>
              <p className="rounded-lg border bg-accent/50 p-3 text-xs text-foreground">
                <strong>Guidance:</strong> {myRisk.recommendation}
              </p>
              <p className="text-[11px] text-muted-foreground">{myRisk.modelNote}</p>
            </CardContent>
          </Card>
        ) : (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Department Distribution</CardTitle>
              <CardDescription>Live student and faculty counts across university departments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="students" name="Students" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="faculty" name="Faculty" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Announcements</CardTitle>
            <CardDescription>Targeted campus notices & reminders</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.announcements.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No announcements posted yet.</p>
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{a.title}</p>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {a.category.replace("_", " ")}
                    </Badge>
                  </div>
                </div>
              ))
            )}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/announcements">
                All Announcements
                <ArrowRight className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}