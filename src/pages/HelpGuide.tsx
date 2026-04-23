import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Separator } from "@/components/ui/separator";
import {
  Settings, UserCheck, Layers, Library, GraduationCap,
  ClipboardCheck, FileText, DollarSign, BarChart3, Users,
  Upload, Download, CalendarDays, ArrowRight, Clock, BookOpen,
  IdCard, Camera, Monitor, Wand2, ArrowUpCircle, UserCircle,
  BarChart3 as WorkloadIcon, Database, Users2, Percent, HardDrive, Image,
} from "lucide-react";
import GuideHeader from "@/components/guide/GuideHeader";
import GuideHero from "@/components/guide/GuideHero";
import SystemOverviewSection from "@/components/guide/SystemOverviewSection";
import ModuleGuideSection, { type ModuleItem } from "@/components/guide/ModuleGuideSection";
import WorkflowSection from "@/components/guide/WorkflowSection";
import ImportExportSection from "@/components/guide/ImportExportSection";
import TimetableSubstituteGuide from "@/components/guide/TimetableSubstituteGuide";
import RoleAccessSection from "@/components/guide/RoleAccessSection";
import GuideFooter from "@/components/guide/GuideFooter";

const modules: ModuleItem[] = [
  {
    number: 1,
    title: "School Settings & Theme",
    purpose: "Configure your school identity — name, logo, contact details, currency, language, academic year, and theme.",
    icon: Settings,
    route: "/settings",
    steps: [
      "Go to Settings page",
      "Enter school name, phone, email, and address",
      "Upload your school logo",
      "Select currency (SAR, AED, USD, PKR, INR, GBP, EUR)",
      "Choose language and academic year",
      "Select light or dark theme",
    ],
    example: "Admin sets school name to 'Al-Noor Academy', currency to SAR, and academic year to 2025-2026.",
    roles: ["Admin"],
  },
  {
    number: 2,
    title: "User Management & Roles",
    purpose: "Create and manage accounts with role-based access. Roles: Super Admin (full access), Admin (school management), Teacher, Student, Parent, Viewer (read-only). National ID required for Admin, Teacher, and Parent.",
    icon: UserCheck,
    route: "/users",
    steps: [
      "Go to User Management page",
      "Click 'Add User' to create a new account",
      "Enter full name, email, and password",
      "Assign role: Super Admin, Admin, Teacher, Student, Parent, or Viewer",
      "Super Admin → full system access, can manage all admins",
      "Admin → school-level management",
      "Viewer → read-only access to dashboard, reports, attendance, timetable",
      "Enter National ID / CNIC (required for Admin, Teacher, Parent)",
    ],
    example: "Super Admin creates Admin user Ahmed. Admin creates Viewer user for board member with read-only access.",
    roles: ["Super Admin", "Admin"],
  },
  {
    number: 3,
    title: "Student Management & Admission",
    purpose: "Register students with full details, photo upload, class assignment, parent linking, status tracking, and document management.",
    icon: GraduationCap,
    route: "/students",
    steps: [
      "Go to Student Management page",
      "Click 'Add Student' and fill in details",
      "Upload student photo (JPG/PNG, max 2MB)",
      "Select class, section, and parent",
      "Set student status (Active, Transferred, Withdrawn, Graduated, Suspended)",
      "Filter student list by status (default: Active only)",
      "Click eye icon to open 360° Student Profile",
    ],
    example: "Admin registers 'Fatima Ali' with photo, sets status to Active, assigns to Grade 3A.",
    roles: ["Admin", "Teacher (view only)"],
  },
  {
    number: 4,
    title: "Student Profile (360° Dashboard)",
    purpose: "View complete student information including photo, parent details, siblings, academic performance, attendance, financial status, and exam results.",
    icon: UserCircle,
    route: "/student/:id",
    steps: [
      "Click the eye icon on any student in the student list",
      "View student header with photo, name, class, DOB",
      "See parent information and CNIC",
      "View siblings (students with same parent)",
      "Check attendance summary (Present, Absent, Late, %)",
      "Review financial status (Total Fee, Paid, Remaining)",
      "See recent exam results with grades",
    ],
    example: "Admin opens Fatima's profile — sees 95% attendance, 85% avg marks, 2 siblings, and SAR 2,500 fee balance.",
    roles: ["Admin", "Teacher"],
  },
  {
    number: 5,
    title: "Classes & Sections",
    purpose: "Set up your school's class structure with grade levels and sections.",
    icon: Layers,
    route: "/classes",
    steps: [
      "Go to Classes Management page",
      "Click 'Add Class' (e.g., Grade 1, Grade 2)",
      "Set gender type for the class",
      "Add sections within each class (A, B, C)",
    ],
    example: "Admin creates 'Grade 5' with sections A (Boys) and B (Girls).",
    roles: ["Admin"],
  },
  {
    number: 6,
    title: "Subjects & Teacher Assignment",
    purpose: "Create subjects for each class and assign teachers.",
    icon: Library,
    route: "/subjects",
    steps: [
      "Go to Subjects Management page",
      "Click 'Add Subject' and select the class",
      "Enter subject name (e.g., Mathematics)",
      "Assign a teacher to each subject",
    ],
    example: "Admin adds 'Mathematics' to Grade 3 and assigns Teacher Ahmed.",
    roles: ["Admin"],
  },
  {
    number: 7,
    title: "Attendance Management",
    purpose: "Mark daily attendance for students and staff with monthly summaries.",
    icon: ClipboardCheck,
    route: "/attendance",
    steps: [
      "Go to Attendance Management page",
      "Select date and class/section",
      "Mark each student as Present, Absent, or Late",
      "Switch to Staff Attendance tab for teacher attendance",
      "View monthly summaries and export data",
    ],
    example: "Teacher marks Grade 2A: 25 Present, 3 Absent, 2 Late.",
    roles: ["Admin", "Teacher"],
  },
  {
    number: 8,
    title: "Exams & Results",
    purpose: "Create exams, enter marks, auto-calculate grades and percentages.",
    icon: FileText,
    route: "/exams",
    steps: [
      "Click 'Create Exam' — enter name, class, dates",
      "Add subjects with maximum marks",
      "Enter marks for each student",
      "System auto-calculates percentage and grade",
    ],
    example: "Admin creates 'Midterm' for Grade 4. Teacher enters: Fatima 85/100, Omar 72/100.",
    roles: ["Admin", "Teacher"],
  },
  {
    number: 9,
    title: "Fees & Finance",
    purpose: "Set up fee structures, track payments, and monitor balances. Currency follows school settings.",
    icon: DollarSign,
    route: "/fees",
    steps: [
      "Create fee types (Tuition, Transport) for each class",
      "Set amounts and frequency (Monthly, Yearly)",
      "Assign fees to students",
      "Record payments and track remaining balance",
    ],
    example: "Admin creates 'Tuition Fee' of 5,000 SAR for Grade 3. Records 2,500 SAR payment from Fatima.",
    roles: ["Admin"],
  },
  {
    number: 10,
    title: "Reports & Analytics",
    purpose: "View attendance, academic, and financial reports with charts.",
    icon: BarChart3,
    route: "/reports",
    steps: [
      "Select report type: Attendance, Academic, or Financial",
      "Filter by class, section, date range",
      "View charts and export as Excel/CSV",
    ],
    example: "Admin sees 92% average attendance across all classes in October.",
    roles: ["Admin"],
  },
  {
    number: 11,
    title: "Parent Portal",
    purpose: "Parents view their children's attendance, results, and fees.",
    icon: Users,
    route: "/parent",
    steps: [
      "Parent logs in with their account",
      "Dashboard shows linked children",
      "View attendance, exam results, and fee status",
    ],
    example: "Parent Mr. Ali sees Fatima's 95% attendance and 85% average marks.",
    roles: ["Parent", "Admin"],
  },
  {
    number: 12,
    title: "Excel Import (Bulk Students)",
    purpose: "Upload student data in bulk using Excel/CSV template. Now includes status, DOB, and admission date.",
    icon: Upload,
    route: "/import",
    steps: [
      "Download the template file",
      "Fill in: student_name, class, section, gender, parent_name, parent_phone, date_of_birth, admission_date, status",
      "Status defaults to 'Active' if not specified",
      "Upload file, preview data, and import",
      "System validates classes, sections, and parent matches",
    ],
    example: "Admin uploads 50 students with status Active, system validates and imports all in one click.",
    roles: ["Admin"],
  },
  {
    number: 13,
    title: "Excel Export",
    purpose: "Download data from any module as Excel or CSV. Student export now includes status.",
    icon: Download,
    route: undefined,
    steps: [
      "Navigate to any data page (Students, Attendance, Exams, Fees)",
      "Click 'Export Excel' or 'Export CSV'",
      "Student export includes: name, class, section, gender, parent, phone, status, admission date",
    ],
    example: "Admin exports Grade 3 student list with status column to Excel.",
    roles: ["Admin"],
  },
  {
    number: 14,
    title: "Timetable Management",
    purpose: "Create periods and build weekly timetable with conflict detection.",
    icon: CalendarDays,
    route: "/timetable",
    steps: [
      "Create periods with start/end times",
      "Go to Class Timetable tab",
      "For each day and period, assign subject and teacher",
      "System prevents schedule conflicts",
    ],
    example: "Admin assigns Math (Ahmed) to Grade 1A Monday Period 1.",
    roles: ["Admin", "Teacher (view only)"],
  },
  {
    number: 15,
    title: "Teacher Substitution",
    purpose: "Assign substitute teachers for specific dates when teachers are absent.",
    icon: ArrowRight,
    route: "/timetable",
    steps: [
      "Go to Substitution tab",
      "Select date, class, subject, period",
      "Select absent teacher and substitute teacher",
      "Regular timetable stays unchanged",
    ],
    example: "Ahmed is sick. Admin assigns Saad to cover Math for Grade 1A on March 12.",
    roles: ["Admin"],
  },
  {
    number: 16,
    title: "Teacher Daily Schedule",
    purpose: "Teachers see their daily schedule with regular and substitution classes.",
    icon: Clock,
    route: "/timetable",
    steps: [
      "Open Timetable page → My Schedule tab",
      "See today's classes by period",
      "Substitution classes show a 'Substitute' badge",
    ],
    example: "Teacher Saad sees Period 2: Math, Grade 1A (Substitute).",
    roles: ["Teacher", "Admin"],
  },
  {
    number: 17,
    title: "Teaching History",
    purpose: "Track all teaching activity with status (Normal/Substitute) for auditing.",
    icon: BookOpen,
    route: "/timetable",
    steps: [
      "Go to Teaching History tab",
      "Admin sees all teachers' history",
      "Teachers see only their own records",
    ],
    example: "Admin sees Ahmed taught 45 classes (Normal) and Saad covered 3 (Substitute).",
    roles: ["Admin", "Teacher (own history)"],
  },
  {
    number: 18,
    title: "Principal Live Dashboard",
    purpose: "Real-time view of current school activity on large displays. Shows current/next period classes, teacher absence alerts, substitutes, and countdown timer.",
    icon: Monitor,
    route: "/live-dashboard",
    steps: [
      "Open Live Dashboard page",
      "See current period: all classes with teacher status",
      "Absent teachers highlighted with 'Substitute Required' alert",
      "If substitute assigned, shows substitute teacher name",
      "Period countdown timer shows remaining minutes",
      "Dashboard auto-refreshes every 30 seconds",
    ],
    example: "Principal sees Grade 3A Math — Mr Ahmed absent, Saad covering as substitute. Period ends in 12 minutes.",
    roles: ["Admin"],
  },
  {
    number: 19,
    title: "Smart Timetable Assistant",
    purpose: "Generate a conflict-free weekly timetable automatically using constraint-based scheduling with multiple retry attempts. Preview before applying.",
    icon: Wand2,
    route: "/timetable-generator",
    steps: [
      "Ensure periods, classes, subjects, and teacher assignments exist",
      "Go to Smart Timetable Assistant page",
      "Click 'Generate Timetable' — runs up to 5 attempts",
      "Review preview: total slots, placed, unplaced with reasons",
      "Click 'Apply Timetable' to save or 'Discard' to cancel",
      "Regenerate for better results if needed",
      "Target: ≥90% placement rate",
    ],
    example: "Admin generates timetable — 120/125 slots placed (96%). 5 unplaced due to teacher conflicts. Applies result.",
    roles: ["Admin"],
  },
  {
    number: 20,
    title: "Student Promotion System",
    purpose: "Promote active students to next class at end of academic year. Track promotion history. Mark students as repeat or graduated.",
    icon: ArrowUpCircle,
    route: "/promotion",
    steps: [
      "Go to Promotion page",
      "Select the class to promote from",
      "Only 'Active' students are shown (not Withdrawn/Transferred/Graduated)",
      "Choose action for each student: Promote, Repeat, or Graduate",
      "Last-class students can be marked as Graduated",
      "Click 'Process' to execute promotion",
      "Promotion history is saved for auditing",
    ],
    example: "Admin promotes Grade 5 students to Grade 6. Marks 2 as Repeat. Final-class students marked Graduated.",
    roles: ["Admin"],
  },
  {
    number: 21,
    title: "Auto Student ID (STU-0001)",
    purpose: "Every student automatically gets a unique ID in STU-XXXX format. No manual entry needed — the system generates IDs safely even with multiple users.",
    icon: IdCard,
    route: "/students",
    steps: [
      "Add a student — ID is auto-generated",
      "IDs appear in student list, profile, and exports",
      "Import with optional student_id column",
      "If student_id is provided in import, duplicates are rejected",
    ],
    example: "Admin adds Fatima → system assigns STU-0045 automatically.",
    roles: ["Admin"],
  },
  {
    number: 22,
    title: "Teacher Status & Workload",
    purpose: "Track teacher employment status (Active, On Leave, Resigned, Terminated) and monitor teaching periods vs free periods.",
    icon: WorkloadIcon,
    route: "/teacher-workload",
    steps: [
      "Set employment status in User Management",
      "Resigned/Terminated teachers kept for records",
      "View Teacher Workload page for period counts",
      "Status: Overloaded (0 free), Limited (1 free), Available (2+)",
    ],
    example: "Admin sees Ahmed has 25 assigned periods, 0 free → Overloaded. Saad has 15 periods, 10 free → Available.",
    roles: ["Admin"],
  },
  {
    number: 23,
    title: "Sibling Discount",
    purpose: "Configure automatic fee discounts for siblings. 2nd and 3rd+ child discounts set in School Settings.",
    icon: Percent,
    route: "/settings",
    steps: [
      "Go to Settings → Sibling Discount section",
      "Set discount % for 2nd child and 3rd+ child",
      "System uses parent_id to detect siblings",
      "Discounts applied when assigning fees",
    ],
    example: "Admin sets 10% for 2nd child, 15% for 3rd. Ali's 3 children get: full fee, 10% off, 15% off.",
    roles: ["Admin"],
  },
  {
    number: 24,
    title: "Student ID Cards",
    purpose: "Generate printable ID cards with student photo, name, ID, class, and QR code linking to their profile.",
    icon: IdCard,
    route: "/id-cards",
    steps: [
      "Go to ID Cards page",
      "Filter by class or select individual students",
      "Click 'Print / Download PDF'",
      "QR code on each card links to /student/:id",
    ],
    example: "Admin selects Grade 3A, prints 25 ID cards with photos and QR codes.",
    roles: ["Admin"],
  },
  {
    number: 25,
    title: "Demo Data System",
    purpose: "Load a complete demo school with classes, sections, students, attendance, exams, marks, fees, payments, and timetable. Reset removes only demo data.",
    icon: Database,
    route: "/demo-data",
    steps: [
      "Go to Demo Data Manager",
      "Tip: Create teachers first in User Management for full demo with assignments & timetable",
      "Click 'Load Demo Data' → confirms before inserting",
      "Creates: 10 classes, 20 sections, 500 students, 50 subjects, attendance (7 days), 20 exams, marks for all students, fee types, student fees & payments",
      "If teachers exist: also creates teacher assignments and full timetable",
      "Click 'Reset Demo Data' → deletes ALL demo-linked records safely",
      "Your real data is never affected (uses is_demo flag)",
    ],
    example: "Admin loads demo → shows client full school with attendance, grades, and fees. Resets after demo.",
    roles: ["Admin"],
  },
  {
    number: 26,
    title: "Parent Portal & Demo Parent Login",
    purpose: "Parents view their children's attendance, exam results, and fee status. Children are linked via parent_id (CNIC). Demo parents can log in to preview the parent experience.",
    icon: Users,
    route: "/parent",
    steps: [
      "Parent logs in at /login with their email and password",
      "Demo parent login (after loading Demo Data):",
      "  • Email: demo.parent.0@demo.school  →  demo.parent.79@demo.school",
      "  • Password: Demo@12345 (same for every demo parent)",
      "  • Each demo parent has multiple children (siblings) linked via CNIC",
      "After login, system redirects to /parent dashboard",
      "Children tab: lists all linked children with class & section",
      "Attendance tab: monthly Present/Absent/Late breakdown per child",
      "Exams tab: marks, percentage, and grades for each child",
      "Fees tab: paid amounts, remaining balance, and payment history",
      "All data is strictly read-only for parents",
    ],
    example: "Login demo.parent.7@demo.school / Demo@12345 → Ahmed Saeed sees all his children's attendance, grades, and fees.",
    roles: ["Parent", "Admin"],
  },
  {
    number: 27,
    title: "School Logo Upload",
    purpose: "Upload your school logo to brand the system. Logo appears on dashboard, ID cards, and reports.",
    icon: Image,
    route: "/settings",
    steps: [
      "Go to Settings → School Information section",
      "Click 'Upload Logo'",
      "Select JPG or PNG file (max 2MB)",
      "Logo preview appears immediately",
      "Click the X button to remove the logo",
      "Click 'Replace Logo' to change it",
      "Logo is displayed in the dashboard header",
    ],
    example: "Admin uploads Al-Noor Academy logo → appears on dashboard header and student ID cards.",
    roles: ["Admin"],
  },
  {
    number: 28,
    title: "System Backup",
    purpose: "Download a full backup of all school data as a JSON file. Read-only export — no data is modified.",
    icon: HardDrive,
    route: "/backup",
    steps: [
      "Go to Backup page from dashboard",
      "Click 'Download Backup'",
      "Confirm the download",
      "System exports 17 tables: students, classes, attendance, exams, marks, fees, payments, timetable, settings, and more",
      "File downloads as school_backup_YYYY_MM_DD.json",
      "Keep backups safe for data recovery",
    ],
    example: "Admin downloads weekly backup → file saved as school_backup_2026-04-01.json with all school data.",
    roles: ["Admin"],
  },
];

export default function HelpGuide() {
  const { settings } = useSchoolSettings();
  const schoolName = settings?.school_name || "School ERP";

  return (
    <main className="min-h-screen bg-background">
      <GuideHeader schoolName={schoolName} />

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-12">
        <GuideHero schoolName={schoolName} />
        <Separator />
        <SystemOverviewSection />
        <Separator />
        <ModuleGuideSection modules={modules} />
        <Separator />
        <WorkflowSection />
        <Separator />
        <ImportExportSection />
        <Separator />
        <TimetableSubstituteGuide />
        <Separator />
        <RoleAccessSection />
        <Separator />
        <GuideFooter />
      </div>
    </main>
  );
}
