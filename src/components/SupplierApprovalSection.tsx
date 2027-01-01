"use client";

import { useEffect, useMemo, useState } from "react";
import {
  GOOGLE_DRIVE_FOLDER_URL,
  GOOGLE_SHEET_URL,
  SAMPLE_SUPPLIERS,
  normalizeApprovalStatus,
  type ApprovalStatus,
  type SupplierRow,
} from "@/lib/suppliers";
import {
  deleteSupplierFromFirestore,
  fetchSuppliersFromFirestore,
  saveSupplierApprovalToFirestore,
  syncSuppliersFromSheet,
} from "@/lib/firebase-db";

interface SupplierApprovalSectionProps {
  onPendingCountChange?: (count: number) => void;
}

type FilterTab = "Pending" | "Accepted" | "Rejected" | "All";

export default function SupplierApprovalSection({
  onPendingCountChange,
}: SupplierApprovalSectionProps) {
  const [rows, setRows] = useState<SupplierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [lastAutoSync, setLastAutoSync] = useState<string>("");
  const [filter, setFilter] = useState<FilterTab>("Pending");
  const [search, setSearch] = useState("");
  const [busySrNo, setBusySrNo] = useState<string | null>(null);
  const [selected, setSelected] = useState<SupplierRow | null>(null);
  const [remark, setRemark] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function fetchSuppliers() {
    setLoading(true);
    try {
      const data = await fetchSuppliersFromFirestore();
      if (Array.isArray(data) && data.length > 0) {
        setRows(
          data.map((r) => ({
            ...r,
            approvalStatus: normalizeApprovalStatus(r.approvalStatus),
          }))
        );
        return;
      }
      // Firestore empty: automatically pull live rows from Google Sheet and cache them
      const syncResult = await syncSuppliersFromSheet();
      if (syncResult.ok && syncResult.count > 0) {
        const synced = await fetchSuppliersFromFirestore();
        if (Array.isArray(synced) && synced.length > 0) {
          setRows(
            synced.map((r) => ({
              ...r,
              approvalStatus: normalizeApprovalStatus(r.approvalStatus),
            }))
          );
          return;
        }
      }
      setRows(SAMPLE_SUPPLIERS);
    } catch {
      setRows(SAMPLE_SUPPLIERS);
    } finally {
      setLoading(false);
    }
  }

  async function runSilentSheetSync() {
    try {
      const result = await syncSuppliersFromSheet();
      if (result.ok) {
        await fetchSuppliers();
        setLastAutoSync(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      }
    } catch {
      // Silent background sync; manual Sync button surfaces errors
    }
  }

  async function handleSyncFromSheet() {
    setSyncingSheet(true);
    setFeedback(null);
    try {
      const result = await syncSuppliersFromSheet();
      if (!result.ok) {
        setFeedback({ type: "error", text: result.message });
        return;
      }
      await fetchSuppliers();
      setLastAutoSync(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      setFeedback({ type: "success", text: result.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to sync from Google Sheet.",
      });
    } finally {
      setSyncingSheet(false);
    }
  }

  useEffect(() => {
    fetchSuppliers();
    const intervalId = window.setInterval(() => {
      runSilentSheetSync();
    }, 5 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const counts = useMemo(() => {
    const pending = rows.filter((r) => r.approvalStatus === "Pending").length;
    const accepted = rows.filter((r) => r.approvalStatus === "Accepted").length;
    const rejected = rows.filter((r) => r.approvalStatus === "Rejected").length;
    return { pending, accepted, rejected, total: rows.length };
  }, [rows]);

  useEffect(() => {
    onPendingCountChange?.(counts.pending);
  }, [counts.pending, onPendingCountChange]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "All" && row.approvalStatus !== filter) return false;
      if (!q) return true;
      return [
        row.srNo,
        row.supplierName,
        row.city,
        row.state,
        row.contactPerson,
        row.email,
        row.phone,
        row.gstNo,
        row.industry,
      ].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [rows, filter, search]);

  async function updateApproval(
    row: SupplierRow,
    status: ApprovalStatus,
    noteText?: string
  ) {
    setBusySrNo(row.srNo);
    setFeedback(null);
    const finalRemark = (noteText ?? "").trim();

    try {
      const approvedAt = status === "Pending" ? "" : new Date().toISOString();
      const saved = await saveSupplierApprovalToFirestore({
        srNo: row.srNo,
        approvalStatus: status,
        approvalRemark: finalRemark,
        approvedAt,
      });

      setRows((prev) =>
        prev.map((item) =>
          item.srNo === row.srNo
            ? {
              ...item,
              approvalStatus: status,
              approvalRemark: finalRemark,
              approvedAt,
            }
            : item
        )
      );

      if (selected?.srNo === row.srNo) {
        setSelected(null);
        setRemark("");
      }

      setFeedback({
        type: "success",
        text: `${row.supplierName || row.srNo} marked as ${status}${saved ? "" : " (local preview)"
          }.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not save approval status. Please try again.",
      });
    } finally {
      setBusySrNo(null);
    }
  }

  function openReviewModal(row: SupplierRow) {
    setSelected(row);
    setRemark(row.approvalRemark || "");
  }

  async function handleDeleteSupplier(row: SupplierRow) {
    const confirmed = window.confirm(
      `Permanently delete ${row.supplierName || row.srNo} (${row.srNo}) from Firestore?`
    );
    if (!confirmed) return;
    setBusySrNo(row.srNo);
    setFeedback(null);
    try {
      await deleteSupplierFromFirestore(row.srNo);
      setRows((prev) => prev.filter((item) => item.srNo !== row.srNo));
      if (selected?.srNo === row.srNo) {
        setSelected(null);
        setRemark("");
      }
      setFeedback({
        type: "success",
        text: `${row.supplierName || row.srNo} permanently deleted from Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not delete supplier record. Please try again.",
      });
    } finally {
      setBusySrNo(null);
    }
  }

  function statusBadgeClass(status: ApprovalStatus) {
    if (status === "Accepted") return "appr-status-badge is-accepted";
    if (status === "Rejected") return "appr-status-badge is-rejected";
    return "appr-status-badge is-pending";
  }

  function formatDate(val?: string) {
    if (!val) return "—";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <div className="srf-root">
      {/* Page Title Bar */}
      <div className="srf-page-head">
        <div>
          <span className="srf-eyebrow">Module 01 • Review Queue</span>
          <h1>Supplier Approval</h1>
          <p className="srf-page-sub">
            Review submitted supplier registration forms and documents, then accept or reject each entry.
          </p>
        </div>

        <div className="appr-head-actions">
          <button
            type="button"
            onClick={handleSyncFromSheet}
            disabled={syncingSheet || loading}
            className="appr-sheet-link"
            style={{ cursor: syncingSheet || loading ? "not-allowed" : "pointer" }}
          >
            {syncingSheet ? "Syncing Sheet..." : "Sync from Sheet"}
          </button>
          <a
            href={GOOGLE_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="appr-sheet-link"
          >
            Open Google Sheet ↗
          </a>
          <button
            type="button"
            onClick={fetchSuppliers}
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

      {/* Interactive KPI Filter Strip */}
      <div className="appr-kpi-grid" role="tablist" aria-label="Approval status filter">
        {(
          [
            { id: "Pending", label: "Pending Approval", count: counts.pending, cls: "is-pending" },
            { id: "Accepted", label: "Accepted", count: counts.accepted, cls: "is-accepted" },
            { id: "Rejected", label: "Rejected", count: counts.rejected, cls: "is-rejected" },
            { id: "All", label: "Total Forms", count: counts.total, cls: "is-all" },
          ] as { id: FilterTab; label: string; count: number; cls: string }[]
        ).map((card) => (
          <button
            key={card.id}
            type="button"
            role="tab"
            aria-selected={filter === card.id}
            onClick={() => setFilter(card.id)}
            className={`appr-kpi-card is-interactive ${card.cls}${filter === card.id ? " is-active" : ""
              }`}
          >
            <span className="appr-kpi-label">{card.label}</span>
            <strong className="appr-kpi-value">{card.count}</strong>
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`appr-feedback ${feedback.type === "error" ? "is-error" : "is-success"
            }`}
          role="status"
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
          >
            &times;
          </button>
        </div>
      )}

      {/* Main Card */}
      <div className="srf-card">
        <div className="appr-toolbar">
          <div className="appr-toolbar-title">
            <span>
              {filter === "All" ? "All Registrations" : `${filter} Registrations`}
            </span>
          </div>

          <div className="appr-toolbar-right">
            <input
              type="search"
              placeholder="Search supplier, Sr. No., GST..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="srf-input srf-table-search"
              aria-label="Search approval queue"
            />
          </div>
        </div>

        <div className="srf-table-wrap">
          <table className="srf-table">
            <thead>
              <tr>
                <th>Sr. No.</th>
                <th>Supplier</th>
                <th>Contact</th>
                <th>Industry / GST</th>
                <th>Documents</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="srf-table-empty">
                    Loading registration submissions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="srf-table-empty">
                    No {filter === "All" ? "" : `${filter.toLowerCase()} `}supplier forms found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const isBusy = busySrNo === row.srNo;
                  const docCount = row.documents?.length || 0;

                  return (
                    <tr key={row.srNo}>
                      <td>
                        <span className="srf-sr-tag">{row.srNo || "—"}</span>
                      </td>
                      <td>
                        <div className="srf-td-bold">{row.supplierName || "—"}</div>
                        <div className="appr-cell-sub">
                          {[row.city, row.state].filter(Boolean).join(", ") || "—"}
                        </div>
                      </td>
                      <td>
                        <div>{row.contactPerson || "—"}</div>
                        <div className="appr-cell-sub">
                          {[row.phone, row.email].filter(Boolean).join(" • ") || "—"}
                        </div>
                      </td>
                      <td>
                        <span className="srf-cat-badge">{row.industry || "—"}</span>
                        <div className="appr-cell-sub srf-mono">{row.gstNo || "—"}</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openReviewModal(row)}
                          className="appr-doc-pill"
                        >
                          {docCount} file{docCount === 1 ? "" : "s"}
                        </button>
                      </td>
                      <td>
                        <span className={statusBadgeClass(row.approvalStatus)}>
                          {row.approvalStatus}
                        </span>
                        {row.approvalRemark && (
                          <div className="appr-cell-sub" title={row.approvalRemark}>
                            {row.approvalRemark}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="appr-actions">
                          <button
                            type="button"
                            onClick={() => openReviewModal(row)}
                            className="appr-btn appr-btn-view"
                          >
                            View
                          </button>
                          {row.approvalStatus !== "Accepted" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateApproval(row, "Accepted", row.approvalRemark)}
                              className="appr-btn appr-btn-accept"
                            >
                              {isBusy ? "..." : "Accept"}
                            </button>
                          )}
                          {row.approvalStatus !== "Rejected" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openReviewModal(row)}
                              className="appr-btn appr-btn-reject"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="srf-table-foot">
          <span>
            Showing <strong>{filtered.length}</strong> of <strong>{rows.length}</strong>{" "}
            registration{rows.length === 1 ? "" : "s"}
          </span>
          <span>
            Auto-sync every 5 min
            {lastAutoSync ? ` • Last synced ${lastAutoSync}` : ""}
          </span>
        </div>
      </div>

      {/* Review & Decision Modal */}
      {selected && (
        <div
          className="srf-modal-backdrop"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="approval-modal-title"
        >
          <div className="appr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="srf-modal-head">
              <div>
                <h3 id="approval-modal-title">
                  {selected.supplierName || "Supplier Registration"}
                </h3>
                <p>
                  Sr. No.: <strong>{selected.srNo}</strong> • Status:{" "}
                  <strong>{selected.approvalStatus}</strong>
                </p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setSelected(null)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="appr-modal-body">
              {/* 01 Registration & Address */}
              <div className="appr-section">
                <h4 className="appr-section-title">01 • Registration &amp; Address Details</h4>
                <div className="appr-detail-grid appr-detail-grid-3">
                  <div className="ml-span-2">
                    <span className="appr-detail-label">Address</span>
                    <strong>{selected.address || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Pincode</span>
                    <strong className="srf-mono">{selected.pincode || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">City</span>
                    <strong>{selected.city || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">State</span>
                    <strong>{selected.state || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Submitted At</span>
                    <strong>{formatDate(selected.submittedAt)}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Phone (Works)</span>
                    <strong>{selected.phoneWorks || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Phone (Head Office)</span>
                    <strong>{selected.phoneHeadOffice || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Customer Email</span>
                    <strong>{selected.customerEmail || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Email 1</span>
                    <strong>{selected.email || "—"}</strong>
                  </div>
                  <div className="ml-span-2">
                    <span className="appr-detail-label">Email 2</span>
                    <strong>{selected.email2 || "—"}</strong>
                  </div>
                </div>
              </div>

              {/* 02 Contact Person */}
              <div className="appr-section">
                <h4 className="appr-section-title">02 • Contact Person Details</h4>
                <div className="appr-detail-grid appr-detail-grid-3">
                  <div>
                    <span className="appr-detail-label">Contact Person</span>
                    <strong>{selected.contactPerson || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Designation</span>
                    <strong>{selected.designation || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Phone No.</span>
                    <strong>{selected.phone || "—"}</strong>
                  </div>
                  <div className="ml-span-2">
                    <span className="appr-detail-label">During Working Hrs</span>
                    <strong>{selected.workingHours || "—"}</strong>
                  </div>
                </div>
              </div>

              {/* 03 Company & Tax Details */}
              <div className="appr-section">
                <h4 className="appr-section-title">03 • Company &amp; Tax Details</h4>
                <div className="appr-detail-grid appr-detail-grid-3">
                  <div>
                    <span className="appr-detail-label">Nature of Industry</span>
                    <strong>{selected.industry || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Year of Establishment</span>
                    <strong>{selected.yearOfEstablishment || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Annual Turnover</span>
                    <strong>{selected.turnOver || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Registered State</span>
                    <strong>{selected.registeredState || selected.state || "—"}</strong>
                  </div>
                  <div className="ml-span-2">
                    <span className="appr-detail-label">GST No. &amp; Date</span>
                    <strong className="srf-mono">{selected.gstNo || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Sales Tax No. &amp; Date</span>
                    <strong className="srf-mono">{selected.salesTaxNoDate || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">ECC No.</span>
                    <strong className="srf-mono">{selected.eccNo || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">SSI Regn. No. &amp; Date</span>
                    <strong className="srf-mono">{selected.ssiRegnNoDate || "—"}</strong>
                  </div>
                </div>
              </div>

              {/* 04 Major Customers */}
              <div className="appr-section">
                <h4 className="appr-section-title">04 • Major Customers</h4>
                <div className="appr-customer-pills">
                  {[
                    selected.majorCustomer1,
                    selected.majorCustomer2,
                    selected.majorCustomer3,
                    selected.majorCustomer4,
                  ].filter(Boolean).length > 0 ? (
                    [
                      selected.majorCustomer1,
                      selected.majorCustomer2,
                      selected.majorCustomer3,
                      selected.majorCustomer4,
                    ]
                      .filter(Boolean)
                      .map((cust, i) => (
                        <span key={`${cust}-${i}`} className="appr-customer-chip">
                          {i + 1}. {cust}
                        </span>
                      ))
                  ) : (
                    <span className="appr-no-docs">No major customers listed.</span>
                  )}
                </div>
              </div>

              {/* 05 Commercial, Facilities & Quality */}
              <div className="appr-section">
                <h4 className="appr-section-title">05 • Commercial, Facilities &amp; Quality</h4>
                <div className="appr-detail-grid appr-detail-grid-3">
                  <div>
                    <span className="appr-detail-label">Payment Terms</span>
                    <strong>{selected.paymentTerms || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Capacity</span>
                    <strong>{selected.capacity || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Minimum Batch Size</span>
                    <strong>{selected.minimumBatchSize || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Process Capability</span>
                    <strong>{selected.processCapability || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Internal Rejection (PPM)</span>
                    <strong>{selected.internalRejectionPpm || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Customer Complaint</span>
                    <strong>{selected.customerComplaint || "—"}</strong>
                  </div>
                  <div className="ml-span-2">
                    <span className="appr-detail-label">Inspection Facilities Details</span>
                    <strong>{selected.inspectionFacilitiesDetails || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Objection to Customer Visit</span>
                    <strong>{selected.objectionToVisit || "—"}</strong>
                  </div>
                  <div className="ml-span-2">
                    <span className="appr-detail-label">Material Testing Details</span>
                    <strong>{selected.materialTestingDetails || "—"}</strong>
                  </div>
                  <div>
                    <span className="appr-detail-label">Hazardous Material Certificate</span>
                    <strong>{selected.hazardousCertificate || "—"}</strong>
                  </div>
                  <div className="appr-span-3">
                    <span className="appr-detail-label">Any Other Information</span>
                    <strong>{selected.otherInformation || "—"}</strong>
                  </div>
                </div>
              </div>

              {/* 06 Attached Documents */}
              <div className="appr-docs-box">
                <div className="appr-docs-head">
                  <span>06 • Attached Documents</span>
                  <a
                    href={selected.docsFolderUrl || GOOGLE_DRIVE_FOLDER_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="appr-folder-link"
                  >
                    Open Folder ↗
                  </a>
                </div>
                {selected.documents && selected.documents.length > 0 ? (
                  <div className="appr-docs-list">
                    {selected.documents.map((doc, i) => (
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
                ) : (
                  <p className="appr-no-docs">
                    No document links found for this entry yet.
                  </p>
                )}
              </div>

              {selected.approvedAt && (
                <div className="appr-meta-note">
                  Last decision updated at: <strong>{formatDate(selected.approvedAt)}</strong>
                </div>
              )}

              <div className="appr-remark-box">
                <label htmlFor="approvalRemark">
                  Approval / Rejection Remark (optional)
                </label>
                <textarea
                  id="approvalRemark"
                  rows={3}
                  className="srf-input appr-textarea"
                  placeholder="Enter verification notes or reason for rejection..."
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                />
              </div>
            </div>

            <div className="appr-modal-foot">
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {selected.approvalStatus !== "Pending" && (
                  <button
                    type="button"
                    disabled={busySrNo === selected.srNo}
                    onClick={() => updateApproval(selected, "Pending", remark)}
                    className="appr-btn appr-btn-view"
                  >
                    Move to Pending
                  </button>
                )}
                <button
                  type="button"
                  disabled={busySrNo === selected.srNo}
                  onClick={() => handleDeleteSupplier(selected)}
                  className="appr-btn appr-btn-reject"
                >
                  Delete Permanently
                </button>
              </div>
              <div className="appr-modal-decision-btns">
                <button
                  type="button"
                  disabled={busySrNo === selected.srNo}
                  onClick={() => updateApproval(selected, "Rejected", remark)}
                  className="appr-btn appr-btn-reject appr-btn-lg"
                >
                  {busySrNo === selected.srNo ? "Saving..." : "Reject Form"}
                </button>
                <button
                  type="button"
                  disabled={busySrNo === selected.srNo}
                  onClick={() => updateApproval(selected, "Accepted", remark)}
                  className="appr-btn appr-btn-accept appr-btn-lg"
                >
                  {busySrNo === selected.srNo ? "Saving..." : "Accept Form"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
