import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/students")({
  head: () => ({
    meta: [
      { title: "Student Management — UniSphere AI" },
      { name: "description", content: "Search, filter, and manage student academic profiles." },
      { property: "og:title", content: "Student Management — UniSphere AI" },
      { property: "og:description", content: "Search, filter, and manage student academic profiles." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudentsPage,
});

function StudentsPage() {
  const { hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = hasAnyRole(["admin", "hod"]);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [editing, setEditing] = useState<{
    id: string;
    enrollment_number: string;
    course: string;
    branch: string;
    semester: number;
    previous_gpa: number;
    guardian_contact: string;
  } | null>(null);

  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["students-list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_profiles")
        .select("*, profiles(full_name, email, phone), departments(code, name)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const filtered = students.filter((s) => {
    const matchesDept = deptFilter === "all" || s.department_id === deptFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      s.enrollment_number.toLowerCase().includes(q) ||
      (s.profiles?.full_name ?? "").toLowerCase().includes(q) ||
      (s.profiles?.email ?? "").toLowerCase().includes(q) ||
      s.branch.toLowerCase().includes(q);
    return matchesDept && matchesQ;
  });

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (editing.semester < 1 || editing.semester > 12 || editing.previous_gpa < 0 || editing.previous_gpa > 10) {
      toast.error("Semester must be 1-12 and GPA must be 0-10.");
      return;
    }
    const { error } = await supabase
      .from("student_profiles")
      .update({
        enrollment_number: editing.enrollment_number.trim(),
        course: editing.course.trim(),
        branch: editing.branch.trim(),
        semester: editing.semester,
        previous_gpa: editing.previous_gpa,
        guardian_contact: editing.guardian_contact.trim(),
      })
      .eq("id", editing.id);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Student profile updated.");
    setEditing(null);
    await queryClient.invalidateQueries({ queryKey: ["students-list"] });
  }

  return (
    <AppShell title="Student Management" subtitle="Directory, enrollment details, and academic records">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Registered Students ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search name, enrollment, branch..."
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Enrollment</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Course / Sem</TableHead>
                  <TableHead>Prior GPA</TableHead>
                  <TableHead>Contact</TableHead>
                  {canEdit && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                      Loading students...
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                      No students match the current filter. Students can self-register on the registration page.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs font-medium">{s.enrollment_number}</TableCell>
                      <TableCell>
                        <p className="font-medium">{s.profiles?.full_name || "Unnamed"}</p>
                        <p className="text-xs text-muted-foreground">{s.profiles?.email}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{s.departments?.code ?? "Unassigned"}</Badge>
                      </TableCell>
                      <TableCell>
                        {s.course} · Sem {s.semester}
                      </TableCell>
                      <TableCell>{Number(s.previous_gpa).toFixed(2)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.profiles?.phone || "—"}</TableCell>
                      {canEdit && (
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setEditing({
                                id: s.id,
                                enrollment_number: s.enrollment_number,
                                course: s.course,
                                branch: s.branch,
                                semester: s.semester,
                                previous_gpa: Number(s.previous_gpa),
                                guardian_contact: s.guardian_contact,
                              })
                            }
                          >
                            <Pencil className="size-3.5" />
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

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Student Record</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Enrollment Number</Label>
                  <Input
                    value={editing.enrollment_number}
                    onChange={(e) => setEditing({ ...editing, enrollment_number: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Course</Label>
                  <Input value={editing.course} onChange={(e) => setEditing({ ...editing, course: e.target.value })} required />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Semester (1-12)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={editing.semester}
                    onChange={(e) => setEditing({ ...editing, semester: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Prior GPA (0-10)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    value={editing.previous_gpa}
                    onChange={(e) => setEditing({ ...editing, previous_gpa: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Guardian Contact</Label>
                <Input
                  value={editing.guardian_contact}
                  onChange={(e) => setEditing({ ...editing, guardian_contact: e.target.value })}
                />
              </div>
              <Button type="submit" className="w-full">
                Save Changes
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}