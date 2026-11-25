import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus } from "lucide-react";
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

export const Route = createFileRoute("/_authenticated/announcements")({
  head: () => ({
    meta: [
      { title: "Announcements — UniSphere AI" },
      { name: "description", content: "Campus announcements, exam notices, and role-specific reminders." },
      { property: "og:title", content: "Announcements — UniSphere AI" },
      { property: "og:description", content: "Campus announcements, exam notices, and role-specific reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AnnouncementsPage,
});

function AnnouncementsPage() {
  const { user, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canPublish = hasAnyRole(["admin", "faculty", "hod", "dean", "hr", "accounts"]);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<"general" | "examination" | "assignment" | "fee_reminder" | "hr">("general");
  const [targetRole, setTargetRole] = useState("all");

  const { data: items = [] } = useQuery({
    queryKey: ["announcements-all"],
    queryFn: async () => {
      const { data } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error("Title and message body are required.");
      return;
    }
    const { error } = await supabase.from("announcements").insert({
      title: title.trim(),
      body: body.trim(),
      category,
      target_role: targetRole,
      published_by: user?.id ?? null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Announcement published.");
    setOpen(false);
    setTitle("");
    setBody("");
    await queryClient.invalidateQueries({ queryKey: ["announcements-all"] });
    await queryClient.invalidateQueries({ queryKey: ["header-announcements"] });
  }

  return (
    <AppShell title="Announcements & Notifications" subtitle="University notices, exam schedules, and fee reminders">
      {canPublish && (
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1.5 size-4" />
                Publish Announcement
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New Campus Announcement</DialogTitle>
              </DialogHeader>
              <form onSubmit={handlePublish} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Title</Label>
                  <Input placeholder="End-Semester Exam Timetable Released" value={title} onChange={(e) => setTitle(e.target.value)} required />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="examination">Examination</SelectItem>
                        <SelectItem value="assignment">Assignment</SelectItem>
                        <SelectItem value="fee_reminder">Fee Reminder</SelectItem>
                        <SelectItem value="hr">HR Notice</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Target Audience</Label>
                    <Select value={targetRole} onValueChange={setTargetRole}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Roles</SelectItem>
                        <SelectItem value="student">Students Only</SelectItem>
                        <SelectItem value="faculty">Faculty Only</SelectItem>
                        <SelectItem value="hod">HODs Only</SelectItem>
                        <SelectItem value="hr">HR Only</SelectItem>
                        <SelectItem value="accounts">Accounts Only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Message</Label>
                  <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} required />
                </div>
                <Button type="submit" className="w-full">
                  Publish
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
              <Bell className="size-6" />
              No announcements available for your role yet.
            </CardContent>
          </Card>
        ) : (
          items.map((a) => (
            <Card key={a.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">{a.title}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize">
                      {a.category.replace("_", " ")}
                    </Badge>
                    <Badge variant="secondary" className="capitalize">
                      {a.target_role === "all" ? "Everyone" : a.target_role}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-muted-foreground">{a.body}</p>
                <p className="text-xs text-muted-foreground">Posted {new Date(a.created_at).toLocaleString()}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}