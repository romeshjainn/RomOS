export type DocKind = 'aadhaar' | 'pan' | 'licence' | 'passport' | 'voter' | 'insurance' | 'certificate' | 'other';

export interface StoredFile {
  id: string;
  name: string;
  type: string;
  size: number;
  /** legacy inline data: URL; migrated to fileStore on open */
  data?: string;
  label?: string;
}

export interface DocItem {
  id: string;
  kind: DocKind;
  title: string;
  holder: string;
  number: string;
  issuer: string;
  /** "YYYY-MM-DD" */
  issueDate?: string;
  expiryDate?: string;
  notes: string;
  linkedEmail?: string;
  linkedMobile?: string;
  files: StoredFile[];
  remind: boolean;
  favorite?: boolean;
  /** "YYYY-MM-DD" the day this document was superseded by a renewed record */
  renewedOn?: string;
}
