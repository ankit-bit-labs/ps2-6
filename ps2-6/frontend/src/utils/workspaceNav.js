// Helpers shared by the workspace route containers. These map the embedded
// legacy modules' internal page ids back to unified router paths.

export const flattenNav = (sections = []) => sections.flatMap((section) => section.items || []);

export const findNavByPage = (sections, pageId) =>
  flattenNav(sections).find((item) => item.page === pageId) || null;

export const findNavByPath = (sections, path) =>
  flattenNav(sections).find((item) => item.path === path) || null;
