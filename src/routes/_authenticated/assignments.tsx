import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Send } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/assignments")({
  head: () => ({
    meta: [
      { title: "Assignments — UniSphere AI" },
      { name: "description", content: "Create, submit, and grade university coursework assignments." },
      { property: "og:title", content: "Assignments — UniSphere AI" },
      { property: "og:description", content: "Create, submit, and grade university coursework assignments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssignmentsPage,
});

function AssignmentsPage() {
  const { user, studentProfile, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canCreate = hasAnyRole(["admin", "faculty", "hod"]);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [maxMarks, setMaxMarks] = useState("100");

  const [submitTarget, setSubmitTarget] = useState<{ id: string; title: string } | null>(null);
  const [submissionText, setSubmissionText] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");

  const [gradeTarget, setGradeTarget] = useState<{ id: string; marks: string; feedback: string } | null>(null);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-min"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments-list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("assignments")
        .select("*, subjects(code, name)")
        .order("due_date", { ascending: true });
      return data ?? [];
    },
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["assignment-submissions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("assignment_submissions")
        .select("*, assignments(title, max_marks), student_profiles(enrollment_number, profiles(full_name))")
        .order("submitted_at", { ascending: false });
      return data ?? [];
    },
  });

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !subjectId || !dueDate) {
      toast.error("Title, subject, and deadline are required.");
      return;
    }
    const { error } = await supabase.from("assignments").insert({
      title: title.trim(),
      description: description.trim(),
      subject_id: subjectId,
      due_date: new Date(dueDate).toISOString(),
      max_marks: Number(maxMarks) || 100,
      created_by: user?.id ?? null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Assignment published.");
    setCreateOpen(false);
    setTitle("");
    setDescription("");
    await queryClient.invalidateQueries({ queryKey: ["assignments-list"] });
  }

  async function handleSubmitWork(e: FormEvent) {
    e.preventDefault();
    if (!submitTarget || !studentProfile) return;
    if (!submissionText.trim() && !submissionUrl.trim()) {
      toast.error("Provide submission notes or a link to your work.");
      return;
    }
    const { error } = await supabase.from("assignment_submissions").upsert(
      {
        assignment_id: submitTarget.id,
        student_id: studentProfile.id,
        submission_text: submissionText.trim(),
        submission_url: submissionUrl.trim(),
        status: "submitted",
      },
      { onConflict: "assignment_id,student_id" },
    );
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Assignment submitted.");
    setSubmitTarget(null);
    setSubmissionText("");
    setSubmissionUrl("");
    await queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
  }

  async function handleGrade(e: FormEvent) {
    e.preventDefault();
    if (!gradeTarget) return;
    const marksNum = Number(gradeTarget.marks);
    if (!Number.isFinite(marksNum) || marksNum < 0) {
      toast.error("Enter a valid non-negative mark.");
      return;
    }
    const { error } = await supabase
      .from("assignment_submissions")
      .update({
        marks_obtained: marksNum,
        feedback: gradeTarget.feedback.trim(),
        status: "graded",
        graded_by: user?.id ?? null,
      })
      .eq("id", gradeTarget.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Submission graded.");
    setGradeTarget(null);
    await queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
  }

  return (
    <AppShell title="Assignment Management" subtitle="Coursework deadlines, student submissions, and faculty grading">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Active Assignments ({assignments.length})</CardTitle>
            <CardDescription>Coursework published across university subjects</CardDescription>
          </div>
          {canCreate && (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-1.5 size-4" />
                  Create Assignment
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Publish Assignment</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Subject</Label>
                    <Select value={subjectId} onValueChange={setSubjectId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {subjects.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Title</Label>
                    <Input placeholder="Normalization & ER Diagram Lab" value={title} onChange={(e) => setTitle(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Deadline</Label>
                      <Input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Marks</Label>
                      <Input type="number" min={1} max={1000} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} required />
                    </div>
                  </div>
                  <Button type="submit" className="w-full">
                    Publish Assignment
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {assignments.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No assignments created yet.</p>
            ) : (
              assignments.map((a) => {
                const mySub = studentProfile
                  ? submissions.find((s) => s.assignment_id === a.id && s.student_id === studentProfile.id)
                  : null;
                return (
                  <div key={a.id} className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{a.subjects?.code}</Badge>
                        <p className="font-semibold text-foreground">{a.title}</p>
                      </div>
                      {a.description && <p className="text-sm text-muted-foreground">{a.description}</p>}
                      <p className="text-xs text-muted-foreground">
                        Due: {new Date(a.due_date).toLocaleString()} · Max Marks: {a.max_marks}
                      </p>
                    </div>
                    {studentProfile && (
                      <div className="flex items-center gap-2">
                        {mySub ? (
                          <Badge className={mySub.status === "graded" ? "bg-risk-low-bg text-risk-low" : ""}>
                            {mySub.status === "graded" ? `Graded: ${mySub.marks_obtained}/${a.max_marks}` : "Submitted"}
                          </Badge>
                        ) : (
                          <Button size="sm" onClick={() => setSubmitTarget({ id: a.id, title: a.title })}>
                            <Send className="mr-1.5 size-3.5" />
                            Submit
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submissions ({submissions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assignment</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Submission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Marks / Feedback</TableHead>
                  {canCreate && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                      No submissions yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  submissions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell className="font-medium">{sub.assignments?.title}</TableCell>
                      <TableCell>
                        {sub.student_profiles?.profiles?.full_name} ({sub.student_profiles?.enrollment_number})
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                        {sub.submission_text || sub.submission_url}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {sub.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {sub.marks_obtained != null ? `${sub.marks_obtained} / ${sub.assignments?.max_marks ?? 100}` : "Pending"}
                        {sub.feedback && <p className="text-muted-foreground">{sub.feedback}</p>}
                      </TableCell>
                      {canCreate && (
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setGradeTarget({
                                id: sub.id,
                                marks: String(sub.marks_obtained ?? ""),
                                feedback: sub.feedback ?? "",
                              })
                            }
                          >
                            Grade
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!submitTarget} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit: {submitTarget?.title}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitWork} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Submission Summary / Answer</Label>
              <Textarea value={submissionText} onChange={(e) => setSubmissionText(e.target.value)} rows={4} />
            </div>
            <div className="space-y-1.5">
              <Label>Repository / Document URL (optional)</Label>
              <Input type="url" placeholder="https://github.com/..." value={submissionUrl} onChange={(e) => setSubmissionUrl(e.target.value)} />
            </div>
            <Button type="submit" className="w-full">
              Submit Assignment
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!gradeTarget} onOpenChange={(open) => !open && setGradeTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review & Grade Submission</DialogTitle>
          </DialogHeader>
          {gradeTarget && (
            <form onSubmit={handleGrade} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Marks Obtained</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  value={gradeTarget.marks}
                  onChange={(e) => setGradeTarget({ ...gradeTarget, marks: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Faculty Feedback</Label>
                <Textarea
                  value={gradeTarget.feedback}
                  onChange={(e) => setGradeTarget({ ...gradeTarget, feedback: e.target.value })}
                  rows={3}
                />
              </div>
              <Button type="submit" className="w-full">
                Save Grade
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}