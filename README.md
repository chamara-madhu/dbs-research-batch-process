# Scam Detection Batch Processor

A Node.js application that uses OpenAI's language models to analyze Facebook Marketplace listings and classify them as either "Scam" or "Legitimate". The system processes listings in batches and stores results in Google Sheets for analysis.

## Features

- **Multi-Model Evaluation**: Tests listings against multiple OpenAI models (GPT-4o, GPT-4o-mini, o1, o1-mini)
- **Comprehensive Scam Detection**: Uses structured analysis including pricing, language patterns, seller credibility, and contextual fit
- **Cost Tracking**: Calculates and logs API costs for each evaluation
- **Performance Monitoring**: Tracks latency for each model evaluation
- **Google Sheets Integration**: Automatically stores results in Google Sheets for analysis
- **Error Handling**: Includes retry logic and error recovery mechanisms

## Prerequisites

- Node.js (version 14 or higher)
- OpenAI API key
- Google Cloud Service Account with Sheets API access
- Google Sheets document for storing results

## Project Structure

```
batch-process/
├── src/
│   └── google.js              # Google Sheets integration
├── dataset/
│   └── reportedAsScams.js     # Dataset file with listings
├── credentials.json           # Google Cloud service account
├── package.json
├── index.js                   # Main application file
└── .env                       # Environment variables
```

## Installation

1. Clone the repository:
```bash
git clone https://github.com/chamara-madhu/dbs-research-batch-process
cd dbs-research-batch-process
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```env
OPENAI_API_KEY=your_openai_api_key_here
```

4. Set up Google Cloud credentials:
   - Create a service account in Google Cloud Console
   - Download the credentials JSON file
   - Rename it to `credentials.json` and place in the root directory
   - Enable the Google Sheets API for your project

5. Create your dataset file at `./dataset/reportedAsScams.js`:
```javascript
const listings = [
  {
    id: "unique_id_1",
    data: "iPhone 13 Pro Max - Brand New - Only $200! Must sell today! Cash only, no questions asked. Contact me ASAP!!!",
    type: "electronics",
    country: "US",
    category: "smartphones",
    target_label: "Scam"
  },
  {
    id: "unique_id_2", 
    data: "Used Honda Civic 2018, 50k miles, well maintained, asking $18,000. Available for viewing weekends. Clean title, maintenance records available.",
    type: "vehicles",
    country: "US", 
    category: "cars",
    target_label: "Legitimate"
  }
  // ... more listings
];

export default listings;
```

6. Create the Google Sheets integration file at `./src/google.js`:
```javascript
import { google } from 'googleapis';
import fs from 'fs';

// Load credentials
const credentials = JSON.parse(fs.readFileSync('./credentials.json'));

// Initialize Google Sheets API
const auth = new google.auth.GoogleAuth({
  credentials,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

const sheets = google.sheets({ version: 'v4', auth });

// Your Google Sheets ID (from the URL)
const SPREADSHEET_ID = 'your-google-sheets-id-here';

export async function writeToGoogleSheets(data) {
  const values = data.map(row => [
    row.id,
    row.listing_data,
    row.type,
    row.country,
    row.category,
    row.model,
    row.target_label,
    row.prediction_label,
    row.api_cost,
    row.api_latency
  ]);

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: 'Sheet1!A:J',
    valueInputOption: 'RAW',
    resource: { values },
  });
}
```

## Configuration

### OpenAI Models
The application evaluates listings using these models:
- **gpt-4o**: High-quality general purpose model
- **gpt-4o-mini**: Lightweight version with faster processing
- **o1**: Advanced reasoning model with medium reasoning effort
- **o1-mini**: Lightweight reasoning model

### Pricing (USD per 1M tokens, approximate as of April 2025)
- **gpt-4o**: Input: $2.50, Output: $10.00
- **gpt-4o-mini**: Input: $0.15, Output: $0.60
- **o1**: Input: $15.00, Output: $60.00
- **o1-mini**: Input: $1.10, Output: $4.40

*Note: Verify current pricing with OpenAI as rates may change*

### Google Sheets Setup
1. Create a new Google Sheets document
2. Set up headers in the first row:
   - A1: id
   - B1: listing_data
   - C1: type
   - D1: country
   - E1: category
   - F1: model
   - G1: target_label
   - H1: prediction_label
   - I1: api_cost
   - J1: api_latency

3. Copy the sheet ID from the URL and update `SPREADSHEET_ID` in `./src/google.js`

## Usage

Run the batch processor:
```bash
node index.js
```

The application will:
1. Load all listings from the dataset
2. Evaluate each listing with all configured models
3. Calculate costs and latency for each evaluation
4. Write results to Google Sheets
5. Display progress in the console: `{listing_id}: {model_name}`

### Expected Output
Console output will show processing progress:
```
Starting batch job...
unique_id_1: gpt-4o
unique_id_1: gpt-4o-mini
unique_id_1: o1
unique_id_1: o1-mini
unique_id_2: gpt-4o
...
Batch job completed.
```

## Detection Methodology

The scam detection system uses a structured 6-step analysis:

1. **Pricing Evaluation**: Identifies unusually low prices or "too good to be true" deals
2. **Language Analysis**: Detects urgent language, excessive punctuation, or pressure tactics
3. **Scam Indicators**: Looks for requests for sensitive information, upfront payments, or suspicious links
4. **Seller Credibility**: Assesses account age, activity, and profile completeness ("Profile not shown")
5. **Contextual Fit**: Compares pricing with market norms for the item type and location
6. **Error Detection**: Identifies spelling mistakes, grammar errors, or untrustworthy domains

### Prompt Structure
The system uses different prompt structures for different models:
- **o1-mini**: Single user message with full instructions
- **Other models**: System message with developer role + user content

All models receive the current date for temporal context and are instructed to respond with only "Scam" or "Legitimate".

## Output Format

Results are stored in Google Sheets with the following columns:
- `id`: Unique listing identifier
- `listing_data`: Original listing content
- `type`: Marketplace type
- `country`: Country code
- `category`: Item category
- `model`: OpenAI model used for evaluation
- `target_label`: Expected classification (ground truth)
- `prediction_label`: Model's prediction ("Scam", "Legitimate", or "Error")
- `api_cost`: Cost of API call in USD (6 decimal places)
- `api_latency`: Processing time in seconds (3 decimal places)

## Error Handling

- **API Failures**: Errors are logged to console and marked as "Error" in prediction_label
- **Google Sheets**: 3-retry mechanism with 1-second delays between attempts
- **Rate Limiting**: Built-in handling for OpenAI API limits
- **Network Issues**: Graceful degradation with error logging
- **Process Continuation**: Failed evaluations don't stop the batch process

## Security Considerations

- Keep your OpenAI API key secure and never commit it to version control
- Add `.env` to your `.gitignore` file
- Ensure your Google Cloud service account has minimal required permissions (Sheets API only)
- Review the `credentials.json` file permissions and storage location
- Consider implementing additional rate limiting for production use
- Store sensitive files outside of version control in production

## Cost Management

Monitor your usage carefully:
- The o1 models are significantly more expensive than GPT-4o variants
- Each listing evaluation generates both input and output token costs
- For 100 listings with 4 models: expect 400 total API calls
- Consider using smaller test datasets during development
- Monitor your OpenAI usage dashboard regularly

