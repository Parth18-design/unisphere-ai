export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          published_by: string | null
          target_role: string
          title: string
        }
        Insert: {
          body: string
          category?: string
          created_at?: string
          id?: string
          published_by?: string | null
          target_role?: string
          title: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          published_by?: string | null
          target_role?: string
          title?: string
        }
        Relationships: []
      }
      assignment_submissions: {
        Row: {
          assignment_id: string
          feedback: string
          graded_by: string | null
          id: string
          marks_obtained: number | null
          status: string
          student_id: string
          submission_text: string
          submission_url: string
          submitted_at: string
        }
        Insert: {
          assignment_id: string
          feedback?: string
          graded_by?: string | null
          id?: string
          marks_obtained?: number | null
          status?: string
          student_id: string
          submission_text?: string
          submission_url?: string
          submitted_at?: string
        }
        Update: {
          assignment_id?: string
          feedback?: string
          graded_by?: string | null
          id?: string
          marks_obtained?: number | null
          status?: string
          student_id?: string
          submission_text?: string
          submission_url?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          due_date: string
          id: string
          max_marks: number
          subject_id: string
          title: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          due_date: string
          id?: string
          max_marks?: number
          subject_id: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string
          id?: string
          max_marks?: number
          subject_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          attendance_date: string
          created_at: string
          id: string
          marked_by: string | null
          remarks: string
          status: string
          student_id: string
          subject_id: string
        }
        Insert: {
          attendance_date: string
          created_at?: string
          id?: string
          marked_by?: string | null
          remarks?: string
          status: string
          student_id: string
          subject_id: string
        }
        Update: {
          attendance_date?: string
          created_at?: string
          id?: string
          marked_by?: string | null
          remarks?: string
          status?: string
          student_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints_requests: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          request_type: string
          requester_id: string
          responded_by: string | null
          response: string
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          description: string
          id?: string
          request_type?: string
          requester_id: string
          responded_by?: string | null
          response?: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          request_type?: string
          requester_id?: string
          responded_by?: string | null
          response?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaints_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          code: string
          created_at: string
          description: string
          hod_profile_id: string | null
          id: string
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          description?: string
          hod_profile_id?: string | null
          id?: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          hod_profile_id?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      exam_results: {
        Row: {
          created_at: string
          examination_id: string
          external_marks: number
          grade: string
          id: string
          internal_marks: number
          recorded_by: string | null
          student_id: string
          subject_id: string
          total_marks: number | null
        }
        Insert: {
          created_at?: string
          examination_id: string
          external_marks?: number
          grade?: string
          id?: string
          internal_marks?: number
          recorded_by?: string | null
          student_id: string
          subject_id: string
          total_marks?: number | null
        }
        Update: {
          created_at?: string
          examination_id?: string
          external_marks?: number
          grade?: string
          id?: string
          internal_marks?: number
          recorded_by?: string | null
          student_id?: string
          subject_id?: string
          total_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_results_examination_id_fkey"
            columns: ["examination_id"]
            isOneToOne: false
            referencedRelation: "examinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_results_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      examinations: {
        Row: {
          academic_term: string
          created_at: string
          created_by: string | null
          department_id: string | null
          exam_date: string
          id: string
          name: string
          semester: number
        }
        Insert: {
          academic_term?: string
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          exam_date?: string
          id?: string
          name: string
          semester?: number
        }
        Update: {
          academic_term?: string
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          exam_date?: string
          id?: string
          name?: string
          semester?: number
        }
        Relationships: [
          {
            foreignKeyName: "examinations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      faculty_profiles: {
        Row: {
          created_at: string
          department_id: string | null
          designation: string
          employee_id: string
          id: string
          joining_date: string
          profile_id: string
          specialization: string
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          designation?: string
          employee_id: string
          id?: string
          joining_date?: string
          profile_id: string
          specialization?: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          designation?: string
          employee_id?: string
          id?: string
          joining_date?: string
          profile_id?: string
          specialization?: string
        }
        Relationships: [
          {
            foreignKeyName: "faculty_profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faculty_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          amount: number
          fee_record_id: string
          id: string
          notes: string
          paid_at: string
          payment_method: string
          receipt_number: string
          recorded_by: string | null
        }
        Insert: {
          amount: number
          fee_record_id: string
          id?: string
          notes?: string
          paid_at?: string
          payment_method?: string
          receipt_number: string
          recorded_by?: string | null
        }
        Update: {
          amount?: number
          fee_record_id?: string
          id?: string
          notes?: string
          paid_at?: string
          payment_method?: string
          receipt_number?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_fee_record_id_fkey"
            columns: ["fee_record_id"]
            isOneToOne: false
            referencedRelation: "fee_records"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_records: {
        Row: {
          academic_term: string
          created_at: string
          description: string
          due_date: string
          id: string
          paid_amount: number
          status: string
          student_id: string
          total_amount: number
        }
        Insert: {
          academic_term?: string
          created_at?: string
          description?: string
          due_date?: string
          id?: string
          paid_amount?: number
          status?: string
          student_id: string
          total_amount: number
        }
        Update: {
          academic_term?: string
          created_at?: string
          description?: string
          due_date?: string
          id?: string
          paid_amount?: number
          status?: string
          student_id?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_payroll: {
        Row: {
          allowances: number
          basic_salary: number
          created_at: string
          deductions: number
          department_id: string | null
          designation: string
          employee_code: string
          employee_profile_id: string
          id: string
          net_salary: number | null
          pay_month: string
          status: string
        }
        Insert: {
          allowances?: number
          basic_salary: number
          created_at?: string
          deductions?: number
          department_id?: string | null
          designation?: string
          employee_code: string
          employee_profile_id: string
          id?: string
          net_salary?: number | null
          pay_month: string
          status?: string
        }
        Update: {
          allowances?: number
          basic_salary?: number
          created_at?: string
          deductions?: number
          department_id?: string | null
          designation?: string
          employee_code?: string
          employee_profile_id?: string
          id?: string
          net_salary?: number | null
          pay_month?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_payroll_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_payroll_employee_profile_id_fkey"
            columns: ["employee_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          department_id: string | null
          email: string
          full_name: string
          id: string
          phone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          email?: string
          full_name?: string
          id: string
          phone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          email?: string
          full_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profiles: {
        Row: {
          academic_year: string
          branch: string
          course: string
          created_at: string
          department_id: string | null
          enrollment_number: string
          guardian_contact: string
          id: string
          previous_gpa: number
          profile_id: string
          semester: number
        }
        Insert: {
          academic_year?: string
          branch?: string
          course?: string
          created_at?: string
          department_id?: string | null
          enrollment_number: string
          guardian_contact?: string
          id?: string
          previous_gpa?: number
          profile_id: string
          semester?: number
        }
        Update: {
          academic_year?: string
          branch?: string
          course?: string
          created_at?: string
          department_id?: string | null
          enrollment_number?: string
          guardian_contact?: string
          id?: string
          previous_gpa?: number
          profile_id?: string
          semester?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string
          created_at: string
          credits: number
          department_id: string
          faculty_id: string | null
          id: string
          name: string
          semester: number
        }
        Insert: {
          code: string
          created_at?: string
          credits?: number
          department_id: string
          faculty_id?: string | null
          id?: string
          name: string
          semester?: number
        }
        Update: {
          code?: string
          created_at?: string
          credits?: number
          department_id?: string
          faculty_id?: string | null
          id?: string
          name?: string
          semester?: number
        }
        Relationships: [
          {
            foreignKeyName: "subjects_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subjects_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculty_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      university_documents: {
        Row: {
          allowed_roles: string[]
          category: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          title: string
          uploaded_by: string | null
        }
        Insert: {
          allowed_roles?: string[]
          category?: string
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          mime_type?: string
          title: string
          uploaded_by?: string | null
        }
        Update: {
          allowed_roles?: string[]
          category?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          title?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "student"
        | "faculty"
        | "hod"
        | "dean"
        | "hr"
        | "accounts"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "student",
        "faculty",
        "hod",
        "dean",
        "hr",
        "accounts",
      ],
    },
  },
} as const
