import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Student Registration — UniSphere AI" },
      { name: "description", content: "Self-register a new student account on UniSphere AI." },
      { property: "og:title", content: "Student Registration — UniSphere AI" },
      { property: "og:description", content: "Self-register a new student account on UniSphere AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { user, loading, refreshAuth } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [enrollmentNumber, setEnrollmentNumber] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [course, setCourse] = useState("B.Tech");
  const [semester, setSemester] = useState("3");
  const [submitting, setSubmitting] = useState(false);

  const { data: departments = [] } = useQuery({
    queryKey: ["public-departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, code, name").order("code");
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!loading && user) {
      void navigate({ to: "/dashboard", replace: true });
    }
  }, [loading, user, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      toast.error("Please fill in your name, email, and a password of at least 6 characters.");
      return;
    }
    const semNum = Number(semester);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
      toast.error("Semester must be between 1 and 12.");
      return;
    }

    const selectedDept = departments.find((d) => d.id === departmentId);
    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName.trim(),
          phone: phone.trim(),
          enrollment_number: enrollmentNumber.trim(),
          department_id: departmentId || "",
          course: course.trim() || "B.Tech",
          branch: selectedDept?.name ?? "Computer Science & Engineering",
          semester: semNum,
        },
      },
    });
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    if (data.session) {
      await refreshAuth();
      toast.success("Student account created! Welcome to UniSphere AI.");
      await navigate({ to: "/dashboard", replace: true });
    } else {
      toast.success("Registration submitted. Please check your email to confirm your account.");
      await navigate({ to: "/login" });
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link to="/" className="mb-6 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <GraduationCap className="size-6" />
        </div>
        <div>
          <p className="font-display text-lg font-bold leading-none">UniSphere AI</p>
          <p className="text-xs text-muted-foreground">Student Self-Registration</p>
        </div>
      </Link>

      <Card className="w-full max-w-lg shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl">Create Student Account</CardTitle>
          <CardDescription>
            Self-registration creates a Student account. Faculty, HOD, Dean, HR, and Accounts logins are provisioned by Administrators.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Full Name</Label>
                <Input id="reg-name" placeholder="Aarav Sharma" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-enroll">Enrollment Number</Label>
                <Input id="reg-enroll" placeholder="BT2026CSE042" value={enrollmentNumber} onChange={(e) => setEnrollmentNumber(e.target.value)} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Email Address</Label>
                <Input id="reg-email" type="email" placeholder="aarav@university.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-phone">Phone Number</Label>
                <Input id="reg-phone" type="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Department</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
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
              <div className="space-y-1.5">
                <Label htmlFor="reg-sem">Semester</Label>
                <Input id="reg-sem" type="number" min={1} max={12} value={semester} onChange={(e) => setSemester(e.target.value)} required />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-course">Course</Label>
                <Input id="reg-course" value={course} onChange={(e) => setCourse(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-pass">Password (min 6 chars)</Label>
                <Input id="reg-pass" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Register Student Account
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}