import { describe, it, expect } from 'vitest';
import { renderDiffContent } from './audit';
import type { ChangeLogEntry } from '../types/api';

describe('Inspección de Diferencias (Diff) en Auditoría (US3 / FR-013, FR-014)', () => {
  it('renderiza tabla comparativa lado a lado para operaciones UPDATE', () => {
    const entry: ChangeLogEntry = {
      id: 101,
      table_name: 'products',
      record_id: '15',
      action: 'UPDATE',
      changed_columns: ['price_cop'],
      old_values: { price_cop: 120000, title: 'Camiseta Básica' },
      new_values: { price_cop: 135000, title: 'Camiseta Básica' },
      actor: 'operador@zaven.co',
      created_at: '2026-10-29T10:00:00Z',
    };

    const html = renderDiffContent(entry);
    expect(html).toContain('diff-table');
    expect(html).toContain('price_cop');
    expect(html).toContain('120000');
    expect(html).toContain('135000');
    expect(html).toContain('diff-removed');
    expect(html).toContain('diff-added');
  });

  it('renderiza resumen de creación e indicador verde para operaciones INSERT', () => {
    const entry: ChangeLogEntry = {
      id: 102,
      table_name: 'products',
      record_id: '16',
      action: 'INSERT',
      old_values: null,
      new_values: { code: 'DRP01-TEE03', title: 'Nueva Camiseta', price_cop: 140000 },
      actor: 'operador@zaven.co',
      created_at: '2026-10-29T11:00:00Z',
    };

    const html = renderDiffContent(entry);
    expect(html).toContain('diff-insert');
    expect(html).toContain('DRP01-TEE03');
    expect(html).toContain('Nueva Camiseta');
  });

  it('renderiza resumen de eliminación e indicador rojo para operaciones DELETE', () => {
    const entry: ChangeLogEntry = {
      id: 103,
      table_name: 'collections',
      record_id: '9',
      action: 'DELETE',
      old_values: { slug: 'obsolete', title: 'Colección Antigua' },
      new_values: null,
      actor: 'admin@zaven.co',
      created_at: '2026-10-29T12:00:00Z',
    };

    const html = renderDiffContent(entry);
    expect(html).toContain('diff-delete');
    expect(html).toContain('obsolete');
    expect(html).toContain('Colección Antigua');
  });

  it('aplica enmascaramiento de datos personales (Habeas Data) en valores previos y nuevos', () => {
    const entry: ChangeLogEntry = {
      id: 104,
      table_name: 'leads',
      record_id: '20',
      action: 'UPDATE',
      changed_columns: ['email', 'full_name'],
      old_values: { email: 'camila.restrepo@example.com', full_name: 'Camila Restrepo' },
      new_values: { email: 'camila.nueva@example.com', full_name: 'Camila Restrepo Gomez' },
      actor: 'sistema',
      created_at: '2026-10-29T13:00:00Z',
    };

    const html = renderDiffContent(entry);
    // Debe contener el valor enmascarado
    expect(html).toContain('c***@example.com');
    expect(html).toContain('Camila R.***');
    // NO debe contener el correo electrónico o nombre sin enmascarar
    expect(html).not.toContain('camila.restrepo@example.com');
    expect(html).not.toContain('camila.nueva@example.com');
    expect(html).not.toContain('Camila Restrepo Gomez');
  });
});
