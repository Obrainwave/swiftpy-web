import type { Metadata } from "next";
import DocsClient from "./DocsClient";
import {
  fetchPublicDocBySlugServer,
  fetchPublicDocGroupBySlugServer,
  fetchPublicDocGroupsServer,
  fetchPublicDocVersionsServer,
} from "../api/docs.server";
import {
  buildPageFromLiveGroupAndDoc,
  resolvePageFromGroupDto,
} from "../api/docs.data";
import type { StandaloneDocSlug } from "../types/docs.type";

export interface DocsRouteParams {
  groupSlug?: string;
  docSlug?: string;
}

export async function buildDocsRouteMetadata(
  paramsPromise?: Promise<DocsRouteParams>
): Promise<Metadata> {
  const params = paramsPromise ? await paramsPromise : {};
  const groupSlug = params.groupSlug
    ? decodeURIComponent(params.groupSlug)
    : undefined;
  const docSlug = params.docSlug
    ? decodeURIComponent(params.docSlug)
    : undefined;

  if (!groupSlug) {
    return {
      title: "Documentation - SwiftPY",
      description:
        "Explore SwiftPY documentation: getting started, core concepts, routing, ORM, migrations, queues, and more.",
      alternates: { canonical: "/docs" },
    };
  }

  if (docSlug) {
    const doc = await fetchPublicDocBySlugServer(docSlug, groupSlug);
    if (doc) {
      const group =
        (doc.group?.slug === groupSlug ? doc.group : null) ??
        (await fetchPublicDocGroupBySlugServer(groupSlug));
      const resolvedGroup = group ?? {
        id: doc.doc_group_id,
        name: groupSlug,
        slug: groupSlug,
        doc_version_id: doc.doc_version_id,
        parent_id: null,
        description: null,
        sort_order: 0,
        icon: "book-open",
        image: null,
        example_link: null,
      };
      const page = buildPageFromLiveGroupAndDoc(resolvedGroup, doc);
      const canonicalPath = `/docs/${encodeURIComponent(resolvedGroup.slug)}/${encodeURIComponent(page.slug || docSlug)}`;
      const title = `${page.title} - ${resolvedGroup.name} - SwiftPY Documentation`;
      const description = page.heroDescription.slice(0, 160);

      return {
        title,
        description,
        alternates: { canonical: canonicalPath },
        openGraph: {
          title,
          description,
          type: "article",
          url: canonicalPath,
        },
      };
    }
  }

  const group = await fetchPublicDocGroupBySlugServer(groupSlug);
  if (!group) {
    return {
      title: `${docSlug ?? groupSlug} - Documentation - SwiftPY`,
      description: "Explore SwiftPY framework documentation.",
      alternates: {
        canonical: docSlug
          ? `/docs/${encodeURIComponent(groupSlug)}/${encodeURIComponent(docSlug)}`
          : `/docs/${encodeURIComponent(groupSlug)}`,
      },
    };
  }

  const { page } = resolvePageFromGroupDto(group, docSlug);
  const canonicalPath = docSlug
    ? `/docs/${encodeURIComponent(group.slug)}/${encodeURIComponent(page.slug || docSlug)}`
    : `/docs/${encodeURIComponent(group.slug)}`;
  const title =
    docSlug && page.slug
      ? `${page.title} - ${group.name} - SwiftPY Documentation`
      : `${group.name} - SwiftPY Documentation`;
  const description = page.heroDescription.slice(0, 160);

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description,
      type: "article",
      url: canonicalPath,
    },
  };
}

export async function DocsServerView({
  paramsPromise,
  standalonePage,
}: {
  paramsPromise?: Promise<DocsRouteParams>;
  standalonePage?: StandaloneDocSlug;
}) {
  const params = paramsPromise ? await paramsPromise : {};
  const groupSlug = params.groupSlug
    ? decodeURIComponent(params.groupSlug)
    : undefined;
  const docSlug = params.docSlug
    ? decodeURIComponent(params.docSlug)
    : undefined;

  const [initialDoc, initialGroup, initialVersions, initialGroups] =
    await Promise.all([
      docSlug ? fetchPublicDocBySlugServer(docSlug, groupSlug) : Promise.resolve(null),
      groupSlug && !docSlug
        ? fetchPublicDocGroupBySlugServer(groupSlug)
        : Promise.resolve(null),
      fetchPublicDocVersionsServer(),
      fetchPublicDocGroupsServer(),
    ]);

  const resolvedInitialDocGroup =
    initialDoc?.group && (!groupSlug || initialDoc.group.slug === groupSlug)
      ? initialDoc.group
      : initialGroup;

  return (
    <DocsClient
      standalonePage={standalonePage}
      initialGroupSlug={groupSlug}
      initialDocSlug={docSlug}
      initialDoc={initialDoc}
      initialGroup={resolvedInitialDocGroup}
      initialVersions={initialVersions}
      initialGroups={initialGroups}
    />
  );
}
