import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus } from "lucide-react";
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
import { calculateNetSalary } from "@/lib/ml-risk";

export const Route = createFileRoute("/_authenticated/hr-payroll")({
  head: () => ({
    meta: [
      { title: "HR & Payroll — UniSphere AI" },
      { name: "description", content: "Confidential employee salary records and monthly payroll processing." },
      { property: "og:title", content: "HR & Payroll — UniSphere AI" },
      { property: "og:description", content: "Confidential employee salary records and monthly payroll processing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HrPayrollPage,
});

function HrPayrollPage() {
  const { hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const allowed = hasAnyRole(["hr", "admin"]);

  const [open, setOpen] = useState(false);
  const [employeeProfileId, setEmployeeProfileId] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [designation, setDesignation] = useState("Assistant Professor");
  const [payMonth, setPayMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [basicSalary, setBasicSalary] = useState("65000");
  const [allowances, setAllowances] = useState("12000");
  const [deductions, setDeductions] = useState("5500");

  const { data: employees = [] } = useQuery({
    queryKey: ["hr-employees"],
    enabled: allowed,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, full_name, email, department_id").order("full_name");
      return data ?? [];
    },
  });

  const { data: payrolls = [] } = useQuery({
    queryKey: ["hr-payroll-list"],
    enabled: allowed,
    queryFn: async () => {
      const { data } = await supabase
        .from("hr_payroll")
        .select("*, profiles(full_name, email), departments(code)")
        .order("pay_month", { ascending: false });
      return data ?? [];
    },
  });

  if (!allowed) {
    return (
      <AppShell title="HR & Payroll" subtitle="Restricted module">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Lock className="size-8 text-muted-foreground" />
            <p className="font-semibold">HR & Administrator Access Required</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Confidential employee salary and payroll records are protected by server-side Row Level Security and restricted to HR and Admin roles.
            </p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  async function handleCreatePayroll(e: FormEvent) {
    e.preventDefault();
    const basic = Number(basicSalary);
    const allow = Number(allowances);
    const deduct = Number(deductions);
    if (!employeeProfileId || !employeeCode.trim() || basic < 0 || allow < 0 || deduct < 0) {
      toast.error("Provide valid employee details and non-negative salary figures.");
      return;
    }
    const emp = employees.find((x) => x.id === employeeProfileId);
    const { error } = await supabase.from("hr_payroll").insert({
      employee_profile_id: employeeProfileId,
      employee_code: employeeCode.trim().toUpperCase(),
      designation: designation.trim(),
      department_id: emp?.department_id ?? null,
      pay_month: payMonth,
      basic_salary: basic,
      allowances: allow,
      deductions: deduct,
      status: "processed",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Payroll entry created.");
    setOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["hr-payroll-list"] });
  }

  async function handleMarkPaid(id: string) {
    const { error } = await supabase.from("hr_payroll").update({ status: "paid" }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Payroll marked as paid.");
    await queryClient.invalidateQueries({ queryKey: ["hr-payroll-list"] });
  }

  const previewNet = calculateNetSalary(Number(basicSalary) || 0, Number(allowances) || 0, Number(deductions) || 0);

  return (
    <AppShell title="HR & Payroll" subtitle="Confidential employee records and monthly salary calculations">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Monthly Payroll Register ({payrolls.length})</CardTitle>
            <CardDescription>Protected by HR/Admin database access policies.</CardDescription>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 size-4" />
                Add Payroll Entry
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Monthly Payroll Record</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreatePayroll} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Employee</Label>
                  <Select value={employeeProfileId} onValueChange={setEmployeeProfileId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.full_name} ({emp.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Employee Code</Label>
                    <Input placeholder="EMP-101" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Designation</Label>
                    <Input value={designation} onChange={(e) => setDesignation(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Pay Month</Label>
                    <Input type="month" value={payMonth} onChange={(e) => setPayMonth(e.target.value)} required />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Basic (₹)</Label>
                    <Input type="number" min={0} value={basicSalary} onChange={(e) => setBasicSalary(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Allowances (₹)</Label>
                    <Input type="number" min={0} value={allowances} onChange={(e) => setAllowances(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Deductions (₹)</Label>
                    <Input type="number" min={0} value={deductions} onChange={(e) => setDeductions(e.target.value)} required />
                  </div>
                </div>
                <p className="rounded-md bg-muted px-3 py-2 text-sm font-medium">
                  Calculated Net Salary: ₹{previewNet.toLocaleString("en-IN")}
                </p>
                <Button type="submit" className="w-full">
                  Save Payroll Record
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
                  <TableHead>Month</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Basic</TableHead>
                  <TableHead>Allowances</TableHead>
                  <TableHead>Deductions</TableHead>
                  <TableHead>Net Salary</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payrolls.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
                      No payroll entries created yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  payrolls.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.pay_month}</TableCell>
                      <TableCell>
                        <p className="font-medium">{p.profiles?.full_name}</p>
                        <p className="text-xs text-muted-foreground">{p.employee_code}</p>
                      </TableCell>
                      <TableCell>{p.designation}</TableCell>
                      <TableCell>₹{Number(p.basic_salary).toLocaleString("en-IN")}</TableCell>
                      <TableCell>₹{Number(p.allowances).toLocaleString("en-IN")}</TableCell>
                      <TableCell>₹{Number(p.deductions).toLocaleString("en-IN")}</TableCell>
                      <TableCell className="font-semibold">₹{Number(p.net_salary ?? 0).toLocaleString("en-IN")}</TableCell>
                      <TableCell>
                        <Badge className={p.status === "paid" ? "bg-risk-low-bg text-risk-low" : ""}>{p.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {p.status !== "paid" && (
                          <Button size="sm" variant="outline" onClick={() => void handleMarkPaid(p.id)}>
                            Mark Paid
                          </Button>
                        )}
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