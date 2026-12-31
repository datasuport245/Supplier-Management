const SPREADSHEET_ID = "186iYmFo-yprj-Giy2UIrSbBxk1CysLwva2aZPSlHTRM";
const SHEET_NAME = "Supplier Registration Form";
const DELETED_SHEET_NAME = "Deleted Supplier Registration Form";
const DRIVE_FOLDER_ID = "1Fkd7qHPumFpaqMHHEmq_twNO10L2WRls";
const SERIAL_COUNTER_PROPERTY = "SUPPLIER_SERIAL_COUNTER";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Supplier Actions")
    .addItem("Archive/Delete Selected Row", "archiveSelectedRow")
    .addToUi();
}

function archiveSelectedRow() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sourceSheet = spreadsheet.getActiveSheet();
  const selectedRow = sourceSheet.getActiveRange().getRow();

  if (sourceSheet.getName() !== SHEET_NAME) {
    throw new Error("Open the Supplier Registration Form sheet first.");
  }
  if (selectedRow <= 1) {
    throw new Error("Select a supplier data row, not the header row.");
  }

  const archiveSheet = spreadsheet.getSheetByName(DELETED_SHEET_NAME);
  if (!archiveSheet) {
    throw new Error("Sheet not found: " + DELETED_SHEET_NAME);
  }

  const sourceHeaders = sourceSheet
    .getRange(1, 1, 1, sourceSheet.getLastColumn())
    .getValues()[0];
  const sourceValues = sourceSheet
    .getRange(selectedRow, 1, 1, sourceSheet.getLastColumn())
    .getValues()[0];
  const sourceValuesByHeader = {};

  sourceHeaders.forEach(function (header, index) {
    sourceValuesByHeader[headerKey(header)] = sourceValues[index];
  });

  const archiveHeaders = archiveSheet
    .getRange(1, 1, 1, archiveSheet.getLastColumn())
    .getValues()[0];
  const deletedAt = formatTimestamp(new Date());
  const archiveRow = archiveHeaders.map(function (header) {
    const key = headerKey(header);
    return key === "deleted at" ? deletedAt : sourceValuesByHeader[key] || "";
  });

  archiveSheet.appendRow(archiveRow);
  sourceSheet.deleteRow(selectedRow);
  SpreadsheetApp.getUi().alert("Supplier archived successfully.");
}

function doGet(e) {
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error("Sheet not found: " + SHEET_NAME);

    const action = e && e.parameter && e.parameter.action ? String(e.parameter.action).toLowerCase() : "";
    const nextSrNo = getNextSerialNumber(sheet);

    if (action === "list") {
      const lastRow = sheet.getLastRow();
      const lastCol = sheet.getLastColumn();
      const docsFolderUrl = "https://drive.google.com/drive/folders/" + DRIVE_FOLDER_ID;

      if (lastRow <= 1 || lastCol === 0) {
        return jsonResponse({ ok: true, srNo: nextSrNo, nextSrNo: nextSrNo, docsFolderUrl: docsFolderUrl, data: [] });
      }

      const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
      const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
      const data = values
        .filter(function (row) {
          return row.some(function (cell) { return String(cell || "").trim() !== ""; });
        })
        .map(function (row) {
          const obj = { docsFolderUrl: docsFolderUrl };
          headers.forEach(function (header, index) {
            const name = String(header || "").trim();
            if (name) obj[name] = row[index];
          });
          return obj;
        });

      return jsonResponse({
        ok: true,
        srNo: nextSrNo,
        nextSrNo: nextSrNo,
        docsFolderUrl: docsFolderUrl,
        data: data,
      });
    }

    return jsonResponse({ ok: true, srNo: nextSrNo });
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error.message || error) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(30000);

    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("Request body is empty.");
    }

    const payload = JSON.parse(e.postData.contents);
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);

    if (!sheet) throw new Error("Sheet not found: " + SHEET_NAME);

    // Handle Accept / Reject approval updates from the portal
    if (payload.action === "updateApproval") {
      return handleUpdateApproval(sheet, payload);
    }

    const form = payload.form || {};
    const files = payload.files || [];

    // Generate the number from the sheet while holding a lock so two submissions
    // arriving together cannot receive the same serial number.
    const nextSerialNumber = getNextSerialNumber(sheet);
    form.srNo = nextSerialNumber;
    form.dateAndTime = formatTimestamp(new Date());

    const fileLinks = {};
    files.forEach(function (file) {
      if (!file.data) return;
      const bytes = Utilities.base64Decode(file.data);
      const blob = Utilities.newBlob(bytes, file.mimeType, file.fileName);
      const driveFile = DriveApp.getFolderById(DRIVE_FOLDER_ID).createFile(blob);
      driveFile.setDescription("Supplier registration attachment: " + (form.srNo || ""));
      fileLinks[headerKey(file.fieldName)] = driveFile.getUrl();
    });

    const headers = sheet
      .getRange(1, 1, 1, sheet.getLastColumn())
      .getValues()[0];
    const row = headers.map(function (header) {
      const key = headerKey(header);
      if (key === "approval status") return "Pending";
      return fileLinks[attachmentKey(key)] || valueForHeader(form, key) || "";
    });

    sheet.appendRow(row);
    PropertiesService.getScriptProperties().setProperty(
      SERIAL_COUNTER_PROPERTY,
      String(Number(nextSerialNumber.replace(/^.*-/, "")) + 1)
    );
    return jsonResponse({ ok: true, srNo: form.srNo });
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error.message || error) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {
      // The lock may not have been acquired if request parsing failed early.
    }
  }
}

function handleUpdateApproval(sheet, payload) {
  const targetSrNo = String(payload.srNo || "").trim();
  const approvalStatus = String(payload.approvalStatus || payload.status || "Pending").trim();
  const approvalRemark = String(payload.approvalRemark || payload.remark || "").trim();
  const approvedAt = approvalStatus === "Pending" ? "" : formatTimestamp(new Date());

  if (!targetSrNo) {
    return jsonResponse({ ok: false, status: "error", message: "Missing srNo." });
  }

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return jsonResponse({ ok: false, status: "error", message: "No supplier rows found." });
  }

  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .map(function (h) { return String(h || "").trim(); });

  const serialCol = headers.findIndex(function (h) {
    return headerKey(h) === "sr no";
  });
  if (serialCol === -1) {
    return jsonResponse({ ok: false, status: "error", message: "Sr. No. column not found." });
  }

  const statusCol = ensureHeaderColumn(sheet, headers, "Approval Status");
  const remarkCol = ensureHeaderColumn(sheet, headers, "Approval Remark");
  const dateCol = ensureHeaderColumn(sheet, headers, "Approved At");

  const serialValues = sheet.getRange(2, serialCol + 1, lastRow - 1, 1).getDisplayValues();
  for (let i = 0; i < serialValues.length; i++) {
    if (String(serialValues[i][0] || "").trim() === targetSrNo) {
      const rowNum = i + 2;
      sheet.getRange(rowNum, statusCol + 1).setValue(approvalStatus);
      sheet.getRange(rowNum, remarkCol + 1).setValue(approvalRemark);
      sheet.getRange(rowNum, dateCol + 1).setValue(approvedAt);
      return jsonResponse({
        ok: true,
        status: "ok",
        srNo: targetSrNo,
        approvalStatus: approvalStatus,
        approvalRemark: approvalRemark,
        approvedAt: approvedAt,
      });
    }
  }

  return jsonResponse({ ok: false, status: "error", message: "Supplier Sr. No. not found: " + targetSrNo });
}

function ensureHeaderColumn(sheet, headers, title) {
  const targetKey = headerKey(title);
  const existingIdx = headers.findIndex(function (h) {
    return headerKey(h) === targetKey;
  });
  if (existingIdx !== -1) return existingIdx;
  const newCol = headers.length + 1;
  sheet.getRange(1, newCol).setValue(title);
  headers.push(title);
  return headers.length - 1;
}

function getNextSerialNumber(sheet) {
  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];
  const serialColumn = headers.findIndex(function (header) {
    return headerKey(header) === "sr no";
  });

  if (serialColumn === -1) throw new Error("Sr. No. column not found.");

  const lastRow = sheet.getLastRow();
  const serialValues = lastRow < 2
    ? []
    : sheet
        .getRange(2, serialColumn + 1, lastRow - 1, 1)
        .getDisplayValues()
        .map(function (row) { return String(row[0] || "").trim(); })
        .filter(Boolean);

  // If every supplier record was deleted, start a fresh sequence.
  if (serialValues.length === 0) {
    PropertiesService.getScriptProperties().setProperty(
      SERIAL_COUNTER_PROPERTY,
      "1"
    );
    return "YY/26-1";
  }

  let highest = 0;
  serialValues.forEach(function (value) {
    const match = value.match(/-(\d+)$/);
    if (match) highest = Math.max(highest, Number(match[1]));
  });

  const properties = PropertiesService.getScriptProperties();
  const storedCounter = Number(
    properties.getProperty(SERIAL_COUNTER_PROPERTY) || "0"
  );
  const next = Math.max(storedCounter, highest + 1, 1);
  properties.setProperty(SERIAL_COUNTER_PROPERTY, String(next));

  return "YY/26-" + next;
}

function formatTimestamp(date) {
  return Utilities.formatDate(
    date,
    Session.getScriptTimeZone() || "Asia/Kolkata",
    "dd/MM/yyyy HH:mm:ss"
  );
}

function headerKey(header) {
  return String(header || "")
    .trim()
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function valueForHeader(form, key) {
  const aliases = {
    "date and time": "dateAndTime",
    "submitted at": "dateAndTime",
    "sr no": "srNo",
    "supplier name": "supplierName",
    address: "address",
    city: "addressCity",
    "supplier address state": "addressState",
    "state address": "addressState",
    pincode: "addressPincode",
    "phone no works": "phoneWorks",
    "phone no head office": "phoneHeadOffice",
    "email 1": "email1",
    "email 2": "email2",
    "contact person": "contactPerson",
    designation: "designation",
    "phone no": "contactPhone",
    "contact phone": "contactPhone",
    "during working hrs": "workingHours",
    "working hours": "workingHours",
    "nature of industry": "natureOfIndustry",
    "year of establishment": "yearOfEstablishment",
    "turn over": "turnOver",
    state: "state",
    "state registered unit": "state",
    "sales tax no date": "salesTaxNoDate",
    "sales tax no and date": "salesTaxNoDate",
    "gst no date": "gstNoDate",
    "gst no and date": "gstNoDate",
    "ecc no": "eccNo",
    "ssi regn no date": "ssiRegnNoDate",
    "ssi regn no and date": "ssiRegnNoDate",
    "major customer 1": "majorCustomer1",
    "major customer 2": "majorCustomer2",
    "major customer 3": "majorCustomer3",
    "major customer 4": "majorCustomer4",
    "payment terms": "paymentTerms",
    "inspection facilities details": "inspectionFacilitiesDetails",
    "material testing details": "materialTestingDetails",
    "material testing facilities details": "materialTestingDetails",
    capacity: "capacity",
    "process capability": "processCapability",
    "minimum batch size": "minimumBatchSize",
    "customer complaint": "customerComplaint",
    "internal rejection ppm": "internalRejectionPpm",
    "hazardous and toxic material certificate": "hazardousCertificate",
    "any objection to customer visit": "objectionToVisit",
    "any other information": "otherInformation",
    "customer email": "customerEmail",
    "inspection facilities attachment": "inspectionFacilitiesAttachment",
    "material testing facilities attachment": "materialTestingAttachment",
    "company profile attachment": "companyProfileAttachment"
  };

  const formKey = aliases[key] || key;
  return form[formKey] == null ? "" : form[formKey];
}

function attachmentKey(key) {
  const aliases = {
    "material testing facilities attachment": "material testing attachment"
  };
  return aliases[key] || key;
}

function jsonResponse(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
