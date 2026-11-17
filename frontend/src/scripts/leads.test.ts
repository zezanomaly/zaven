import { describe, it, expect } from 'vitest';
import { renderLeadRow } from './leads';
import type { LaunchListRow } from '../types/leads';

describe('leads scripts - row rendering and semantic badges', () => {
  it('renderLeadRow should render confirmed active lead with badge-success and anon button', () => {
    const lead: LaunchListRow = {
      public_id: 'usr_abc123456789012345',
      email: 'sofia.admin@zaven.co',
      full_name: 'Sofía Valenzuela',
      consent_given_at: '2026-10-25T14:30:00Z',
      consent_policy_version: 'v1.0',
    };

    const html = renderLeadRow(lead);
    expect(html).toContain('usr_abc12345678901');
    expect(html).toContain('sofia.admin@zaven.co');
    expect(html).toContain('Sofía Valenzuela');
    expect(html).toContain('badge-info');
    expect(html).toContain('v1.0');
    expect(html).toContain('badge-success');
    expect(html).toContain('Confirmado');
    expect(html).toContain('btn-anon-lead');
    expect(html).toContain('data-id="usr_abc123456789012345"');
  });

  it('renderLeadRow should render suprimido lead with badge-neutral and no anon button', () => {
    const anonymizedLead: LaunchListRow = {
      public_id: 'usr_xyz987654321098765',
      email: 's***@zaven.co',
      full_name: '[TITULAR SUPRIMIDO]',
      consent_given_at: '2026-10-20T10:00:00Z',
      consent_policy_version: 'v1.0',
    };

    const html = renderLeadRow(anonymizedLead);
    expect(html).toContain('[TITULAR SUPRIMIDO]');
    expect(html).toContain('badge-neutral');
    expect(html).toContain('Suprimido');
    expect(html).not.toContain('btn-anon-lead');
  });
});
