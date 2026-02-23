import Anthropic from "@anthropic-ai/sdk";

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ExtractedLabPanel {
  panelName: string;
  date?: string;
  labName?: string;
  tests: Array<{
    name: string;
    value: number;
    unit: string;
    refMin?: number;
    refMax?: number;
    status: "normal" | "low" | "high" | "critical";
    category?: string;
  }>;
}

export async function extractLabsFromDocument(
  base64Data: string,
  mimeType: string
): Promise<ExtractedLabPanel[]> {
  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";

  const systemPrompt = `You are a medical lab report parser. Extract all lab test results from the provided document and return them as structured JSON.

For each distinct panel or group of tests, create a separate panel object.
Identify reference ranges when present. Calculate status based on reference ranges:
- "normal" = within range
- "low" = below reference range
- "high" = above reference range
- "critical" = significantly out of range (>20% outside bounds)

Common lab categories: metabolic, lipid, cbc, thyroid, hormone, vitamin, inflammatory, cardiac, liver, kidney, urinalysis

Return ONLY valid JSON with no other text. Format:
{
  "panels": [
    {
      "panelName": "string",
      "date": "YYYY-MM-DD or null",
      "labName": "string or null",
      "tests": [
        {
          "name": "test name",
          "value": numeric_value,
          "unit": "unit string",
          "refMin": numeric_or_null,
          "refMax": numeric_or_null,
          "status": "normal|low|high|critical",
          "category": "category string"
        }
      ]
    }
  ]
}`;

  let messageContent: Anthropic.MessageParam["content"];

  if (isImage) {
    messageContent = [
      {
        type: "image",
        source: {
          type: "base64",
          media_type: mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
          data: base64Data,
        },
      },
      {
        type: "text",
        text: "Extract all lab test results from this lab report image.",
      },
    ];
  } else if (isPdf) {
    messageContent = [
      {
        type: "document",
        source: {
          type: "base64",
          media_type: "application/pdf",
          data: base64Data,
        },
      } as Anthropic.DocumentBlockParam,
      {
        type: "text",
        text: "Extract all lab test results from this lab report PDF.",
      },
    ];
  } else {
    throw new Error("Unsupported file type. Please upload a PDF or image.");
  }

  const response = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: messageContent }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const parsed = JSON.parse(text);
    return parsed.panels || [];
  } catch {
    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed.panels || [];
    }
    throw new Error("Failed to parse AI response as JSON");
  }
}
