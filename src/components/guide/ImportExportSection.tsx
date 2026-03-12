import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckCircle2, Download, Upload } from "lucide-react";

export default function ImportExportSection() {
  return (
    <section className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-foreground">Data Import & Export Guide</h3>
        <p className="text-muted-foreground">How to upload Excel files and export reports</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                <Upload className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Import Students (Excel / CSV)</CardTitle>
                <CardDescription>Bulk upload student records</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              "Go to Import Students page (/import)",
              "Download the template file (Excel or CSV)",
              "Fill in student data: name, gender, class, section, date of birth, etc.",
              "Upload the completed file",
              "Preview the data and fix any validation errors",
              "Click Import to add all students at once",
              "Only Admins can perform imports",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                <Download className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Export Data (Excel / CSV)</CardTitle>
                <CardDescription>Download reports and records</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              "Navigate to the module you want to export (Students, Attendance, Exams, Fees)",
              "Click the Export button (Excel or CSV format)",
              "The file downloads automatically to your computer",
              "Available exports: student lists, attendance reports, exam results, fee summaries",
              "Reports page (/reports) offers combined analytics exports",
              "Only Admins can export data",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
