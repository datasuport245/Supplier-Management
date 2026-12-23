import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface SupplierRow {
  srNo: string;
  supplierName: string;
  city: string;
  state: string;
  contactPerson: string;
  phone: string;
  email: string;
  industry: string;
  gstNo: string;
  turnOver: string;
  customerEmail: string;
}

const SAMPLE_ROWS: SupplierRow[] = [
  {
    srNo: "YY/26-1",
    supplierName: "Precision Engineering Pvt. Ltd.",
    city: "Pune",
    state: "Maharashtra",
    contactPerson: "Rajesh Sharma",
    phone: "+91 98765 43210",
    email: "sales@precisioneng.in",
    industry: "Precision Machining",
    gstNo: "27AABCP1234F1Z5",
    turnOver: "₹ 12.5 Cr",
    customerEmail: "procurement@yatharthayantra.com",
  },
  {
    srNo: "YY/26-2",
    supplierName: "Haryana Forgings & Castings",
    city: "Rohtak",
    state: "Haryana",
    contactPerson: "Amit Hooda",
    phone: "+91 98120 44556",
    email: "orders@haryanaforgings.in",
    industry: "Casting & Forging",
    gstNo: "06AABCH5678H1Z2",
    turnOver: "₹ 8.2 Cr",
    customerEmail: "procurement@yatharthayantra.com",
  },
  {
    srNo: "YY/26-3",
    supplierName: "Apex Sheet Metal Works",
    city: "Faridabad",
    state: "Haryana",
    contactPerson: "Sandeep Verma",
    phone: "+91 98111 22334",
    email: "info@apexsheetmetal.com",
    industry: "Sheet Metal & Fabrication",
    gstNo: "06AABCA9012K1Z9",
    turnOver: "₹ 6.8 Cr",
    customerEmail: "procurement@yatharthayantra.com",
  },
];

export async function GET() {
  const scriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || "").trim();

  if (!scriptUrl) {
    return NextResponse.json({
      ok: true,
      source: "preview",
      nextSrNo: "",
      data: SAMPLE_ROWS,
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

    // Derive next serial number from sheet rows (e.g., YY/26-4)
    let maxIdx = 0;
    for (const row of rawRows) {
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
      data: rawRows,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        source: "error",
        message: err instanceof Error ? err.message : "Failed to fetch Google Sheet data.",
        data: SAMPLE_ROWS,
      },
      { status: 502 }
    );
  }
}
