"use client";

import { useMemo, useState, type FormEvent } from "react";
import { BadgeCheck, Pencil, Plus, Search, Trash2, UserRound } from "lucide-react";
import {
  BlogPageHeader,
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  FormActions,
  inputClassName,
} from "@/app/admin/blog/components/BlogUi";
import { parseApiError } from "@/app/api/error";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { validateImageDimensions } from "@/lib/form/image-dimensions";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import { useAuthors } from "./hooks/useAuthors";
import ImageDropzone from "./components/ImageDropzone";
import type {
  Author,
  AuthorCreatePayload,
  CreatedAuthor,
} from "./types/author.type";

const URL_FIELDS = [
  ["github_url", "GitHub URL"],
  ["linkedin_url", "LinkedIn URL"],
  ["twitter_url", "Twitter / X URL"],
  ["website_url", "Website URL"],
  ["youtube_url", "YouTube URL"],
  ["facebook_url", "Facebook URL"],
] as const;

export default function AuthorsClient() {
  const { authors, isLoading, error, createAuthor, updateAuthor, deleteAuthor } =
    useAuthors();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Author | null>(null);
  const [created, setCreated] = useState<CreatedAuthor | null>(null);
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [pictureWidth, setPictureWidth] = useState("");
  const [pictureHeight, setPictureHeight] = useState("");
  const [widthError, setWidthError] = useState("");
  const [heightError, setHeightError] = useState("");

  const filteredAuthors = useMemo(() => {
    const term = search.trim().toLowerCase();
    return authors.filter((author) =>
      `${author.name} ${author.display_name} ${author.specialty} ${author.user?.email ?? ""}`
        .toLowerCase()
        .includes(term)
    );
  }, [authors, search]);

  const openForm = (author?: Author) => {
    setEditing(author ?? null);
    setPictureFile(null);
    setPictureWidth("");
    setPictureHeight("");
    setWidthError("");
    setHeightError("");
    createAuthor.reset();
    updateAuthor.reset();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    createAuthor.reset();
    updateAuthor.reset();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dimensions = validateImageDimensions(pictureWidth, pictureHeight);
    if (dimensions.hasError) {
      setWidthError(dimensions.widthError ?? "");
      setHeightError(dimensions.heightError ?? "");
      return;
    }
    setWidthError("");
    setHeightError("");

    const values = new FormData(event.currentTarget);
    const text = (key: string) => String(values.get(key) ?? "").trim();
    const optional = (key: string) => text(key) || null;

    const payload = {
      name: text("name"),
      display_name: text("display_name"),
      specialty: text("specialty"),
      bio: text("bio"),
      displayPictureFile: pictureFile,
      width: dimensions.width,
      height: dimensions.height,
      github_url: optional("github_url"),
      linkedin_url: optional("linkedin_url"),
      twitter_url: optional("twitter_url"),
      website_url: optional("website_url"),
      youtube_url: optional("youtube_url"),
      facebook_url: optional("facebook_url"),
      is_verified: values.get("is_verified") === "on",
    };

    if (editing) {
      updateAuthor.mutate(
        { id: editing.id, ...payload },
        { onSuccess: closeModal }
      );
    } else {
      createAuthor.mutate(
        {
          ...payload,
          email: text("email"),
          username: optional("username"),
          password: optional("password"),
        } satisfies AuthorCreatePayload,
        {
          onSuccess: (author) => {
            closeModal();
            setCreated(author);
          },
        }
      );
    }
  };

  const mutationError = createAuthor.error ?? updateAuthor.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the author.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BlogPageHeader
        title="Authors"
        description="Manage the author profiles that can be credited on blog posts."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Add author
          </button>
        }
      />

      {error && <DocsError error={error} fallback="Unable to load authors." />}
      {deleteAuthor.error && (
        <DocsError
          error={deleteAuthor.error}
          fallback="Unable to delete the author."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All authors</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {filteredAuthors.length} shown · {authors.length} total
            </p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search authors..."
              className={`${inputClassName} pl-9`}
              aria-label="Search authors"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Author</th>
                <th className="px-5 py-3 font-semibold">Specialty</th>
                <th className="px-5 py-3 font-semibold">Linked user</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-foreground-muted">
                    Loading authors...
                  </td>
                </tr>
              ) : filteredAuthors.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-foreground-muted">
                    {search ? "No authors match your search." : "No authors yet."}
                  </td>
                </tr>
              ) : (
                filteredAuthors.map((author) => {
                  const pictureUrl = resolvePublicStorageUrl(author.display_picture);
                  return (
                    <tr key={author.id} className="transition hover:bg-background-alt/60">
                      <td className="px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          {pictureUrl ? (
                            <img
                              src={pictureUrl}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                              <UserRound className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate font-semibold text-foreground">
                              <span className="truncate">{author.display_name}</span>
                              {author.is_verified && (
                                <BadgeCheck
                                  className="h-4 w-4 shrink-0 text-primary"
                                  aria-label="Verified author"
                                />
                              )}
                            </p>
                            <p className="mt-1 truncate text-xs text-foreground-muted">
                              {author.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {author.specialty}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {author.user?.email ?? author.user?.name ?? `User #${author.user_id}`}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openForm(author)}
                            aria-label={`Edit ${author.display_name}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${author.display_name}"?`)) {
                                deleteAuthor.mutate(author.id);
                              }
                            }}
                            aria-label={`Delete ${author.display_name}`}
                            disabled={deleteAuthor.isPending}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </DocsPanel>

      {created && (
        <DocsModal title="Author created" onClose={() => setCreated(null)}>
          <div className="space-y-3 p-5 text-sm">
            <p>
              A user account was created for{" "}
              <strong>{created.display_name}</strong>. Share these credentials
              securely; the password is shown only once.
            </p>
            <dl className="space-y-2 rounded-xl border border-border bg-background-alt p-4 font-mono text-xs">
              <div>
                <dt className="text-foreground-muted">Email</dt>
                <dd>{created.email}</dd>
              </div>
              <div>
                <dt className="text-foreground-muted">Username</dt>
                <dd>{created.username}</dd>
              </div>
              <div>
                <dt className="text-foreground-muted">Password</dt>
                <dd className="select-all">{created.temporary_password}</dd>
              </div>
            </dl>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCreated(null)}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90"
              >
                Done
              </button>
            </div>
          </div>
        </DocsModal>
      )}

      {modalOpen && (
        <DocsModal
          title={editing ? "Edit author" : "Add author"}
          onClose={closeModal}
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the author."
                scrollIntoViewOnChange
              />
            </div>
          )}
          <form onSubmit={submit} className="space-y-4 p-5">
            {editing ? (
              <p className="text-sm text-foreground-muted">
                Linked user: {editing.user?.email ?? `#${editing.user_id}`}
              </p>
            ) : (
              <div className="space-y-4 rounded-xl border border-border bg-background-alt/50 p-4">
                <p className="text-xs text-foreground-muted">
                  A user account is created for this author. Leave username or
                  password empty to generate them automatically.
                </p>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Email</span>
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={255}
                    className={inputClassName}
                  />
                  <DocsFieldError message={fieldErrors.email} />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium">Username (optional)</span>
                    <input
                      name="username"
                      maxLength={255}
                      className={inputClassName}
                    />
                    <DocsFieldError message={fieldErrors.username} />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium">Password (optional)</span>
                    <input
                      name="password"
                      type="text"
                      minLength={8}
                      autoComplete="off"
                      className={inputClassName}
                      placeholder="Auto-generated if empty"
                    />
                    <DocsFieldError message={fieldErrors.password} />
                  </label>
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Name</span>
                <input
                  name="name"
                  required
                  maxLength={255}
                  defaultValue={editing?.name ?? ""}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.name} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Display name</span>
                <input
                  name="display_name"
                  required
                  maxLength={255}
                  defaultValue={editing?.display_name ?? ""}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.display_name} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Specialty</span>
              <input
                name="specialty"
                required
                maxLength={255}
                defaultValue={editing?.specialty ?? ""}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.specialty} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Bio</span>
              <textarea
                name="bio"
                rows={4}
                required
                defaultValue={editing?.bio ?? ""}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.bio} />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                name="is_verified"
                defaultChecked={Boolean(editing?.is_verified)}
                className="h-4 w-4 accent-primary"
              />
              Verified author badge
            </label>
            <div className="space-y-2">
              <span className="text-sm font-medium">Display picture</span>
              <ImageDropzone
                file={pictureFile}
                onFileChange={setPictureFile}
                currentImageUrl={resolvePublicStorageUrl(editing?.display_picture)}
                error={fieldErrors.display_picture}
              />
              <ImageDimensionsFields
                width={pictureWidth}
                height={pictureHeight}
                onWidthChange={(val) => {
                  setPictureWidth(val);
                  if (widthError) setWidthError("");
                }}
                onHeightChange={(val) => {
                  setPictureHeight(val);
                  if (heightError) setHeightError("");
                }}
                widthError={widthError || fieldErrors.width || fieldErrors.display_picture_width}
                heightError={heightError || fieldErrors.height || fieldErrors.display_picture_height}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {URL_FIELDS.map(([name, label]) => (
                <label key={name} className="block space-y-1.5">
                  <span className="text-sm font-medium">{label}</span>
                  <input
                    name={name}
                    type="url"
                    maxLength={255}
                    defaultValue={editing?.[name] ?? ""}
                    className={inputClassName}
                    placeholder="https://"
                  />
                  <DocsFieldError message={fieldErrors[name]} />
                </label>
              ))}
            </div>
            <FormActions
              onCancel={closeModal}
              pending={createAuthor.isPending || updateAuthor.isPending}
            />
          </form>
        </DocsModal>
      )}
    </div>
  );
}
