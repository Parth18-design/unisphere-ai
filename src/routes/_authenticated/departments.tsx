import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/departments")({
  head: () => ({
    meta: [
      { title: "Departments — UniSphere AI" },
      { name: "description", content: "Manage university departments, codes, and academic statistics." },
      { property: "og:title", content: "Departments — UniSphere AI" },
      { property: "og:description", content: "Manage university departments, codes, and academic statistics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DepartmentsPage,
});

function DepartmentsPage() {
  const { hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasAnyRole(["admin", "dean"]);

  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const { data } = useQuery({
    queryKey: ["departments-stats"],
    queryFn: async () => {
      const [deptsRes, studentsRes, facultyRes, subjectsRes] = await Promise.all([
        supabase.from("departments").select("*").order("code"),
        supabase.from("student_profiles").select("department_id"),
        supabase.from("faculty_profiles").select("id, profile_id, department_id, employee_id, profiles(full_name)"),
        supabase.from("subjects").select("department_id"),
      ]);
      return {
        departments: deptsRes.data ?? [],
        students: studentsRes.data ?? [],
        faculty: facultyRes.data ?? [],
        subjects: subjectsRes.data ?? [],
      };
    },
  });

  async function handleAssignHod(deptId: string, profileId: string) {
    const { error } = await supabase
      .from("departments")
      .update({ hod_profile_id: profileId === "unassigned" ? null : profileId })
      .eq("id", deptId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Department HOD updated.");
    await queryClient.invalidateQueries({ queryKey: ["departments-stats"] });
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      toast.error("Department code and name are required.");
      return;
    }
    const { error } = await supabase.from("departments").insert({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim(),
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Department created.");
    setOpen(false);
    setCode("");
    setName("");
    setDescription("");
    await queryClient.invalidateQueries({ queryKey: ["departments-stats"] });
  }

  return (
    <AppShell title="Departments" subtitle="Academic departments, codes, and enrollment statistics">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {data?.departments.length ?? 0} active academic departments
        </p>
        {canManage && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 size-4" />
                Add Department
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Department</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Department Code</Label>
                  <Input placeholder="IT" value={code} onChange={(e) => setCode(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Department Name</Label>
                  <Input placeholder="Information Technology" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
                </div>
                <Button type="submit" className="w-full">
                  Create Department
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data?.departments ?? []).map((dept) => {
          const studentCount = (data?.students ?? []).filter((s) => s.department_id === dept.id).length;
          const facultyCount = (data?.faculty ?? []).filter((f) => f.department_id === dept.id).length;
          const subjectCount = (data?.subjects ?? []).filter((s) => s.department_id === dept.id).length;
          const currentHod = (data?.faculty ?? []).find((f) => f.profile_id === dept.hod_profile_id);

          return (
            <Card key={dept.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge>{dept.code}</Badge>
                  <Building2 className="size-4 text-muted-foreground" />
                </div>
                <CardTitle className="pt-2 text-base">{dept.name}</CardTitle>
                <CardDescription>{dept.description || "Academic department"}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-3 text-center">
                  <div>
                    <p className="font-display text-lg font-bold">{studentCount}</p>
                    <p className="text-[11px] text-muted-foreground">Students</p>
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold">{facultyCount}</p>
                    <p className="text-[11px] text-muted-foreground">Faculty</p>
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold">{subjectCount}</p>
                    <p className="text-[11px] text-muted-foreground">Subjects</p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Head of Department (HOD)</p>
                  {canManage ? (
                    <Select
                      value={dept.hod_profile_id ?? "unassigned"}
                      onValueChange={(val) => void handleAssignHod(dept.id, val)}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Assign HOD" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {(data?.faculty ?? []).map((f) => (
                          <SelectItem key={f.profile_id} value={f.profile_id}>
                            {f.profiles?.full_name || f.employee_id}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm font-medium">{currentHod?.profiles?.full_name ?? "Not assigned"}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}