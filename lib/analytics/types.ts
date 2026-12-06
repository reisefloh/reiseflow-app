export const CLIENT_SIGNATURE_HEADER = "X-Client-Signature";
export const CLIENT_SIGNATURE_PATTERN = /^sig_[a-f0-9]{16,64}$/;

export interface AnalyticsRecord {
  clientSignature: string;
  timestamp: string;
  appVersion: string;
}

export interface AnalyticsSummary {
  days: number;
  uniqueInstallations: number;
  uniqueInstallationsToday: number;
  uniqueInstallationsWeek: number;
  uniqueInstallationsMonth: number;
  totalActivity: { today: number; week: number; month: number };
  appVersions: Record<string, number>;
  trend: { new: number; returning: number };
}
