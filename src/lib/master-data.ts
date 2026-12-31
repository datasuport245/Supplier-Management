export type ItemType = "Raw Material" | "WIP" | "Finished Good" | "Consumable";
export type LocationType = "Raw Store" | "Shop Floor" | "FG Store" | "Rejection Area";
export type RecordStatus = "Active" | "Inactive";

export interface MasterItem {
  id: string;
  code: string;
  name: string;
  type: ItemType;
  unit: string;
  reorderLevel: number;
  defaultSupplier: string;
  status: RecordStatus;
  createdAt: string;
}

export interface MasterLocation {
  id: string;
  code: string;
  name: string;
  type: LocationType;
  description: string;
  status: RecordStatus;
  createdAt: string;
}

export interface BomComponent {
  itemCode: string;
  itemName: string;
  qtyPerUnit: number;
  unit: string;
}

export interface BomRecord {
  id: string;
  bomCode: string;
  finishedItemCode: string;
  finishedItemName: string;
  components: BomComponent[];
  status: RecordStatus;
  createdAt: string;
}

interface MasterDataStore {
  items: MasterItem[];
  locations: MasterLocation[];
  boms: BomRecord[];
}

const INITIAL_STORE: MasterDataStore = {
  items: [
    {
      id: "item-1",
      code: "RM-101",
      name: "CRCA Sheet Metal Coil (1.6mm)",
      type: "Raw Material",
      unit: "kg",
      reorderLevel: 500,
      defaultSupplier: "Apex Sheet Metal Works",
      status: "Active",
      createdAt: "2026-12-28",
    },
    {
      id: "item-2",
      code: "RM-102",
      name: "EN8 Alloy Steel Round Bar (25mm)",
      type: "Raw Material",
      unit: "kg",
      reorderLevel: 300,
      defaultSupplier: "Haryana Forgings & Castings",
      status: "Active",
      createdAt: "2026-12-28",
    },
    {
      id: "item-3",
      code: "RM-103",
      name: "M8 High-Tensile Flange Bolt",
      type: "Raw Material",
      unit: "pcs",
      reorderLevel: 1000,
      defaultSupplier: "Precision Engineering Pvt. Ltd.",
      status: "Active",
      createdAt: "2026-12-29",
    },
    {
      id: "item-4",
      code: "WIP-201",
      name: "Stamped Bracket Blank",
      type: "WIP",
      unit: "pcs",
      reorderLevel: 150,
      defaultSupplier: "In-House",
      status: "Active",
      createdAt: "2026-12-29",
    },
    {
      id: "item-5",
      code: "FG-301",
      name: "Brake Bracket Assembly",
      type: "Finished Good",
      unit: "pcs",
      reorderLevel: 100,
      defaultSupplier: "In-House",
      status: "Active",
      createdAt: "2026-12-30",
    },
    {
      id: "item-6",
      code: "CN-401",
      name: "CNC Cutting Coolant Oil",
      type: "Consumable",
      unit: "L",
      reorderLevel: 40,
      defaultSupplier: "Precision Engineering Pvt. Ltd.",
      status: "Active",
      createdAt: "2026-12-30",
    },
  ],
  locations: [
    {
      id: "loc-1",
      code: "LOC-RM",
      name: "Raw Material Store",
      type: "Raw Store",
      description: "Primary storage for incoming steel, coils, fasteners, and consumables.",
      status: "Active",
      createdAt: "2026-12-28",
    },
    {
      id: "loc-2",
      code: "LOC-SF",
      name: "Main Shop Floor",
      type: "Shop Floor",
      description: "Active machining, stamping, and assembly production area.",
      status: "Active",
      createdAt: "2026-12-28",
    },
    {
      id: "loc-3",
      code: "LOC-FG",
      name: "Finished Goods Store",
      type: "FG Store",
      description: "Quality-cleared finished parts ready for dispatch.",
      status: "Active",
      createdAt: "2026-12-28",
    },
    {
      id: "loc-4",
      code: "LOC-RJ",
      name: "Rejection / Scrap Area",
      type: "Rejection Area",
      description: "Quarantine zone for rejected incoming lots and production scrap.",
      status: "Active",
      createdAt: "2026-12-28",
    },
  ],
  boms: [
    {
      id: "bom-1",
      bomCode: "BOM-FG301",
      finishedItemCode: "FG-301",
      finishedItemName: "Brake Bracket Assembly",
      components: [
        {
          itemCode: "RM-101",
          itemName: "CRCA Sheet Metal Coil (1.6mm)",
          qtyPerUnit: 1.2,
          unit: "kg",
        },
        {
          itemCode: "RM-103",
          itemName: "M8 High-Tensile Flange Bolt",
          qtyPerUnit: 4,
          unit: "pcs",
        },
      ],
      status: "Active",
      createdAt: "2026-12-30",
    },
  ],
};

const globalForMaster = globalThis as typeof globalThis & {
  __yftMasterData?: MasterDataStore;
};

export function getMasterDataStore(): MasterDataStore {
  if (!globalForMaster.__yftMasterData) {
    globalForMaster.__yftMasterData = {
      items: INITIAL_STORE.items.map((item) => ({ ...item })),
      locations: INITIAL_STORE.locations.map((loc) => ({ ...loc })),
      boms: INITIAL_STORE.boms.map((bom) => ({
        ...bom,
        components: bom.components.map((c) => ({ ...c })),
      })),
    };
  }
  return globalForMaster.__yftMasterData;
}
