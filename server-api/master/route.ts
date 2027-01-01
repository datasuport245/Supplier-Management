import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  getMasterDataStore,
  type BomComponent,
  type BomRecord,
  type ItemType,
  type LocationType,
  type MasterItem,
  type MasterLocation,
  type RecordStatus,
} from "@/lib/master-data";
import { isFirebaseConfigured } from "@/lib/firebase";
import {
  fetchMasterFromFirestore,
  saveBomToFirestore,
  saveItemToFirestore,
  saveLocationToFirestore,
  seedMasterToFirestore,
  updateBomStatusInFirestore,
  updateItemStatusInFirestore,
  updateLocationStatusInFirestore,
} from "@/lib/firebase-db";

export const dynamic = "force-dynamic";

const ITEM_TYPES: ItemType[] = ["Raw Material", "WIP", "Finished Good", "Consumable"];
const LOCATION_TYPES: LocationType[] = [
  "Raw Store",
  "Shop Floor",
  "FG Store",
  "Rejection Area",
];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export async function GET() {
  const authed = await isAuthenticated();
  if (!authed) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  const store = getMasterDataStore();

  if (isFirebaseConfigured()) {
    try {
      const fsData = await fetchMasterFromFirestore();
      if (fsData && (fsData.items.length || fsData.locations.length || fsData.boms.length)) {
        // Keep in-memory mirror aligned with Firestore
        store.items = fsData.items;
        store.locations = fsData.locations;
        store.boms = fsData.boms;
        return NextResponse.json({
          ok: true,
          source: "firebase",
          items: fsData.items,
          locations: fsData.locations,
          boms: fsData.boms,
        });
      }

      // First run with empty Firestore: auto-seed initial master lists into Firestore
      await seedMasterToFirestore({
        items: store.items,
        locations: store.locations,
        boms: store.boms,
      });

      return NextResponse.json({
        ok: true,
        source: "firebase",
        seeded: true,
        items: store.items,
        locations: store.locations,
        boms: store.boms,
      });
    } catch (err) {
      return NextResponse.json({
        ok: true,
        source: "preview",
        warning: err instanceof Error ? err.message : "Unable to read/write Firestore.",
        items: store.items,
        locations: store.locations,
        boms: store.boms,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    source: "preview",
    items: store.items,
    locations: store.locations,
    boms: store.boms,
  });
}

export async function POST(req: Request) {
  const authed = await isAuthenticated();
  if (!authed) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON body" }, { status: 400 });
  }

  const action = String(body.action || "").trim();
  const store = getMasterDataStore();
  const firebaseEnabled = isFirebaseConfigured();

  // ---------------- SYNC / SEED ALL ----------------
  if (action === "seedAll") {
    if (!firebaseEnabled) {
      return NextResponse.json(
        { ok: false, message: "Firebase is not configured." },
        { status: 400 }
      );
    }
    try {
      await seedMasterToFirestore({
        items: store.items,
        locations: store.locations,
        boms: store.boms,
      });
      return NextResponse.json({
        ok: true,
        source: "firebase",
        message: "Master lists saved to Firestore.",
        items: store.items,
        locations: store.locations,
        boms: store.boms,
      });
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          message: err instanceof Error ? err.message : "Failed to save master lists to Firestore.",
        },
        { status: 500 }
      );
    }
  }

  // ---------------- ITEMS ----------------
  if (action === "upsertItem") {
    const id = String(body.id || "").trim();
    const code = String(body.code || "").trim().toUpperCase();
    const name = String(body.name || "").trim();
    const type = String(body.type || "Raw Material").trim() as ItemType;
    const unit = String(body.unit || "pcs").trim();
    const reorderLevel = Math.max(0, Number(body.reorderLevel) || 0);
    const defaultSupplier = String(body.defaultSupplier || "").trim() || "—";
    const status: RecordStatus = body.status === "Inactive" ? "Inactive" : "Active";

    if (!code || !name) {
      return NextResponse.json(
        { ok: false, message: "Item code and name are required." },
        { status: 400 }
      );
    }
    if (!ITEM_TYPES.includes(type)) {
      return NextResponse.json({ ok: false, message: "Invalid item type." }, { status: 400 });
    }

    let savedItem: MasterItem;
    if (id) {
      const idx = store.items.findIndex((i) => i.id === id);
      if (idx === -1) {
        return NextResponse.json({ ok: false, message: "Item not found." }, { status: 404 });
      }
      savedItem = {
        ...store.items[idx],
        code,
        name,
        type,
        unit,
        reorderLevel,
        defaultSupplier,
        status,
      };
      store.items[idx] = savedItem;
    } else {
      if (store.items.some((i) => i.code.toLowerCase() === code.toLowerCase())) {
        return NextResponse.json(
          { ok: false, message: `Item code "${code}" already exists.` },
          { status: 409 }
        );
      }
      savedItem = {
        id: `item-${Date.now()}`,
        code,
        name,
        type,
        unit,
        reorderLevel,
        defaultSupplier,
        status: "Active",
        createdAt: todayStr(),
      };
      store.items.unshift(savedItem);
    }

    if (firebaseEnabled) {
      try {
        await saveItemToFirestore(savedItem);
      } catch (err) {
        return NextResponse.json(
          {
            ok: false,
            message: err instanceof Error ? err.message : "Failed to save item to Firestore.",
          },
          { status: 500 }
        );
      }
    }
    return NextResponse.json({ ok: true, items: store.items });
  }

  if (action === "toggleItemStatus") {
    const id = String(body.id || "").trim();
    const item = store.items.find((i) => i.id === id);
    if (!item) {
      return NextResponse.json({ ok: false, message: "Item not found." }, { status: 404 });
    }
    item.status = item.status === "Active" ? "Inactive" : "Active";
    if (firebaseEnabled) {
      try {
        await updateItemStatusInFirestore(id, item.status);
      } catch (err) {
        return NextResponse.json(
          {
            ok: false,
            message: err instanceof Error ? err.message : "Failed to update item in Firestore.",
          },
          { status: 500 }
        );
      }
    }
    return NextResponse.json({ ok: true, items: store.items });
  }

  // ---------------- LOCATIONS ----------------
  if (action === "upsertLocation") {
    const id = String(body.id || "").trim();
    const code = String(body.code || "").trim().toUpperCase();
    const name = String(body.name || "").trim();
    const type = String(body.type || "Raw Store").trim() as LocationType;
    const description = String(body.description || "").trim();
    const status: RecordStatus = body.status === "Inactive" ? "Inactive" : "Active";

    if (!code || !name) {
      return NextResponse.json(
        { ok: false, message: "Location code and name are required." },
        { status: 400 }
      );
    }
    if (!LOCATION_TYPES.includes(type)) {
      return NextResponse.json({ ok: false, message: "Invalid location type." }, { status: 400 });
    }

    let savedLoc: MasterLocation;
    if (id) {
      const idx = store.locations.findIndex((l) => l.id === id);
      if (idx === -1) {
        return NextResponse.json({ ok: false, message: "Location not found." }, { status: 404 });
      }
      savedLoc = {
        ...store.locations[idx],
        code,
        name,
        type,
        description,
        status,
      };
      store.locations[idx] = savedLoc;
    } else {
      if (store.locations.some((l) => l.code.toLowerCase() === code.toLowerCase())) {
        return NextResponse.json(
          { ok: false, message: `Location code "${code}" already exists.` },
          { status: 409 }
        );
      }
      savedLoc = {
        id: `loc-${Date.now()}`,
        code,
        name,
        type,
        description,
        status: "Active",
        createdAt: todayStr(),
      };
      store.locations.push(savedLoc);
    }

    if (firebaseEnabled) {
      try {
        await saveLocationToFirestore(savedLoc);
      } catch (err) {
        return NextResponse.json(
          {
            ok: false,
            message: err instanceof Error ? err.message : "Failed to save location to Firestore.",
          },
          { status: 500 }
        );
      }
    }
    return NextResponse.json({ ok: true, locations: store.locations });
  }

  if (action === "toggleLocationStatus") {
    const id = String(body.id || "").trim();
    const loc = store.locations.find((l) => l.id === id);
    if (!loc) {
      return NextResponse.json({ ok: false, message: "Location not found." }, { status: 404 });
    }
    loc.status = loc.status === "Active" ? "Inactive" : "Active";
    if (firebaseEnabled) {
      try {
        await updateLocationStatusInFirestore(id, loc.status);
      } catch (err) {
        return NextResponse.json(
          {
            ok: false,
            message: err instanceof Error ? err.message : "Failed to update location in Firestore.",
          },
          { status: 500 }
        );
      }
    }
    return NextResponse.json({ ok: true, locations: store.locations });
  }

  // ---------------- BOM ----------------
  if (action === "createBom") {
    const bomCode = String(body.bomCode || "").trim().toUpperCase();
    const finishedItemCode = String(body.finishedItemCode || "").trim().toUpperCase();
    const rawComponents = Array.isArray(body.components) ? body.components : [];

    if (!bomCode || !finishedItemCode) {
      return NextResponse.json(
        { ok: false, message: "BOM code and finished product are required." },
        { status: 400 }
      );
    }

    const finishedItem = store.items.find((i) => i.code === finishedItemCode);
    const finishedItemName = finishedItem ? finishedItem.name : finishedItemCode;

    const components: BomComponent[] = rawComponents
      .map((raw): BomComponent | null => {
        if (!raw || typeof raw !== "object") return null;
        const obj = raw as Record<string, unknown>;
        const itemCode = String(obj.itemCode || "").trim().toUpperCase();
        const qtyPerUnit = Number(obj.qtyPerUnit);
        if (!itemCode || !qtyPerUnit || qtyPerUnit <= 0) return null;
        const matched = store.items.find((i) => i.code === itemCode);
        return {
          itemCode,
          itemName: matched ? matched.name : itemCode,
          qtyPerUnit,
          unit: matched ? matched.unit : String(obj.unit || "pcs"),
        };
      })
      .filter((c): c is BomComponent => c !== null);

    if (components.length === 0) {
      return NextResponse.json(
        { ok: false, message: "Add at least one raw material component with valid quantity." },
        { status: 400 }
      );
    }

    if (store.boms.some((b) => b.bomCode.toLowerCase() === bomCode.toLowerCase())) {
      return NextResponse.json(
        { ok: false, message: `BOM code "${bomCode}" already exists.` },
        { status: 409 }
      );
    }

    const newBom: BomRecord = {
      id: `bom-${Date.now()}`,
      bomCode,
      finishedItemCode,
      finishedItemName,
      components,
      status: "Active",
      createdAt: todayStr(),
    };
    store.boms.unshift(newBom);

    if (firebaseEnabled) {
      try {
        await saveBomToFirestore(newBom);
      } catch (err) {
        return NextResponse.json(
          {
            ok: false,
            message: err instanceof Error ? err.message : "Failed to save BOM to Firestore.",
          },
          { status: 500 }
        );
      }
    }
    return NextResponse.json({ ok: true, boms: store.boms });
  }

  if (action === "toggleBomStatus") {
    const id = String(body.id || "").trim();
    const bom = store.boms.find((b) => b.id === id);
    if (!bom) {
      return NextResponse.json({ ok: false, message: "BOM not found." }, { status: 404 });
    }
    bom.status = bom.status === "Active" ? "Inactive" : "Active";
    if (firebaseEnabled) {
      try {
        await updateBomStatusInFirestore(id, bom.status);
      } catch (err) {
        return NextResponse.json(
          {
            ok: false,
            message: err instanceof Error ? err.message : "Failed to update BOM in Firestore.",
          },
          { status: 500 }
        );
      }
    }
    return NextResponse.json({ ok: true, boms: store.boms });
  }

  return NextResponse.json({ ok: false, message: "Unknown action." }, { status: 400 });
}
