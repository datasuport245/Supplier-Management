export type ApprovalStatus = "Pending" | "Accepted" | "Rejected";

export interface SupplierDocument {
  name: string;
  url: string;
  type?: string;
}

export interface SupplierRow {
  srNo: string;
  supplierName: string;
  address?: string;
  city: string;
  state: string;
  pincode?: string;
  phoneWorks?: string;
  phoneHeadOffice?: string;
  email: string;
  email2?: string;

  contactPerson: string;
  designation?: string;
  phone: string;
  workingHours?: string;

  industry: string;
  yearOfEstablishment?: string;
  turnOver: string;
  registeredState?: string;
  salesTaxNoDate?: string;
  gstNo: string;
  eccNo?: string;
  ssiRegnNoDate?: string;

  majorCustomer1?: string;
  majorCustomer2?: string;
  majorCustomer3?: string;
  majorCustomer4?: string;

  paymentTerms?: string;
  inspectionFacilitiesDetails?: string;
  materialTestingDetails?: string;
  capacity?: string;
  processCapability?: string;
  minimumBatchSize?: string;
  customerComplaint?: string;
  internalRejectionPpm?: string;
  hazardousCertificate?: string;
  objectionToVisit?: string;
  otherInformation?: string;
  customerEmail: string;

  submittedAt?: string;
  approvalStatus: ApprovalStatus;
  approvalRemark?: string;
  approvedAt?: string;
  documents?: SupplierDocument[];
  docsFolderUrl?: string;
}

export const GOOGLE_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/186iYmFo-yprj-Giy2UIrSbBxk1CysLwva2aZPSlHTRM/edit?gid=0#gid=0";

export const GOOGLE_DRIVE_FOLDER_URL =
  "https://drive.google.com/drive/folders/1Fkd7qHPumFpaqMHHEmq_twNO10L2WRls";

export function normalizeApprovalStatus(value: unknown): ApprovalStatus {
  const s = String(value ?? "").trim().toLowerCase();
  if (s === "accepted" || s === "approved" || s === "accept") return "Accepted";
  if (s === "rejected" || s === "reject" || s === "declined") return "Rejected";
  return "Pending";
}

function headerKey(header: string): string {
  return String(header || "")
    .trim()
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function guessDocType(urlOrName: string): string {
  const lower = urlOrName.toLowerCase();
  if (lower.includes("drive.google.com")) return "DRIVE";
  if (lower.endsWith(".pdf")) return "PDF";
  if (lower.endsWith(".csv") || lower.endsWith(".xlsx") || lower.endsWith(".xls")) return "CSV";
  if (/\.(png|jpe?g|webp|gif|bmp)$/.test(lower)) return "IMG";
  if (/\.(mp4|mov|webm|avi|mkv)$/.test(lower)) return "VIDEO";
  return "FILE";
}

export function extractDocuments(raw: Record<string, unknown>): SupplierDocument[] {
  if (Array.isArray(raw.documents)) {
    return raw.documents
      .map((item): SupplierDocument | null => {
        if (typeof item === "string" && item.trim()) {
          return { name: item.split("/").pop() || "Document", url: item.trim(), type: guessDocType(item) };
        }
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const url = String(obj.url || obj.link || "").trim();
          if (!url) return null;
          const name = String(obj.name || url.split("/").pop() || "Document").trim();
          const type = String(obj.type || guessDocType(name || url)).toUpperCase();
          return { name, url, type };
        }
        return null;
      })
      .filter((d): d is SupplierDocument => d !== null);
  }

  // Extract attachment links from the live sheet's attachment columns
  const docs: SupplierDocument[] = [];
  const docKeys = Object.keys(raw).filter((k) => {
    const hk = headerKey(k);
    if (hk === "docs folder url") return false;
    return /attach|doc|file|cert|pdf|video|img|image|photo|upload/.test(hk);
  });

  for (const key of docKeys) {
    const val = String(raw[key] ?? "").trim();
    if (!val) continue;
    const parts = val
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter((p) => /^https?:\/\//i.test(p));
    parts.forEach((url, idx) => {
      const label = parts.length > 1 ? `${key} #${idx + 1}` : key;
      docs.push({ name: label, url, type: guessDocType(url) });
    });
  }
  return docs;
}

export const SAMPLE_SUPPLIERS: SupplierRow[] = [
  {
    srNo: "YY/26-1",
    supplierName: "Precision Engineering Pvt. Ltd.",
    address: "Plot No. 42, MIDC Bhosari Industrial Area",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411026",
    phoneWorks: "020-27123456",
    phoneHeadOffice: "020-27123457",
    email: "sales@precisioneng.in",
    email2: "qa@precisioneng.in",
    contactPerson: "Rajesh Sharma",
    designation: "Plant Head",
    phone: "+91 98765 43210",
    workingHours: "09:00 AM - 06:00 PM",
    industry: "Precision Machining",
    yearOfEstablishment: "2014",
    turnOver: "₹ 12.5 Cr",
    registeredState: "Maharashtra",
    salesTaxNoDate: "ST-MH-2014-8821 / 12-04-2014",
    gstNo: "27AABCP1234F1Z5 (01-07-2017)",
    eccNo: "AABCP1234FXM001",
    ssiRegnNoDate: "UDYAM-MH-26-0048219 / 18-09-2020",
    majorCustomer1: "Tata Motors Ltd.",
    majorCustomer2: "Bajaj Auto Ltd.",
    majorCustomer3: "Mahindra & Mahindra",
    majorCustomer4: "Bharat Forge",
    paymentTerms: "30 Days from GRN",
    inspectionFacilitiesDetails: "CMM, Digital Vernier, Micrometer, Surface Roughness Tester, Profile Projector",
    materialTestingDetails: "Rockwell Hardness Tester, Ultrasonic Flaw Detector (NABL Tie-up)",
    capacity: "1,20,000 pcs / month",
    processCapability: "Cpk >= 1.33 on critical CNC dimensions",
    minimumBatchSize: "500 pcs",
    customerComplaint: "1 minor packing issue (closed)",
    internalRejectionPpm: "280 PPM",
    hazardousCertificate: "Yes — RoHS & REACH Compliant",
    objectionToVisit: "No",
    otherInformation: "ISO 9001:2015 & IATF 16949 certified facility with 2-shift operation.",
    customerEmail: "procurement@yatharthayantra.com",
    submittedAt: "2026-12-28 10:15",
    approvalStatus: "Pending",
    documents: [
      { name: "Inspection Facilities Attachment", url: GOOGLE_DRIVE_FOLDER_URL, type: "DRIVE" },
      { name: "Material Testing Facilities Attachment", url: GOOGLE_DRIVE_FOLDER_URL, type: "DRIVE" },
      { name: "Company Profile Attachment", url: GOOGLE_DRIVE_FOLDER_URL, type: "DRIVE" },
    ],
    docsFolderUrl: GOOGLE_DRIVE_FOLDER_URL,
  },
  {
    srNo: "YY/26-2",
    supplierName: "Haryana Forgings & Castings",
    address: "Sector 24, HSIIDC Industrial Estate",
    city: "Rohtak",
    state: "Haryana",
    pincode: "124001",
    phoneWorks: "01262-245110",
    phoneHeadOffice: "01262-245112",
    email: "orders@haryanaforgings.in",
    email2: "dispatch@haryanaforgings.in",
    contactPerson: "Amit Hooda",
    designation: "Director - Operations",
    phone: "+91 98120 44556",
    workingHours: "08:30 AM - 05:30 PM",
    industry: "Casting & Forging",
    yearOfEstablishment: "2011",
    turnOver: "₹ 8.2 Cr",
    registeredState: "Haryana",
    salesTaxNoDate: "ST-HR-2011-3190 / 05-06-2011",
    gstNo: "06AABCH5678H1Z2 (01-07-2017)",
    eccNo: "AABCH5678HXM002",
    ssiRegnNoDate: "UDYAM-HR-18-0011245 / 02-11-2019",
    majorCustomer1: "Maruti Suzuki India",
    majorCustomer2: "Hero MotoCorp",
    majorCustomer3: "Escorts Kubota",
    majorCustomer4: "",
    paymentTerms: "45 Days from Invoice",
    inspectionFacilitiesDetails: "MPI Crack Detector, Brinell Tester, Height Gauge, Dial Bore Gauge",
    materialTestingDetails: "Spectrometer (In-house), Tensile & Impact Testing (External Lab)",
    capacity: "85 Metric Tons / month",
    processCapability: "Cpk 1.38 on forged blanks",
    minimumBatchSize: "1,000 pcs",
    customerComplaint: "0 in last 12 months",
    internalRejectionPpm: "190 PPM",
    hazardousCertificate: "Yes — Pollution Control NOC valid till 2028",
    objectionToVisit: "No",
    otherInformation: "Direct heat treatment furnace available in-house.",
    customerEmail: "procurement@yatharthayantra.com",
    submittedAt: "2026-12-29 14:40",
    approvalStatus: "Accepted",
    approvalRemark: "Documents verified and GST validated.",
    approvedAt: "2026-12-30 11:05",
    documents: [
      { name: "Company Profile Attachment", url: GOOGLE_DRIVE_FOLDER_URL, type: "DRIVE" },
      { name: "Inspection Facilities Attachment", url: GOOGLE_DRIVE_FOLDER_URL, type: "DRIVE" },
    ],
    docsFolderUrl: GOOGLE_DRIVE_FOLDER_URL,
  },
  {
    srNo: "YY/26-3",
    supplierName: "Apex Sheet Metal Works",
    address: "Plot 118, Sector 58, Industrial Model Town",
    city: "Faridabad",
    state: "Haryana",
    pincode: "121004",
    phoneWorks: "0129-4012288",
    phoneHeadOffice: "0129-4012289",
    email: "info@apexsheetmetal.com",
    email2: "sales@apexsheetmetal.com",
    contactPerson: "Sandeep Verma",
    designation: "Sales Manager",
    phone: "+91 98111 22334",
    workingHours: "09:00 AM - 06:30 PM",
    industry: "Sheet Metal & Fabrication",
    yearOfEstablishment: "2018",
    turnOver: "₹ 6.8 Cr",
    registeredState: "Haryana",
    salesTaxNoDate: "—",
    gstNo: "06AABCA9012K1Z9 (14-02-2018)",
    eccNo: "AABCA9012KXM001",
    ssiRegnNoDate: "UDYAM-HR-05-0077812 / 21-01-2021",
    majorCustomer1: "Honda Cars India",
    majorCustomer2: "JCB India",
    majorCustomer3: "Havells India",
    majorCustomer4: "",
    paymentTerms: "30 Days PDC",
    inspectionFacilitiesDetails: "Digital Calipers, Angle Protractor, Weld Gauge, Coating Thickness Meter",
    materialTestingDetails: "Salt Spray Test via NABL Approved Lab",
    capacity: "2,00,000 stampings / month",
    processCapability: "Cpk 1.30",
    minimumBatchSize: "250 pcs",
    customerComplaint: "0 in last 6 months",
    internalRejectionPpm: "340 PPM",
    hazardousCertificate: "Applied — Pending renewal",
    objectionToVisit: "No",
    otherInformation: "Laser cutting (3kW) and CNC press brake up to 3m.",
    customerEmail: "procurement@yatharthayantra.com",
    submittedAt: "2026-12-30 16:20",
    approvalStatus: "Pending",
    documents: [
      { name: "Company Profile Attachment", url: GOOGLE_DRIVE_FOLDER_URL, type: "DRIVE" },
    ],
    docsFolderUrl: GOOGLE_DRIVE_FOLDER_URL,
  },
];

// In-memory store for preview-mode approval updates (used only when GOOGLE_APPS_SCRIPT_URL is not set)
export interface ApprovalUpdateRecord {
  approvalStatus: ApprovalStatus;
  approvalRemark: string;
  approvedAt: string;
}

const globalForApprovals = globalThis as typeof globalThis & {
  __yftPreviewApprovals?: Map<string, ApprovalUpdateRecord>;
};

export function getPreviewApprovalsMap(): Map<string, ApprovalUpdateRecord> {
  if (!globalForApprovals.__yftPreviewApprovals) {
    globalForApprovals.__yftPreviewApprovals = new Map();
  }
  return globalForApprovals.__yftPreviewApprovals;
}

export function applyPreviewOverrides(rows: SupplierRow[]): SupplierRow[] {
  const map = getPreviewApprovalsMap();
  return rows.map((row) => {
    const override = map.get(row.srNo);
    if (!override) return row;
    return {
      ...row,
      approvalStatus: override.approvalStatus,
      approvalRemark: override.approvalRemark,
      approvedAt: override.approvedAt,
    };
  });
}

export function normalizeSheetRow(raw: Record<string, unknown>, idx: number): SupplierRow {
  const indexed: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    indexed[headerKey(k)] = String(v ?? "").trim();
  }

  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const val = indexed[headerKey(key)];
      if (val) return val;
    }
    return "";
  };

  const srNo = pick("sr no", "srNo", "id") || `YY/26-${idx + 1}`;
  return {
    srNo,
    supplierName: pick("supplier name", "supplierName", "company", "name"),
    address: pick("address"),
    city: pick("city", "address city"),
    state: pick("supplier address state", "state address", "state"),
    pincode: pick("pincode", "address pincode"),
    phoneWorks: pick("phone no works", "phoneWorks"),
    phoneHeadOffice: pick("phone no head office", "phoneHeadOffice"),
    email: pick("email 1", "email"),
    email2: pick("email 2", "email2"),

    contactPerson: pick("contact person", "contactPerson", "contact"),
    designation: pick("designation"),
    phone: pick("phone no", "contact phone", "phone no works", "phone"),
    workingHours: pick("during working hrs", "working hours", "workingHours"),

    industry: pick("nature of industry", "industry", "category"),
    yearOfEstablishment: pick("year of establishment", "yearOfEstablishment"),
    turnOver: pick("turn over", "turnOver", "turnover"),
    registeredState: pick("state registered unit", "state"),
    salesTaxNoDate: pick("sales tax no and date", "sales tax no date", "salesTaxNoDate"),
    gstNo: pick("gst no and date", "gst no date", "gst no", "gstNo", "gst"),
    eccNo: pick("ecc no", "eccNo"),
    ssiRegnNoDate: pick("ssi regn no and date", "ssi regn no date", "ssiRegnNoDate"),

    majorCustomer1: pick("major customer 1", "majorCustomer1"),
    majorCustomer2: pick("major customer 2", "majorCustomer2"),
    majorCustomer3: pick("major customer 3", "majorCustomer3"),
    majorCustomer4: pick("major customer 4", "majorCustomer4"),

    paymentTerms: pick("payment terms", "paymentTerms"),
    inspectionFacilitiesDetails: pick("inspection facilities details", "inspectionFacilitiesDetails"),
    materialTestingDetails: pick(
      "material testing details",
      "material testing facilities details",
      "materialTestingDetails"
    ),
    capacity: pick("capacity"),
    processCapability: pick("process capability", "processCapability"),
    minimumBatchSize: pick("minimum batch size", "minimumBatchSize"),
    customerComplaint: pick("customer complaint", "customerComplaint"),
    internalRejectionPpm: pick("internal rejection ppm", "internalRejectionPpm"),
    hazardousCertificate: pick(
      "hazardous and toxic material certificate",
      "hazardousCertificate"
    ),
    objectionToVisit: pick("any objection to customer visit", "objectionToVisit"),
    otherInformation: pick("any other information", "otherInformation"),
    customerEmail: pick("customer email", "customerEmail"),

    submittedAt: pick("date and time", "submitted at", "submittedAt", "timestamp"),
    approvalStatus: normalizeApprovalStatus(
      pick("approval status", "approvalStatus", "status")
    ),
    approvalRemark: pick("approval remark", "approvalRemark", "remark", "notes"),
    approvedAt: pick("approved at", "approvedAt"),
    documents: extractDocuments(raw),
    docsFolderUrl: pick("docs folder url", "docsFolderUrl") || GOOGLE_DRIVE_FOLDER_URL,
  };
}
