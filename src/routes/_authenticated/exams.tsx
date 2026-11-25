import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { analyzeAcademicTrend, calculateGrade } from "@/lib/ml-risk";

export const Route = createFileRoute("/_authenticated/exams")({
  head: () => ({
    meta: [
      { title: "Examinations & Results — UniSphere AI" },
      { name: "description", content: "Create examinations, record internal/external marks, and view student results." },
      { property: "og:title", content: "Examinations & Results — UniSphere AI" },
      { property: "og:description", content: "Create examinations, record internal/external marks, and view student results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExamsPage,
});

function ExamsPage() {
  const { user, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasAnyRole(["admin", "faculty", "hod"]);

  const [examOpen, setExamOpen] = useState(false);
  const [examName, setExamName] = useState("");
  const [examSem, setExamSem] = useState("3");
  const [examDate, setExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [examTerm, setExamTerm] = useState("2026-27 Odd");

  const [examId, setExamId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [internalMarks, setInternalMarks] = useState("30");
  const [externalMarks, setExternalMarks] = useState("45");

  const { data: exams = [] } = useQuery({
    queryKey: ["examinations-list"],
    queryFn: async () => {
      const { data } = await supabase.from("examinations").select("*").order("exam_date", { ascending: false });
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-min"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["students-min"],
    enabled: canManage,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_profiles")
        .select("id, enrollment_number, profiles(full_name)")
        .order("enrollment_number");
      return data ?? [];
    },
  });

  const { data: results = [] } = useQuery({
    queryKey: ["exam-results"],
    queryFn: async () => {
      const { data } = await supabase
        .from("exam_results")
        .select("*, examinations(name, semester, academic_term), subjects(code, name), student_profiles(enrollment_number, profiles(full_name))")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault();
    if (!examName.trim()) return;
    const { error } = await supabase.from("examinations").insert({
      name: examName.trim(),
      semester: Number(examSem),
      exam_date: examDate,
      academic_term: examTerm.trim(),
      created_by: user?.id ?? null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Examination created.");
    setExamOpen(false);
    setExamName("");
    await queryClient.invalidateQueries({ queryKey: ["examinations-list"] });
  }

  async function handleSaveResult(e: FormEvent) {
    e.preventDefault();
    const internal = Number(internalMarks);
    const external = Number(externalMarks);
    if (!examId || !studentId || !subjectId) {
      toast.error("Select exam, student, and subject.");
      return;
    }
    if (internal < 0 || internal > 40 || external < 0 || external > 60) {
      toast.error("Internal marks must be 0-40 and external marks must be 0-60.");
      return;
    }
    const { grade } = calculateGrade(internal + external);
    const { error } = await supabase.from("exam_results").upsert(
      {
        examination_id: examId,
        student_id: studentId,
        subject_id: subjectId,
        internal_marks: internal,
        external_marks: external,
        grade,
        recorded_by: user?.id ?? null,
      },
      { onConflict: "examination_id,student_id,subject_id" },
    );
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Result recorded (Grade ${grade}).`);
    await queryClient.invalidateQueries({ queryKey: ["exam-results"] });
  }

  return (
    <AppShell title="Examinations & Results" subtitle="Internal/external mark sheets and automatic grade calculation">
      {results.length > 0 && (() => {
        const bySem = new Map<number, number[]>();
        for (const r of results) {
          const sem = r.examinations?.semester ?? 1;
          const list = bySem.get(sem) ?? [];
          list.push(Number(r.total_marks ?? 0));
          bySem.set(sem, list);
        }
        const semAverages = [...bySem.entries()].map(([semester, scores]) => ({
          semester,
          average: scores.reduce((a, b) => a + b, 0) / scores.length,
        }));
        const summary = analyzeAcademicTrend(semAverages);
        return (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Overall Result Average</p>
                <p className="mt-1 font-display text-2xl font-bold">{summary.overallAverage}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Performance Trend</p>
                <p className="mt-1 font-display text-2xl font-bold capitalize">{summary.trend}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Semesters Evaluated</p>
                <p className="mt-1 font-display text-2xl font-bold">{semAverages.length}</p>
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {canManage && (
        <div className="flex justify-end">
          <Dialog open={examOpen} onOpenChange={setExamOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 size-4" />
                Create Examination
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New Examination</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateExam} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Examination Name</Label>
                  <Input placeholder="Mid-Semester Examination" value={examName} onChange={(e) => setExamName(e.target.value)} required />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Semester</Label>
                    <Input type="number" min={1} max={12} value={examSem} onChange={(e) => setExamSem(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date</Label>
                    <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Term</Label>
                    <Input value={examTerm} onChange={(e) => setExamTerm(e.target.value)} required />
                  </div>
                </div>
                <Button type="submit" className="w-full">
                  Create Exam
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Enter Subject Marks</CardTitle>
            <CardDescription>Internal (max 40) + External (max 60) = Total (100) with automatic grade calculation.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveResult} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <Select value={examId} onValueChange={setExamId}>
                <SelectTrigger>
                  <SelectValue placeholder="Examination" />
                </SelectTrigger>
                <SelectContent>
                  {exams.map((ex) => (
                    <SelectItem key={ex.id} value={ex.id}>
                      {ex.name} (Sem {ex.semester})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.enrollment_number} — {s.profiles?.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((sub) => (
                    <SelectItem key={sub.id} value={sub.id}>
                      {sub.code} — {sub.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input type="number" min={0} max={40} placeholder="Internal /40" value={internalMarks} onChange={(e) => setInternalMarks(e.target.value)} required />
              <Input type="number" min={0} max={60} placeholder="External /60" value={externalMarks} onChange={(e) => setExternalMarks(e.target.value)} required />
              <Button type="submit">Save Result</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Academic Results ({results.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Internal</TableHead>
                  <TableHead>External</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Grade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                      No exam results recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  results.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <p className="font-medium">{r.examinations?.name}</p>
                        <p className="text-xs text-muted-foreground">Sem {r.examinations?.semester}</p>
                      </TableCell>
                      <TableCell>
                        {r.student_profiles?.profiles?.full_name} ({r.student_profiles?.enrollment_number})
                      </TableCell>
                      <TableCell>
                        {r.subjects?.code} — {r.subjects?.name}
                      </TableCell>
                      <TableCell>{r.internal_marks}/40</TableCell>
                      <TableCell>{r.external_marks}/60</TableCell>
                      <TableCell className="font-semibold">{r.total_marks}/100</TableCell>
                      <TableCell>
                        <Badge className={r.grade === "F" ? "bg-risk-high-bg text-risk-high" : "bg-risk-low-bg text-risk-low"}>
                          {r.grade}
                        </Badge>
                      </TableCell>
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