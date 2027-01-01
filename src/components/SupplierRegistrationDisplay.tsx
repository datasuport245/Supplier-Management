"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { fetchSuppliersFromFirestore } from "@/lib/firebase-db";

const INDUSTRY_OPTIONS = [
  "Manufacturing",
  "Precision Machining",
  "Casting & Forging",
  "Sheet Metal & Fabrication",
  "Electrical & Electronics",
  "Raw Material Supplier",
  "Surface Treatment & Coating",
  "Packaging & Logistics",
  "Trading / Distributor",
  "Service Provider",
  "Other",
];

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
];

const DESIGNATION_OPTIONS = [
  "Owner",
  "MD",
  "CEO",
  "General Manager",
  "Plant Head",
  "Quality Head",
  "Manager",
];

const WORKING_HOURS_OPTIONS = ["Shift A", "Shift A&B"];
const YES_NO_OPTIONS = ["No", "Yes"];
const OTHER_INFO_OPTIONS = [
  "None",
  "ISO 9001 Certified",
  "IATF 16949 Certified",
  "ISO 14001 / OHSAS Certified",
  "MSME Registered",
  "Export Oriented Unit",
  "Other (Specify in remarks)",
];

const STEP_LINKS = [
  { id: "sec-registration", num: "01", label: "Registration" },
  { id: "sec-contact", num: "02", label: "Contact" },
  { id: "sec-company", num: "03", label: "Company" },
  { id: "sec-customers", num: "04", label: "Customers" },
  { id: "sec-commercial", num: "05", label: "Commercial" },
  { id: "sec-records", num: "06", label: "Sheet Records" },
];

interface SupplierFormState {
  srNo: string;
  supplierName: string;
  address: string;
  addressCity: string;
  addressState: string;
  addressPincode: string;
  phoneWorks: string;
  phoneHeadOffice: string;
  email1: string;
  email2: string;
  contactPerson: string;
  designation: string;
  contactPhone: string;
  workingHours: string;
  natureOfIndustry: string;
  natureOfIndustryOther: string;
  yearOfEstablishment: string;
  turnOver: string;
  salesTaxNoDate: string;
  gstNoDate: string;
  eccNo: string;
  ssiRegnNoDate: string;
  majorCustomer1: string;
  majorCustomer2: string;
  majorCustomer3: string;
  majorCustomer4: string;
  paymentTerms: string;
  inspectionFacilitiesDetails: string;
  materialTestingDetails: string;
  capacity: string;
  processCapability: string;
  minimumBatchSize: string;
  customerComplaint: string;
  internalRejectionPpm: string;
  hazardousCertificate: string;
  objectionToVisit: string;
  otherInformation: string;
}

const INITIAL_STATE: SupplierFormState = {
  srNo: "",
  supplierName: "",
  address: "",
  addressCity: "",
  addressState: "",
  addressPincode: "",
  phoneWorks: "",
  phoneHeadOffice: "",
  email1: "",
  email2: "",
  contactPerson: "",
  designation: "",
  contactPhone: "",
  workingHours: "",
  natureOfIndustry: "",
  natureOfIndustryOther: "",
  yearOfEstablishment: "",
  turnOver: "",
  salesTaxNoDate: "",
  gstNoDate: "",
  eccNo: "",
  ssiRegnNoDate: "",
  majorCustomer1: "",
  majorCustomer2: "",
  majorCustomer3: "",
  majorCustomer4: "",
  paymentTerms: "",
  inspectionFacilitiesDetails: "",
  materialTestingDetails: "",
  capacity: "",
  processCapability: "",
  minimumBatchSize: "",
  customerComplaint: "",
  internalRejectionPpm: "",
  hazardousCertificate: "",
  objectionToVisit: "",
  otherInformation: "",
};

type FileKey = "inspection" | "material" | "profile";

function FileDropInput({
  id,
  fileLabel,
  onChange,
}: {
  id: string;
  fileLabel: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label htmlFor={id} className={`srf-dropzone${fileLabel ? " has-file" : ""}`}>
      <input
        id={id}
        type="file"
        onChange={onChange}
        className="srf-dropzone-input"
      />
      <span className="srf-dropzone-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      </span>
      <span className="srf-dropzone-text">
        {fileLabel || "Choose file (PDF, DOC, JPG, PNG • Max 8 MB)"}
      </span>
    </label>
  );
}

export default function SupplierRegistrationDisplay() {
  const [form, setForm] = useState<SupplierFormState>(INITIAL_STATE);
  const [files, setFiles] = useState<Record<FileKey, string>>({
    inspection: "",
    material: "",
    profile: "",
  });
  const [activeStep, setActiveStep] = useState("sec-registration");
  const [previewOpen, setPreviewOpen] = useState(false);
  const estDateInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchSuppliersFromFirestore()
      .then((rows) => {
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        let maxIdx = 0;
        for (const row of rows) {
          const m = String(row?.srNo || "").match(/-(\d+)$/);
          if (m) maxIdx = Math.max(maxIdx, Number(m[1]));
        }
        setForm((prev) => ({ ...prev, srNo: `YY/26-${maxIdx + 1}` }));
      })
      .catch(() => {
        // Firestore read optional
      });
    return () => {
      active = false;
    };
  }, []);

  const setField = (key: keyof SupplierFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const formatEstablishmentDate = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  };

  const toDisplayDate = (val: string) => {
    const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : val;
  };

  const toNativeDate = (val: string) => {
    const m = val.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : val;
  };

  const handleFile = (key: FileKey, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFiles((prev) => ({
      ...prev,
      [key]: file
        ? `${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`
        : "",
    }));
  };

  const jumpTo = (id: string) => {
    setActiveStep(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleView = (e: FormEvent) => {
    e.preventDefault();
    setPreviewOpen(true);
  };

  const handleClear = () => {
    setForm((prev) => ({ ...INITIAL_STATE, srNo: prev.srNo }));
    setFiles({ inspection: "", material: "", profile: "" });
    setPreviewOpen(false);
  };

  return (
    <div className="srf-root">
      {/* Modern Hero Banner */}
      <div className="srf-page-head">
        <div className="srf-hero-accent" aria-hidden="true" />
        <div className="srf-page-head-left">
          <div className="srf-eyebrow">
            <span className="srf-eyebrow-dot" />
            <span>Vendor Onboarding</span>
          </div>
          <h1 className="srf-page-title">Supplier Registration Form</h1>
          <p className="srf-page-sub">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            Plot No-2, IDC Industrial Area, Hisar Road, Rohtak - 124001, Haryana, INDIA
          </p>
        </div>

        <div className="srf-page-head-right">
          <span className="srf-sr-pill">
            <span className="srf-sr-label">SR. NO.</span>
            <strong>{form.srNo || "Auto (Sheet)"}</strong>
          </span>
        </div>
      </div>

      {/* Horizontal Stepper Strip + Guideline Note */}
      <div className="srf-stepper-row">
        <div className="srf-stepper" role="tablist" aria-label="Form sections">
          {STEP_LINKS.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => jumpTo(step.id)}
              className={`srf-step-btn${activeStep === step.id ? " is-active" : ""}`}
            >
              <span className="srf-step-num">{step.num}</span>
              <span>{step.label}</span>
            </button>
          ))}
        </div>

        <div className="srf-note-line">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <span>
            Fields and attachments marked with <strong className="req">*</strong> are mandatory.
          </span>
        </div>
      </div>

      <form onSubmit={handleView} autoComplete="off" className="srf-form">
        {/* SECTION 1: Registration Details */}
        <section id="sec-registration" className="srf-card">
          <div className="srf-card-head">
            <div className="srf-head-title">
              <span className="srf-num-badge">01</span>
              <div>
                <h2>Registration Details</h2>
                <p>Basic supplier identification, address, and communication details</p>
              </div>
            </div>
            <span className="srf-step-pill">Section 1 of 5</span>
          </div>

          <div className="srf-card-body">
            <div className="srf-grid-2">
              <div className="srf-field">
                <label htmlFor="srNo">Sr. No.</label>
                <input
                  id="srNo"
                  type="text"
                  readOnly
                  value={form.srNo}
                  placeholder="Auto-fetched from Google Sheet"
                  className="srf-input srf-input-auto"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="supplierName">
                  Supplier Name <span className="req">*</span>
                </label>
                <input
                  id="supplierName"
                  type="text"
                  placeholder="e.g., Precision Engineering Pvt. Ltd."
                  value={form.supplierName}
                  onChange={(e) => setField("supplierName", e.target.value)}
                  className="srf-input"
                />
              </div>
            </div>

            <div className="srf-subbox">
              <div className="srf-subbox-head">
                <span>Supplier Address</span>
                <small>All address fields are mandatory</small>
              </div>
              <div className="srf-grid-3">
                <div className="srf-field srf-span-3">
                  <label htmlFor="address">
                    Address <span className="req">*</span>
                  </label>
                  <textarea
                    id="address"
                    rows={2}
                    placeholder="e.g., Plot No. J-42, MIDC Bhosari, Sector 7, Near Telephone Exchange"
                    value={form.address}
                    onChange={(e) => setField("address", e.target.value)}
                    className="srf-input srf-textarea"
                  />
                </div>

                <div className="srf-field">
                  <label htmlFor="addressCity">
                    City <span className="req">*</span>
                  </label>
                  <input
                    id="addressCity"
                    type="text"
                    placeholder="e.g., Pune"
                    value={form.addressCity}
                    onChange={(e) => setField("addressCity", e.target.value)}
                    className="srf-input"
                  />
                </div>

                <div className="srf-field">
                  <label htmlFor="addressState">
                    State <span className="req">*</span>
                  </label>
                  <select
                    id="addressState"
                    value={form.addressState}
                    onChange={(e) => setField("addressState", e.target.value)}
                    className="srf-input"
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="srf-field">
                  <label htmlFor="addressPincode">
                    Pincode <span className="req">*</span>
                  </label>
                  <input
                    id="addressPincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="e.g., 411026"
                    value={form.addressPincode}
                    onChange={(e) =>
                      setField("addressPincode", e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className="srf-input"
                  />
                </div>
              </div>
            </div>

            <div className="srf-grid-2">
              <div className="srf-field">
                <label htmlFor="phoneWorks">
                  Phone No. (Works) <span className="req">*</span>
                </label>
                <input
                  id="phoneWorks"
                  type="tel"
                  placeholder="e.g., +91 20 2712 3456"
                  value={form.phoneWorks}
                  onChange={(e) => setField("phoneWorks", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="phoneHeadOffice">
                  Phone No. (Head Office) <span className="req">*</span>
                </label>
                <input
                  id="phoneHeadOffice"
                  type="tel"
                  placeholder="e.g., +91 22 4001 7890"
                  value={form.phoneHeadOffice}
                  onChange={(e) => setField("phoneHeadOffice", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="email1">
                  Email - 1 <span className="req">*</span>
                </label>
                <input
                  id="email1"
                  type="email"
                  placeholder="e.g., sales@supplier.com"
                  value={form.email1}
                  onChange={(e) => setField("email1", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="email2">
                  Email - 2 <span className="req">*</span>
                </label>
                <input
                  id="email2"
                  type="email"
                  placeholder="e.g., accounts@supplier.com"
                  value={form.email2}
                  onChange={(e) => setField("email2", e.target.value)}
                  className="srf-input"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Contact Person */}
        <section id="sec-contact" className="srf-card">
          <div className="srf-card-head">
            <div className="srf-head-title">
              <span className="srf-num-badge">02</span>
              <div>
                <h2>Contact Person</h2>
                <p>Primary point of contact for coordination and follow-ups</p>
              </div>
            </div>
            <span className="srf-step-pill">Section 2 of 5</span>
          </div>

          <div className="srf-card-body">
            <div className="srf-grid-2">
              <div className="srf-field">
                <label htmlFor="contactPerson">
                  Contact Person <span className="req">*</span>
                </label>
                <input
                  id="contactPerson"
                  type="text"
                  placeholder="e.g., Rajesh Sharma"
                  value={form.contactPerson}
                  onChange={(e) => setField("contactPerson", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="designation">
                  Designation <span className="req">*</span>
                </label>
                <input
                  id="designation"
                  type="text"
                  list="designation-list"
                  placeholder="Select or type designation (e.g., Manager)"
                  value={form.designation}
                  onChange={(e) => setField("designation", e.target.value)}
                  className="srf-input"
                />
                <datalist id="designation-list">
                  {DESIGNATION_OPTIONS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>

              <div className="srf-field">
                <label htmlFor="contactPhone">
                  Phone No. <span className="req">*</span>
                </label>
                <input
                  id="contactPhone"
                  type="tel"
                  placeholder="e.g., +91 98765 43210"
                  value={form.contactPhone}
                  onChange={(e) => setField("contactPhone", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="workingHours">
                  Working Hours <span className="req">*</span>
                </label>
                <select
                  id="workingHours"
                  value={form.workingHours}
                  onChange={(e) => setField("workingHours", e.target.value)}
                  className="srf-input"
                >
                  <option value="">Select shift</option>
                  {WORKING_HOURS_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Company Details */}
        <section id="sec-company" className="srf-card">
          <div className="srf-card-head">
            <div className="srf-head-title">
              <span className="srf-num-badge">03</span>
              <div>
                <h2>Company Details</h2>
                <p>Statutory registrations, turnover, and classification</p>
              </div>
            </div>
            <span className="srf-step-pill">Section 3 of 5</span>
          </div>

          <div className="srf-card-body">
            <div className="srf-grid-2">
              <div className="srf-field">
                <label htmlFor="natureOfIndustry">
                  Nature of Industry <span className="req">*</span>
                </label>
                <select
                  id="natureOfIndustry"
                  value={form.natureOfIndustry}
                  onChange={(e) => setField("natureOfIndustry", e.target.value)}
                  className="srf-input"
                >
                  <option value="">Select industry</option>
                  {INDUSTRY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {form.natureOfIndustry === "Other" && (
                <div className="srf-field">
                  <label htmlFor="natureOfIndustryOther">
                    Specify Nature of Industry <span className="req">*</span>
                  </label>
                  <input
                    id="natureOfIndustryOther"
                    type="text"
                    placeholder="e.g., Rubber & Plastic Moulding"
                    value={form.natureOfIndustryOther}
                    onChange={(e) => setField("natureOfIndustryOther", e.target.value)}
                    className="srf-input"
                  />
                </div>
              )}

              <div className="srf-field">
                <label htmlFor="yearOfEstablishment">
                  Date of Establishment <span className="req">*</span>
                </label>
                <div className="srf-date-wrap">
                  <input
                    id="yearOfEstablishment"
                    type="text"
                    inputMode="numeric"
                    placeholder="DD-MM-YYYY"
                    maxLength={10}
                    value={toDisplayDate(form.yearOfEstablishment)}
                    onChange={(e) =>
                      setField("yearOfEstablishment", formatEstablishmentDate(e.target.value))
                    }
                    className="srf-input srf-input-date"
                  />
                  <button
                    type="button"
                    aria-label="Open establishment date picker"
                    onClick={() => estDateInputRef.current?.showPicker?.()}
                    className="srf-date-btn"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </button>
                  <input
                    ref={estDateInputRef}
                    type="date"
                    tabIndex={-1}
                    aria-hidden="true"
                    value={toNativeDate(form.yearOfEstablishment)}
                    onChange={(e) =>
                      setField("yearOfEstablishment", toDisplayDate(e.target.value))
                    }
                    className="srf-date-native"
                  />
                </div>
              </div>

              <div className="srf-field">
                <label htmlFor="turnOver">
                  Turn Over <span className="req">*</span>
                </label>
                <input
                  id="turnOver"
                  type="text"
                  placeholder="e.g., ₹ 12.5 Crore (FY 2025-26)"
                  value={form.turnOver}
                  onChange={(e) => setField("turnOver", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="salesTaxNoDate">
                  Sales Tax No. &amp; Date <span className="req">*</span>
                </label>
                <input
                  id="salesTaxNoDate"
                  type="text"
                  placeholder="e.g., TIN 27123456789V / 15-04-2015"
                  value={form.salesTaxNoDate}
                  onChange={(e) => setField("salesTaxNoDate", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="gstNoDate">
                  GST No. &amp; Date <span className="req">*</span>
                </label>
                <input
                  id="gstNoDate"
                  type="text"
                  placeholder="e.g., 27AABCU9603R1ZM / 01-07-2017"
                  value={form.gstNoDate}
                  onChange={(e) => setField("gstNoDate", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="eccNo">
                  ECC No. <span className="req">*</span>
                </label>
                <input
                  id="eccNo"
                  type="text"
                  placeholder="e.g., AABCU9603RXM001 or N/A"
                  value={form.eccNo}
                  onChange={(e) => setField("eccNo", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="ssiRegnNoDate">
                  SSI Regn. No. &amp; Date <span className="req">*</span>
                </label>
                <input
                  id="ssiRegnNoDate"
                  type="text"
                  placeholder="e.g., UDYAM-MH-26-0012345 / 12-08-2021"
                  value={form.ssiRegnNoDate}
                  onChange={(e) => setField("ssiRegnNoDate", e.target.value)}
                  className="srf-input"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Major Customers */}
        <section id="sec-customers" className="srf-card">
          <div className="srf-card-head">
            <div className="srf-head-title">
              <span className="srf-num-badge">04</span>
              <div>
                <h2>Major Customers</h2>
                <p>List four key existing clients or OEM customers</p>
              </div>
            </div>
            <span className="srf-step-pill">Section 4 of 5</span>
          </div>

          <div className="srf-card-body">
            <div className="srf-grid-2">
              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="majorCustomer1">
                    Major Customer 1 <span className="req">*</span>
                  </label>
                  <span className="srf-tag">#1</span>
                </div>
                <input
                  id="majorCustomer1"
                  type="text"
                  placeholder="e.g., Tata Motors Ltd., Pune"
                  value={form.majorCustomer1}
                  onChange={(e) => setField("majorCustomer1", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="majorCustomer2">
                    Major Customer 2 <span className="req">*</span>
                  </label>
                  <span className="srf-tag">#2</span>
                </div>
                <input
                  id="majorCustomer2"
                  type="text"
                  placeholder="e.g., Bharat Forge Ltd., Pune"
                  value={form.majorCustomer2}
                  onChange={(e) => setField("majorCustomer2", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="majorCustomer3">
                    Major Customer 3 <span className="req">*</span>
                  </label>
                  <span className="srf-tag">#3</span>
                </div>
                <input
                  id="majorCustomer3"
                  type="text"
                  placeholder="e.g., Mahindra & Mahindra Ltd."
                  value={form.majorCustomer3}
                  onChange={(e) => setField("majorCustomer3", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="majorCustomer4">
                    Major Customer 4 <span className="req">*</span>
                  </label>
                  <span className="srf-tag">#4</span>
                </div>
                <input
                  id="majorCustomer4"
                  type="text"
                  placeholder="e.g., Kirloskar Oil Engines Ltd."
                  value={form.majorCustomer4}
                  onChange={(e) => setField("majorCustomer4", e.target.value)}
                  className="srf-input"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: Commercial & Technical Details */}
        <section id="sec-commercial" className="srf-card">
          <div className="srf-card-head">
            <div className="srf-head-title">
              <span className="srf-num-badge">05</span>
              <div>
                <h2>Commercial &amp; Technical Details</h2>
                <p>Payment terms, inspection &amp; testing facilities, quality metrics, and attachments</p>
              </div>
            </div>
            <span className="srf-step-pill">Section 5 of 5</span>
          </div>

          <div className="srf-card-body">
            <div className="srf-grid-2">
              <div className="srf-field srf-span-2">
                <div className="srf-label-row">
                  <label htmlFor="paymentTerms">Payment Terms</label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <textarea
                  id="paymentTerms"
                  rows={2}
                  placeholder="e.g., 30 days credit from date of receipt & acceptance of material"
                  value={form.paymentTerms}
                  onChange={(e) => setField("paymentTerms", e.target.value)}
                  className="srf-input srf-textarea"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="inspectionFacilitiesDetails">
                    Inspection Facilities (Details)
                  </label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <textarea
                  id="inspectionFacilitiesDetails"
                  rows={2}
                  placeholder="e.g., Mitutoyo CMM, Digital Vernier, Air Gauges, Surface Roughness Tester"
                  value={form.inspectionFacilitiesDetails}
                  onChange={(e) => setField("inspectionFacilitiesDetails", e.target.value)}
                  className="srf-input srf-textarea"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="inspectionFile">
                    Inspection Facilities (Attachment)
                  </label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <FileDropInput
                  id="inspectionFile"
                  fileLabel={files.inspection}
                  onChange={(e) => handleFile("inspection", e)}
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="materialTestingDetails">
                    Material Testing Facilities (Details)
                  </label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <textarea
                  id="materialTestingDetails"
                  rows={2}
                  placeholder="e.g., Hardness Tester (Rockwell/Brinell), Spectrometer, Tensile Testing"
                  value={form.materialTestingDetails}
                  onChange={(e) => setField("materialTestingDetails", e.target.value)}
                  className="srf-input srf-textarea"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="materialFile">
                    Material Testing Facilities (Attachment)
                  </label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <FileDropInput
                  id="materialFile"
                  fileLabel={files.material}
                  onChange={(e) => handleFile("material", e)}
                />
              </div>

              <div className="srf-field">
                <label htmlFor="capacity">
                  Capacity <span className="req">*</span>
                </label>
                <input
                  id="capacity"
                  type="text"
                  placeholder="e.g., 50,000 parts / month or 2,400 machine hrs"
                  value={form.capacity}
                  onChange={(e) => setField("capacity", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="processCapability">
                  Process Capability <span className="req">*</span>
                </label>
                <input
                  id="processCapability"
                  type="text"
                  placeholder="e.g., Cpk >= 1.33, CNC Turning & VMC (±0.01 mm)"
                  value={form.processCapability}
                  onChange={(e) => setField("processCapability", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="minimumBatchSize">Minimum Batch Size</label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <input
                  id="minimumBatchSize"
                  type="text"
                  placeholder="e.g., 100 Nos. or Trial batch negotiable"
                  value={form.minimumBatchSize}
                  onChange={(e) => setField("minimumBatchSize", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="customerComplaint">
                  Customer Complaint <span className="req">*</span>
                </label>
                <input
                  id="customerComplaint"
                  type="text"
                  placeholder="e.g., 0 complaints in FY 25-26 (8D within 48 hrs)"
                  value={form.customerComplaint}
                  onChange={(e) => setField("customerComplaint", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="internalRejectionPpm">
                  Internal Rejection PPM <span className="req">*</span>
                </label>
                <input
                  id="internalRejectionPpm"
                  type="text"
                  placeholder="e.g., < 250 PPM"
                  value={form.internalRejectionPpm}
                  onChange={(e) => setField("internalRejectionPpm", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="hazardousCertificate">
                  Hazardous &amp; Toxic Material Certificate <span className="req">*</span>
                </label>
                <input
                  id="hazardousCertificate"
                  type="text"
                  placeholder="e.g., RoHS & REACH Compliant / MSDS Available"
                  value={form.hazardousCertificate}
                  onChange={(e) => setField("hazardousCertificate", e.target.value)}
                  className="srf-input"
                />
              </div>

              <div className="srf-field">
                <label htmlFor="objectionToVisit">
                  Any Objection to Customer Visit? <span className="req">*</span>
                </label>
                <select
                  id="objectionToVisit"
                  value={form.objectionToVisit}
                  onChange={(e) => setField("objectionToVisit", e.target.value)}
                  className="srf-input"
                >
                  <option value="">Select option</option>
                  {YES_NO_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="otherInformation">Any Other Information?</label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <select
                  id="otherInformation"
                  value={form.otherInformation}
                  onChange={(e) => setField("otherInformation", e.target.value)}
                  className="srf-input"
                >
                  <option value="">Select option</option>
                  {OTHER_INFO_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="srf-field">
                <div className="srf-label-row">
                  <label htmlFor="profileFile">Company Profile Attachment</label>
                  <span className="srf-tag-optional">Optional</span>
                </div>
                <FileDropInput
                  id="profileFile"
                  fileLabel={files.profile}
                  onChange={(e) => handleFile("profile", e)}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sleek Floating Action Bar */}
        <div className="srf-actions">
          <button type="submit" className="srf-btn srf-btn-primary">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span>View Summary</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="srf-btn srf-btn-muted"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="1 4 1 10 7 10" />
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
            </svg>
            <span>Clear</span>
          </button>
        </div>
      </form>

      {/* Preview Modal */}
      {previewOpen && (
        <div className="srf-modal-backdrop" onClick={() => setPreviewOpen(false)}>
          <div
            className="srf-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="srf-modal-head">
              <div>
                <h3>Supplier Registration Summary</h3>
                <p>Display Preview • Sr. No. {form.srNo || "Auto (Sheet)"}</p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <div className="srf-modal-body">
              <div className="srf-preview-grid">
                {[
                  ["Sr. No.", form.srNo || "Auto (Sheet)"],
                  ["Supplier Name", form.supplierName],
                  ["Address", form.address],
                  ["City", form.addressCity],
                  ["State", form.addressState],
                  ["Pincode", form.addressPincode],
                  ["Phone (Works)", form.phoneWorks],
                  ["Phone (HO)", form.phoneHeadOffice],
                  ["Email 1", form.email1],
                  ["Email 2", form.email2],
                  ["Contact Person", form.contactPerson],
                  ["Designation", form.designation],
                  ["Contact Phone", form.contactPhone],
                  ["Working Hours", form.workingHours],
                  [
                    "Nature of Industry",
                    form.natureOfIndustry === "Other"
                      ? form.natureOfIndustryOther
                      : form.natureOfIndustry,
                  ],
                  ["Date of Establishment", toDisplayDate(form.yearOfEstablishment)],
                  ["Turn Over", form.turnOver],
                  ["Sales Tax No. & Date", form.salesTaxNoDate],
                  ["GST No. & Date", form.gstNoDate],
                  ["ECC No.", form.eccNo],
                  ["SSI Regn. No. & Date", form.ssiRegnNoDate],
                  ["Major Customer 1", form.majorCustomer1],
                  ["Major Customer 2", form.majorCustomer2],
                  ["Major Customer 3", form.majorCustomer3],
                  ["Major Customer 4", form.majorCustomer4],
                  ["Payment Terms", form.paymentTerms],
                  ["Inspection Facilities (Details)", form.inspectionFacilitiesDetails],
                  ["Inspection Facilities (Attachment)", files.inspection],
                  ["Material Testing Facilities (Details)", form.materialTestingDetails],
                  ["Material Testing Facilities (Attachment)", files.material],
                  ["Capacity", form.capacity],
                  ["Process Capability", form.processCapability],
                  ["Minimum Batch Size", form.minimumBatchSize],
                  ["Customer Complaint", form.customerComplaint],
                  ["Internal Rejection PPM", form.internalRejectionPpm],
                  ["Hazardous & Toxic Material Certificate", form.hazardousCertificate],
                  ["Any Objection to Customer Visit?", form.objectionToVisit],
                  ["Any Other Information?", form.otherInformation],
                  ["Company Profile Attachment", files.profile],
                ].map(([label, val]) => (
                  <div key={label} className="srf-preview-item">
                    <span>{label}</span>
                    <strong>{val || "—"}</strong>
                  </div>
                ))}
              </div>
            </div>
            <div className="srf-modal-foot">
              <button
                type="button"
                className="srf-btn srf-btn-muted"
                onClick={() => setPreviewOpen(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
