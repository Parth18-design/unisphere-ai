import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Lock, UserPlus } from "lucide-react";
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
import { ROLE_LABELS, useAuth, type AppRole } from "@/lib/auth";
import { createStaffAccount, updateUserRole } from "@/server/admin.functions";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({
    meta: [
      { title: "User Access Management — UniSphere AI" },
      { name: "description", content: "Admin-controlled staff account provisioning and server-side role management." },
      { property: "og:title", content: "User Access Management — UniSphere AI" },
      { property: "og:description", content: "Admin-controlled staff account provisioning and server-side role management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UsersPage,
});

const ALL_ROLES: AppRole[] = ["admin", "student", "faculty", "hod", "dean", "hr", "accounts"];

function UsersPage() {
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = hasRole("admin");

  const runCreateStaff = useServerFn(createStaffAccount);
  const runUpdateRole = useServerFn(updateUserRole);

  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>("faculty");
  const [departmentId, setDepartmentId] = useState("");
  const [designation, setDesignation] = useState("Assistant Professor");
  const [submitting, setSubmitting] = useState(false);

  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  const { data: users = [] } = useQuery({
    queryKey: ["admin-users-list"],
    enabled: isAdmin,
    queryFn: async () => {
      const [profilesRes, rolesRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email, phone, departments(code)").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      const roleMap = new Map<string, AppRole>();
      for (const r of rolesRes.data ?? []) {
        roleMap.set(r.user_id, r.role);
      }
      return (profilesRes.data ?? []).map((p) => ({
        ...p,
        role: roleMap.get(p.id) ?? ("student" as AppRole),
      }));
    },
  });

  if (!isAdmin) {
    return (
      <AppShell title="User Access Management" subtitle="Restricted to Administrators">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Lock className="size-8 text-muted-foreground" />
            <p className="font-semibold">Administrator Privileges Required</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Staff account creation and role changes are verified server-side and restricted to university administrators.
            </p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await runCreateStaff({
        data: {
          fullName,
          email,
          password,
          role,
          departmentId: departmentId || null,
          designation,
        },
      });
      toast.success(`${ROLE_LABELS[role]} account created for ${email}.`);
      setOpen(false);
      setFullName("");
      setEmail("");
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create account.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(targetUserId: string, newRole: AppRole) {
    try {
      await runUpdateRole({ data: { targetUserId, newRole } });
      toast.success("User role updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update role.");
    }
  }

  return (
    <AppShell title="User Access & Staff Provisioning" subtitle="Server-verified role assignment and staff account creation">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">University Accounts ({users.length})</CardTitle>
            <CardDescription>Provision Faculty, HOD, Dean, HR, Accounts, or Admin logins securely</CardDescription>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus className="mr-1.5 size-4" />
                Create Staff Account
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Provision Staff Account</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateStaff} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input placeholder="Dr. Meera Nair" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Email</Label>
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Temporary Password</Label>
                    <Input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Role</Label>
                    <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ALL_ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Department</Label>
                    <Select value={departmentId} onValueChange={setDepartmentId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Optional" />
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
                {(role === "faculty" || role === "hod") && (
                  <div className="space-y-1.5">
                    <Label>Designation</Label>
                    <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Create Account
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Assigned Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <p className="font-medium">{u.full_name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{u.departments?.code ?? "—"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Select value={u.role} onValueChange={(v) => void handleRoleChange(u.id, v as AppRole)}>
                        <SelectTrigger className="h-8 w-44 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ALL_ROLES.map((r) => (
                            <SelectItem key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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