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

export const Route = createFileRoute("/_authenticated/faculty")({
  head: () => ({
    meta: [
      { title: "Faculty & Subjects — UniSphere AI" },
      { name: "description", content: "Faculty directory and subject allocation across departments." },
      { property: "og:title", content: "Faculty & Subjects — UniSphere AI" },
      { property: "og:description", content: "Faculty directory and subject allocation across departments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FacultyPage,
});

function FacultyPage() {
  const { hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canManageSubjects = hasAnyRole(["admin", "hod", "dean"]);

  const [subjectOpen, setSubjectOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [semester, setSemester] = useState("3");
  const [credits, setCredits] = useState("4");
  const [facultyId, setFacultyId] = useState("unassigned");

  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  const { data: faculty = [] } = useQuery({
    queryKey: ["faculty-directory"],
    queryFn: async () => {
      const { data } = await supabase
        .from("faculty_profiles")
        .select("*, profiles(full_name, email, phone), departments(code, name)")
        .order("employee_id");
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("*, departments(code), faculty_profiles(employee_id, profiles(full_name))")
        .order("code");
      return data ?? [];
    },
  });

  async function handleCreateSubject(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !departmentId) {
      toast.error("Subject code, name, and department are required.");
      return;
    }
    const { error } = await supabase.from("subjects").insert({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      department_id: departmentId,
      semester: Number(semester),
      credits: Number(credits),
      faculty_id: facultyId === "unassigned" ? null : facultyId,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Subject added.");
    setSubjectOpen(false);
    setCode("");
    setName("");
    await queryClient.invalidateQueries({ queryKey: ["subjects-list"] });
  }

  async function handleAssignFaculty(subjectId: string, newFacultyId: string) {
    const { error } = await supabase
      .from("subjects")
      .update({ faculty_id: newFacultyId === "unassigned" ? null : newFacultyId })
      .eq("id", subjectId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Subject faculty updated.");
    await queryClient.invalidateQueries({ queryKey: ["subjects-list"] });
  }

  return (
    <AppShell title="Faculty & Subject Allocation" subtitle="Academic directory and course teaching assignments">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Faculty Directory ({faculty.length})</CardTitle>
          <CardDescription>Administrators can provision new Faculty or HOD accounts from User Access.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Specialization</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {faculty.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      No faculty profiles created yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  faculty.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-mono text-xs">{f.employee_id}</TableCell>
                      <TableCell>
                        <p className="font-medium">{f.profiles?.full_name || "Faculty"}</p>
                        <p className="text-xs text-muted-foreground">{f.profiles?.email}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{f.departments?.code ?? "—"}</Badge>
                      </TableCell>
                      <TableCell>{f.designation}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{f.specialization || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Subjects & Faculty Allocation ({subjects.length})</CardTitle>
            <CardDescription>Assign faculty members to department courses</CardDescription>
          </div>
          {canManageSubjects && (
            <Dialog open={subjectOpen} onOpenChange={setSubjectOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-1.5 size-4" />
                  Add Subject
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Subject</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateSubject} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Subject Code</Label>
                      <Input placeholder="CS405" value={code} onChange={(e) => setCode(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Department</Label>
                      <Select value={departmentId} onValueChange={setDepartmentId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                              {d.code} — {d.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Subject Name</Label>
                    <Input placeholder="Operating Systems" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Semester</Label>
                      <Input type="number" min={1} max={12} value={semester} onChange={(e) => setSemester(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Credits</Label>
                      <Input type="number" min={1} max={10} value={credits} onChange={(e) => setCredits(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Assign Faculty (optional)</Label>
                    <Select value={facultyId} onValueChange={setFacultyId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {faculty.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.profiles?.full_name} ({f.employee_id})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" className="w-full">
                    Create Subject
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Subject Name</TableHead>
                  <TableHead>Dept</TableHead>
                  <TableHead>Sem / Credits</TableHead>
                  <TableHead>Assigned Faculty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell className="font-mono text-xs font-medium">{sub.code}</TableCell>
                    <TableCell className="font-medium">{sub.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{sub.departments?.code}</Badge>
                    </TableCell>
                    <TableCell>
                      Sem {sub.semester} · {sub.credits} cr
                    </TableCell>
                    <TableCell>
                      {canManageSubjects ? (
                        <Select
                          value={sub.faculty_id ?? "unassigned"}
                          onValueChange={(val) => void handleAssignFaculty(sub.id, val)}
                        >
                          <SelectTrigger className="h-8 w-52 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassigned">Unassigned</SelectItem>
                            {faculty.map((f) => (
                              <SelectItem key={f.id} value={f.id}>
                                {f.profiles?.full_name} ({f.employee_id})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          {sub.faculty_profiles?.profiles?.full_name ?? "Unassigned"}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}