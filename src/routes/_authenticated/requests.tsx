import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/requests")({
  head: () => ({
    meta: [
      { title: "Complaints & Leave Requests — UniSphere AI" },
      { name: "description", content: "Submit and track student complaints, academic requests, and leave applications." },
      { property: "og:title", content: "Complaints & Leave Requests — UniSphere AI" },
      { property: "og:description", content: "Submit and track student complaints, academic requests, and leave applications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RequestsPage,
});

function RequestsPage() {
  const { user, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canRespond = hasAnyRole(["admin", "hod", "dean", "hr", "accounts"]);

  const [open, setOpen] = useState(false);
  const [requestType, setRequestType] = useState<"complaint" | "leave_request" | "academic_request">("complaint");
  const [category, setCategory] = useState("Academic");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  const [replyTarget, setReplyTarget] = useState<{ id: string; status: string; response: string } | null>(null);

  const { data: items = [] } = useQuery({
    queryKey: ["complaints-requests"],
    queryFn: async () => {
      const { data } = await supabase
        .from("complaints_requests")
        .select("*, profiles(full_name, email)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user || !subject.trim() || !description.trim()) {
      toast.error("Subject and description are required.");
      return;
    }
    const { error } = await supabase.from("complaints_requests").insert({
      requester_id: user.id,
      request_type: requestType,
      category,
      subject: subject.trim(),
      description: description.trim(),
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Request submitted.");
    setOpen(false);
    setSubject("");
    setDescription("");
    await queryClient.invalidateQueries({ queryKey: ["complaints-requests"] });
  }

  async function handleRespond(e: FormEvent) {
    e.preventDefault();
    if (!replyTarget || !user) return;
    const { error } = await supabase
      .from("complaints_requests")
      .update({
        status: replyTarget.status,
        response: replyTarget.response.trim(),
        responded_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", replyTarget.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Response updated.");
    setReplyTarget(null);
    await queryClient.invalidateQueries({ queryKey: ["complaints-requests"] });
  }

  return (
    <AppShell title="Complaints & Leave Requests" subtitle="Issue tracking, leave approvals, and administrative responses">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 size-4" />
              New Request
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Submit Complaint or Leave Request</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Request Type</Label>
                  <Select value={requestType} onValueChange={(v) => setRequestType(v as typeof requestType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="complaint">Complaint</SelectItem>
                      <SelectItem value="leave_request">Leave Request</SelectItem>
                      <SelectItem value="academic_request">Academic Request</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Academic">Academic</SelectItem>
                      <SelectItem value="Infrastructure">Infrastructure</SelectItem>
                      <SelectItem value="Medical Leave">Medical Leave</SelectItem>
                      <SelectItem value="Fees & Accounts">Fees & Accounts</SelectItem>
                      <SelectItem value="Hostel & Campus">Hostel & Campus</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Input placeholder="Brief summary" value={subject} onChange={(e) => setSubject(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Details</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} required />
              </div>
              <Button type="submit" className="w-full">
                Submit Request
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No complaints or leave requests filed yet.
            </CardContent>
          </Card>
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="capitalize">
                      {item.request_type.replace("_", " ")}
                    </Badge>
                    <Badge variant="secondary">{item.category}</Badge>
                    <CardTitle className="text-base">{item.subject}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      className={
                        item.status === "resolved" || item.status === "approved"
                          ? "bg-risk-low-bg text-risk-low"
                          : item.status === "rejected"
                            ? "bg-risk-high-bg text-risk-high"
                            : "bg-risk-medium-bg text-risk-medium"
                      }
                    >
                      {item.status.replace("_", " ")}
                    </Badge>
                    {canRespond && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setReplyTarget({ id: item.id, status: item.status, response: item.response ?? "" })
                        }
                      >
                        Respond
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-muted-foreground">{item.description}</p>
                <p className="text-xs text-muted-foreground">
                  Submitted by {item.profiles?.full_name || "User"} on {new Date(item.created_at).toLocaleDateString()}
                </p>
                {item.response && (
                  <div className="rounded-md border bg-muted/40 p-3 text-xs">
                    <strong>Staff Response:</strong> {item.response}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={!!replyTarget} onOpenChange={(open) => !open && setReplyTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Request Status & Response</DialogTitle>
          </DialogHeader>
          {replyTarget && (
            <form onSubmit={handleRespond} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={replyTarget.status} onValueChange={(v) => setReplyTarget({ ...replyTarget, status: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_review">In Review</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Official Response</Label>
                <Textarea
                  value={replyTarget.response}
                  onChange={(e) => setReplyTarget({ ...replyTarget, response: e.target.value })}
                  rows={3}
                />
              </div>
              <Button type="submit" className="w-full">
                Save Response
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}