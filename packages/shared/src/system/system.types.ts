export interface VersionView {
  current: string;
  latest: string | null;
  notes: string | null;
  releaseUrl: string | null;
  updateAvailable: boolean;
  canUpdate: boolean;
  desktop: boolean;
}

export type LicenseSource = "env" | "db";

export interface LicenseView {
  licensed: boolean;
  email: string | null;
  issued: string | null;
  source: LicenseSource | null;
  upgradeEligible: boolean;
  canActivate: boolean;
}
