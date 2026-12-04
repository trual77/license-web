export interface OrganizationRow {
  id: number;
  name: string;
  license: string;
  maxKeys: number;
  maxUsers: number;
  issuedKeys: number;
  /** Срок действия лицензии. null = бессрочно. */
  licenseExpiresAt: Date | null;
}