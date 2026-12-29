"use client";

import React from "react";
import { MedicineDropzone } from "@/components/upload/medicine-dropzone";
import { MedicineTable } from "@/components/medicine/medicine-table";
import { CollageSettingsPanel } from "@/components/collage/collage-settings-panel";

export default function CreateCollagePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Create Medicine Collage
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload medicine photographs, edit names and product codes, and generate one
          single-page A4 PDF collage.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <MedicineDropzone />
          <MedicineTable />
        </div>

        <div className="lg:col-span-4">
          <CollageSettingsPanel />
        </div>
      </div>
    </div>
  );
}
