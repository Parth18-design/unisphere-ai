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

    // Ensure profile exists with department & phone
    await supabaseAdmin.from("profiles").upsert({
      id: userId,
      full_name: data.fullName.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone?.trim() ?? "",
      department_id: data.departmentId || null,
    });

    // Assign exact role server-side
    const { error: roleErr } = await supabaseAdmin.from("user_roles").upsert(
      { user_id: userId, role: data.role },
      { onConflict: "user_id,role" },
    );
    if (roleErr) throw new Error(roleErr.message);

    // Create faculty profile if faculty or hod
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

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.targetUserId);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.targetUserId, role: data.newRole });

    if (error) throw new Error(error.message);
    return { success: true };
  });