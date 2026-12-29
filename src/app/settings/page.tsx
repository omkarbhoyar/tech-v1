"use client";

import React, { useState } from "react";
import { CheckCircle2, RotateCcw, Save } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { DEFAULT_APP_SETTINGS, appSettingsSchema } from "@/lib/validation";
import type { GridColumnsOption, PageOrientation } from "@/types/collage";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function SettingsPage() {
  const { appSettings, updateAppSettings, updateCollageSettings } = useWorkspace();

  const [maxUploadCount, setMaxUploadCount] = useState(
    String(appSettings.maxUploadCount)
  );
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(
    String(appSettings.maxFileSizeMb)
  );
  const [defaultOrientation, setDefaultOrientation] = useState<PageOrientation>(
    appSettings.defaultCollageSettings.orientation
  );
  const [defaultGridColumns, setDefaultGridColumns] = useState<string>(
    String(appSettings.defaultCollageSettings.gridColumns)
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    setErrorMessage(null);

    const candidate = {
      maxUploadCount: Number(maxUploadCount),
      maxFileSizeMb: Number(maxFileSizeMb),
      defaultCollageSettings: {
        ...appSettings.defaultCollageSettings,
        orientation: defaultOrientation,
        gridColumns:
          defaultGridColumns === "auto"
            ? ("auto" as const)
            : (Number(defaultGridColumns) as GridColumnsOption),
      },
    };

    const parsed = appSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Please enter valid configuration values."
      );
      return;
    }

    updateAppSettings(parsed.data);
    updateCollageSettings({
      orientation: parsed.data.defaultCollageSettings.orientation,
      gridColumns: parsed.data.defaultCollageSettings.gridColumns,
    });
    setSavedNotice(true);
  };

  const handleRestoreDefaults = () => {
    setMaxUploadCount(String(DEFAULT_APP_SETTINGS.maxUploadCount));
    setMaxFileSizeMb(String(DEFAULT_APP_SETTINGS.maxFileSizeMb));
    setDefaultOrientation(DEFAULT_APP_SETTINGS.defaultCollageSettings.orientation);
    setDefaultGridColumns(
      String(DEFAULT_APP_SETTINGS.defaultCollageSettings.gridColumns)
    );
    updateAppSettings(DEFAULT_APP_SETTINGS);
    updateCollageSettings(DEFAULT_APP_SETTINGS.defaultCollageSettings);
    setErrorMessage(null);
    setSavedNotice(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure upload limits and default single-page collage preferences.
        </p>
      </div>

      {savedNotice ? (
        <Alert variant="success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <AlertTitle>Settings Saved</AlertTitle>
            <AlertDescription>
              Updated upload limits and default collage preferences are active.
            </AlertDescription>
          </div>
        </Alert>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertTitle>Invalid Settings</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>Upload Limits</CardTitle>
            <CardDescription>
              Control batch size and per-file photograph constraints
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="space-y-2">
              <Label htmlFor="max-upload-count">
                Maximum Medicines per Workspace (1 – 200)
              </Label>
              <Input
                id="max-upload-count"
                type="number"
                min={1}
                max={200}
                value={maxUploadCount}
                onChange={(e) => setMaxUploadCount(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                Default is 100 medicine photographs per batch.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="max-file-size">
                Maximum Image File Size in MB (1 – 50)
              </Label>
              <Input
                id="max-file-size"
                type="number"
                min={1}
                max={50}
                value={maxFileSizeMb}
                onChange={(e) => setMaxFileSizeMb(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                Supports JPG, JPEG, PNG, and WebP photographs.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>Default Collage Preferences</CardTitle>
            <CardDescription>
              Applied when starting or resetting a collage configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="space-y-2">
              <Label htmlFor="default-orientation">Default Page Orientation</Label>
              <Select
                value={defaultOrientation}
                onValueChange={(v) => setDefaultOrientation(v as PageOrientation)}
              >
                <SelectTrigger id="default-orientation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="landscape">A4 Landscape (Default)</SelectItem>
                  <SelectItem value="portrait">A4 Portrait</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="default-grid">Default Grid Layout</Label>
              <Select
                value={defaultGridColumns}
                onValueChange={(v) => setDefaultGridColumns(v)}
              >
                <SelectTrigger id="default-grid">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Automatic (Default)</SelectItem>
                  <SelectItem value="2">2 Columns</SelectItem>
                  <SelectItem value="3">3 Columns</SelectItem>
                  <SelectItem value="4">4 Columns</SelectItem>
                  <SelectItem value="5">5 Columns</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
          <Button type="submit">
            <Save className="h-4 w-4" />
            Save Settings
          </Button>
          <Button type="button" variant="outline" onClick={handleRestoreDefaults}>
            <RotateCcw className="h-4 w-4" />
            Restore Defaults
          </Button>
        </div>
      </form>
    </div>
  );
}
