import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Separator } from "@/components/ui/separator";
import {
  Settings, UserCheck, Layers, Library, GraduationCap,
  ClipboardCheck, FileText, DollarSign, BarChart3, Users,
  Upload, Download, CalendarDays, ArrowRight, Clock, BookOpen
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
    purpose: "Configure your school identity — name, logo, contact details, currency, language, academic year, and theme. These settings appear across all modules.",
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
    title: "User Management",
    purpose: "Create and manage accounts for teachers, staff, and parents. Assign roles to control what each user can access.",
    icon: UserCheck,
    route: "/users",
    steps: [
      "Go to User Management page",
      "Click 'Add User' to create a new account",
      "Enter full name, email, and password",
      "Assign a role: Admin, Teacher, Student, or Parent",
      "Edit or delete existing users as needed",
    ],
    example: "Admin creates a teacher account for Ahmed (ahmed@school.com) with the Teacher role.",
    roles: ["Admin"],
  },
  {
    number: 3,
    title: "Student Management & Admission",
    purpose: "Register students with full personal details, assign them to classes and sections, link to parent accounts, and manage student documents.",
    icon: GraduationCap,
    route: "/students",
    steps: [
      "Go to Student Management page",
      "Click 'Add Student' and fill in details (name, gender, DOB, address)",
      "Select the class and section for enrollment",
      "Link the student to a parent account (optional)",
      "Upload student documents (ID, certificates) if needed",
      "Use search and filters to find students quickly",
    ],
    example: "Admin registers student 'Fatima Ali' in Grade 3, Section A, linked to parent account 'Mr. Ali'.",
    roles: ["Admin", "Teacher (view only)"],
  },
  {
    number: 4,
    title: "Classes & Sections",
    purpose: "Set up your school's class structure. Create grade levels and divide them into sections.",
    icon: Layers,
    route: "/classes",
    steps: [
      "Go to Classes Management page",
      "Click 'Add Class' (e.g., Grade 1, Grade 2)",
      "Set gender type for the class",
      "Add sections within each class (A, B, C)",
      "Edit or delete classes and sections as needed",
    ],
    example: "Admin creates 'Grade 5' with sections A (Boys) and B (Girls).",
    roles: ["Admin"],
  },
  {
    number: 5,
    title: "Subjects & Teacher Assignment",
    purpose: "Create subjects for each class and assign teachers to teach specific subjects.",
    icon: Library,
    route: "/subjects",
    steps: [
      "Go to Subjects Management page",
      "Click 'Add Subject' and select the class",
      "Enter subject name (e.g., Mathematics, Science)",
      "Assign a teacher to each subject",
      "View all subject-teacher assignments",
    ],
    example: "Admin adds 'Mathematics' to Grade 3 and assigns Teacher Ahmed to teach it.",
    roles: ["Admin"],
  },
  {
    number: 6,
    title: "Attendance Management",
    purpose: "Mark daily attendance for students and staff. Track present, absent, and late status with monthly summaries.",
    icon: ClipboardCheck,
    route: "/attendance",
    steps: [
      "Go to Attendance Management page",
      "Select the date and class/section",
      "Mark each student as Present, Absent, or Late",
      "Switch to Staff Attendance tab for teacher/staff attendance",
      "View monthly attendance summaries and percentages",
      "Export attendance data to Excel",
    ],
    example: "Teacher marks Grade 2A attendance for Monday — 25 Present, 3 Absent, 2 Late.",
    roles: ["Admin", "Teacher"],
  },
  {
    number: 7,
    title: "Exams & Results",
    purpose: "Create exams, add subjects, enter student marks, and auto-calculate grades and percentages for report cards.",
    icon: FileText,
    route: "/exams",
    steps: [
      "Go to Exams Management page",
      "Click 'Create Exam' — enter exam name, class, and dates",
      "Add subjects to the exam with maximum marks",
      "Enter marks for each student in each subject",
      "System auto-calculates percentage and grade",
      "View results summary for the class",
    ],
    example: "Admin creates 'Midterm Exam' for Grade 4. Teacher enters Math marks: Fatima 85/100, Omar 72/100.",
    roles: ["Admin", "Teacher"],
  },
  {
    number: 8,
    title: "Fees & Finance",
    purpose: "Set up fee structures by class, track payments, and monitor outstanding balances. Currency follows school settings.",
    icon: DollarSign,
    route: "/fees",
    steps: [
      "Go to Fees Management page",
      "Create fee types (Tuition, Transport, Lab Fee) for each class",
      "Set fee amounts and frequency (Monthly, Yearly, One-time)",
      "Assign fees to students",
      "Record payments as students pay",
      "Track paid vs. remaining amounts",
      "Export fee reports to Excel",
    ],
    example: "Admin creates 'Tuition Fee' of 5,000 SAR for Grade 3. Records payment of 2,500 SAR from student Fatima.",
    roles: ["Admin"],
  },
  {
    number: 9,
    title: "Reports & Analytics",
    purpose: "View comprehensive reports on attendance, academic performance, and fee collection with visual charts.",
    icon: BarChart3,
    route: "/reports",
    steps: [
      "Go to Reports & Analytics page",
      "Select report type: Attendance, Academic, or Financial",
      "Filter by class, section, date range",
      "View charts and summary statistics",
      "Export any report as Excel or CSV",
    ],
    example: "Admin generates attendance report for October — sees 92% average attendance across all classes.",
    roles: ["Admin"],
  },
  {
    number: 10,
    title: "Parent Portal",
    purpose: "Parents log in to view their children's attendance, exam results, and fee status. All data is read-only.",
    icon: Users,
    route: "/parent",
    steps: [
      "Parent logs in with their account",
      "Dashboard shows linked children",
      "Click on a child to view their details",
      "View attendance records and summary",
      "Check exam results, grades, and percentages",
      "Monitor fee payment status and balance",
    ],
    example: "Parent Mr. Ali logs in and sees his daughter Fatima's attendance (95%) and Midterm results (85% average).",
    roles: ["Parent", "Admin"],
  },
  {
    number: 11,
    title: "Excel Export",
    purpose: "Download data from any module as Excel or CSV files for offline records and reporting.",
    icon: Download,
    route: undefined,
    steps: [
      "Navigate to any data page (Students, Attendance, Exams, Fees)",
      "Click the 'Export Excel' or 'Export CSV' button",
      "The file downloads automatically",
      "Open in Excel, Google Sheets, or any spreadsheet app",
    ],
    example: "Admin exports Grade 3 student list to Excel — gets a file with names, classes, parent info, and contact details.",
    roles: ["Admin"],
  },
  {
    number: 12,
    title: "Excel Import (Bulk Students)",
    purpose: "Save time by uploading student data in bulk using an Excel or CSV template instead of adding one by one.",
    icon: Upload,
    route: "/import",
    steps: [
      "Go to Import Students page",
      "Download the template file",
      "Fill in student data in Excel (name, gender, class, section, DOB)",
      "Upload the completed file",
      "Preview the data and check for errors",
      "Click Import to add all students",
    ],
    example: "Admin downloads template, fills in 50 students, uploads the file, and imports them all in one click.",
    roles: ["Admin"],
  },
  {
    number: 13,
    title: "Timetable Management",
    purpose: "Create school periods and build a weekly timetable for each class and section with conflict detection.",
    icon: CalendarDays,
    route: "/timetable",
    steps: [
      "Go to Timetable → Period Setup tab",
      "Create periods with start and end times",
      "Go to Class Timetable tab",
      "Select class and section",
      "For each day and period, assign subject and teacher",
      "System prevents schedule conflicts automatically",
      "View the complete weekly grid",
    ],
    example: "Admin creates 8 periods. Assigns Math (Ahmed) to Grade 1A Monday Period 1, Science (Sara) to Period 2.",
    roles: ["Admin", "Teacher (view only)"],
  },
  {
    number: 14,
    title: "Teacher Substitution",
    purpose: "Assign substitute teachers when the regular teacher is absent. Substitution applies only for the selected date.",
    icon: ArrowRight,
    route: "/timetable",
    steps: [
      "Go to Timetable → Substitution tab",
      "Select the date of absence",
      "Choose class, section, subject, and period",
      "Select the absent teacher (original)",
      "Choose the substitute teacher",
      "Add notes if needed",
      "Save — the regular timetable stays unchanged",
    ],
    example: "Ahmed is sick. Admin assigns Saad to cover Math for Grade 1A, Period 2, on March 12.",
    roles: ["Admin"],
  },
  {
    number: 15,
    title: "Teacher Daily Schedule",
    purpose: "Teachers see their personalized schedule for today, including regular classes and any substitution assignments.",
    icon: Clock,
    route: "/timetable",
    steps: [
      "Teacher opens the Timetable page",
      "Goes to 'My Schedule' tab",
      "Sees today's classes listed by period",
      "Regular classes appear normally",
      "Substitution classes show a 'Substitute' badge",
      "Schedule updates automatically when substitutions are assigned",
    ],
    example: "Teacher Saad opens My Schedule and sees Period 2: Math, Grade 1A (Substitute) alongside his regular classes.",
    roles: ["Teacher", "Admin"],
  },
  {
    number: 16,
    title: "Teaching History",
    purpose: "Track all teaching activity for auditing. Shows every class taught with date, subject, period, and status.",
    icon: BookOpen,
    route: "/timetable",
    steps: [
      "Go to Timetable → Teaching History tab",
      "Admin sees all teachers' history",
      "Teachers see only their own records",
      "Each record shows: teacher, date, class, subject, period, status",
      "Status is 'Normal' for regular classes or 'Substitute' for cover assignments",
      "Use filters to search by date or teacher",
    ],
    example: "Admin reviews March history — sees Ahmed taught 45 classes (Normal) and Saad covered 3 classes (Substitute).",
    roles: ["Admin", "Teacher (own history)"],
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
