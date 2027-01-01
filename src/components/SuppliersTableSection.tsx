"use client";

import { useEffect, useMemo, useState } from "react";
import type { SupplierRow } from "@/lib/suppliers";
import {
  fetchSuppliersFromFirestore,
  syncSuppliersFromSheet,
} from "@/lib/firebase-db";

export default function SuppliersTableSection() {
  const [rows, setRows] = useState<SupplierRow[]>([]);
  const [source, setSource] = useState<"preview" | "sheet" | "error">("preview");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  async function fetchSuppliers(forceSync = false) {
    setLoading(true);
    try {
      if (forceSync) {
        await syncSuppliersFromSheet();
      }
      let data = await fetchSuppliersFromFirestore();
      if ((!data || data.length === 0) && !forceSync) {
        const syncRes = await syncSuppliersFromSheet();
        if (syncRes.ok) {
          data = await fetchSuppliersFromFirestore();
        }
      }
      setRows(Array.isArray(data) ? data : []);
      setSource(data && data.length > 0 ? "sheet" : "preview");
      setLastUpdated(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );
    } catch {
      setSource("error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      Object.values(r).some((val) => String(val ?? "").toLowerCase().includes(q))
    );
  }, [rows, search]);

  return (
    <section id="sec-records" className="srf-table-section" aria-label="Submitted Suppliers Table">
      <div className="srf-card">
        <div className="srf-table-head">
          <div>
            <div className="srf-table-title-row">
              <h2>Submitted Suppliers</h2>
              {source === "sheet" ? (
                <span className="module-badge badge-live">
                  <span className="live-dot-green" />
                  Google Sheet Live
                </span>
              ) : (
                <span className="module-badge badge-progress">
                  <span className="live-dot-amber" />
                  Preview Data (Connect Sheet)
                </span>
              )}
            </div>
            <p>
              Records fetched from Google Sheets
              {lastUpdated ? ` • Updated ${lastUpdated}` : ""}
            </p>
          </div>

          <div className="srf-table-controls">
            <input
              type="search"
              placeholder="Search supplier, city, GST..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="srf-input srf-table-search"
              aria-label="Search suppliers"
            />
            <button
              type="button"
              onClick={() => fetchSuppliers(true)}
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

        <div className="srf-table-wrap">
          <table className="srf-table">
            <thead>
              <tr>
                <th>Sr. No.</th>
                <th>Supplier Name</th>
                <th>City / State</th>
                <th>Contact Person</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Industry</th>
                <th>GST No.</th>
                <th>Turn Over</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="srf-table-empty">
                    Loading supplier records...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="srf-table-empty">
                    No matching supplier records found.
                  </td>
                </tr>
              ) : (
                filtered.map((row, idx) => (
                  <tr key={`${row.srNo}-${idx}`}>
                    <td>
                      <span className="srf-sr-tag">{row.srNo || "—"}</span>
                    </td>
                    <td className="srf-td-bold">{row.supplierName || "—"}</td>
                    <td>
                      {[row.city, row.state].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td>{row.contactPerson || "—"}</td>
                    <td>{row.phone || "—"}</td>
                    <td>{row.email || "—"}</td>
                    <td>
                      <span className="srf-cat-badge">{row.industry || "—"}</span>
                    </td>
                    <td className="srf-mono">{row.gstNo || "—"}</td>
                    <td className="srf-td-bold">{row.turnOver || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="srf-table-foot">
          <span>
            Showing <strong>{filtered.length}</strong> of{" "}
            <strong>{rows.length}</strong> supplier{rows.length === 1 ? "" : "s"}
          </span>
          <span>
            {source === "sheet"
              ? "Synced with Google Sheets"
              : "Add GOOGLE_APPS_SCRIPT_URL in .env.local to sync live data"}
          </span>
        </div>
      </div>
    </section>
  );
}
