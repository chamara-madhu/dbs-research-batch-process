import { google } from "googleapis";
import dotenv from "dotenv";

dotenv.config();

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const SHEET_NAME = "Sheet1";
const CREDENTIALS_PATH = "./credentials.json";

export async function writeToGoogleSheets(data) {
  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: CREDENTIALS_PATH,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const sheets = google.sheets({ version: "v4", auth });

    // Prepare data rows (no header, as it’s already in the Sheet)
    const values = data.map((row) => [
      row.id,
      row.listing_data,
      row.type,
      row.country,
      row.category,
      row.model,
      row.target_label,
      row.prediction_label,
      row.api_cost,
      row.api_latency,
    ]);

    // Append data to the Sheet
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: SHEET_NAME,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      resource: { values },
    });
  } catch (error) {
    console.error("Error appending to Google Sheets:", error.message);
    throw error;
  }
}
