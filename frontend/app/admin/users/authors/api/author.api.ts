import apiClient from "@/app/api/interceptor";
import { appendOptionalImageDimensions } from "@/lib/form/image-dimensions";
import type {
  Author,
  AuthorCreatePayload,
  AuthorPayload,
  CreatedAuthor,
} from "../types/author.type";

interface ApiResponse<T> {
  data: T;
}

const TEXT_FIELDS = [
  "email",
  "username",
  "password",
  "name",
  "display_name",
  "specialty",
  "bio",
  "is_verified",
  "github_url",
  "linkedin_url",
  "twitter_url",
  "website_url",
  "youtube_url",
  "facebook_url",
] as const;

function buildAuthorBody(
  payload: AuthorPayload & Partial<AuthorCreatePayload>
): FormData | Record<string, unknown> {
  const { displayPictureFile, width, height, ...fields } = payload;
  if (!displayPictureFile) return fields;

  const body = new FormData();
  for (const key of TEXT_FIELDS) {
    const value = fields[key];
    if (key === "is_verified") {
      if (typeof value === "boolean") {
        body.append(key, value ? "1" : "0");
      }
      continue;
    }
    if (typeof value === "string" && value) body.append(key, value);
  }
  body.append("display_picture", displayPictureFile);
  appendOptionalImageDimensions(body, { width, height });
  return body;
}

const multipart = (body: FormData | Record<string, unknown>) =>
  body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined;

export async function getAuthorsApi(): Promise<Author[]> {
  const { data } = await apiClient.get<ApiResponse<Author[]>>("/admin/users/authors");
  return data.data;
}

export async function createAuthorApi(
  payload: AuthorCreatePayload
): Promise<CreatedAuthor> {
  const body = buildAuthorBody(payload);
  const { data } = await apiClient.post<ApiResponse<CreatedAuthor>>(
    "/admin/users/authors/create",
    body,
    multipart(body)
  );
  return data.data;
}

export async function updateAuthorApi({
  id,
  ...payload
}: AuthorPayload & { id: number }): Promise<Author> {
  const body = buildAuthorBody(payload);
  const { data } = await apiClient.put<ApiResponse<Author>>(
    `/admin/users/authors/${id}/update`,
    body,
    multipart(body)
  );
  return data.data;
}

export async function deleteAuthorApi(id: number): Promise<boolean> {
  const { data } = await apiClient.delete<ApiResponse<boolean>>(
    `/admin/users/authors/${id}/delete`
  );
  return data.data;
}
