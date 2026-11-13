import type { SimpleIcon } from 'simple-icons';
import type { CategoryId } from './categories';

export interface Login {
  id: string;
  name: string;
  username: string;
  password: string;
  url: string;
  twoFA: boolean;
  favorite?: boolean;
  createdAt?: number;
  icon?: SimpleIcon;
  category?: CategoryId;
  linkedEmails?: string[];
  phones?: string[];
  notes?: string;
  codes?: { id?: string; name: string; size: number; type?: string; url?: string }[];
}
