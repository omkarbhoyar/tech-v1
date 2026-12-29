"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  clearGeneratedArtifacts,
  clearStoredMedicines,
  deleteGeneratedArtifact,
  deleteMedicineRecord,
  loadGeneratedArtifact,
  loadLatestGeneratedArtifact,
  loadLocalAppSettings,
  loadLocalCollageSettings,
  loadLocalHistory,
  loadStoredMedicines,
  saveAllMedicines,
  saveGeneratedArtifact,
  saveLocalAppSettings,
  saveLocalCollageSettings,
  saveLocalHistory,
  saveMedicineRecord,
} from "@/lib/client-storage";
import { createLightweightThumbnail } from "@/lib/image-thumbnail";
import { calculateGridLayout } from "@/lib/layout-calculator";
import {
  createClientId,
  deriveDefaultMedicineName,
  deriveDefaultProductCode,
} from "@/lib/utils";
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_COLLAGE_SETTINGS,
  validateImageFile,
} from "@/lib/validation";
import type {
  AppSettings,
  CollageSettings,
  GenerationHistoryEntry,
  GridLayoutPlan,
  PageOrientation,
} from "@/types/collage";
import type { Medicine, MedicineMetadataUpdate } from "@/types/medicine";

export interface UploadProgressState {
  active: boolean;
  processed: number;
  total: number;
  currentFileName: string;
}

export interface UploadBatchOutcome {
  addedCount: number;
  errors: string[];
}

export interface ActivePreviewState {
  id: string;
  collagePreviewUrl: string;
  pdfDownloadUrl: string;
  filename: string;
  pageCount: 1;
  medicineCount: number;
  orientation: PageOrientation;
  gridColumns: number;
  gridRows: number;
  canvasWidth: number;
  canvasHeight: number;
  pdfFileSizeBytes: number;
  warningMessage: string | null;
  generatedAt: string;
}

interface WorkspaceContextValue {
  isHydrated: boolean;
  medicines: Medicine[];
  selectedMedicines: Medicine[];
  selectedCount: number;
  totalCount: number;
  uploadProgress: UploadProgressState;
  collageSettings: CollageSettings;
  appSettings: AppSettings;
  layoutPlan: GridLayoutPlan;
  latestPreview: ActivePreviewState | null;
  history: GenerationHistoryEntry[];
  isGenerating: boolean;
  generationError: string | null;
  addMedicineFiles: (files: FileList | File[]) => Promise<UploadBatchOutcome>;
  updateMedicine: (id: string, patch: MedicineMetadataUpdate) => void;
  replaceMedicinePhoto: (id: string, file: File) => Promise<{ ok: boolean; error?: string }>;
  removeMedicine: (id: string) => void;
  clearAllMedicines: () => Promise<void>;
  selectAllMedicines: () => void;
  deselectAllMedicines: () => void;
  updateCollageSettings: (patch: Partial<CollageSettings>) => void;
  resetCollageSettings: () => void;
  updateAppSettings: (patch: Partial<AppSettings>) => void;
  generatePdf: () => Promise<ActivePreviewState | null>;
  clearGenerationError: () => void;
  downloadHistoryPdf: (id: string) => Promise<boolean>;
  deleteHistoryEntry: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function triggerBlobDownload(url: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [collageSettings, setCollageSettings] = useState<CollageSettings>(
    DEFAULT_COLLAGE_SETTINGS
  );
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [history, setHistory] = useState<GenerationHistoryEntry[]>([]);
  const [latestPreview, setLatestPreview] = useState<ActivePreviewState | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressState>({
    active: false,
    processed: 0,
    total: 0,
    currentFileName: "",
  });

  const activeUrlsRef = useRef<{ preview?: string; pdf?: string }>({});
  const generatingLockRef = useRef(false);

  const setPreviewUrlsSafely = useCallback(
    (nextPreview: ActivePreviewState | null) => {
      if (activeUrlsRef.current.preview) {
        URL.revokeObjectURL(activeUrlsRef.current.preview);
      }
      if (activeUrlsRef.current.pdf) {
        URL.revokeObjectURL(activeUrlsRef.current.pdf);
      }
      if (nextPreview) {
        activeUrlsRef.current = {
          preview: nextPreview.collagePreviewUrl,
          pdf: nextPreview.pdfDownloadUrl,
        };
      } else {
        activeUrlsRef.current = {};
      }
      setLatestPreview(nextPreview);
    },
    []
  );

  // Hydrate from localStorage + IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const loadedAppSettings = loadLocalAppSettings();
      const loadedCollageSettings = loadLocalCollageSettings();
      const loadedHistory = loadLocalHistory();
      const [storedMedicines, storedLatest] = await Promise.all([
        loadStoredMedicines(),
        loadLatestGeneratedArtifact(),
      ]);

      if (cancelled) return;

      setAppSettings(loadedAppSettings);
      setCollageSettings(loadedCollageSettings);
      setHistory(loadedHistory);
      setMedicines(storedMedicines);

      if (storedLatest) {
        const previewUrl = URL.createObjectURL(storedLatest.collagePreviewBlob);
        const pdfUrl = URL.createObjectURL(storedLatest.pdfBlob);
        setPreviewUrlsSafely({
          id: storedLatest.id,
          collagePreviewUrl: previewUrl,
          pdfDownloadUrl: pdfUrl,
          filename: storedLatest.filename,
          pageCount: storedLatest.pageCount,
          medicineCount: storedLatest.medicineCount,
          orientation: storedLatest.orientation,
          gridColumns: storedLatest.gridColumns,
          gridRows: storedLatest.gridRows,
          canvasWidth: storedLatest.canvasWidth,
          canvasHeight: storedLatest.canvasHeight,
          pdfFileSizeBytes: storedLatest.pdfFileSizeBytes,
          warningMessage: storedLatest.warningMessage,
          generatedAt: storedLatest.generatedAt,
        });
      }

      setIsHydrated(true);
    }

    void hydrate();

    return () => {
      cancelled = true;
      if (activeUrlsRef.current.preview) URL.revokeObjectURL(activeUrlsRef.current.preview);
      if (activeUrlsRef.current.pdf) URL.revokeObjectURL(activeUrlsRef.current.pdf);
    };
  }, [setPreviewUrlsSafely]);

  const selectedMedicines = useMemo(
    () => medicines.filter((m) => m.selected),
    [medicines]
  );

  const layoutPlan = useMemo(
    () => calculateGridLayout(selectedMedicines.length, collageSettings),
    [selectedMedicines.length, collageSettings]
  );

  const addMedicineFiles = useCallback(
    async (fileInput: FileList | File[]): Promise<UploadBatchOutcome> => {
      const files = Array.from(fileInput);
      if (files.length === 0) {
        return { addedCount: 0, errors: [] };
      }

      const errors: string[] = [];
      const availableSlots = Math.max(0, appSettings.maxUploadCount - medicines.length);

      if (availableSlots === 0) {
        return {
          addedCount: 0,
          errors: [
            `Upload limit of ${appSettings.maxUploadCount} medicines reached. Remove some items or increase the limit in Settings.`,
          ],
        };
      }

      const filesToProcess = files.slice(0, availableSlots);
      if (files.length > availableSlots) {
        errors.push(
          `Only ${availableSlots} more photograph${availableSlots === 1 ? "" : "s"} could be added (maximum limit: ${appSettings.maxUploadCount}).`
        );
      }

      setUploadProgress({
        active: true,
        processed: 0,
        total: filesToProcess.length,
        currentFileName: filesToProcess[0]?.name ?? "",
      });

      const createdMedicines: Medicine[] = [];
      let codeCounter = medicines.length;

      for (let i = 0; i < filesToProcess.length; i++) {
        const file = filesToProcess[i];
        setUploadProgress({
          active: true,
          processed: i,
          total: filesToProcess.length,
          currentFileName: file.name,
        });

        const validation = validateImageFile(file, appSettings.maxFileSizeMb);
        if (!validation.valid) {
          errors.push(validation.error ?? `Invalid file "${file.name}".`);
          continue;
        }

        try {
          const thumb = await createLightweightThumbnail(file, file.name);
          const item: Medicine = {
            id: createClientId(),
            medicineName: deriveDefaultMedicineName(file.name),
            productCode: deriveDefaultProductCode(codeCounter),
            imageFile: file,
            thumbnailDataUrl: thumb.thumbnailDataUrl,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type || "image/jpeg",
            width: thumb.width,
            height: thumb.height,
            selected: true,
            source: "manual",
            createdAt: new Date().toISOString(),
          };
          codeCounter += 1;
          createdMedicines.push(item);
          await saveMedicineRecord(item);
        } catch (err) {
          errors.push(
            err instanceof Error
              ? err.message
              : `Failed to process "${file.name}".`
          );
        }
      }

      setUploadProgress({
        active: false,
        processed: filesToProcess.length,
        total: filesToProcess.length,
        currentFileName: "",
      });

      if (createdMedicines.length > 0) {
        setMedicines((prev) => [...prev, ...createdMedicines]);
      }

      return { addedCount: createdMedicines.length, errors };
    },
    [appSettings.maxFileSizeMb, appSettings.maxUploadCount, medicines.length]
  );

  const updateMedicine = useCallback(
    (id: string, patch: MedicineMetadataUpdate) => {
      setMedicines((prev) => {
        const next = prev.map((med) =>
          med.id === id ? { ...med, ...patch } : med
        );
        const updated = next.find((med) => med.id === id);
        if (updated) {
          void saveMedicineRecord(updated);
        }
        return next;
      });
    },
    []
  );

  const replaceMedicinePhoto = useCallback(
    async (id: string, file: File): Promise<{ ok: boolean; error?: string }> => {
      const validation = validateImageFile(file, appSettings.maxFileSizeMb);
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      try {
        const thumb = await createLightweightThumbnail(file, file.name);
        setMedicines((prev) => {
          const next = prev.map((med) =>
            med.id === id
              ? {
                  ...med,
                  imageFile: file,
                  thumbnailDataUrl: thumb.thumbnailDataUrl,
                  fileName: file.name,
                  fileSize: file.size,
                  mimeType: file.type || "image/jpeg",
                  width: thumb.width,
                  height: thumb.height,
                }
              : med
          );
          const updated = next.find((med) => med.id === id);
          if (updated) {
            void saveMedicineRecord(updated);
          }
          return next;
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to load replacement image.",
        };
      }
    },
    [appSettings.maxFileSizeMb]
  );

  const removeMedicine = useCallback((id: string) => {
    setMedicines((prev) => prev.filter((med) => med.id !== id));
    void deleteMedicineRecord(id);
  }, []);

  const clearAllMedicines = useCallback(async () => {
    setMedicines([]);
    await clearStoredMedicines();
  }, []);

  const selectAllMedicines = useCallback(() => {
    setMedicines((prev) => {
      const next = prev.map((med) => (med.selected ? med : { ...med, selected: true }));
      void saveAllMedicines(next);
      return next;
    });
  }, []);

  const deselectAllMedicines = useCallback(() => {
    setMedicines((prev) => {
      const next = prev.map((med) => (med.selected ? { ...med, selected: false } : med));
      void saveAllMedicines(next);
      return next;
    });
  }, []);

  const updateCollageSettings = useCallback((patch: Partial<CollageSettings>) => {
    setCollageSettings((prev) => {
      const next = { ...prev, ...patch };
      saveLocalCollageSettings(next);
      return next;
    });
  }, []);

  const resetCollageSettings = useCallback(() => {
    const fallback = appSettings.defaultCollageSettings ?? DEFAULT_COLLAGE_SETTINGS;
    setCollageSettings(fallback);
    saveLocalCollageSettings(fallback);
  }, [appSettings.defaultCollageSettings]);

  const updateAppSettings = useCallback((patch: Partial<AppSettings>) => {
    setAppSettings((prev) => {
      const next = {
        ...prev,
        ...patch,
        defaultCollageSettings: patch.defaultCollageSettings
          ? { ...prev.defaultCollageSettings, ...patch.defaultCollageSettings }
          : prev.defaultCollageSettings,
      };
      saveLocalAppSettings(next);
      return next;
    });
  }, []);

  const clearGenerationError = useCallback(() => {
    setGenerationError(null);
  }, []);

  const generatePdf = useCallback(async (): Promise<ActivePreviewState | null> => {
    if (generatingLockRef.current) {
      return null;
    }

    setGenerationError(null);

    const selected = medicines.filter((m) => m.selected);
    if (selected.length === 0) {
      setGenerationError("Please select at least one medicine to generate a collage PDF.");
      return null;
    }

    for (const med of selected) {
      if (!med.medicineName.trim()) {
        setGenerationError(`Medicine name is required for "${med.fileName}".`);
        return null;
      }
      if (!med.productCode.trim()) {
        setGenerationError(`Product code is required for "${med.medicineName}".`);
        return null;
      }
      if (!med.imageFile) {
        setGenerationError(`Photograph is missing for "${med.medicineName}". Please replace the photo.`);
        return null;
      }
    }

    const plan = calculateGridLayout(selected.length, collageSettings);
    if (!plan.canFit) {
      setGenerationError(
        plan.limitationMessage ??
          "Selected medicines cannot fit legibly on a single A4 page with the current settings."
      );
      return null;
    }

    generatingLockRef.current = true;
    setIsGenerating(true);

    try {
      const formData = new FormData();
      formData.append("settings", JSON.stringify(collageSettings));

      const metadataPayload = selected.map((med) => {
        const fileKey = `file_${med.id}`;
        if (med.imageFile) {
          formData.append(fileKey, med.imageFile, med.fileName);
        }
        return {
          id: med.id,
          medicineName: med.medicineName.trim(),
          productCode: med.productCode.trim(),
          selected: true,
          source: med.source,
          fileKey,
        };
      });

      formData.append("items", JSON.stringify(metadataPayload));

      const response = await fetch("/api/generate-pdf", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof payload?.error === "string"
            ? payload.error
            : "Failed to generate medicine collage PDF."
        );
      }

      const collageBlob = base64ToBlob(
        payload.collagePreviewBase64,
        payload.collageMimeType ?? "image/png"
      );
      const pdfBlob = base64ToBlob(payload.pdfBase64, "application/pdf");

      const artifactId = createClientId();
      const previewUrl = URL.createObjectURL(collageBlob);
      const pdfUrl = URL.createObjectURL(pdfBlob);

      const previewState: ActivePreviewState = {
        id: artifactId,
        collagePreviewUrl: previewUrl,
        pdfDownloadUrl: pdfUrl,
        filename: payload.filename,
        pageCount: 1,
        medicineCount: payload.medicineCount,
        orientation: payload.orientation,
        gridColumns: payload.gridColumns,
        gridRows: payload.gridRows,
        canvasWidth: payload.canvasWidth,
        canvasHeight: payload.canvasHeight,
        pdfFileSizeBytes: payload.pdfFileSizeBytes,
        warningMessage: payload.warningMessage ?? null,
        generatedAt: payload.generatedAt,
      };

      await saveGeneratedArtifact({
        id: artifactId,
        pdfBlob,
        collagePreviewBlob: collageBlob,
        filename: payload.filename,
        pageCount: 1,
        medicineCount: payload.medicineCount,
        orientation: payload.orientation,
        gridColumns: payload.gridColumns,
        gridRows: payload.gridRows,
        canvasWidth: payload.canvasWidth,
        canvasHeight: payload.canvasHeight,
        pdfFileSizeBytes: payload.pdfFileSizeBytes,
        warningMessage: payload.warningMessage ?? null,
        generatedAt: payload.generatedAt,
      });

      setPreviewUrlsSafely(previewState);

      const historyEntry: GenerationHistoryEntry = {
        id: artifactId,
        generatedAt: payload.generatedAt,
        medicineCount: payload.medicineCount,
        orientation: payload.orientation,
        gridColumns: payload.gridColumns,
        gridRows: payload.gridRows,
        filename: payload.filename,
        pageCount: 1,
        pdfFileSizeBytes: payload.pdfFileSizeBytes,
        hasDownloadablePdf: true,
      };

      setHistory((prev) => {
        const next = [historyEntry, ...prev].slice(0, 50);
        saveLocalHistory(next);
        return next;
      });

      return previewState;
    } catch (error) {
      setGenerationError(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while generating the PDF."
      );
      return null;
    } finally {
      generatingLockRef.current = false;
      setIsGenerating(false);
    }
  }, [collageSettings, medicines, setPreviewUrlsSafely]);

  const downloadHistoryPdf = useCallback(async (id: string): Promise<boolean> => {
    const record = await loadGeneratedArtifact(id);
    if (!record) {
      setHistory((prev) => {
        const next = prev.map((entry) =>
          entry.id === id ? { ...entry, hasDownloadablePdf: false } : entry
        );
        saveLocalHistory(next);
        return next;
      });
      return false;
    }

    const tempUrl = URL.createObjectURL(record.pdfBlob);
    triggerBlobDownload(tempUrl, record.filename);
    setTimeout(() => URL.revokeObjectURL(tempUrl), 1500);
    return true;
  }, []);

  const deleteHistoryEntry = useCallback(
    async (id: string) => {
      await deleteGeneratedArtifact(id);
      setHistory((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveLocalHistory(next);
        return next;
      });
      if (latestPreview?.id === id) {
        setPreviewUrlsSafely(null);
      }
    },
    [latestPreview?.id, setPreviewUrlsSafely]
  );

  const clearHistory = useCallback(async () => {
    await clearGeneratedArtifacts();
    setHistory([]);
    saveLocalHistory([]);
    setPreviewUrlsSafely(null);
  }, [setPreviewUrlsSafely]);

  const value: WorkspaceContextValue = {
    isHydrated,
    medicines,
    selectedMedicines,
    selectedCount: selectedMedicines.length,
    totalCount: medicines.length,
    uploadProgress,
    collageSettings,
    appSettings,
    layoutPlan,
    latestPreview,
    history,
    isGenerating,
    generationError,
    addMedicineFiles,
    updateMedicine,
    replaceMedicinePhoto,
    removeMedicine,
    clearAllMedicines,
    selectAllMedicines,
    deselectAllMedicines,
    updateCollageSettings,
    resetCollageSettings,
    updateAppSettings,
    generatePdf,
    clearGenerationError,
    downloadHistoryPdf,
    deleteHistoryEntry,
    clearHistory,
  };

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider.");
  }
  return ctx;
}
