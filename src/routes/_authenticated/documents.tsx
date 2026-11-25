import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/documents")({
  head: () => ({
    meta: [
      { title: "Documents — UniSphere AI" },
      { name: "description", content: "Role-restricted university document storage with file validation." },
      { property: "og:title", content: "Documents — UniSphere AI" },
      { property: "og:description", content: "Role-restricted university document storage with file validation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocumentsPage,
});

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "text/csv",
]);
const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".csv": "text/csv",
};
const MAX_BYTES = 10 * 1024 * 1024;

function resolveAllowedMimeType(file: File): string | null {
  if (file.type && ALLOWED_MIME_TYPES.has(file.type)) return file.type;
  const dot = file.name.lastIndexOf(".");
  if (dot >= 0) {
    const ext = file.name.slice(dot).toLowerCase();
    if (ext in EXTENSION_TO_MIME) return EXTENSION_TO_MIME[ext] ?? null;
  }
  return null;
}

function DocumentsPage() {
  const { user, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const canUpload = hasAnyRole(["admin", "faculty", "hod", "dean", "hr", "accounts"]);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Academic");
  const [accessScope, setAccessScope] = useState("all");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: docs = [] } = useQuery({
    queryKey: ["university-documents"],
    queryFn: async () => {
      const { data } = await supabase.from("university_documents").select("*").order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file || !title.trim() || !user) {
      toast.error("Provide a document title and select a valid file.");
      return;
    }
    const resolvedMime = resolveAllowedMimeType(file);
    if (!resolvedMime) {
      toast.error("Unsupported file type. Allowed: PDF, DOC, DOCX, PNG, JPG, CSV.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("File exceeds the 10 MB size limit.");
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${user.id}/${Date.now()}-${safeName}`;
    const allowedRoles =
      accessScope === "all"
        ? ["admin", "student", "faculty", "hod", "dean", "hr", "accounts"]
        : accessScope === "staff"
          ? ["admin", "faculty", "hod", "dean", "hr", "accounts"]
          : ["admin", accessScope];

    setUploading(true);
    const { error: uploadErr } = await supabase.storage
      .from("university-documents")
      .upload(filePath, file, { contentType: resolvedMime });
    if (uploadErr) {
      setUploading(false);
      toast.error(uploadErr.message);
      return;
    }

    const { error: dbErr } = await supabase.from("university_documents").insert({
      title: title.trim(),
      category,
      file_path: filePath,
      file_name: file.name,
      file_size: file.size,
      mime_type: resolvedMime,
      allowed_roles: allowedRoles,
      uploaded_by: user.id,
    });
    setUploading(false);

    if (dbErr) {
      toast.error(dbErr.message);
      return;
    }
    toast.success("Document uploaded securely.");
    setTitle("");
    setFile(null);
    await queryClient.invalidateQueries({ queryKey: ["university-documents"] });
  }

  async function handleDownload(filePath: string) {
    const { data, error } = await supabase.storage.from("university-documents").createSignedUrl(filePath, 60);
    if (error || !data?.signedUrl) {
      toast.error(error?.message ?? "Unable to generate download link.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <AppShell title="Document Management" subtitle="Secure role-gated campus documents (PDF, DOCX, images, CSV up to 10 MB)">
      {canUpload && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Upload className="size-4 text-primary" />
              Upload University Document
            </CardTitle>
            <CardDescription>Files are stored in a private bucket and served via short-lived signed URLs.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1">
                <Label className="text-xs">Title</Label>
                <Input placeholder="Academic Calendar 2026" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Academic">Academic</SelectItem>
                    <SelectItem value="Examination">Examination</SelectItem>
                    <SelectItem value="HR Policy">HR Policy</SelectItem>
                    <SelectItem value="Finance">Finance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role Access</Label>
                <Select value={accessScope} onValueChange={setAccessScope}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="staff">Staff Only</SelectItem>
                    <SelectItem value="hr">HR & Admin Only</SelectItem>
                    <SelectItem value="accounts">Accounts & Admin Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">File (max 10 MB)</Label>
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.csv"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  required
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={uploading}>
                  {uploading ? "Uploading..." : "Upload"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Accessible Documents ({docs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Allowed Roles</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead className="text-right">Download</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {docs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      No documents available yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  docs.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="size-4 text-primary" />
                          <div>
                            <p className="font-medium">{doc.title}</p>
                            <p className="text-xs text-muted-foreground">{doc.file_name}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{doc.category}</Badge>
                      </TableCell>
                      <TableCell className="text-xs capitalize text-muted-foreground">
                        {doc.allowed_roles.length >= 7 ? "All Roles" : doc.allowed_roles.join(", ")}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {(doc.file_size / 1024).toFixed(1)} KB
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => void handleDownload(doc.file_path)}>
                          <Download className="mr-1.5 size-3.5" />
                          Open
                        </Button>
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