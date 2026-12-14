import apiClient from "@/app/api/interceptor";
import type {
  CodeExamplesApiResponse,
  PublicCodeExample,
} from "../types/code-example.type";

export async function getPublicCodeExamples(
  signal?: AbortSignal
): Promise<PublicCodeExample[]> {
  const { data } = await apiClient.get<
    CodeExamplesApiResponse<PublicCodeExample[]>
  >("/api/code-examples", { signal });
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid code examples response.");
  }
  return data.data;
}

export async function getPublicCodeExample(
  slug: string,
  signal?: AbortSignal
): Promise<PublicCodeExample> {
  const { data } = await apiClient.get<
    CodeExamplesApiResponse<PublicCodeExample>
  >(`/api/code-examples/${encodeURIComponent(slug)}`, { signal });
  if (!data.status || !data.data || typeof data.data.code !== "string") {
    throw new Error("Invalid code example response.");
  }
  return data.data;
}
