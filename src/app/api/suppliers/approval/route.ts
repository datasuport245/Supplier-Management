import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  getPreviewApprovalsMap,
  type ApprovalStatus,
} from "@/lib/suppliers";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES: ApprovalStatus[] = ["Pending", "Accepted", "Rejected"];

export async function POST(req: Request) {
  const authed = await isAuthenticated();
  if (!authed) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  let body: { srNo?: unknown; status?: unknown; remark?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON body" }, { status: 400 });
  }

  const srNo = String(body.srNo ?? "").trim();
  const status = String(body.status ?? "").trim() as ApprovalStatus;
  const remark = String(body.remark ?? "").trim();

  if (!srNo) {
    return NextResponse.json({ ok: false, message: "Missing supplier Sr. No." }, { status: 400 });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return NextResponse.json(
      { ok: false, message: "Status must be Pending, Accepted, or Rejected." },
      { status: 400 }
    );
  }

  const approvedAt = status === "Pending" ? "" : new Date().toISOString();
  const scriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || "").trim();

  if (!scriptUrl) {
    getPreviewApprovalsMap().set(srNo, {
      approvalStatus: status,
      approvalRemark: remark,
      approvedAt,
    });
    return NextResponse.json({
      ok: true,
      source: "preview",
      srNo,
      approvalStatus: status,
      approvalRemark: remark,
      approvedAt,
    });
  }

  try {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "updateApproval",
        srNo,
        approvalStatus: status,
        approvalRemark: remark,
        approvedAt,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Google Sheet responded with HTTP ${res.status}`);
    }

    const json = await res.json().catch(() => ({}));
    if (json?.status === "error") {
      return NextResponse.json(
        { ok: false, message: json.message || "Failed to update approval in Google Sheet." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      source: "sheet",
      srNo,
      approvalStatus: status,
      approvalRemark: remark,
      approvedAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "Failed to update Google Sheet approval.",
      },
      { status: 502 }
    );
  }
}
