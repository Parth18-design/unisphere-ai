import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrator",
  student: "Student",
  faculty: "Faculty",
  hod: "Head of Department",
  dean: "Dean",
  hr: "Human Resources",
  accounts: "Accounts & Finance",
};

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  department_id: string | null;
}

export interface StudentRecord {
  id: string;
  profile_id: string;
  enrollment_number: string;
  course: string;
  branch: string;
  semester: number;
  department_id: string | null;
  academic_year: string;
  guardian_contact: string;
  previous_gpa: number;
}

export interface FacultyRecord {
  id: string;
  profile_id: string;
  employee_id: string;
  department_id: string | null;
  designation: string;
  specialization: string;
  joining_date: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  roles: AppRole[];
  primaryRole: AppRole;
  studentProfile: StudentRecord | null;
  facultyProfile: FacultyRecord | null;
  loading: boolean;
  hasRole: (role: AppRole) => boolean;
  hasAnyRole: (roles: AppRole[]) => boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
}

const ROLE_PRIORITY: AppRole[] = ["admin", "dean", "hod", "hr", "accounts", "faculty", "student"];

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentRecord | null>(null);
  const [facultyProfile, setFacultyProfile] = useState<FacultyRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserContext = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setUser(null);
      setProfile(null);
      setRoles([]);
      setStudentProfile(null);
      setFacultyProfile(null);
      setLoading(false);
      return;
    }

    setUser(authUser);
    try {
      const [profileRes, rolesRes, studentRes, facultyRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", authUser.id),
        supabase.from("student_profiles").select("*").eq("profile_id", authUser.id).maybeSingle(),
        supabase.from("faculty_profiles").select("*").eq("profile_id", authUser.id).maybeSingle(),
      ]);

      setProfile(profileRes.data ?? null);
      const loadedRoles = (rolesRes.data ?? []).map((r) => r.role);
      setRoles(loadedRoles.length > 0 ? loadedRoles : ["student"]);
      setStudentProfile(studentRes.data ?? null);
      setFacultyProfile(facultyRes.data ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await loadUserContext(data.user ?? null);
  }, [loadUserContext]);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) void loadUserContext(data.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user) {
        void loadUserContext(null);
        return;
      }
      // Defer async DB fetches off the auth callback tick
      setTimeout(() => {
        if (active) void loadUserContext(session.user);
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await loadUserContext(null);
  }, [loadUserContext, queryClient]);

  const primaryRole: AppRole =
    ROLE_PRIORITY.find((r) => roles.includes(r)) ?? "student";

  const hasRole = useCallback((role: AppRole) => roles.includes(role), [roles]);
  const hasAnyRole = useCallback(
    (allowed: AppRole[]) => allowed.some((r) => roles.includes(r)),
    [roles],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        roles,
        primaryRole,
        studentProfile,
        facultyProfile,
        loading,
        hasRole,
        hasAnyRole,
        refreshAuth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}