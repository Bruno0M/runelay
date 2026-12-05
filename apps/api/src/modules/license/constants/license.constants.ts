import { LICENSE_UPGRADE_DEADLINE } from "@runelay/shared";

export const LICENSE_PREFIX = "RUNELAY-";

export const LICENSE_PRODUCT = "runelay";

export const LICENSE_VERSION = 1;

export const LICENSE_PUBLIC_KEY = "jYJb2/NBzbLuhZiPWaaeguLps2V2059rbajKMwO6Na8=";

export const LICENSE_SETTING_KEY = "license_key";

export const INSTALL_KIND_SETTING_KEY = "install_kind";

export const LEGACY_INSTALL_KIND = "legacy";

export const NEW_INSTALL_KIND = "new";

export const LICENSE_SIGNATURE_BYTES = 64;

export const LICENSE_TOOL_CALL_METHOD = "tools/call";

export const TEAMS_LICENSE_MESSAGE = "Times e contexto privado precisam de uma licença ativa do runelay.";

export const PRIVATE_OWNER_REQUIRED_MESSAGE =
  "Só um membro do time pode deixar algo privado. Use o painel ou uma chave criada por um membro.";

export const LICENSE_ACTIVATE_FORBIDDEN_MESSAGE = "Só o administrador da instância pode ativar a licença do runelay.";

export const LICENSE_REQUIRED_MESSAGE =
  "Este runelay está sem licença, então as tools estão bloqueadas. Ative a chave em {activateUrl} ou compre uma licença em {buyUrl}.";

export const UPGRADE_OFFER_UNTIL = Date.parse(`${LICENSE_UPGRADE_DEADLINE}T23:59:59-03:00`);
