import { visibleTo } from "@/shared/utils/visibility";

export const FOLDER_COLUMNS = "f.id, f.name, f.color, f.parent_id AS parentId, f.position";

export const FOLDER_VIEW_SELECT = `SELECT ${FOLDER_COLUMNS},
  (SELECT COUNT(*) FROM memories m
   WHERE m.organization_id = f.organization_id AND m.folder_id = f.id AND ${visibleTo("m")}) AS memoryCount
  FROM memory_folders f`;

export const FOLDER_LIST_SQL = `${FOLDER_VIEW_SELECT} WHERE f.organization_id = ? ORDER BY f.position, f.name COLLATE NOCASE`;

export const FOLDER_NESTING_MESSAGE = "A pasta mãe precisa ser uma pasta da raiz: só existe um nível de subpasta.";

export const FOLDER_WITH_CHILDREN_MESSAGE = "Uma pasta com subpastas não pode ficar dentro de outra.";

export const FOLDER_SELF_PARENT_MESSAGE = "Uma pasta não pode ficar dentro dela mesma.";

export const folderTakenMessage = (name: string) => `Já existe uma pasta "${name}" neste nível.`;

export const folderMissingMessage = (ref: string, names: string[]) =>
  names.length
    ? `Pasta "${ref}" não existe. Pastas disponíveis: ${names.join(", ")}.`
    : `Pasta "${ref}" não existe e este time ainda não tem pastas.`;

export const folderScope = (alias: string) =>
  `(${alias}.folder_id = ? OR ${alias}.folder_id IN (SELECT id FROM memory_folders
     WHERE organization_id = ${alias}.organization_id AND parent_id = ?))`;
