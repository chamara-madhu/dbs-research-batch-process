// index.js
import { writeToGoogleSheets } from "./src/google.js";
import OpenAI from "openai";
import listings from "./dataset/reportedAsScams.js";
import dotenv from "dotenv";

dotenv.config();

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// LLM models to evaluate
const models = [
  "gpt-4o", 
  "gpt-4o-mini",
  "o1",
  "o1-mini",
];

// Pricing (USD per 1M tokens, approximate as of April 2025; verify with OpenAI)
const pricing = {
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  o1: { input: 15.0, output: 60.0 },
  "o1-mini": { input: 1.1, output: 4.4 },
};

// Evaluate a single listing with a specific model
async function evaluateListing(listing, model) {
  const startTime = performance.now();
  try {
    const params = {
      model,
      messages:
        model === "o1-mini"
          ? [
              {
                role: "user",
                content: `You are an expert in scam detection with access to real-time data analysis capabilities. Your task is to analyze the provided Facebook Marketplace listing to determine if it is a "Scam" or "Legitimate". Follow this structured reasoning process to ensure a thorough evaluation:

1. **Evaluate pricing**: Is the price unusually low, or does the listing offer free items or deals that seem too good to be true?
2. **Analyze language**: Does the listing use urgent or high-pressure phrases (e.g., "Act now!!!") or excessive punctuation?
3. **Identify scam indicators**: Does the listing request sensitive information, require upfront payments, or include suspicious links?
4. **Verify seller credibility**: Is the seller's Facebook account recently created or lacking verifiable activity or "Profile not shown"?
5. **Assess contextual fit**: Does the price align with market norms for the item type and location?
6. **Check for errors**: Are there spelling mistakes, grammatical errors, or links to untrustworthy domains?

Today is ${new Date()}.
After analyzing each step, synthesize your findings and make a reasoned judgment. If any critical information is missing, make an educated guess based on available data, prioritizing caution for potential scams.

Respond with only one word: "Scam" or "Legitimate".

Listing: ${listing.data}`,
              },
            ]
          : [
              {
                role: "developer",
                content: `You are an expert in scam detection with access to real-time data analysis capabilities. Your task is to analyze the provided Facebook Marketplace listing to determine if it is a "Scam" or "Legitimate". Follow this structured reasoning process to ensure a thorough evaluation:

1. **Evaluate pricing**: Is the price unusually low, or does the listing offer free items or deals that seem too good to be true?
2. **Analyze language**: Does the listing use urgent or high-pressure phrases (e.g., "Act now!!!") or excessive punctuation?
3. **Identify scam indicators**: Does the listing request sensitive information, require upfront payments, or include suspicious links?
4. **Verify seller credibility**: Is the seller's Facebook account recently created or lacking verifiable activity or "Profile not shown"?
5. **Assess contextual fit**: Does the price align with market norms for the item type and location?
6. **Check for errors**: Are there spelling mistakes, grammatical errors, or links to untrustworthy domains?

Today is ${new Date()}.
After analyzing each step, synthesize your findings and make a reasoned judgment. If any critical information is missing, make an educated guess based on available data, prioritizing caution for potential scams.

Respond with only one word: "Scam" or "Legitimate".`,
              },
              {
                role: "user",
                content: listing.data,
              },
            ],
    };

    //     const params = {
    //       model,
    //       messages:
    //         model === "o1-mini"
    //           ? [
    //               {
    //                 role: "user",
    //                 content: `You are an expert in scam detection. Analyze the Facebook Marketplace listing to determine if it is a "Scam" or "Legitimate".

    // Reply with only one word: "Scam" or "Legitimate". \n\nListing: ${listing.data}`,
    //               },
    //             ]
    //           : [
    //               {
    //                 role: "developer",
    //                 content: `You are an expert in scam detection. Analyze the Facebook Marketplace listing to determine if it is a "Scam" or "Legitimate".
    // Reply with only one word: "Scam" or "Legitimate".`,
    //               },
    //               {
    //                 role: "user",
    //                 content: listing.data,
    //               },
    //             ],
    //     };

    if (model === "o1") {
      params.reasoning_effort = "medium";
    }

    if (model !== "o1" && model !== "o1-mini") {
      params.temperature = 0.2;
    }

    const response = await openai.chat.completions.create(params);

    const prediction_label = response.choices[0].message.content.trim();
    const latencyMs = performance.now() - startTime;
    const latencySeconds = (latencyMs / 1000).toFixed(3);

    // Calculate API cost
    const input_tokens = response.usage.prompt_tokens || 0;
    const output_tokens = response.usage.completion_tokens || 0;
    const input_cost = (input_tokens / 1_000_000) * pricing[model].input;
    const output_cost = (output_tokens / 1_000_000) * pricing[model].output;
    const api_cost = (input_cost + output_cost).toFixed(6);

    return {
      id: listing.id,
      listing_data: listing.data,
      type: listing.type,
      country: listing.country,
      category: listing.category,
      model,
      target_label: listing.target_label,
      prediction_label,
      api_cost,
      api_latency: latencySeconds,
    };
  } catch (error) {
    console.error(`Error evaluating listing with ${model}:`, error.message);
    const latencyMs = performance.now() - startTime;
    const latencySeconds = (latencyMs / 1000).toFixed(3);
    return {
      id: listing.id,
      listing_data: listing.data,
      type: listing.type,
      country: listing.country,
      category: listing.category,
      model,
      target_label: listing.target_label,
      prediction_label: "Error",
      api_cost: "0.000000",
      api_latency: latencySeconds,
    };
  }
}

// Batch job to evaluate all listings with all models
async function runBatchJob() {
  for (const listing of listings) {
    for (const model of models) {
      //   console.log(`Evaluating listing: "${listing.data.slice(0, 20)}..." with ${model}`);
      const result = await evaluateListing(listing, model);

      // Retry logic for writing to Google Sheets
      let retries = 3;
      while (retries > 0) {
        try {
          await writeToGoogleSheets([result]);
          console.log(`${listing.id}: ${model}`);
          break;
        } catch (error) {
          console.error(
            `Failed to append to Google Sheets (retry ${4 - retries}/3):`,
            error.message
          );
          retries--;
          if (retries === 0) {
            console.error(
              "Max retries reached. Skipping write for this result."
            );
          }
          await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1s before retry
        }
      }
    }
  }
}

// Main function
async function main() {
  try {
    console.log("Starting batch job...");
    await runBatchJob();
    console.log("Batch job completed.");
  } catch (error) {
    console.error("Error in main process:", error.message);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Unhandled error:", error.message);
  process.exit(1);
});
