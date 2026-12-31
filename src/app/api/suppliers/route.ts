import { NextResponse } from "next/server";
import {
  SAMPLE_SUPPLIERS,
  applyPreviewOverrides,
  normalizeSheetRow,
  type SupplierRow,
} from "@/lib/suppliers";

export const dynamic = "force-dynamic";

export type { SupplierRow };

export async function GET() {
  const scriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || "").trim();

  if (!scriptUrl) {
    return NextResponse.json({
      ok: true,
      source: "preview",
      nextSrNo: "",
      data: applyPreviewOverrides(SAMPLE_SUPPLIERS),
    });
  }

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

    // Derive next serial number from sheet rows (e.g., YY/26-4)
    let maxIdx = 0;
    for (const row of normalizedRows) {
      const m = String(row?.srNo || "").match(/-(\d+)$/);
      if (m) maxIdx = Math.max(maxIdx, Number(m[1]));
    }
    const nextSrNo =
      typeof json?.nextSrNo === "string" && json.nextSrNo
        ? json.nextSrNo
        : `YY/26-${maxIdx + 1}`;

    return NextResponse.json({
      ok: true,
      source: "sheet",
      nextSrNo,
      data: normalizedRows,
    });
  } catch (err) {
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
