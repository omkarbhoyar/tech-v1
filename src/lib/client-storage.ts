import { DEFAULT_APP_SETTINGS, DEFAULT_COLLAGE_SETTINGS } from "@/lib/validation";
import type {
  AppSettings,
  CollageSettings,
  GenerationHistoryEntry,
  PageOrientation,
} from "@/types/collage";
import type { Medicine } from "@/types/medicine";

const DB_NAME = "medicine-collage-studio-db";
const DB_VERSION = 1;
const STORE_MEDICINES = "medicines";
const STORE_ARTIFACTS = "artifacts";

const LS_APP_SETTINGS = "medcollage_app_settings_v1";
const LS_COLLAGE_SETTINGS = "medcollage_collage_settings_v1";
const LS_HISTORY = "medcollage_history_v1";
const LS_LATEST_ID = "medcollage_latest_artifact_id_v1";

interface StoredMedicineRecord {
  id: string;
  medicineName: string;
  productCode: string;
  imageBlob: Blob | null;
  thumbnailDataUrl?: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width?: number;
  height?: number;
  selected: boolean;
  source: "manual" | "zoho";
  createdAt: string;
}

export interface StoredArtifactRecord {
  id: string;
  pdfBlob: Blob;
  collagePreviewBlob: Blob;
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

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MEDICINES)) {
        db.createObjectStore(STORE_MEDICINES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_ARTIFACTS)) {
        db.createObjectStore(STORE_ARTIFACTS, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function loadStoredMedicines(): Promise<Medicine[]> {
  try {
    const db = await openDatabase();
    return await new Promise<Medicine[]>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDICINES, "readonly");
      const store = tx.objectStore(STORE_MEDICINES);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredMedicineRecord[]) ?? [];
        rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const medicines: Medicine[] = rows.map((row) => ({
          id: row.id,
          medicineName: row.medicineName,
          productCode: row.productCode,
          imageFile:
            row.imageBlob !== null
              ? new File([row.imageBlob], row.fileName, {
                  type: row.mimeType || "image/jpeg",
                })
              : null,
          thumbnailDataUrl: row.thumbnailDataUrl,
          fileName: row.fileName,
          fileSize: row.fileSize,
          mimeType: row.mimeType,
          width: row.width,
          height: row.height,
          selected: row.selected,
          source: row.source ?? "manual",
          createdAt: row.createdAt,
        }));
        resolve(medicines);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveMedicineRecord(medicine: Medicine): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDICINES, "readwrite");
      const store = tx.objectStore(STORE_MEDICINES);
      const record: StoredMedicineRecord = {
        id: medicine.id,
        medicineName: medicine.medicineName,
        productCode: medicine.productCode,
        imageBlob: medicine.imageFile,
        thumbnailDataUrl: medicine.thumbnailDataUrl,
        fileName: medicine.fileName,
        fileSize: medicine.fileSize,
        mimeType: medicine.mimeType,
        width: medicine.width,
        height: medicine.height,
        selected: medicine.selected,
        source: medicine.source,
        createdAt: medicine.createdAt,
      };
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Graceful no-op if IndexedDB is blocked in private mode
  }
}

export async function saveAllMedicines(medicines: Medicine[]): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDICINES, "readwrite");
      const store = tx.objectStore(STORE_MEDICINES);
      store.clear();
      for (const medicine of medicines) {
        const record: StoredMedicineRecord = {
          id: medicine.id,
          medicineName: medicine.medicineName,
          productCode: medicine.productCode,
          imageBlob: medicine.imageFile,
          thumbnailDataUrl: medicine.thumbnailDataUrl,
          fileName: medicine.fileName,
          fileSize: medicine.fileSize,
          mimeType: medicine.mimeType,
          width: medicine.width,
          height: medicine.height,
          selected: medicine.selected,
          source: medicine.source,
          createdAt: medicine.createdAt,
        };
        store.put(record);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful no-op
  }
}

export async function deleteMedicineRecord(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDICINES, "readwrite");
      const req = tx.objectStore(STORE_MEDICINES).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Graceful no-op
  }
}

export async function clearStoredMedicines(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDICINES, "readwrite");
      const req = tx.objectStore(STORE_MEDICINES).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Graceful no-op
  }
}

export async function saveGeneratedArtifact(artifact: StoredArtifactRecord): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTIFACTS, "readwrite");
      const req = tx.objectStore(STORE_ARTIFACTS).put(artifact);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    localStorage.setItem(LS_LATEST_ID, artifact.id);
  } catch {
    // Graceful no-op
  }
}

export async function loadGeneratedArtifact(id: string): Promise<StoredArtifactRecord | null> {
  try {
    const db = await openDatabase();
    return await new Promise<StoredArtifactRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTIFACTS, "readonly");
      const req = tx.objectStore(STORE_ARTIFACTS).get(id);
      req.onsuccess = () => resolve((req.result as StoredArtifactRecord) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function loadLatestGeneratedArtifact(): Promise<StoredArtifactRecord | null> {
  if (typeof window === "undefined") return null;
  const latestId = localStorage.getItem(LS_LATEST_ID);
  if (!latestId) return null;
  return loadGeneratedArtifact(latestId);
}

export async function deleteGeneratedArtifact(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTIFACTS, "readwrite");
      const req = tx.objectStore(STORE_ARTIFACTS).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    if (typeof window !== "undefined" && localStorage.getItem(LS_LATEST_ID) === id) {
      localStorage.removeItem(LS_LATEST_ID);
    }
  } catch {
    // Graceful no-op
  }
}

export async function clearGeneratedArtifacts(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ARTIFACTS, "readwrite");
      const req = tx.objectStore(STORE_ARTIFACTS).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    if (typeof window !== "undefined") {
      localStorage.removeItem(LS_LATEST_ID);
    }
  } catch {
    // Graceful no-op
  }
}

export function loadLocalAppSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_APP_SETTINGS;
  try {
    const raw = localStorage.getItem(LS_APP_SETTINGS);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      maxUploadCount: parsed.maxUploadCount ?? DEFAULT_APP_SETTINGS.maxUploadCount,
      maxFileSizeMb: parsed.maxFileSizeMb ?? DEFAULT_APP_SETTINGS.maxFileSizeMb,
      defaultCollageSettings: {
        ...DEFAULT_COLLAGE_SETTINGS,
        ...(parsed.defaultCollageSettings ?? {}),
      },
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveLocalAppSettings(settings: AppSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_APP_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalCollageSettings(): CollageSettings {
  if (typeof window === "undefined") return DEFAULT_COLLAGE_SETTINGS;
  try {
    const raw = localStorage.getItem(LS_COLLAGE_SETTINGS);
    if (!raw) return loadLocalAppSettings().defaultCollageSettings;
    const parsed = JSON.parse(raw) as Partial<CollageSettings>;
    return { ...DEFAULT_COLLAGE_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_COLLAGE_SETTINGS;
  }
}

export function saveLocalCollageSettings(settings: CollageSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_COLLAGE_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalHistory(): GenerationHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GenerationHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalHistory(entries: GenerationHistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_HISTORY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}
