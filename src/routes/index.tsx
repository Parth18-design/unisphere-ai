import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Building2, CalendarCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "UniSphere AI — Intelligent University Management System" },
      {
        name: "description",
        content: "Unified university ERP with role-based dashboards, academic modules, and explainable ML student risk analytics.",
      },
      { property: "og:title", content: "UniSphere AI — Intelligent University Management System" },
      {
        property: "og:description",
        content: "Unified university ERP with role-based dashboards, academic modules, and explainable ML student risk analytics.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">UniSphere AI</span>
          </div>
          <div className="flex items-center gap-2">
            {!loading && user ? (
              <Button asChild size="sm">
                <Link to="/dashboard">
                  Open Dashboard
                  <ArrowRight className="ml-1.5 size-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register">Student Registration</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-widest text-sidebar-primary">
            Intelligent University Management & Decision Support
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            One academic platform for every campus role.
          </h1>
          <p className="mt-5 max-w-2xl text-base text-sidebar-foreground/75 sm:text-lg">
            Manage students, faculty, attendance, assignments, examinations, fees, HR payroll, and explainable ML academic risk prediction from a single role-secured workspace.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {!loading && user ? (
              <Button asChild size="lg">
                <Link to="/dashboard">
                  Go to Your Dashboard
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link to="/login">
                    Sign in to Portal
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link to="/register">Register as Student</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border bg-card p-6">
            <ShieldCheck className="size-6 text-primary" />
            <h2 className="mt-4 text-base font-semibold">7 Role Dashboards</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Dedicated server-verified permissions for Admin, Student, Faculty, HOD, Dean, HR, and Accounts.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <CalendarCheck className="size-6 text-primary" />
            <h2 className="mt-4 text-base font-semibold">Academic Operations</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Attendance with duplicate protection, assignment grading, exams, results, and fee receipts.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <BarChart3 className="size-6 text-primary" />
            <h2 className="mt-4 text-base font-semibold">Explainable ML Risk</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Traditional logistic-regression risk classifier highlighting attendance, exam, and coursework factors.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <Building2 className="size-6 text-primary" />
            <h2 className="mt-4 text-base font-semibold">HR, Payroll & Docs</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Confidential HR payroll processing, complaints & leave tracking, and role-gated campus documents.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
