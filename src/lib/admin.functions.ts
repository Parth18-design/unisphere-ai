import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

const ALLOWED_ROLES: AppRole[] = ["admin", "student", "faculty", "hod", "dean", "hr", "accounts"];

export interface CreateStaffInput {
  fullName: string;
  email: string;
  password: string;
  role: AppRole;
  phone?: string;
  departmentId?: string | null;
  employeeId?: string;
  designation?: string;
  specialization?: string;
}

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: CreateStaffInput) => {
    if (!input.email?.trim() || !input.password || input.password.length < 6) {
      throw new Error("Valid email and password (at least 6 characters) are required.");
    }
    if (!input.fullName?.trim()) throw new Error("Full name is required.");
    if (!ALLOWED_ROLES.includes(input.role)) throw new Error("Invalid role specified.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Only administrators can create staff accounts.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email.trim().toLowerCase(),
      password: data.password,
      email_confirm: true,
      user_metadata: {
        full_name: data.fullName.trim(),
        phone: data.phone?.trim() ?? "",
        department_id: data.departmentId ?? "",
      },
      app_metadata: {
        skip_student_default: data.role !== "student",
      },
    });

    if (createErr || !created.user) {
      throw new Error(createErr?.message ?? "Failed to create user account.");
    }

    const userId = created.user.id;

    await supabaseAdmin.from("profiles").upsert({
      id: userId,
      full_name: data.fullName.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone?.trim() ?? "",
      department_id: data.departmentId || null,
    });

    // Clean up any default student role/profile created by the auth signup trigger for staff accounts
    if (data.role !== "student") {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);
      await supabaseAdmin.from("student_profiles").delete().eq("profile_id", userId);
    }

    const { error: roleErr } = await supabaseAdmin.from("user_roles").upsert(
      { user_id: userId, role: data.role },
      { onConflict: "user_id,role" },
    );
    if (roleErr) throw new Error(roleErr.message);

    if (data.role === "faculty" || data.role === "hod") {
      const empId =
        data.employeeId?.trim() ||
        `FAC-${new Date().getFullYear()}-${userId.replace(/-/g, "").slice(0, 5).toUpperCase()}`;
      await supabaseAdmin.from("faculty_profiles").upsert(
        {
          profile_id: userId,
          employee_id: empId,
          department_id: data.departmentId || null,
          designation: data.designation?.trim() || (data.role === "hod" ? "Professor & HOD" : "Assistant Professor"),
          specialization: data.specialization?.trim() ?? "",
        },
        { onConflict: "profile_id" },
      );
    }

    return { userId, email: created.user.email, role: data.role };
  });

export const updateUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { targetUserId: string; newRole: AppRole }) => {
    if (!input.targetUserId) throw new Error("Target user ID required.");
    if (!ALLOWED_ROLES.includes(input.newRole)) throw new Error("Invalid role.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Only administrators can update roles.");
    if (data.targetUserId === context.userId && data.newRole !== "admin") {
      throw new Error("You cannot remove your own Administrator role.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.targetUserId);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.targetUserId, role: data.newRole });

    if (error) throw new Error(error.message);

    // Ensure faculty_profiles row exists when promoting a user to faculty or hod
    if (data.newRole === "faculty" || data.newRole === "hod") {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("department_id")
        .eq("id", data.targetUserId)
        .maybeSingle();
      const empId = `FAC-${new Date().getFullYear()}-${data.targetUserId.replace(/-/g, "").slice(0, 5).toUpperCase()}`;
      await supabaseAdmin.from("faculty_profiles").upsert(
        {
          profile_id: data.targetUserId,
          employee_id: empId,
          department_id: prof?.department_id ?? null,
          designation: data.newRole === "hod" ? "Professor & HOD" : "Assistant Professor",
        },
        { onConflict: "profile_id" },
      );
    }

    return { success: true };
  });