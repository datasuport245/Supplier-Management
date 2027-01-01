import { NextResponse } from "next/server";
import {
  SAMPLE_SUPPLIERS,
  applyPreviewOverrides,
  normalizeApprovalStatus,
  normalizeSheetRow,
  type SupplierRow,
} from "@/lib/suppliers";
import { isFirebaseConfigured } from "@/lib/firebase";
import { fetchSuppliersFromFirestore } from "@/lib/firebase-db";

export const dynamic = "force-dynamic";

export type { SupplierRow };

export async function GET() {
  const scriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || "").trim();
  const firebaseEnabled = isFirebaseConfigured();

  // 1. If Firebase is configured, read saved suppliers / approval decisions from Firestore
  let firestoreRows: SupplierRow[] = [];
  if (firebaseEnabled) {
    try {
      firestoreRows = (await fetchSuppliersFromFirestore()) || [];
    } catch {
      firestoreRows = [];
    }
  }

  // 2. If Google Apps Script URL is set, fetch live form rows and merge Firestore approval state
  if (scriptUrl) {
    try {
      const separator = scriptUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${scriptUrl}${separator}action=list&_=${Date.now()}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`Google Sheet responded with HTTP ${res.status}`);
      }

      const json = await res.json();
      const rawRows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      const normalizedRows: SupplierRow[] = rawRows.map((r: unknown, i: number) =>
        normalizeSheetRow((r && typeof r === "object" ? r : {}) as Record<string, unknown>, i)
      );

      const approvalBySrNo = new Map(firestoreRows.map((row) => [row.srNo, row]));
      const mergedRows = normalizedRows.map((row) => {
        const fsRow = approvalBySrNo.get(row.srNo);
        if (!fsRow) return row;
        const isSameSubmission =
          String(fsRow.supplierName || "").trim().toLowerCase() ===
            String(row.supplierName || "").trim().toLowerCase() &&
          (!fsRow.submittedAt ||
            !row.submittedAt ||
            String(fsRow.submittedAt).trim() === String(row.submittedAt).trim());
        if (!isSameSubmission) {
          return {
            ...row,
            approvalStatus: "Pending" as const,
            approvalRemark: "",
            approvedAt: "",
          };
        }
        return {
          ...row,
          approvalStatus: normalizeApprovalStatus(fsRow.approvalStatus || row.approvalStatus),
          approvalRemark: fsRow.approvalRemark ?? row.approvalRemark,
          approvedAt: fsRow.approvedAt || row.approvedAt,
        };
      });

      let maxIdx = 0;
      for (const row of mergedRows) {
        const m = String(row?.srNo || "").match(/-(\d+)$/);
        if (m) maxIdx = Math.max(maxIdx, Number(m[1]));
      }
      const nextSrNo =
        typeof json?.nextSrNo === "string" && json.nextSrNo
          ? json.nextSrNo
          : `YY/26-${maxIdx + 1}`;

      return NextResponse.json({
        ok: true,
        source: firebaseEnabled ? "firebase+sheet" : "sheet",
        nextSrNo,
        data: mergedRows,
      });
    } catch (err) {
      if (firestoreRows.length > 0) {
        return NextResponse.json({
          ok: true,
          source: "firebase",
          nextSrNo: "",
          data: firestoreRows,
        });
      }
      return NextResponse.json(
        {
          ok: false,
          source: "error",
          message: err instanceof Error ? err.message : "Failed to fetch Google Sheet data.",
          data: applyPreviewOverrides(SAMPLE_SUPPLIERS),
        },
        { status: 502 }
      );
    }
  }

  // 3. No Google Apps Script URL: serve Firestore rows if present, else sample preview rows
  if (firebaseEnabled && firestoreRows.length > 0) {
    return NextResponse.json({
      ok: true,
      source: "firebase",
      nextSrNo: "",
      data: firestoreRows,
    });
  }

  return NextResponse.json({
    ok: true,
    source: firebaseEnabled ? "firebase-empty" : "preview",
    nextSrNo: "",
    data: applyPreviewOverrides(SAMPLE_SUPPLIERS),
  });
}
