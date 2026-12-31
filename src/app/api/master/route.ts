import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  getMasterDataStore,
  type BomComponent,
  type ItemType,
  type LocationType,
  type RecordStatus,
} from "@/lib/master-data";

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
  return NextResponse.json({
    ok: true,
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

    if (id) {
      const idx = store.items.findIndex((i) => i.id === id);
      if (idx === -1) {
        return NextResponse.json({ ok: false, message: "Item not found." }, { status: 404 });
      }
      store.items[idx] = {
        ...store.items[idx],
        code,
        name,
        type,
        unit,
        reorderLevel,
        defaultSupplier,
        status,
      };
      return NextResponse.json({ ok: true, items: store.items });
    }

    if (store.items.some((i) => i.code.toLowerCase() === code.toLowerCase())) {
      return NextResponse.json(
        { ok: false, message: `Item code "${code}" already exists.` },
        { status: 409 }
      );
    }

    store.items.unshift({
      id: `item-${Date.now()}`,
      code,
      name,
      type,
      unit,
      reorderLevel,
      defaultSupplier,
      status: "Active",
      createdAt: todayStr(),
    });
    return NextResponse.json({ ok: true, items: store.items });
  }

  if (action === "toggleItemStatus") {
    const id = String(body.id || "").trim();
    const item = store.items.find((i) => i.id === id);
    if (!item) {
      return NextResponse.json({ ok: false, message: "Item not found." }, { status: 404 });
    }
    item.status = item.status === "Active" ? "Inactive" : "Active";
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

    if (id) {
      const idx = store.locations.findIndex((l) => l.id === id);
      if (idx === -1) {
        return NextResponse.json({ ok: false, message: "Location not found." }, { status: 404 });
      }
      store.locations[idx] = {
        ...store.locations[idx],
        code,
        name,
        type,
        description,
        status,
      };
      return NextResponse.json({ ok: true, locations: store.locations });
    }

    if (store.locations.some((l) => l.code.toLowerCase() === code.toLowerCase())) {
      return NextResponse.json(
        { ok: false, message: `Location code "${code}" already exists.` },
        { status: 409 }
      );
    }

    store.locations.push({
      id: `loc-${Date.now()}`,
      code,
      name,
      type,
      description,
      status: "Active",
      createdAt: todayStr(),
    });
    return NextResponse.json({ ok: true, locations: store.locations });
  }

  if (action === "toggleLocationStatus") {
    const id = String(body.id || "").trim();
    const loc = store.locations.find((l) => l.id === id);
    if (!loc) {
      return NextResponse.json({ ok: false, message: "Location not found." }, { status: 404 });
    }
    loc.status = loc.status === "Active" ? "Inactive" : "Active";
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

    store.boms.unshift({
      id: `bom-${Date.now()}`,
      bomCode,
      finishedItemCode,
      finishedItemName,
      components,
      status: "Active",
      createdAt: todayStr(),
    });
    return NextResponse.json({ ok: true, boms: store.boms });
  }

  if (action === "toggleBomStatus") {
    const id = String(body.id || "").trim();
    const bom = store.boms.find((b) => b.id === id);
    if (!bom) {
      return NextResponse.json({ ok: false, message: "BOM not found." }, { status: 404 });
    }
    bom.status = bom.status === "Active" ? "Inactive" : "Active";
    return NextResponse.json({ ok: true, boms: store.boms });
  }

  return NextResponse.json({ ok: false, message: "Unknown action." }, { status: 400 });
}
