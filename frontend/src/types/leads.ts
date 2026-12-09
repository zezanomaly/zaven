export type LeadStatusFilter = 'active' | 'pending' | 'all';

export interface LaunchListRow {
  public_id: string;
  email: string;
  full_name: string | null;
  consent_given_at: string;
  consent_policy_version: string;
  status?: 'active' | 'pending';
}

export interface AnonymizeResponse {
  success: boolean;
  public_id: string;
  anonymized_at: string;
}
