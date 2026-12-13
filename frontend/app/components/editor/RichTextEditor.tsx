"use client";

import {
  type ChangeEvent,
  type DragEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  type Editor,
  EditorContent,
  useEditor,
} from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { ImagePlus, Loader2, Upload, X } from "lucide-react";
import { EditorToolbar } from "./EditorToolbar";
import { CodeBlockExtension } from "./CodeBlockExtension";
import { CalloutExtension } from "./CalloutExtension";
import {
  hasSemanticHtmlMarkup,
  htmlToMarkdown,
  isLikelyMarkdown,
  markdownToHtml,
} from "@/lib/editor/markdown";
import { isSafeUrl } from "@/lib/editor/sanitize";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import { uploadDocMediaApi } from "@/app/admin/docs/api/docs.api";
import { getApiErrorMessage } from "@/app/api/error";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { validateImageDimensions } from "@/lib/form/image-dimensions";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export type EditorImageUploader = (
  file: File,
  dimensions?: { width?: number | null; height?: number | null },
) => Promise<{ url: string; path: string }>;

interface RichTextEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  onUploadImage?: EditorImageUploader;
  variant?: "default" | "editorial";
  headerSlot?: React.ReactNode;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Write documentation content...",
  onUploadImage,
  variant = "default",
  headerSlot,
}: RichTextEditorProps) {
  const linkInputId = useId();
  const imageInputId = useId();
  const imageAltInputId = useId();
  const lastEmittedValueRef = useRef<string | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const pendingImagePosRef = useRef<number | null>(null);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [imageOpen, setImageOpen] = useState(false);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const [imageAlt, setImageAlt] = useState("");
  const [imageWidth, setImageWidth] = useState("");
  const [imageHeight, setImageHeight] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    return () => {
      if (selectedPreviewUrl) {
        URL.revokeObjectURL(selectedPreviewUrl);
      }
    };
  }, [selectedPreviewUrl]);

  const validateImageFile = (file: File): string | null => {
    if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      return "Please choose a PNG, JPG, WebP, or GIF image.";
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return "Image must not be greater than 2MB.";
    }
    return null;
  };

  const insertImageAtSafePosition = (src: string, alt?: string) => {
    const currentEditor = editorRef.current;
    if (!currentEditor) return;

    const doc = currentEditor.state.doc;
    let insertPos = pendingImagePosRef.current;
    if (
      typeof insertPos !== "number" ||
      insertPos < 0 ||
      insertPos > doc.content.size
    ) {
      insertPos = currentEditor.state.selection.to;
    }

    const clampedPos = Math.min(Math.max(0, insertPos), doc.content.size);
    const $pos = doc.resolve(clampedPos);
    if ($pos.parent.type.name === "codeBlock") {
      insertPos = $pos.after();
    } else {
      insertPos = clampedPos;
    }

    currentEditor
      .chain()
      .focus()
      .insertContentAt(
        insertPos,
        [
          { type: "image", attrs: { src, alt } },
          { type: "paragraph" },
        ],
        { updateSelection: true }
      )
      .run();

    pendingImagePosRef.current = null;
  };

  const closeImageModal = () => {
    if (imageUploading) return;
    setImageOpen(false);
    setSelectedImageFile(null);
    setSelectedPreviewUrl(null);
    setImageAlt("");
    setImageWidth("");
    setImageHeight("");
    setImageError("");
    setDragOver(false);
    pendingImagePosRef.current = null;
  };

  const uploadAndInsertImage = async (
    file: File,
    explicitAlt?: string,
    dimensionsInput?: { width?: string; height?: string }
  ) => {
    const validationError = validateImageFile(file);
    if (validationError) {
      setImageError(validationError);
      setImageOpen(true);
      return;
    }

    const parsedDimensions = validateImageDimensions(
      dimensionsInput?.width ?? "",
      dimensionsInput?.height ?? ""
    );
    if (parsedDimensions.hasError) {
      setImageError(
        parsedDimensions.widthError ??
          parsedDimensions.heightError ??
          "Invalid image dimensions."
      );
      setImageOpen(true);
      return;
    }

    setImageUploading(true);
    setImageError("");
    try {
      const uploader = onUploadImage ?? uploadDocMediaApi;
      const uploaded = await uploader(file, {
        width: parsedDimensions.width,
        height: parsedDimensions.height,
      });
      const resolvedUrl =
        resolvePublicStorageUrl(uploaded.path) ??
        resolvePublicStorageUrl(uploaded.url);
      if (!resolvedUrl || !isSafeUrl(resolvedUrl)) {
        setImageError("Uploaded image returned an invalid URL.");
        setImageOpen(true);
        return;
      }

      const fallbackAlt = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const alt = (explicitAlt ?? imageAlt).trim() || fallbackAlt || undefined;
      insertImageAtSafePosition(resolvedUrl, alt);

      setSelectedImageFile(null);
      setSelectedPreviewUrl(null);
      setImageAlt("");
      setImageWidth("");
      setImageHeight("");
      setImageOpen(false);
    } catch (error) {
      setImageOpen(true);
      setImageError(getApiErrorMessage(error, "Unable to upload image."));
    } finally {
      setImageUploading(false);
    }
  };

  const uploadHandlerRef = useRef(uploadAndInsertImage);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ codeBlock: false, link: false, underline: false }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({ openOnClick: false, autolink: true, defaultProtocol: "https" }),
      Image.configure({ allowBase64: false }),
      Placeholder.configure({ placeholder }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      CodeBlockExtension,
      CalloutExtension,
    ],
    content: markdownToHtml(value),
    editorProps: {
      attributes: {
        class:
          variant === "editorial"
            ? "rich-text-editor min-h-[24rem] px-0 py-3 outline-none select-text"
            : "rich-text-editor min-h-[18rem] px-5 py-4 outline-none select-text",
      },
      handlePaste: (view, event) => {
        const clipboardData = event.clipboardData;
        if (!clipboardData) return false;

        if (view.state.selection.$from.parent.type.name === "codeBlock") {
          return false;
        }

        const imageFile = Array.from(clipboardData.files ?? []).find((file) =>
          file.type.startsWith("image/")
        );
        const plain = clipboardData.getData("text/plain") ?? "";
        const html = clipboardData.getData("text/html") ?? "";

        if (!plain.trim() && imageFile) {
          event.preventDefault();
          pendingImagePosRef.current = view.state.selection.to;
          void uploadHandlerRef.current(imageFile);
          return true;
        }

        if (!plain.trim() || hasSemanticHtmlMarkup(html) || !isLikelyMarkdown(plain)) {
          return false;
        }

        const parsedHtml = markdownToHtml(plain);
        if (!parsedHtml) {
          return false;
        }

        event.preventDefault();
        editorRef.current?.commands.insertContent(parsedHtml, {
          parseOptions: { preserveWhitespace: false },
        });
        return true;
      },
      handleDrop: (view, event) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFile = Array.from(files).find((file) =>
          file.type.startsWith("image/")
        );
        if (!imageFile) return false;
        event.preventDefault();
        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        pendingImagePosRef.current = coords?.pos ?? view.state.selection.to;
        void uploadHandlerRef.current(imageFile);
        return true;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const nextMarkdown = htmlToMarkdown(currentEditor.getHTML());
      lastEmittedValueRef.current = nextMarkdown;
      onChange(nextMarkdown);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
    uploadHandlerRef.current = uploadAndInsertImage;
  });

  useEffect(() => {
    if (!editor) return;
    if (lastEmittedValueRef.current === value) return;
    const currentMarkdown = htmlToMarkdown(editor.getHTML());
    if (currentMarkdown !== value) {
      editor.commands.setContent(markdownToHtml(value), { emitUpdate: false });
    }
    lastEmittedValueRef.current = value;
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="min-h-[22rem] animate-pulse rounded-lg border border-border bg-background-alt" />
    );
  }

  const applyLink = () => {
    if (linkValue.trim() && !isSafeUrl(linkValue)) return;
    if (linkValue.trim()) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: linkValue.trim() })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    setLinkOpen(false);
  };

  const openImageModal = () => {
    pendingImagePosRef.current = editor.state.selection.to;
    setSelectedImageFile(null);
    setSelectedPreviewUrl(null);
    setImageAlt("");
    setImageWidth("");
    setImageHeight("");
    setImageError("");
    setDragOver(false);
    setImageOpen(true);
  };

  const pickImageFile = (file: File) => {
    const validationError = validateImageFile(file);
    if (validationError) {
      setImageError(validationError);
      setSelectedImageFile(null);
      setSelectedPreviewUrl(null);
      return;
    }
    setImageError("");
    setSelectedImageFile(file);
    setSelectedPreviewUrl(URL.createObjectURL(file));
    if (!imageAlt.trim()) {
      const suggestedAlt = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      setImageAlt(suggestedAlt);
    }
  };

  const handleImageFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    pickImageFile(file);
  };

  const handleModalDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (imageUploading) return;
    const file = Array.from(event.dataTransfer.files ?? []).find((candidate) =>
      candidate.type.startsWith("image/")
    );
    if (!file) {
      setImageError("Please drop a valid PNG, JPG, WebP, or GIF image.");
      return;
    }
    pickImageFile(file);
  };

  return (
    <div
      className={
        variant === "editorial"
          ? "flex flex-col bg-background"
          : "flex flex-col rounded-xl border border-border bg-surface"
      }
    >
      <EditorToolbar
        editor={editor}
        variant={variant}
        onInsertLink={() => {
          setLinkValue(editor.getAttributes("link").href ?? "");
          setLinkOpen(true);
        }}
        onInsertImage={openImageModal}
      />
      {variant === "editorial" && headerSlot ? (
        <div className="mx-auto w-full max-w-[700px] px-4 pt-6 sm:px-6">
          {headerSlot}
        </div>
      ) : null}
      <BubbleMenu
        editor={editor}
        className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1 shadow-lg"
      >
        <button
          type="button"
          aria-label="Bold"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBold().run()}
          className="rounded p-1.5 hover:bg-background-alt"
        >
          <b>B</b>
        </button>
        <button
          type="button"
          aria-label="Italic"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className="rounded p-1.5 hover:bg-background-alt"
        >
          <i>I</i>
        </button>
        <button
          type="button"
          aria-label="Link"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setLinkValue(editor.getAttributes("link").href ?? "");
            setLinkOpen(true);
          }}
          className="rounded px-2 py-1 text-xs hover:bg-background-alt"
        >
          Link
        </button>
      </BubbleMenu>
      <div
        className={
          variant === "editorial"
            ? "mx-auto w-full max-w-[700px] px-4 pb-24 sm:px-6"
            : "min-h-[18rem] max-h-[26rem] overflow-y-auto rounded-b-xl"
        }
      >
        <EditorContent editor={editor} />
      </div>

      {typeof document !== "undefined" &&
        linkOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              event.stopPropagation();
              if (event.target === event.currentTarget) {
                setLinkOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Insert link"
              onMouseDown={(event) => event.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="text-base font-semibold text-foreground">
                  Insert link
                </h3>
                <button
                  type="button"
                  onClick={() => setLinkOpen(false)}
                  aria-label="Close link dialog"
                  className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-sm">
                <label htmlFor={linkInputId} className="block font-medium">
                  URL
                </label>
                <input
                  id={linkInputId}
                  autoFocus
                  value={linkValue}
                  onChange={(event) => setLinkValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      applyLink();
                    } else if (event.key === "Escape") {
                      event.preventDefault();
                      setLinkOpen(false);
                    }
                  }}
                  placeholder="https://example.com"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setLinkOpen(false)}
                    className="rounded-lg border border-border px-3 py-2 text-foreground-muted hover:bg-background-alt"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={applyLink}
                    className="rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary/90"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </section>
          </div>,
          document.body
        )}

      {typeof document !== "undefined" &&
        imageOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              event.stopPropagation();
              if (event.target === event.currentTarget) {
                closeImageModal();
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Upload image"
              onMouseDown={(event) => event.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-border bg-surface p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="text-base font-semibold text-foreground">
                  Upload image
                </h3>
                <button
                  type="button"
                  disabled={imageUploading}
                  onClick={closeImageModal}
                  aria-label="Close image dialog"
                  className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-sm">
                <input
                  ref={imageFileInputRef}
                  id={imageInputId}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageFileChange}
                  disabled={imageUploading}
                  className="sr-only"
                />

                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (!imageUploading) setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleModalDrop}
                  onClick={() => {
                    if (!imageUploading) imageFileInputRef.current?.click();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if ((event.key === "Enter" || event.key === " ") && !imageUploading) {
                      event.preventDefault();
                      imageFileInputRef.current?.click();
                    }
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${dragOver
                    ? "border-primary bg-primary/5"
                    : "border-border bg-background hover:border-primary/60 hover:bg-background-alt"
                    }`}
                >
                  {selectedPreviewUrl ? (
                    <div className="w-full space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedPreviewUrl}
                        alt={imageAlt || "Selected upload preview"}
                        className="mx-auto max-h-48 rounded-lg object-contain"
                      />
                      <p className="truncate text-xs font-medium text-foreground">
                        {selectedImageFile?.name}
                      </p>
                      <p className="text-xs text-foreground-muted">
                        Click or drop another image to replace
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <p className="font-medium text-foreground">
                        Click to choose an image or drag and drop
                      </p>
                      <p className="mt-1 text-xs text-foreground-muted">
                        PNG, JPG, WebP, or GIF up to 2MB · Converted to WebP
                      </p>
                    </>
                  )}
                </div>

                <label htmlFor={imageAltInputId} className="block space-y-1.5">
                  <span className="font-medium text-foreground">
                    Alt text <span className="text-xs text-foreground-muted">(optional)</span>
                  </span>
                  <input
                    id={imageAltInputId}
                    value={imageAlt}
                    onChange={(event) => setImageAlt(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        if (selectedImageFile && !imageUploading) {
                          void uploadAndInsertImage(selectedImageFile, imageAlt, {
                            width: imageWidth,
                            height: imageHeight,
                          });
                        }
                      } else if (event.key === "Escape") {
                        event.preventDefault();
                        closeImageModal();
                      }
                    }}
                    placeholder="Describe this image for accessibility..."
                    disabled={imageUploading}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 outline-none focus:border-primary disabled:opacity-60"
                  />
                </label>

                <ImageDimensionsFields
                  width={imageWidth}
                  height={imageHeight}
                  onWidthChange={(val) => {
                    setImageWidth(val);
                    if (imageError) setImageError("");
                  }}
                  onHeightChange={(val) => {
                    setImageHeight(val);
                    if (imageError) setImageError("");
                  }}
                  disabled={imageUploading}
                  onEnterKey={() => {
                    if (selectedImageFile && !imageUploading) {
                      void uploadAndInsertImage(selectedImageFile, imageAlt, {
                        width: imageWidth,
                        height: imageHeight,
                      });
                    }
                  }}
                />

                {imageError && (
                  <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                    {imageError}
                  </p>
                )}

                <div className="flex justify-end gap-2 border-t border-border pt-3">
                  <button
                    type="button"
                    disabled={imageUploading}
                    onClick={closeImageModal}
                    className="rounded-lg border border-border px-4 py-2 text-foreground-muted transition hover:bg-background-alt disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!selectedImageFile || imageUploading}
                    onClick={() => {
                      if (selectedImageFile) {
                        void uploadAndInsertImage(selectedImageFile, imageAlt, {
                          width: imageWidth,
                          height: imageHeight,
                        });
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {imageUploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        <span>Upload & Insert</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>
          </div>,
          document.body
        )}
    </div>
  );
}
