export interface StoredConfig {
  url: string;
  apiKey: string;
  organizationName: string;
  insecure?: boolean;
}

export interface Connection {
  url: string;
  apiKey: string;
  fromEnv: boolean;
}
