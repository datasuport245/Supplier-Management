import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import type { ApprovalStatus, SupplierRow } from "@/lib/suppliers";
import type { BomRecord, MasterItem, MasterLocation } from "@/lib/master-data";

// Collection names in Cloud Firestore
export const COLLECTIONS = {
  suppliers: "suppliers",
  items: "master_items",
  locations: "master_locations",
  boms: "master_boms",
} as const;

// Helper to ensure Google Drive PDF/document links open properly
export function normalizeDriveUrl(url: string): string {
  const trimmed = String(url || "").trim();
  if (!trimmed) return "";
  // Already a Drive file/folder URL
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (fileMatch) {
    return `https://drive.google.com/file/d/${fileMatch[1]}/view`;
  }
  const openMatch = trimmed.match(/drive\.google\.com\/open\?id=([^&]+)/i);
  if (openMatch) {
    return `https://drive.google.com/file/d/${openMatch[1]}/view`;
  }
  return trimmed;
}

// Convert a Google Drive PDF link into an embeddable preview link if needed
export function getDrivePreviewUrl(url: string): string {
  const trimmed = String(url || "").trim();
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (fileMatch) {
    return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
  }
  const openMatch = trimmed.match(/drive\.google\.com\/open\?id=([^&]+)/i);
  if (openMatch) {
    return `https://drive.google.com/file/d/${openMatch[1]}/preview`;
  }
  return trimmed;
}

function docIdFromSrNo(srNo: string): string {
  return srNo.trim().replace(/[\/\\?#%\[\]\s]+/g, "_");
}

// ---------------- SUPPLIERS & APPROVAL ----------------

export async function fetchSuppliersFromFirestore(): Promise<SupplierRow[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const snap = await getDocs(collection(db, COLLECTIONS.suppliers));
  return snap.docs.map((d) => d.data() as SupplierRow);
}

export async function saveSupplierApprovalToFirestore(params: {
  srNo: string;
  approvalStatus: ApprovalStatus;
  approvalRemark: string;
  approvedAt: string;
}): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  const ref = doc(db, COLLECTIONS.suppliers, docIdFromSrNo(params.srNo));
  await setDoc(
    ref,
    {
      srNo: params.srNo,
      approvalStatus: params.approvalStatus,
      approvalRemark: params.approvalRemark,
      approvedAt: params.approvedAt,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return true;
}

// ---------------- MASTER LISTS (Items, Locations, BOM) ----------------

export async function fetchMasterFromFirestore(): Promise<{
  items: MasterItem[];
  locations: MasterLocation[];
  boms: BomRecord[];
} | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const [itemsSnap, locsSnap, bomsSnap] = await Promise.all([
    getDocs(collection(db, COLLECTIONS.items)),
    getDocs(collection(db, COLLECTIONS.locations)),
    getDocs(collection(db, COLLECTIONS.boms)),
  ]);

  return {
    items: itemsSnap.docs.map((d) => d.data() as MasterItem),
    locations: locsSnap.docs.map((d) => d.data() as MasterLocation),
    boms: bomsSnap.docs.map((d) => d.data() as BomRecord),
  };
}

export async function saveItemToFirestore(item: MasterItem): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await setDoc(doc(db, COLLECTIONS.items, item.id), item, { merge: true });
  return true;
}

export async function updateItemStatusInFirestore(
  id: string,
  status: "Active" | "Inactive"
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await updateDoc(doc(db, COLLECTIONS.items, id), { status });
  return true;
}

export async function saveLocationToFirestore(loc: MasterLocation): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await setDoc(doc(db, COLLECTIONS.locations, loc.id), loc, { merge: true });
  return true;
}

export async function updateLocationStatusInFirestore(
  id: string,
  status: "Active" | "Inactive"
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await updateDoc(doc(db, COLLECTIONS.locations, id), { status });
  return true;
}

export async function saveBomToFirestore(bom: BomRecord): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await setDoc(doc(db, COLLECTIONS.boms, bom.id), bom, { merge: true });
  return true;
}

export async function updateBomStatusInFirestore(
  id: string,
  status: "Active" | "Inactive"
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await updateDoc(doc(db, COLLECTIONS.boms, id), { status });
  return true;
}

export async function seedMasterToFirestore(data: {
  items: MasterItem[];
  locations: MasterLocation[];
  boms: BomRecord[];
}): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;

  await Promise.all([
    ...data.items.map((item) =>
      setDoc(doc(db, COLLECTIONS.items, item.id), item, { merge: true })
    ),
    ...data.locations.map((loc) =>
      setDoc(doc(db, COLLECTIONS.locations, loc.id), loc, { merge: true })
    ),
    ...data.boms.map((bom) =>
      setDoc(doc(db, COLLECTIONS.boms, bom.id), bom, { merge: true })
    ),
  ]);

  return true;
}
