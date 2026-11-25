import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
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
import { calculateFeeStatus } from "@/lib/ml-risk";

export const Route = createFileRoute("/_authenticated/fees")({
  head: () => ({
    meta: [
      { title: "Fees & Receipts — UniSphere AI" },
      { name: "description", content: "Student fee ledger, simulated payment history, and downloadable receipts." },
      { property: "og:title", content: "Fees & Receipts — UniSphere AI" },
      { property: "og:description", content: "Student fee ledger, simulated payment history, and downloadable receipts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FeesPage,
});

function FeesPage() {
  const { user, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasAnyRole(["admin", "accounts"]);

  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [term, setTerm] = useState("2026-27 Odd");
  const [description, setDescription] = useState("Semester Tuition & Lab Fee");
  const [totalAmount, setTotalAmount] = useState("65000");
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));

  const [payTarget, setPayTarget] = useState<{ id: string; total: number; paid: number; dueDate: string } | null>(null);
  const [payAmount, setPayAmount] = useState("");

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

  const { data: feeRecords = [] } = useQuery({
    queryKey: ["fee-records"],
    queryFn: async () => {
      const { data } = await supabase
        .from("fee_records")
        .select("*, student_profiles(enrollment_number, profiles(full_name))")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["fee-payments"],
    queryFn: async () => {
      const { data } = await supabase
        .from("fee_payments")
        .select("*, fee_records(academic_term, student_profiles(enrollment_number, profiles(full_name)))")
        .order("paid_at", { ascending: false })
        .limit(50);
      return data ?? [];
    },
  });

  async function handleCreateFee(e: FormEvent) {
    e.preventDefault();
    const total = Number(totalAmount);
    if (!studentId || !Number.isFinite(total) || total <= 0) {
      toast.error("Select a student and enter a valid positive fee amount.");
      return;
    }
    const { error } = await supabase.from("fee_records").insert({
      student_id: studentId,
      academic_term: term.trim(),
      description: description.trim(),
      total_amount: total,
      paid_amount: 0,
      due_date: dueDate,
      status: "pending",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Fee record created.");
    setLedgerOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["fee-records"] });
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a positive payment amount.");
      return;
    }
    const newPaid = Math.min(payTarget.total, payTarget.paid + amt);
    const { status } = calculateFeeStatus(payTarget.total, newPaid, payTarget.dueDate);
    const receipt = `UNI-RCP-${Date.now().toString().slice(-6)}`;

    const { error: payErr } = await supabase.from("fee_payments").insert({
      fee_record_id: payTarget.id,
      amount: amt,
      receipt_number: receipt,
      recorded_by: user?.id ?? null,
    });
    if (payErr) {
      toast.error(payErr.message);
      return;
    }

    await supabase.from("fee_records").update({ paid_amount: newPaid, status }).eq("id", payTarget.id);
    toast.success(`Simulated payment recorded (Receipt ${receipt}).`);
    setPayTarget(null);
    setPayAmount("");
    await queryClient.invalidateQueries({ queryKey: ["fee-records"] });
    await queryClient.invalidateQueries({ queryKey: ["fee-payments"] });
  }

  function downloadStatement(f: (typeof feeRecords)[number]) {
    const pending = Math.max(0, Number(f.total_amount) - Number(f.paid_amount));
    const lines = [
      "UNISPHERE AI — OFFICIAL FEE STATEMENT (ACADEMIC DEMONSTRATION)",
      "==============================================================",
      `Student: ${f.student_profiles?.profiles?.full_name ?? "Student"}`,
      `Enrollment: ${f.student_profiles?.enrollment_number ?? "—"}`,
      `Term: ${f.academic_term}`,
      `Description: ${f.description}`,
      `Total Fee: INR ${Number(f.total_amount).toFixed(2)}`,
      `Paid Amount: INR ${Number(f.paid_amount).toFixed(2)}`,
      `Pending Balance: INR ${pending.toFixed(2)}`,
      `Status: ${f.status.toUpperCase()}`,
      `Due Date: ${f.due_date}`,
      `Generated: ${new Date().toLocaleString()}`,
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-statement-${f.student_profiles?.enrollment_number ?? f.id.slice(0, 6)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell title="Fees & Receipts" subtitle="Student fee ledgers, simulated payment records, and downloadable statements">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Fee Ledger ({feeRecords.length})</CardTitle>
            <CardDescription>Simulated academic payment records — no live payment gateway connected.</CardDescription>
          </div>
          {canManage && (
            <Dialog open={ledgerOpen} onOpenChange={setLedgerOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-1.5 size-4" />
                  Add Fee Record
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Student Fee Record</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateFee} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Student</Label>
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
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Academic Term</Label>
                      <Input value={term} onChange={(e) => setTerm(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Total Amount (₹)</Label>
                      <Input type="number" min={1} value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Input value={description} onChange={(e) => setDescription(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Due Date</Label>
                    <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
                  </div>
                  <Button type="submit" className="w-full">
                    Create Fee Record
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
                  <TableHead>Student</TableHead>
                  <TableHead>Term & Description</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Pending</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                      No fee records yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  feeRecords.map((f) => {
                    const pending = Math.max(0, Number(f.total_amount) - Number(f.paid_amount));
                    return (
                      <TableRow key={f.id}>
                        <TableCell>
                          <p className="font-medium">{f.student_profiles?.profiles?.full_name}</p>
                          <p className="text-xs text-muted-foreground">{f.student_profiles?.enrollment_number}</p>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{f.academic_term}</p>
                          <p className="text-xs text-muted-foreground">{f.description}</p>
                        </TableCell>
                        <TableCell>₹{Number(f.total_amount).toLocaleString("en-IN")}</TableCell>
                        <TableCell>₹{Number(f.paid_amount).toLocaleString("en-IN")}</TableCell>
                        <TableCell className="font-semibold">₹{pending.toLocaleString("en-IN")}</TableCell>
                        <TableCell>
                          <Badge
                            className={
                              f.status === "paid"
                                ? "bg-risk-low-bg text-risk-low"
                                : f.status === "partial"
                                  ? "bg-risk-medium-bg text-risk-medium"
                                  : "bg-risk-high-bg text-risk-high"
                            }
                          >
                            {f.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="space-x-2 text-right">
                          {canManage && pending > 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setPayTarget({
                                  id: f.id,
                                  total: Number(f.total_amount),
                                  paid: Number(f.paid_amount),
                                  dueDate: f.due_date,
                                });
                                setPayAmount(String(pending));
                              }}
                            >
                              Record Payment
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => downloadStatement(f)}>
                            <Download className="size-4" />
                          </Button>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment History ({payments.length})</CardTitle>
          <CardDescription>Recorded simulated fee payment receipts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-6 text-center text-sm text-muted-foreground">
                      No payments recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs font-medium">{p.receipt_number}</TableCell>
                      <TableCell>
                        {p.fee_records?.student_profiles?.profiles?.full_name ?? "Student"} (
                        {p.fee_records?.student_profiles?.enrollment_number ?? "—"})
                      </TableCell>
                      <TableCell>{p.fee_records?.academic_term ?? "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.payment_method}</TableCell>
                      <TableCell className="font-semibold">₹{Number(p.amount).toLocaleString("en-IN")}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(p.paid_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!payTarget} onOpenChange={(open) => !open && setPayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Simulated Fee Payment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Payment Amount (₹)</Label>
              <Input type="number" min={1} step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full">
              Confirm Simulated Payment
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}