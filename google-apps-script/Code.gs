/**
 * YFT SYSTEM - Supplier Management Google Apps Script Backend
 *
 * Setup:
 * 1. Create a new Google Sheet.
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any default code and paste this entire file.
 * 4. Click Deploy -> New deployment -> Web app.
 * 5. Execute as: Me | Who has access: Anyone.
 * 6. Copy the Web App URL and paste it in the app's Settings dialog.
 */

const SHEET_NAME = "Suppliers";
const HEADERS = [
  "id",
  "name",
  "company",
  "category",
  "contact",
  "phone",
  "email",
  "city",
  "gst",
  "balance",
  "status",
  "notes",
];

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  }
  return sheet;
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function rowToObject(row) {
  const obj = {};
  HEADERS.forEach((h, i) => {
    obj[h] = h === "balance" ? Number(row[i]) || 0 : row[i] ?? "";
  });
  return obj;
}

function objectToRow(obj) {
  return HEADERS.map((h) => (h === "balance" ? Number(obj[h]) || 0 : obj[h] ?? ""));
}

function doGet(e) {
  try {
    const sheet = getSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse({ status: "ok", data: [] });
    }
    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    const data = values
      .filter((r) => String(r[0] || "").trim() !== "")
      .map(rowToObject);
    return jsonResponse({ status: "ok", data });
  } catch (err) {
    return jsonResponse({ status: "error", message: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    const action = body.action;
    const sheet = getSheet();

    if (action === "add") {
      sheet.appendRow(objectToRow(body.supplier || {}));
      return jsonResponse({ status: "ok", message: "Supplier added" });
    }

    if (action === "update") {
      const target = body.supplier || {};
      const id = String(target.id || "").trim();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return jsonResponse({ status: "error", message: "Supplier not found" });
      }
      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]).trim() === id) {
          sheet.getRange(i + 2, 1, 1, HEADERS.length).setValues([objectToRow(target)]);
          return jsonResponse({ status: "ok", message: "Supplier updated" });
        }
      }
      return jsonResponse({ status: "error", message: "Supplier ID not found" });
    }

    if (action === "delete") {
      const id = String(body.id || "").trim();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return jsonResponse({ status: "error", message: "Supplier not found" });
      }
      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]).trim() === id) {
          sheet.deleteRow(i + 2);
          return jsonResponse({ status: "ok", message: "Supplier deleted" });
        }
      }
      return jsonResponse({ status: "error", message: "Supplier ID not found" });
    }

    return jsonResponse({ status: "error", message: "Unknown action" });
  } catch (err) {
    return jsonResponse({ status: "error", message: String(err) });
  }
}
