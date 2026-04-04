import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import {
  ArrowLeft, Download, Upload, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle, Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import { exportToCSV } from "@/lib/exportData";

const TEMPLATE_COLUMNS = [
  "student_id",
  "student_name",
  "class",
  "section",
  "gender",
  "parent_name",
  "parent_phone",
  "parent_national_id",
  "date_of_birth",
  "admission_date",
  "status",
];

interface ParsedRow {
  student_id: string;
  student_name: string;
  class: string;
  section: string;
  gender: string;
  parent_name: string;
  parent_phone: string;
  parent_national_id: string;
  date_of_birth: string;
  admission_date: string;
  status: string;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

interface ImportResult {
  total: number;
  success: number;
  failed: number;
  errors: { row: number; student_name: string; error: string }[];
}

export default function ImportStudents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const { data: classes = [] } = useQuery({
    queryKey: ["classes-import"],
    queryFn: async () => {
      const { data } = await supabase.from("classes").select("id, name");
      return data || [];
    },
  });

  const { data: sections = [] } = useQuery({
    queryKey: ["sections-import"],
    queryFn: async () => {
      const { data } = await supabase.from("sections").select("id, name, class_id");
      return data || [];
    },
  });

  const { data: existingStudents = [] } = useQuery({
    queryKey: ["students-import"],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("full_name, class_id, student_id");
      return data || [];
    },
  });

  const downloadTemplate = () => {
    const templateData = [
      {
        student_id: "",
        student_name: "Ahmed Ali",
        class: "Grade 1",
        section: "A",
        gender: "male",
        parent_name: "Ali Mohammed",
        parent_phone: "0501234567",
        parent_national_id: "",
        date_of_birth: "2015-03-15",
        admission_date: new Date().toISOString().split("T")[0],
        status: "Active",
      },
    ];
    exportToCSV(templateData, "student_import_template");
    toast({ title: "Template downloaded" });
  };

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files?.[0];
      if (!selected) return;

      if (selected.size > 5 * 1024 * 1024) {
        toast({ title: "File too large", description: "Max 5MB allowed.", variant: "destructive" });
        return;
      }

      const ext = selected.name.split(".").pop()?.toLowerCase();
      if (!["xlsx", "csv", "xls"].includes(ext || "")) {
        toast({ title: "Invalid file type", description: "Only .xlsx, .xls, .csv allowed.", variant: "destructive" });
        return;
      }

      setFile(selected);
      setImportResult(null);
      parseFile(selected);
    },
    []
  );

  const parseFile = (f: File) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });

        const rows: ParsedRow[] = json.map((r) => ({
          student_id: String(r["student_id"] || "").trim(),
          student_name: String(r["student_name"] || "").trim(),
          class: String(r["class"] || "").trim(),
          section: String(r["section"] || "").trim(),
          gender: String(r["gender"] || "male").trim().toLowerCase(),
          parent_name: String(r["parent_name"] || "").trim(),
          parent_phone: String(r["parent_phone"] || "").trim(),
          parent_national_id: String(r["parent_national_id"] || "").trim(),
          date_of_birth: String(r["date_of_birth"] || "").trim(),
          admission_date: String(r["admission_date"] || "").trim(),
          status: String(r["status"] || "Active").trim(),
        }));

        setParsedData(rows);
        validateRows(rows);
      } catch {
        toast({ title: "Parse error", description: "Could not read file.", variant: "destructive" });
      }
    };
    reader.readAsArrayBuffer(f);
  };

  const validateRows = (rows: ParsedRow[]) => {
    const errors: ValidationError[] = [];
    const classNames = classes.map((c) => c.name.toLowerCase());
    const existingIds = new Set(existingStudents.map((s: any) => s.student_id).filter(Boolean));
    const seenIds = new Set<string>();

    rows.forEach((row, i) => {
      const rowNum = i + 2;
      if (!row.student_name) errors.push({ row: rowNum, field: "student_name", message: "Name is required" });
      // student_id duplicate checks
      if (row.student_id) {
        if (existingIds.has(row.student_id)) {
          errors.push({ row: rowNum, field: "student_id", message: `Student ID "${row.student_id}" already exists` });
        }
        if (seenIds.has(row.student_id)) {
          errors.push({ row: rowNum, field: "student_id", message: `Duplicate Student ID "${row.student_id}" in file` });
        }
        seenIds.add(row.student_id);
      }
      if (!row.class) {
        errors.push({ row: rowNum, field: "class", message: "Class is required" });
      } else if (!classNames.includes(row.class.toLowerCase())) {
        errors.push({ row: rowNum, field: "class", message: `Class "${row.class}" not found` });
      }
      if (row.section) {
        const cls = classes.find((c) => c.name.toLowerCase() === row.class.toLowerCase());
        if (cls) {
          const sectionExists = sections.some(
            (s) => s.class_id === cls.id && s.name.toLowerCase() === row.section.toLowerCase()
          );
          if (!sectionExists) errors.push({ row: rowNum, field: "section", message: `Section "${row.section}" not found for class "${row.class}"` });
        }
      }
      if (row.parent_phone && !/^[0-9+\-() ]{7,15}$/.test(row.parent_phone)) {
        errors.push({ row: rowNum, field: "parent_phone", message: "Invalid phone format" });
      }
      const cls = classes.find((c) => c.name.toLowerCase() === row.class.toLowerCase());
      if (cls && row.student_name) {
        const dup = existingStudents.some(
          (s: any) => s.full_name.toLowerCase() === row.student_name.toLowerCase() && s.class_id === cls.id
        );
        if (dup) errors.push({ row: rowNum, field: "student_name", message: "Student already exists in this class" });
      }
    });

    setValidationErrors(errors);
  };

  const handleImport = async () => {
    if (!user) return;
    setImporting(true);
    setImportProgress(0);

    const result: ImportResult = { total: parsedData.length, success: 0, failed: 0, errors: [] };
    const errorRows = new Set(validationErrors.map((e) => e.row));

    for (let i = 0; i < parsedData.length; i++) {
      const row = parsedData[i];
      const rowNum = i + 2;
      setImportProgress(Math.round(((i + 1) / parsedData.length) * 100));

      if (errorRows.has(rowNum)) {
        result.failed++;
        result.errors.push({ row: rowNum, student_name: row.student_name, error: "Validation error" });
        continue;
      }

      try {
        const cls = classes.find((c) => c.name.toLowerCase() === row.class.toLowerCase());
        if (!cls) throw new Error("Class not found");

        let sectionId: string | null = null;
        if (row.section) {
          const sec = sections.find(
            (s) => s.class_id === cls.id && s.name.toLowerCase() === row.section.toLowerCase()
          );
          sectionId = sec?.id || null;
        }

        // Handle parent: match by national_id (CNIC) first, then by name
        let parentId: string | null = null;
        if (row.parent_national_id) {
          const { data: existingByNid } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("national_id", row.parent_national_id)
            .maybeSingle();
          if (existingByNid) {
            parentId = existingByNid.user_id;
          }
        }
        if (!parentId && row.parent_name) {
          const { data: existingProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .ilike("full_name", row.parent_name)
            .maybeSingle();

          if (existingProfile) {
            parentId = existingProfile.user_id;
          }
        }

        const { error } = await supabase.from("students").insert({
          student_id: row.student_id || null,
          full_name: row.student_name,
          class_id: cls.id,
          section_id: sectionId,
          gender: ["male", "female"].includes(row.gender) ? row.gender : "male",
          parent_id: parentId,
          phone: row.parent_phone || null,
          date_of_birth: row.date_of_birth || null,
          admission_date: row.admission_date || new Date().toISOString().split("T")[0],
          status: ["Active", "Transferred", "Withdrawn", "Graduated", "Suspended"].includes(row.status) ? row.status : "Active",
        });

        if (error) throw error;
        result.success++;
      } catch (err: any) {
        result.failed++;
        result.errors.push({ row: rowNum, student_name: row.student_name, error: err.message || "Unknown error" });
      }
    }

    setImportResult(result);
    setImporting(false);

    if (result.success > 0) {
      toast({ title: "Import complete", description: `${result.success} students imported successfully.` });
    }
  };

  const downloadErrorReport = () => {
    if (!importResult?.errors.length) return;
    exportToCSV(importResult.errors, "import_errors");
  };

  const resetImport = () => {
    setFile(null);
    setParsedData([]);
    setValidationErrors([]);
    setImportResult(null);
    setImportProgress(0);
  };

  const hasBlockingErrors = validationErrors.length > 0;

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Import Students</h1>
            <p className="text-sm text-muted-foreground">Upload Excel or CSV to bulk-add students</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        {/* Step 1: Template */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Download className="h-4 w-4" /> Step 1: Download Template
            </CardTitle>
            <CardDescription>Download the CSV template, fill in student data, then upload.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={downloadTemplate}>
              <FileSpreadsheet className="h-4 w-4 mr-2" /> Download Student Import Template
            </Button>
          </CardContent>
        </Card>

        {/* Step 2: Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="h-4 w-4" /> Step 2: Upload File
            </CardTitle>
            <CardDescription>Upload .xlsx, .xls or .csv file (max 5MB)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <span className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors">
                  <Upload className="h-4 w-4" /> Choose File
                </span>
              </label>
              {file && (
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-primary" />
                  <span className="text-sm text-foreground">{file.name}</span>
                  <Badge variant="secondary">{parsedData.length} rows</Badge>
                  <Button variant="ghost" size="icon" onClick={resetImport} className="h-6 w-6">
                    <XCircle className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" /> Validation Errors ({validationErrors.length})
              </CardTitle>
              <CardDescription>Fix these issues in your file and re-upload, or import — rows with errors will be skipped.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="max-h-48 overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Field</TableHead>
                      <TableHead>Error</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validationErrors.slice(0, 50).map((err, i) => (
                      <TableRow key={i}>
                        <TableCell>{err.row}</TableCell>
                        <TableCell><Badge variant="outline">{err.field}</Badge></TableCell>
                        <TableCell className="text-sm text-muted-foreground">{err.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Preview */}
        {parsedData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Step 3: Preview Data (first 20 rows)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-auto max-h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      {TEMPLATE_COLUMNS.map((col) => (
                        <TableHead key={col}>{col}</TableHead>
                      ))}
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedData.slice(0, 20).map((row, i) => {
                      const rowNum = i + 2;
                      const rowErrors = validationErrors.filter((e) => e.row === rowNum);
                      return (
                        <TableRow key={i} className={rowErrors.length > 0 ? "bg-destructive/5" : ""}>
                          <TableCell>{rowNum}</TableCell>
                          <TableCell>{row.student_name}</TableCell>
                          <TableCell>{row.class}</TableCell>
                          <TableCell>{row.section}</TableCell>
                          <TableCell>{row.gender}</TableCell>
                          <TableCell>{row.parent_name}</TableCell>
                          <TableCell>{row.parent_phone}</TableCell>
                          <TableCell>
                            {rowErrors.length > 0 ? (
                              <Badge variant="destructive" className="text-xs">
                                {rowErrors.length} error{rowErrors.length > 1 ? "s" : ""}
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                <CheckCircle2 className="h-3 w-3 mr-1" /> Valid
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {parsedData.length} total rows · {parsedData.length - new Set(validationErrors.map((e) => e.row)).size} valid
                </p>
                <Button onClick={handleImport} disabled={importing || parsedData.length === 0}>
                  {importing ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Importing...</>
                  ) : (
                    <><Upload className="h-4 w-4 mr-2" /> Import Students</>
                  )}
                </Button>
              </div>

              {importing && (
                <div className="mt-4">
                  <Progress value={importProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground mt-1">{importProgress}% complete</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 4: Result */}
        {importResult && (
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" /> Import Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 rounded-lg bg-muted">
                  <p className="text-2xl font-bold text-foreground">{importResult.total}</p>
                  <p className="text-xs text-muted-foreground">Total Rows</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-primary/10">
                  <p className="text-2xl font-bold text-primary">{importResult.success}</p>
                  <p className="text-xs text-muted-foreground">Imported</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-destructive/10">
                  <p className="text-2xl font-bold text-destructive">{importResult.failed}</p>
                  <p className="text-xs text-muted-foreground">Failed</p>
                </div>
              </div>

              {importResult.errors.length > 0 && (
                <Button variant="outline" onClick={downloadErrorReport}>
                  <Download className="h-4 w-4 mr-2" /> Download Error Report
                </Button>
              )}

              <Button variant="outline" onClick={resetImport}>
                Import Another File
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
