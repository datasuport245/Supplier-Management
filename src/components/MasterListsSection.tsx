"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizeApprovalStatus, type SupplierRow } from "@/lib/suppliers";
import type {
  BomComponent,
  BomRecord,
  ItemType,
  LocationType,
  MasterItem,
  MasterLocation,
} from "@/lib/master-data";
import {
  fetchMasterFromFirestore,
  fetchSuppliersFromFirestore,
  saveBomToFirestore,
  saveItemToFirestore,
  saveLocationToFirestore,
  updateBomStatusInFirestore,
  updateItemStatusInFirestore,
  updateLocationStatusInFirestore,
} from "@/lib/firebase-db";

type MasterTab = "suppliers" | "items" | "locations" | "bom";

interface MasterListsSectionProps {
  onGoToApproval?: () => void;
}

const ITEM_TYPES: ItemType[] = ["Raw Material", "WIP", "Finished Good", "Consumable"];
const LOCATION_TYPES: LocationType[] = [
  "Raw Store",
  "Shop Floor",
  "FG Store",
  "Rejection Area",
];

export default function MasterListsSection({ onGoToApproval }: MasterListsSectionProps) {
  const [activeTab, setActiveTab] = useState<MasterTab>("suppliers");
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [items, setItems] = useState<MasterItem[]>([]);
  const [locations, setLocations] = useState<MasterLocation[]>([]);
  const [boms, setBoms] = useState<BomRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [itemTypeFilter, setItemTypeFilter] = useState<"All" | ItemType>("All");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierRow | null>(null);

  // Item modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemType, setItemType] = useState<ItemType>("Raw Material");
  const [itemUnit, setItemUnit] = useState("pcs");
  const [itemReorder, setItemReorder] = useState("100");
  const [itemSupplier, setItemSupplier] = useState("");

  // Location modal state
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLocId, setEditingLocId] = useState("");
  const [locCode, setLocCode] = useState("");
  const [locName, setLocName] = useState("");
  const [locType, setLocType] = useState<LocationType>("Raw Store");
  const [locDesc, setLocDesc] = useState("");

  // BOM modal state
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [bomCode, setBomCode] = useState("");
  const [bomFinishedCode, setBomFinishedCode] = useState("");
  const [bomComponents, setBomComponents] = useState<{ itemCode: string; qtyPerUnit: string }[]>([
    { itemCode: "", qtyPerUnit: "1" },
  ]);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [fsMaster, fsSup] = await Promise.all([
        fetchMasterFromFirestore(),
        fetchSuppliersFromFirestore(),
      ]);
      const allSup: SupplierRow[] = Array.isArray(fsSup) ? fsSup : [];
      setSuppliers(
        allSup.filter((s) => normalizeApprovalStatus(s.approvalStatus) === "Accepted")
      );
      setItems(fsMaster?.items || []);
      setLocations(fsMaster?.locations || []);
      setBoms(fsMaster?.boms || []);
    } catch {
      setFeedback({ type: "error", text: "Failed to load master lists from Firestore." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      [s.srNo, s.supplierName, s.city, s.state, s.contactPerson, s.gstNo, s.industry].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      )
    );
  }, [suppliers, search]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (itemTypeFilter !== "All" && item.type !== itemTypeFilter) return false;
      if (!q) return true;
      return [item.code, item.name, item.type, item.defaultSupplier].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, itemTypeFilter, search]);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((loc) =>
      [loc.code, loc.name, loc.type, loc.description].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      )
    );
  }, [locations, search]);

  const filteredBoms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return boms;
    return boms.filter((bom) =>
      [
        bom.bomCode,
        bom.finishedItemCode,
        bom.finishedItemName,
        ...bom.components.map((c) => `${c.itemCode} ${c.itemName}`),
      ].some((v) => String(v ?? "").toLowerCase().includes(q))
    );
  }, [boms, search]);

  function openNewItem() {
    setEditingItemId("");
    setItemCode("");
    setItemName("");
    setItemType("Raw Material");
    setItemUnit("pcs");
    setItemReorder("100");
    setItemSupplier(suppliers[0]?.supplierName || "");
    setItemModalOpen(true);
  }

  function openEditItem(item: MasterItem) {
    setEditingItemId(item.id);
    setItemCode(item.code);
    setItemName(item.name);
    setItemType(item.type);
    setItemUnit(item.unit);
    setItemReorder(String(item.reorderLevel));
    setItemSupplier(item.defaultSupplier === "—" ? "" : item.defaultSupplier);
    setItemModalOpen(true);
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const code = itemCode.trim().toUpperCase();
      const name = itemName.trim();
      if (!code || !name) throw new Error("Item code and name are required.");
      const existing = editingItemId ? items.find((i) => i.id === editingItemId) : undefined;
      const saved: MasterItem = {
        id: editingItemId || `item-${Date.now()}`,
        code,
        name,
        type: itemType,
        unit: itemUnit.trim() || "pcs",
        reorderLevel: Math.max(0, Number(itemReorder) || 0),
        defaultSupplier: itemSupplier.trim() || "—",
        status: existing?.status || "Active",
        createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
      };
      await saveItemToFirestore(saved);
      setItems((prev) =>
        editingItemId ? prev.map((i) => (i.id === editingItemId ? saved : i)) : [saved, ...prev]
      );
      setItemModalOpen(false);
      setFeedback({
        type: "success",
        text: editingItemId ? "Item updated in Firestore." : `Item "${code}" added to Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save item.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(
    action: "toggleItemStatus" | "toggleLocationStatus" | "toggleBomStatus",
    id: string
  ) {
    try {
      if (action === "toggleItemStatus") {
        const target = items.find((i) => i.id === id);
        if (!target) return;
        const next = target.status === "Active" ? "Inactive" : "Active";
        await updateItemStatusInFirestore(id, next);
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: next } : i)));
      } else if (action === "toggleLocationStatus") {
        const target = locations.find((l) => l.id === id);
        if (!target) return;
        const next = target.status === "Active" ? "Inactive" : "Active";
        await updateLocationStatusInFirestore(id, next);
        setLocations((prev) => prev.map((l) => (l.id === id ? { ...l, status: next } : l)));
      } else {
        const target = boms.find((b) => b.id === id);
        if (!target) return;
        const next = target.status === "Active" ? "Inactive" : "Active";
        await updateBomStatusInFirestore(id, next);
        setBoms((prev) => prev.map((b) => (b.id === id ? { ...b, status: next } : b)));
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Status update failed.",
      });
    }
  }

  function openNewLocation() {
    setEditingLocId("");
    setLocCode("");
    setLocName("");
    setLocType("Raw Store");
    setLocDesc("");
    setLocModalOpen(true);
  }

  function openEditLocation(loc: MasterLocation) {
    setEditingLocId(loc.id);
    setLocCode(loc.code);
    setLocName(loc.name);
    setLocType(loc.type);
    setLocDesc(loc.description);
    setLocModalOpen(true);
  }

  async function saveLocation(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const code = locCode.trim().toUpperCase();
      const name = locName.trim();
      if (!code || !name) throw new Error("Location code and name are required.");
      const existing = editingLocId ? locations.find((l) => l.id === editingLocId) : undefined;
      const saved: MasterLocation = {
        id: editingLocId || `loc-${Date.now()}`,
        code,
        name,
        type: locType,
        description: locDesc.trim(),
        status: existing?.status || "Active",
        createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
      };
      await saveLocationToFirestore(saved);
      setLocations((prev) =>
        editingLocId ? prev.map((l) => (l.id === editingLocId ? saved : l)) : [...prev, saved]
      );
      setLocModalOpen(false);
      setFeedback({
        type: "success",
        text: editingLocId ? "Location updated in Firestore." : `Location "${code}" added.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save location.",
      });
    } finally {
      setSaving(false);
    }
  }

  function openNewBom() {
    const firstFg = items.find((i) => i.type === "Finished Good");
    const firstRm = items.find((i) => i.type === "Raw Material");
    setBomCode("");
    setBomFinishedCode(firstFg?.code || items[0]?.code || "");
    setBomComponents([{ itemCode: firstRm?.code || items[0]?.code || "", qtyPerUnit: "1" }]);
    setBomModalOpen(true);
  }

  async function saveBom(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const code = bomCode.trim().toUpperCase();
      const finishedCode = bomFinishedCode.trim().toUpperCase();
      if (!code || !finishedCode) throw new Error("BOM code and finished product are required.");
      const finishedItem = items.find((i) => i.code === finishedCode);
      const components: BomComponent[] = bomComponents
        .map((c) => {
          const itemCodeVal = c.itemCode.trim().toUpperCase();
          const qty = Number(c.qtyPerUnit);
          if (!itemCodeVal || !qty || qty <= 0) return null;
          const matched = items.find((i) => i.code === itemCodeVal);
          return {
            itemCode: itemCodeVal,
            itemName: matched ? matched.name : itemCodeVal,
            qtyPerUnit: qty,
            unit: matched ? matched.unit : "pcs",
          };
        })
        .filter((c): c is BomComponent => c !== null);
      if (components.length === 0) {
        throw new Error("Add at least one raw material component with valid quantity.");
      }
      const newBom: BomRecord = {
        id: `bom-${Date.now()}`,
        bomCode: code,
        finishedItemCode: finishedCode,
        finishedItemName: finishedItem ? finishedItem.name : finishedCode,
        components,
        status: "Active",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      await saveBomToFirestore(newBom);
      setBoms((prev) => [newBom, ...prev]);
      setBomModalOpen(false);
      setFeedback({ type: "success", text: `BOM "${code}" created in Firestore.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not create BOM.",
      });
    } finally {
      setSaving(false);
    }
  }

  const activeItemsCount = items.filter((i) => i.status === "Active").length;
  const activeLocCount = locations.filter((l) => l.status === "Active").length;
  const activeBomCount = boms.filter((b) => b.status === "Active").length;

  return (
    <div className="srf-root">
      <div className="srf-page-head">
        <div>
          <span className="srf-eyebrow">Phase 1 • Base Setup</span>
          <h1>Master Lists</h1>
          <p className="srf-page-sub">
            Approved suppliers, items/parts catalog, store locations, and bill of materials (BOM).
          </p>
        </div>

        <div className="appr-head-actions">
          <span className="module-badge badge-progress">
            <span className="live-dot-amber" />
            Temporary Preview Storage
          </span>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="srf-refresh-btn"
          >
            <svg
              className={loading ? "live-spin" : undefined}
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            <span>{loading ? "Syncing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="appr-kpi-grid">
        <div className="appr-kpi-card is-accepted">
          <span className="appr-kpi-label">Approved Suppliers</span>
          <strong className="appr-kpi-value">{suppliers.length}</strong>
        </div>
        <div className="appr-kpi-card">
          <span className="appr-kpi-label">Active Items / Parts</span>
          <strong className="appr-kpi-value">{activeItemsCount}</strong>
        </div>
        <div className="appr-kpi-card is-pending">
          <span className="appr-kpi-label">Stores / Locations</span>
          <strong className="appr-kpi-value">{activeLocCount}</strong>
        </div>
        <div className="appr-kpi-card">
          <span className="appr-kpi-label">Active BOMs</span>
          <strong className="appr-kpi-value">{activeBomCount}</strong>
        </div>
      </div>

      {feedback && (
        <div
          className={`appr-feedback ${feedback.type === "error" ? "is-error" : "is-success"}`}
          role="status"
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            &times;
          </button>
        </div>
      )}

      {/* Main Card */}
      <div className="srf-card">
        <div className="appr-toolbar">
          <div className="appr-filter-tabs" role="tablist" aria-label="Master list sections">
            {(
              [
                { id: "suppliers", label: "Approved Suppliers", count: suppliers.length },
                { id: "items", label: "Items / Parts", count: items.length },
                { id: "locations", label: "Locations / Stores", count: locations.length },
                { id: "bom", label: "BOM", count: boms.length },
              ] as { id: MasterTab; label: string; count: number }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSearch("");
                }}
                className={`appr-filter-btn${activeTab === tab.id ? " is-active" : ""}`}
              >
                <span>{tab.label}</span>
                <span className="appr-filter-count">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="appr-toolbar-right">
            <input
              type="search"
              placeholder="Search master records..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="srf-input srf-table-search"
            />
            {activeTab === "items" && (
              <button type="button" onClick={openNewItem} className="ml-add-btn">
                + Add Item
              </button>
            )}
            {activeTab === "locations" && (
              <button type="button" onClick={openNewLocation} className="ml-add-btn">
                + Add Location
              </button>
            )}
            {activeTab === "bom" && (
              <button type="button" onClick={openNewBom} className="ml-add-btn">
                + Add BOM
              </button>
            )}
          </div>
        </div>

        {/* SUB-TAB 1: APPROVED SUPPLIERS */}
        {activeTab === "suppliers" && (
          <div className="srf-table-wrap">
            <table className="srf-table">
              <thead>
                <tr>
                  <th>Sr. No.</th>
                  <th>Supplier Name</th>
                  <th>City / State</th>
                  <th>Contact Person</th>
                  <th>Industry</th>
                  <th>GST No.</th>
                  <th>Turn Over</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="srf-table-empty">
                      Loading approved suppliers...
                    </td>
                  </tr>
                ) : filteredSuppliers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="srf-table-empty">
                      No approved suppliers yet.{" "}
                      {onGoToApproval && (
                        <button
                          type="button"
                          onClick={onGoToApproval}
                          className="ml-inline-link"
                        >
                          Go to Approval Queue →
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredSuppliers.map((sup) => (
                    <tr key={sup.srNo}>
                      <td>
                        <span className="srf-sr-tag">{sup.srNo}</span>
                      </td>
                      <td className="srf-td-bold">{sup.supplierName || "—"}</td>
                      <td>{[sup.city, sup.state].filter(Boolean).join(", ") || "—"}</td>
                      <td>
                        <div>{sup.contactPerson || "—"}</div>
                        <div className="appr-cell-sub">{sup.phone || sup.email || "—"}</div>
                      </td>
                      <td>
                        <span className="srf-cat-badge">{sup.industry || "—"}</span>
                      </td>
                      <td className="srf-mono">{sup.gstNo || "—"}</td>
                      <td className="srf-td-bold">{sup.turnOver || "—"}</td>
                      <td>
                        <span className="appr-status-badge is-accepted">Approved</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelectedSupplier(sup)}
                          className="appr-btn appr-btn-view"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-TAB 2: ITEMS / PARTS MASTER */}
        {activeTab === "items" && (
          <>
            <div className="ml-subfilter-bar">
              {(["All", ...ITEM_TYPES] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setItemTypeFilter(t)}
                  className={`ml-chip${itemTypeFilter === t ? " is-active" : ""}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="srf-table-wrap">
              <table className="srf-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Item Name</th>
                    <th>Type</th>
                    <th>Unit</th>
                    <th>Min / Reorder Qty</th>
                    <th>Default Supplier</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="srf-table-empty">
                        No matching items found.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="srf-mono srf-td-bold">{item.code}</span>
                        </td>
                        <td className="srf-td-bold">{item.name}</td>
                        <td>
                          <span className="srf-cat-badge">{item.type}</span>
                        </td>
                        <td>{item.unit}</td>
                        <td className="srf-td-bold">{item.reorderLevel}</td>
                        <td>{item.defaultSupplier}</td>
                        <td>
                          <span
                            className={`appr-status-badge ${
                              item.status === "Active" ? "is-accepted" : "is-rejected"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <div className="appr-actions">
                            <button
                              type="button"
                              onClick={() => openEditItem(item)}
                              className="appr-btn appr-btn-view"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleStatus("toggleItemStatus", item.id)}
                              className={`appr-btn ${
                                item.status === "Active" ? "appr-btn-reject" : "appr-btn-accept"
                              }`}
                            >
                              {item.status === "Active" ? "Disable" : "Enable"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* SUB-TAB 3: LOCATIONS / STORES */}
        {activeTab === "locations" && (
          <div className="srf-table-wrap">
            <table className="srf-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Location / Store Name</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredLocations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="srf-table-empty">
                      No locations found.
                    </td>
                  </tr>
                ) : (
                  filteredLocations.map((loc) => (
                    <tr key={loc.id}>
                      <td>
                        <span className="srf-mono srf-td-bold">{loc.code}</span>
                      </td>
                      <td className="srf-td-bold">{loc.name}</td>
                      <td>
                        <span className="srf-cat-badge">{loc.type}</span>
                      </td>
                      <td>{loc.description || "—"}</td>
                      <td>
                        <span
                          className={`appr-status-badge ${
                            loc.status === "Active" ? "is-accepted" : "is-rejected"
                          }`}
                        >
                          {loc.status}
                        </span>
                      </td>
                      <td>
                        <div className="appr-actions">
                          <button
                            type="button"
                            onClick={() => openEditLocation(loc)}
                            className="appr-btn appr-btn-view"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus("toggleLocationStatus", loc.id)}
                            className={`appr-btn ${
                              loc.status === "Active" ? "appr-btn-reject" : "appr-btn-accept"
                            }`}
                          >
                            {loc.status === "Active" ? "Disable" : "Enable"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-TAB 4: BOM (BILL OF MATERIALS) */}
        {activeTab === "bom" && (
          <div className="ml-bom-wrap">
            {filteredBoms.length === 0 ? (
              <div className="srf-table-empty">No BOM records found.</div>
            ) : (
              <div className="ml-bom-grid">
                {filteredBoms.map((bom) => (
                  <div key={bom.id} className="ml-bom-card">
                    <div className="ml-bom-head">
                      <div>
                        <span className="srf-sr-tag">{bom.bomCode}</span>
                        <h3>{bom.finishedItemName}</h3>
                        <p className="appr-cell-sub srf-mono">{bom.finishedItemCode}</p>
                      </div>
                      <span
                        className={`appr-status-badge ${
                          bom.status === "Active" ? "is-accepted" : "is-rejected"
                        }`}
                      >
                        {bom.status}
                      </span>
                    </div>

                    <div className="ml-bom-list">
                      {bom.components.map((comp, idx) => (
                        <div key={`${comp.itemCode}-${idx}`} className="ml-bom-row">
                          <div>
                            <strong>{comp.itemName}</strong>
                            <span className="srf-mono ml-comp-code">{comp.itemCode}</span>
                          </div>
                          <span className="ml-comp-qty">
                            {comp.qtyPerUnit} {comp.unit}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="ml-bom-foot">
                      <span className="appr-cell-sub">
                        {bom.components.length} component{bom.components.length === 1 ? "" : "s"}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleStatus("toggleBomStatus", bom.id)}
                        className={`appr-btn ${
                          bom.status === "Active" ? "appr-btn-reject" : "appr-btn-accept"
                        }`}
                      >
                        {bom.status === "Active" ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="srf-table-foot">
          <span>Phase 1 Master Lists — Ready to connect with Firebase or Supabase later.</span>
          <span>Hard deletes disabled to preserve audit trail.</span>
        </div>
      </div>

      {/* APPROVED SUPPLIER VIEW MODAL */}
      {selectedSupplier && (
        <div
          className="srf-modal-backdrop"
          onClick={() => setSelectedSupplier(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="appr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="srf-modal-head">
              <div>
                <h3>{selectedSupplier.supplierName || "Approved Supplier"}</h3>
                <p>
                  Sr. No.: <strong>{selectedSupplier.srNo}</strong> • Status:{" "}
                  <strong>Approved</strong>
                </p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setSelectedSupplier(null)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <div className="appr-modal-body">
              <div className="appr-detail-grid appr-detail-grid-3">
                <div className="ml-span-2">
                  <span className="appr-detail-label">Address</span>
                  <strong>{selectedSupplier.address || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">Pincode</span>
                  <strong className="srf-mono">{selectedSupplier.pincode || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">City / State</span>
                  <strong>
                    {[selectedSupplier.city, selectedSupplier.state].filter(Boolean).join(", ") ||
                      "—"}
                  </strong>
                </div>
                <div>
                  <span className="appr-detail-label">Contact Person</span>
                  <strong>{selectedSupplier.contactPerson || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">Phone / Email</span>
                  <strong>
                    {[selectedSupplier.phone, selectedSupplier.email].filter(Boolean).join(" • ") ||
                      "—"}
                  </strong>
                </div>
                <div>
                  <span className="appr-detail-label">Industry</span>
                  <strong>{selectedSupplier.industry || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">GST No.</span>
                  <strong className="srf-mono">{selectedSupplier.gstNo || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">Annual Turnover</span>
                  <strong>{selectedSupplier.turnOver || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">Payment Terms</span>
                  <strong>{selectedSupplier.paymentTerms || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">Capacity</span>
                  <strong>{selectedSupplier.capacity || "—"}</strong>
                </div>
                <div>
                  <span className="appr-detail-label">Min Batch Size</span>
                  <strong>{selectedSupplier.minimumBatchSize || "—"}</strong>
                </div>
              </div>

              {selectedSupplier.approvalRemark && (
                <div className="appr-meta-note">
                  <strong>Approval Remark:</strong> {selectedSupplier.approvalRemark}
                </div>
              )}

              {selectedSupplier.documents && selectedSupplier.documents.length > 0 && (
                <div className="appr-docs-box">
                  <div className="appr-docs-head">
                    <span>Attached Documents</span>
                  </div>
                  <div className="appr-docs-list">
                    {selectedSupplier.documents.map((doc, i) => (
                      <a
                        key={`${doc.name}-${i}`}
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="appr-doc-item"
                      >
                        <span className="appr-doc-type">{doc.type || "FILE"}</span>
                        <span className="appr-doc-name">{doc.name}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="appr-modal-foot">
              {onGoToApproval && (
                <button
                  type="button"
                  className="appr-btn appr-btn-view appr-btn-lg"
                  onClick={() => {
                    setSelectedSupplier(null);
                    onGoToApproval();
                  }}
                >
                  Edit Status in Approval →
                </button>
              )}
              <button
                type="button"
                className="appr-btn appr-btn-accept appr-btn-lg"
                style={{ marginLeft: "auto" }}
                onClick={() => setSelectedSupplier(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT ITEM MODAL */}
      {itemModalOpen && (
        <div className="srf-modal-backdrop" onClick={() => setItemModalOpen(false)}>
          <form className="appr-modal" onClick={(e) => e.stopPropagation()} onSubmit={saveItem}>
            <div className="srf-modal-head">
              <div>
                <h3>{editingItemId ? "Edit Item / Part" : "Add Item / Part"}</h3>
                <p>Define raw material, WIP, finished good, or consumable</p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setItemModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="appr-modal-body">
              <div className="ml-form-grid">
                <label className="ml-field">
                  <span>Item Code *</span>
                  <input
                    required
                    className="srf-input"
                    placeholder="e.g. RM-104"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                  />
                </label>
                <label className="ml-field">
                  <span>Type *</span>
                  <select
                    className="srf-input"
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value as ItemType)}
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ml-field ml-span-2">
                  <span>Item Name *</span>
                  <input
                    required
                    className="srf-input"
                    placeholder="e.g. M10 Hex Nut"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                  />
                </label>
                <label className="ml-field">
                  <span>Unit *</span>
                  <input
                    required
                    className="srf-input"
                    placeholder="pcs / kg / m / L"
                    value={itemUnit}
                    onChange={(e) => setItemUnit(e.target.value)}
                  />
                </label>
                <label className="ml-field">
                  <span>Reorder / Min Stock Level</span>
                  <input
                    type="number"
                    min="0"
                    className="srf-input"
                    value={itemReorder}
                    onChange={(e) => setItemReorder(e.target.value)}
                  />
                </label>
                <label className="ml-field ml-span-2">
                  <span>Default Supplier</span>
                  <input
                    className="srf-input"
                    list="approved-suppliers-list"
                    placeholder="Select approved supplier or In-House"
                    value={itemSupplier}
                    onChange={(e) => setItemSupplier(e.target.value)}
                  />
                  <datalist id="approved-suppliers-list">
                    <option value="In-House" />
                    {suppliers.map((s) => (
                      <option key={s.srNo} value={s.supplierName} />
                    ))}
                  </datalist>
                </label>
              </div>
            </div>
            <div className="appr-modal-foot">
              <button
                type="button"
                className="appr-btn appr-btn-view appr-btn-lg"
                onClick={() => setItemModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="appr-btn appr-btn-accept appr-btn-lg"
              >
                {saving ? "Saving..." : editingItemId ? "Save Changes" : "Add Item"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT LOCATION MODAL */}
      {locModalOpen && (
        <div className="srf-modal-backdrop" onClick={() => setLocModalOpen(false)}>
          <form className="appr-modal" onClick={(e) => e.stopPropagation()} onSubmit={saveLocation}>
            <div className="srf-modal-head">
              <div>
                <h3>{editingLocId ? "Edit Location / Store" : "Add Location / Store"}</h3>
                <p>Configure warehouse, shop floor, FG store, or scrap zone</p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setLocModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="appr-modal-body">
              <div className="ml-form-grid">
                <label className="ml-field">
                  <span>Location Code *</span>
                  <input
                    required
                    className="srf-input"
                    placeholder="e.g. LOC-RM2"
                    value={locCode}
                    onChange={(e) => setLocCode(e.target.value)}
                  />
                </label>
                <label className="ml-field">
                  <span>Type *</span>
                  <select
                    className="srf-input"
                    value={locType}
                    onChange={(e) => setLocType(e.target.value as LocationType)}
                  >
                    {LOCATION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ml-field ml-span-2">
                  <span>Location Name *</span>
                  <input
                    required
                    className="srf-input"
                    placeholder="e.g. Fastener Rack B"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                  />
                </label>
                <label className="ml-field ml-span-2">
                  <span>Description</span>
                  <textarea
                    rows={2}
                    className="srf-input appr-textarea"
                    placeholder="Optional notes about what is stored here..."
                    value={locDesc}
                    onChange={(e) => setLocDesc(e.target.value)}
                  />
                </label>
              </div>
            </div>
            <div className="appr-modal-foot">
              <button
                type="button"
                className="appr-btn appr-btn-view appr-btn-lg"
                onClick={() => setLocModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="appr-btn appr-btn-accept appr-btn-lg"
              >
                {saving ? "Saving..." : editingLocId ? "Save Changes" : "Add Location"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD BOM MODAL */}
      {bomModalOpen && (
        <div className="srf-modal-backdrop" onClick={() => setBomModalOpen(false)}>
          <form className="appr-modal" onClick={(e) => e.stopPropagation()} onSubmit={saveBom}>
            <div className="srf-modal-head">
              <div>
                <h3>Create BOM (Bill of Materials)</h3>
                <p>Link required raw materials and quantities for 1 finished unit</p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setBomModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="appr-modal-body">
              <div className="ml-form-grid">
                <label className="ml-field">
                  <span>BOM Code *</span>
                  <input
                    required
                    className="srf-input"
                    placeholder="e.g. BOM-FG302"
                    value={bomCode}
                    onChange={(e) => setBomCode(e.target.value)}
                  />
                </label>
                <label className="ml-field">
                  <span>Finished Product *</span>
                  <select
                    required
                    className="srf-input"
                    value={bomFinishedCode}
                    onChange={(e) => setBomFinishedCode(e.target.value)}
                  >
                    <option value="">Select item</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.code}>
                        {item.code} — {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="appr-docs-box">
                <div className="appr-docs-head">
                  <span>Raw Material Components (per 1 unit)</span>
                  <button
                    type="button"
                    className="appr-folder-link"
                    style={{ background: "none", border: "none", cursor: "pointer" }}
                    onClick={() =>
                      setBomComponents((prev) => [
                        ...prev,
                        { itemCode: items[0]?.code || "", qtyPerUnit: "1" },
                      ])
                    }
                  >
                    + Add Row
                  </button>
                </div>

                <div className="ml-bom-inputs">
                  {bomComponents.map((row, idx) => (
                    <div key={idx} className="ml-bom-input-row">
                      <select
                        required
                        className="srf-input"
                        value={row.itemCode}
                        onChange={(e) =>
                          setBomComponents((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, itemCode: e.target.value } : c
                            )
                          )
                        }
                      >
                        <option value="">Select component</option>
                        {items.map((item) => (
                          <option key={item.id} value={item.code}>
                            {item.code} — {item.name} ({item.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="srf-input ml-qty-input"
                        placeholder="Qty"
                        value={row.qtyPerUnit}
                        onChange={(e) =>
                          setBomComponents((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, qtyPerUnit: e.target.value } : c
                            )
                          )
                        }
                      />
                      {bomComponents.length > 1 && (
                        <button
                          type="button"
                          className="appr-btn appr-btn-reject"
                          onClick={() =>
                            setBomComponents((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          &times;
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="appr-modal-foot">
              <button
                type="button"
                className="appr-btn appr-btn-view appr-btn-lg"
                onClick={() => setBomModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="appr-btn appr-btn-accept appr-btn-lg"
              >
                {saving ? "Saving..." : "Create BOM"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
