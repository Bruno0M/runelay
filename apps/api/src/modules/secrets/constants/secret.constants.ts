export const SECRET_TABLE = "user_secrets";

export const SECRET_SESSION_ONLY_MESSAGE =
  "Segredos só são criados, trocados e listados no painel, com login. Chaves de API não têm acesso.";

export const SECRET_GRANTED_KEY_ONLY_MESSAGE =
  "Esta rota lista os segredos liberados para a chave de API que chama. Com login, use o painel.";

export const secretTakenMessage = (name: string) => `Você já tem um segredo "${name}".`;

export const SECRET_UNKNOWN_KEYS_MESSAGE = "Alguma das chaves escolhidas não existe nesta organização.";

export const SECRET_FOREIGN_KEYS_MESSAGE = "Um segredo só pode ser liberado para as suas próprias chaves de API.";

export const SECRET_VIEW_SELECT = `SELECT s.id, s.name, s.owner_id AS ownerId, s.created_at AS createdAt, s.updated_at AS updatedAt,
    (SELECT json_group_array(g.api_key_id) FROM user_secret_grants g
     JOIN apikey k ON k.id = g.api_key_id AND k.referenceId = g.organization_id
     WHERE g.organization_id = s.organization_id AND g.secret_id = s.id) AS apiKeyIds
  FROM user_secrets s`;
