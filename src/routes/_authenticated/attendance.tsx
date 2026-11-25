import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { calculateAttendancePercentage } from "@/lib/ml-risk";

export const Route = createFileRoute("/_authenticated/attendance")({
  head: () => ({
    meta: [
      { title: "Attendance Management — UniSphere AI" },
      { name: "description", content: "Mark and track subject-wise student attendance with duplicate prevention." },
      { property: "og:title", content: "Attendance Management — UniSphere AI" },
      { property: "og:description", content: "Mark and track subject-wise student attendance with duplicate prevention." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AttendancePage,
});

function AttendancePage() {
  const { user, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canMark = hasAnyRole(["admin", "faculty", "hod"]);

  const [studentId, setStudentId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<"present" | "absent" | "late">("present");
  const [remarks, setRemarks] = useState("");
  const [filterSubject, setFilterSubject] = useState("all");

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-min"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["students-min"],
    enabled: canMark,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_profiles")
        .select("id, enrollment_number, profiles(full_name)")
        .order("enrollment_number");
      return data ?? [];
    },
  });

  const { data: records = [] } = useQuery({
    queryKey: ["attendance-records"],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance_records")
        .select("*, subjects(code, name), student_profiles(enrollment_number, profiles(full_name))")
        .order("attendance_date", { ascending: false })
        .limit(200);
      return data ?? [];
    },
  });

  const filtered = records.filter((r) => filterSubject === "all" || r.subject_id === filterSubject);
  const summary = calculateAttendancePercentage(filtered);

  async function handleMark(e: FormEvent) {
    e.preventDefault();
    if (!studentId || !subjectId || !attendanceDate) {
      toast.error("Select a student, subject, and date.");
      return;
    }
    const { error } = await supabase.from("attendance_records").insert({
      student_id: studentId,
      subject_id: subjectId,
      attendance_date: attendanceDate,
      status,
      remarks: remarks.trim(),
      marked_by: user?.id ?? null,
    });
    if (error) {
      if (error.code === "23505") {
        toast.error("Attendance already marked for this student, subject, and date.");
      } else {
        toast.error(error.message);
      }
      return;
    }
    toast.success("Attendance recorded.");
    setRemarks("");
    await queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
  }

  return (
    <AppShell title="Attendance Management" subtitle="Subject-wise attendance tracking with duplicate-entry protection">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Attendance %</p>
            <p className="mt-1 font-display text-2xl font-bold">{summary.percentage}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Present</p>
            <p className="mt-1 font-display text-2xl font-bold text-risk-low">{summary.present}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Late</p>
            <p className="mt-1 font-display text-2xl font-bold text-risk-medium">{summary.late}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Absent</p>
            <p className="mt-1 font-display text-2xl font-bold text-risk-high">{summary.absent}</p>
          </CardContent>
        </Card>
      </div>

      {canMark && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck className="size-4 text-primary" />
              Mark Student Attendance
            </CardTitle>
            <CardDescription>Duplicate entries for the same student, subject, and date are blocked at the database level.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleMark} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="space-y-1">
                <Label className="text-xs">Student</Label>
                <Select value={studentId} onValueChange={setStudentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.enrollment_number} — {s.profiles?.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Subject</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((sub) => (
                      <SelectItem key={sub.id} value={sub.id}>
                        {sub.code} — {sub.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as "present" | "absent" | "late")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="present">Present</SelectItem>
                    <SelectItem value="late">Late</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Remarks</Label>
                <Input placeholder="Optional note" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full">
                  <CheckCircle2 className="mr-1.5 size-4" />
                  Save
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Attendance Register ({filtered.length})</CardTitle>
          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Filter by subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map((sub) => (
                <SelectItem key={sub.id} value={sub.id}>
                  {sub.code} — {sub.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      No attendance records logged yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs">{r.attendance_date}</TableCell>
                      <TableCell>
                        <p className="font-medium">{r.student_profiles?.profiles?.full_name || "Student"}</p>
                        <p className="text-xs text-muted-foreground">{r.student_profiles?.enrollment_number}</p>
                      </TableCell>
                      <TableCell>
                        {r.subjects?.code} — {r.subjects?.name}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            r.status === "present"
                              ? "bg-risk-low-bg text-risk-low"
                              : r.status === "late"
                                ? "bg-risk-medium-bg text-risk-medium"
                                : "bg-risk-high-bg text-risk-high"
                          }
                        >
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{r.remarks || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}