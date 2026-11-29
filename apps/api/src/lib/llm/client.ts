import { ConfigurationError, TextGenerationError } from "../../errors";

interface GenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

export interface LlmClientOptions {
  apiKey: string;
  location: string;
  modelId: string;
  projectId: string;
}

export class LlmClient {
  private readonly apiKey: string;
  private readonly location: string;
  private readonly modelId: string;
  private readonly projectId: string;

  constructor(options: LlmClientOptions) {
    if (
      !(
        options.apiKey &&
        options.projectId &&
        options.location &&
        options.modelId
      )
    ) {
      throw new ConfigurationError("LLM is not configured");
    }
    this.apiKey = options.apiKey;
    this.location = options.location;
    this.modelId = options.modelId;
    this.projectId = options.projectId;
  }

  async generateText(prompt: string): Promise<string> {
    let response: Response;
    let data: GenerateContentResponse;

    try {
      response = await fetch(this.buildGenerateContentUrl(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
      });

      data = (await response.json()) as GenerateContentResponse;
    } catch (cause) {
      throw new TextGenerationError("Failed to generate text", {
        cause,
      });
    }

    if (!response.ok) {
      throw new TextGenerationError("Failed to generate text", {
        cause: new Error(
          data.error?.message ?? "LLM request returned a non-success status"
        ),
      });
    }

    const text = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();

    if (!text) {
      throw new TextGenerationError("Failed to generate text", {
        cause: new Error("LLM response did not include usable text content"),
      });
    }

    return text;
  }

  private buildGenerateContentUrl(): string {
    const projectId = encodeURIComponent(this.projectId);
    const location = encodeURIComponent(this.location);
    const modelId = encodeURIComponent(this.modelId);

    return `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${modelId}:generateContent`;
  }
}
