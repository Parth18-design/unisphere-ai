-- 1. Role enum & user_roles
CREATE TYPE public.app_role AS ENUM ('admin', 'student', 'faculty', 'hod', 'dean', 'hr', 'accounts');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id UUID, _roles public.app_role[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = ANY(_roles)
  )
$$;

CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','dean','hod','hr']::public.app_role[]));

-- 2. Departments
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  hod_profile_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.departments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view departments" ON public.departments
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Admins and Deans manage departments" ON public.departments
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','dean']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','dean']::public.app_role[]));

-- 3. Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users read profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean','hr','accounts']::public.app_role[])
  );

CREATE POLICY "Users update own profile or admin updates" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins insert profiles" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- 4. Student Profiles
CREATE TABLE public.student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  enrollment_number TEXT NOT NULL UNIQUE,
  course TEXT NOT NULL DEFAULT 'B.Tech',
  branch TEXT NOT NULL DEFAULT 'Computer Science & Engineering',
  semester INT NOT NULL DEFAULT 3 CHECK (semester BETWEEN 1 AND 12),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  guardian_contact TEXT NOT NULL DEFAULT '',
  previous_gpa NUMERIC(4,2) NOT NULL DEFAULT 7.50 CHECK (previous_gpa BETWEEN 0 AND 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_profiles TO authenticated;
GRANT ALL ON public.student_profiles TO service_role;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own and staff view all student profiles" ON public.student_profiles
  FOR SELECT TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean','accounts']::public.app_role[])
  );

CREATE POLICY "Admin or self updates student profile" ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (profile_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','hod']::public.app_role[]))
  WITH CHECK (profile_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','hod']::public.app_role[]));

CREATE POLICY "Admin inserts student profiles" ON public.student_profiles
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin deletes student profiles" ON public.student_profiles
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 5. Faculty Profiles
CREATE TABLE public.faculty_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL UNIQUE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  designation TEXT NOT NULL DEFAULT 'Assistant Professor',
  specialization TEXT NOT NULL DEFAULT '',
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.faculty_profiles TO authenticated;
GRANT ALL ON public.faculty_profiles TO service_role;
ALTER TABLE public.faculty_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view faculty directory" ON public.faculty_profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin HR HOD manage faculty profiles" ON public.faculty_profiles
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','hr','hod','dean']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','hr','hod','dean']::public.app_role[]));

-- 6. Subjects
CREATE TABLE public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  semester INT NOT NULL DEFAULT 3 CHECK (semester BETWEEN 1 AND 12),
  credits INT NOT NULL DEFAULT 4 CHECK (credits BETWEEN 1 AND 10),
  faculty_id UUID REFERENCES public.faculty_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.subjects TO authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view subjects" ON public.subjects
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin HOD Dean manage subjects" ON public.subjects
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','hod','dean']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','hod','dean']::public.app_role[]));

-- 7. Attendance Records (unique constraint prevents duplicate entries)
CREATE TABLE public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late')),
  marked_by UUID,
  remarks TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, subject_id, attendance_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_records TO authenticated;
GRANT ALL ON public.attendance_records TO service_role;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own attendance and staff view all" ON public.attendance_records
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean']::public.app_role[])
  );

CREATE POLICY "Faculty HOD Admin mark attendance" ON public.attendance_records
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[]));

-- 8. Assignments & Submissions
CREATE TABLE public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_date TIMESTAMPTZ NOT NULL,
  max_marks INT NOT NULL DEFAULT 100 CHECK (max_marks > 0),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignments TO authenticated;
GRANT ALL ON public.assignments TO service_role;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view assignments" ON public.assignments
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Faculty HOD Admin manage assignments" ON public.assignments
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[]));

CREATE TABLE public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  submission_text TEXT NOT NULL DEFAULT '',
  submission_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'late')),
  marks_obtained NUMERIC(5,2),
  feedback TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  graded_by UUID,
  UNIQUE (assignment_id, student_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignment_submissions TO authenticated;
GRANT ALL ON public.assignment_submissions TO service_role;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own submissions and staff view all" ON public.assignment_submissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean']::public.app_role[])
  );

CREATE POLICY "Students submit own assignments" ON public.assignment_submissions
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['admin','faculty']::public.app_role[])
  );

CREATE POLICY "Faculty grades or student updates ungraded submission" ON public.assignment_submissions
  FOR UPDATE TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[])
    OR (
      status <> 'graded'
      AND EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
    )
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[])
    OR EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
  );

-- 9. Examinations & Results
CREATE TABLE public.examinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  semester INT NOT NULL DEFAULT 3 CHECK (semester BETWEEN 1 AND 12),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  exam_date DATE NOT NULL DEFAULT CURRENT_DATE,
  academic_term TEXT NOT NULL DEFAULT '2026-27 Odd',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.examinations TO authenticated;
GRANT ALL ON public.examinations TO service_role;
ALTER TABLE public.examinations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view examinations" ON public.examinations
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin Faculty HOD Dean manage examinations" ON public.examinations
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean']::public.app_role[]));

CREATE TABLE public.exam_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  internal_marks NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (internal_marks BETWEEN 0 AND 40),
  external_marks NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (external_marks BETWEEN 0 AND 60),
  total_marks NUMERIC(5,2) GENERATED ALWAYS AS (internal_marks + external_marks) STORED,
  grade TEXT NOT NULL DEFAULT 'B',
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (examination_id, student_id, subject_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_results TO authenticated;
GRANT ALL ON public.exam_results TO service_role;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own results and staff view all" ON public.exam_results
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean']::public.app_role[])
  );

CREATE POLICY "Admin Faculty HOD manage results" ON public.exam_results
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod']::public.app_role[]));

-- 10. Fees Management
CREATE TABLE public.fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  academic_term TEXT NOT NULL DEFAULT '2026-27 Odd',
  description TEXT NOT NULL DEFAULT 'Semester Tuition & Lab Fee',
  total_amount NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('paid', 'partial', 'pending', 'overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fee_records TO authenticated;
GRANT ALL ON public.fee_records TO service_role;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own fees and accounts/admin view all" ON public.fee_records
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = student_id AND sp.profile_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['admin','accounts','dean']::public.app_role[])
  );

CREATE POLICY "Accounts and Admin manage fee records" ON public.fee_records
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','accounts']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','accounts']::public.app_role[]));

CREATE TABLE public.fee_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_record_id UUID NOT NULL REFERENCES public.fee_records(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL DEFAULT 'Simulated Campus Transfer',
  receipt_number TEXT NOT NULL UNIQUE,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  recorded_by UUID,
  notes TEXT NOT NULL DEFAULT ''
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fee_payments TO authenticated;
GRANT ALL ON public.fee_payments TO service_role;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students view own payments and accounts/admin view all" ON public.fee_payments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.fee_records fr
      JOIN public.student_profiles sp ON sp.id = fr.student_id
      WHERE fr.id = fee_record_id AND sp.profile_id = auth.uid()
    )
    OR public.has_any_role(auth.uid(), ARRAY['admin','accounts','dean']::public.app_role[])
  );

CREATE POLICY "Accounts and Admin record payments" ON public.fee_payments
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','accounts']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','accounts']::public.app_role[]));

-- 11. HR & Payroll (strictly HR and Admin only)
CREATE TABLE public.hr_payroll (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_code TEXT NOT NULL,
  designation TEXT NOT NULL DEFAULT 'Assistant Professor',
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  pay_month TEXT NOT NULL,
  basic_salary NUMERIC(10,2) NOT NULL CHECK (basic_salary >= 0),
  allowances NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  deductions NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  net_salary NUMERIC(10,2) GENERATED ALWAYS AS (basic_salary + allowances - deductions) STORED,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processed', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employee_profile_id, pay_month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_payroll TO authenticated;
GRANT ALL ON public.hr_payroll TO service_role;
ALTER TABLE public.hr_payroll ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only HR and Admin access payroll" ON public.hr_payroll
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['hr','admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['hr','admin']::public.app_role[]));

-- 12. Complaints & Leave Requests
CREATE TABLE public.complaints_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL DEFAULT 'complaint' CHECK (request_type IN ('complaint', 'leave_request', 'academic_request')),
  category TEXT NOT NULL DEFAULT 'Academic',
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'approved', 'rejected')),
  response TEXT NOT NULL DEFAULT '',
  responded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.complaints_requests TO authenticated;
GRANT ALL ON public.complaints_requests TO service_role;
ALTER TABLE public.complaints_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own requests and staff view all" ON public.complaints_requests
  FOR SELECT TO authenticated
  USING (
    requester_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['admin','hod','dean','hr','accounts']::public.app_role[])
  );

CREATE POLICY "Authenticated create own requests" ON public.complaints_requests
  FOR INSERT TO authenticated
  WITH CHECK (requester_id = auth.uid());

CREATE POLICY "Authorized staff respond to requests" ON public.complaints_requests
  FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','hod','dean','hr','accounts']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','hod','dean','hr','accounts']::public.app_role[]));

-- 13. Announcements & Notifications
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'examination', 'assignment', 'fee_reminder', 'hr')),
  target_role TEXT NOT NULL DEFAULT 'all',
  published_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read announcements for all or their role" ON public.announcements
  FOR SELECT TO authenticated
  USING (
    target_role = 'all'
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::TEXT = target_role
    )
  );

CREATE POLICY "Staff publish announcements" ON public.announcements
  FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean','hr','accounts']::public.app_role[]));

CREATE POLICY "Admin deletes announcements" ON public.announcements
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR published_by = auth.uid());

-- 14. University Documents
CREATE TABLE public.university_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Academic',
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  allowed_roles TEXT[] NOT NULL DEFAULT ARRAY['admin','student','faculty','hod','dean','hr','accounts'],
  uploaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_documents TO authenticated;
GRANT ALL ON public.university_documents TO service_role;
ALTER TABLE public.university_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view documents allowed for their role" ON public.university_documents
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR uploaded_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::TEXT = ANY(allowed_roles)
    )
  );

CREATE POLICY "Staff upload documents" ON public.university_documents
  FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean','hr','accounts']::public.app_role[]));

CREATE POLICY "Admin or uploader deletes documents" ON public.university_documents
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR uploaded_by = auth.uid());

-- 15. Storage RLS policies for university-documents
CREATE POLICY "Authenticated read allowed university documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'university-documents'
    AND (
      public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.university_documents ud
        JOIN public.user_roles ur ON ur.user_id = auth.uid()
        WHERE ud.file_path = storage.objects.name
          AND (ur.role::TEXT = ANY(ud.allowed_roles) OR ud.uploaded_by = auth.uid())
      )
    )
  );

CREATE POLICY "Staff upload to university-documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'university-documents'
    AND public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean','hr','accounts']::public.app_role[])
  );

CREATE POLICY "Admin or staff delete university-documents" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'university-documents'
    AND public.has_any_role(auth.uid(), ARRAY['admin','faculty','hod','dean','hr','accounts']::public.app_role[])
  );

-- 16. Auto-create profile, student role, and student_profile on self-signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_dept_id UUID;
  v_enrollment TEXT;
  v_course TEXT;
  v_branch TEXT;
  v_semester INT;
  v_skip_student BOOLEAN;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(NEW.email, 'user'), '@', 1));
  v_skip_student := COALESCE((NEW.raw_app_meta_data->>'skip_student_default')::BOOLEAN, false);

  BEGIN
    v_dept_id := NULLIF(NEW.raw_user_meta_data->>'department_id', '')::UUID;
  EXCEPTION WHEN OTHERS THEN
    v_dept_id := NULL;
  END;

  INSERT INTO public.profiles (id, full_name, email, phone, department_id)
  VALUES (
    NEW.id,
    v_full_name,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    v_dept_id
  )
  ON CONFLICT (id) DO NOTHING;

  IF NOT v_skip_student THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student')
    ON CONFLICT (user_id, role) DO NOTHING;

    v_enrollment := COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'enrollment_number'), ''),
      'UNI-' || to_char(now(), 'YYYY') || '-' || upper(substring(replace(NEW.id::TEXT, '-', ''), 1, 6))
    );
    v_course := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'course'), ''), 'B.Tech');
    v_branch := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'branch'), ''), 'Computer Science & Engineering');
    BEGIN
      v_semester := GREATEST(1, LEAST(12, COALESCE((NEW.raw_user_meta_data->>'semester')::INT, 3)));
    EXCEPTION WHEN OTHERS THEN
      v_semester := 3;
    END;

    INSERT INTO public.student_profiles (profile_id, enrollment_number, course, branch, semester, department_id)
    VALUES (NEW.id, v_enrollment, v_course, v_branch, v_semester, v_dept_id)
    ON CONFLICT (profile_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 17. Initial core departments and subjects for immediate university operation
INSERT INTO public.departments (code, name, description) VALUES
  ('CSE', 'Computer Science & Engineering', 'Core computing, software engineering, algorithms, and machine learning.'),
  ('ECE', 'Electronics & Communication Engineering', 'Embedded systems, VLSI, signal processing, and communication networks.'),
  ('ME', 'Mechanical Engineering', 'Thermodynamics, robotics, manufacturing, and structural design.'),
  ('CE', 'Civil Engineering', 'Structural engineering, urban infrastructure, and environmental systems.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.subjects (code, name, department_id, semester, credits)
SELECT s.code, s.name, d.id, s.semester, s.credits
FROM (VALUES
  ('CS301', 'Data Structures & Algorithms', 'CSE', 3, 4),
  ('CS302', 'Database Management Systems', 'CSE', 3, 4),
  ('CS303', 'Software Engineering', 'CSE', 4, 4),
  ('CS401', 'Machine Learning Foundations', 'CSE', 5, 4),
  ('EC301', 'Digital Signal Processing', 'ECE', 3, 4),
  ('EC302', 'Microprocessors & Microcontrollers', 'ECE', 4, 4),
  ('ME301', 'Engineering Thermodynamics', 'ME', 3, 4),
  ('CE301', 'Structural Analysis', 'CE', 3, 4)
) AS s(code, name, dept_code, semester, credits)
JOIN public.departments d ON d.code = s.dept_code
ON CONFLICT (code) DO NOTHING;
