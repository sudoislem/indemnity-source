export type Language = 'en' | 'fr' | 'ar';
export type UserRole = 'citizen' | 'employee' | 'super_admin';
export type ClaimStatus = 'queued' | 'resolved' | 'refused';
export type ThemeMode = 'light' | 'dark';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LocalizedName {
  en?: string;
  fr?: string;
  ar?: string;
  [key: string]: unknown;
}

export interface Commune {
  code: string;
  name: LocalizedName;
  [key: string]: unknown;
}

export interface Wilaya {
  code: string;
  name: LocalizedName;
  communes: Commune[];
  [key: string]: unknown;
}

export interface SelectOption {
  value: string;
  label: string;
}

export type FieldErrors = Record<string, string>;

export interface ApiErrorPayload {
  code?: string;
  message?: string;
  details?: Record<string, unknown> | null;
}

export interface UserProfile {
  uid: string;
  role: UserRole;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  username?: string;
  email?: string;
  phone?: string;
  photoURL?: string;
  emailVerified?: boolean;
  disabled?: boolean;
  [key: string]: unknown;
}

export interface Claim {
  id: string;
  claimCode: string;
  status: ClaimStatus;
  category: string;
  description: string;
  requestedAmount: number;
  approvedAmount?: number | null;
  refusalReason?: string | null;
  wilayaCode: string;
  communeCode: string;
  location?: Coordinates | null;
  createdAt: string;
  [key: string]: any;
}

export interface ClaimPhoto {
  id: string;
  url: string;
  [key: string]: unknown;
}
