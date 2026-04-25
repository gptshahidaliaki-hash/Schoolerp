import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Save, School, Palette, Globe, Loader2, DollarSign, Upload, X, Image, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export default function SchoolSettings() {
  const { role } = useAuth();
  const { settings, loading, updateSettings } = useSchoolSettings();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    school_name: "",
    phone: "",
    email: "",
    address: "",
    language: "ar",
    currency: "SAR",
    academic_year: "2025-2026",
    theme: "light",
    sibling_discount_2nd: "0",
    sibling_discount_3rd: "0",
    school_start_time: "08:00",
    school_end_time: "14:00",
  });

  useEffect(() => {
    if (settings) {
      setForm({
        school_name: settings.school_name,
        phone: settings.phone,
        email: settings.email,
        address: settings.address,
        language: settings.language,
        currency: settings.currency,
        academic_year: settings.academic_year,
        theme: settings.theme,
        sibling_discount_2nd: String((settings as any).sibling_discount_2nd || 0),
        sibling_discount_3rd: String((settings as any).sibling_discount_3rd || 0),
        school_start_time: ((settings as any).school_start_time || "08:00:00").slice(0, 5),
        school_end_time: ((settings as any).school_end_time || "14:00:00").slice(0, 5),
      });
      setLogoPreview(settings.logo_url || null);
    }
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      toast.error("Only JPG and PNG files are allowed");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("File size must be under 2MB");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `school-logo-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("student-photos").upload(path, file, { upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: urlData } = supabase.storage.from("student-photos").getPublicUrl(path);
      const logoUrl = urlData.publicUrl;
      await updateSettings({ logo_url: logoUrl } as any);
      setLogoPreview(logoUrl);
      toast.success("Logo uploaded successfully");
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const removeLogo = async () => {
    await updateSettings({ logo_url: null } as any);
    setLogoPreview(null);
    toast.success("Logo removed");
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await updateSettings({
      ...form,
      sibling_discount_2nd: parseFloat(form.sibling_discount_2nd) || 0,
      sibling_discount_3rd: parseFloat(form.sibling_discount_3rd) || 0,
      school_start_time: `${form.school_start_time}:00`,
      school_end_time: `${form.school_end_time}:00`,
    } as any);
    setSaving(false);
    if (error) {
      toast.error("Failed to save settings");
    } else {
      toast.success("Settings saved successfully");
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </main>
    );
  }

  if (role !== "admin") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Only admins can access settings.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">School Settings</h1>
            <p className="text-sm text-muted-foreground">Configure your school profile and preferences</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-6 px-6 py-8">
        {/* School Information */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <School className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">School Information</CardTitle>
            </div>
            <CardDescription>Basic details about your school</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Logo Upload */}
            <div className="space-y-2">
              <Label>School Logo</Label>
              <div className="flex items-center gap-4">
                {logoPreview ? (
                  <div className="relative">
                    <img src={logoPreview} alt="School Logo" className="h-20 w-20 rounded-lg object-contain border bg-muted" />
                    <Button variant="destructive" size="icon" className="absolute -top-2 -right-2 h-6 w-6" onClick={removeLogo}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/30">
                    <Image className="h-8 w-8 text-muted-foreground/50" />
                  </div>
                )}
                <div>
                  <label htmlFor="logo-upload">
                    <Button variant="outline" size="sm" asChild disabled={uploading}>
                      <span>
                        {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                        {logoPreview ? "Replace" : "Upload"} Logo
                      </span>
                    </Button>
                  </label>
                  <input id="logo-upload" type="file" accept="image/jpeg,image/png" className="hidden" onChange={handleLogoUpload} />
                  <p className="text-xs text-muted-foreground mt-1">JPG or PNG, max 2MB</p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="school_name">School Name</Label>
              <Input
                id="school_name"
                value={form.school_name}
                onChange={(e) => setForm((f) => ({ ...f, school_name: e.target.value }))}
                placeholder="Enter school name"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+966 ..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="school@example.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="School address"
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Regional & Academic */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Regional & Academic</CardTitle>
            </div>
            <CardDescription>Language, currency, and academic year</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Language</Label>
                <Select value={form.language} onValueChange={(v) => setForm((f) => ({ ...f, language: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ar">العربية (Arabic)</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={form.currency} onValueChange={(v) => setForm((f) => ({ ...f, currency: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SAR">SAR (ريال)</SelectItem>
                    <SelectItem value="AED">AED (درهم)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="PKR">PKR (₨)</SelectItem>
                    <SelectItem value="INR">INR (₹)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Academic Year</Label>
                <Select value={form.academic_year} onValueChange={(v) => setForm((f) => ({ ...f, academic_year: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2024-2025">2024-2025</SelectItem>
                    <SelectItem value="2025-2026">2025-2026</SelectItem>
                    <SelectItem value="2026-2027">2026-2027</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* School Timing */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">School Timing</CardTitle>
            </div>
            <CardDescription>Used to show the right attendance reminders during school hours</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="school_start_time">School Start Time</Label>
                <Input
                  id="school_start_time"
                  type="time"
                  value={form.school_start_time}
                  onChange={(e) => setForm((f) => ({ ...f, school_start_time: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="school_end_time">School End Time</Label>
                <Input
                  id="school_end_time"
                  type="time"
                  value={form.school_end_time}
                  onChange={(e) => setForm((f) => ({ ...f, school_end_time: e.target.value }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Sibling Discount</CardTitle>
            </div>
            <CardDescription>Auto-apply discounts for siblings (2nd, 3rd child)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>2nd Child Discount (%)</Label>
                <Input
                  type="number" min="0" max="100"
                  value={form.sibling_discount_2nd}
                  onChange={(e) => setForm((f) => ({ ...f, sibling_discount_2nd: e.target.value }))}
                  placeholder="e.g., 10"
                />
              </div>
              <div className="space-y-2">
                <Label>3rd+ Child Discount (%)</Label>
                <Input
                  type="number" min="0" max="100"
                  value={form.sibling_discount_3rd}
                  onChange={(e) => setForm((f) => ({ ...f, sibling_discount_3rd: e.target.value }))}
                  placeholder="e.g., 15"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Theme */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Appearance</CardTitle>
            </div>
            <CardDescription>Toggle between light and dark mode</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Dark Mode</p>
                <p className="text-sm text-muted-foreground">
                  {form.theme === "dark" ? "Dark theme is active" : "Light theme is active"}
                </p>
              </div>
              <Switch
                checked={form.theme === "dark"}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, theme: checked ? "dark" : "light" }))
                }
              />
            </div>
          </CardContent>
        </Card>

        <Separator />

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Settings
          </Button>
        </div>
      </div>
    </main>
  );
}
