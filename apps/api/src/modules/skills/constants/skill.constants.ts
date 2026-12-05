import { visibilityColumn } from "@/shared/utils/visibility";

export const SKILL_LIST_COLUMNS = `s.slug, s.name, s.description, s.enabled, s.updated_at AS updatedAt,
  ${visibilityColumn("s")},
  (SELECT COUNT(*) FROM skill_files f WHERE f.organization_id = s.organization_id AND f.skill_slug = s.slug) AS fileCount`;

export const GITHUB_RATE_LIMIT_PER_ORG = 10;

export const GITHUB_RATE_WINDOW_MS = 60_000;
