# Task 5: Cancelación de Promesas Obsoletas con AbortController en product-detail.ts (ACT-006)

## Files:
- Modify: `frontend/src/scripts/product-detail.ts`
- Test: `frontend/src/scripts/product-detail.test.ts`

## Requirements:
1. In `frontend/src/scripts/product-detail.ts`:
   - Add module-level `let activeAbortController: AbortController | null = null;`.
   - At the beginning of `loadProductData()`:
     ```typescript
     if (activeAbortController) {
       activeAbortController.abort();
     }
     activeAbortController = new AbortController();
     const { signal } = activeAbortController;
     ```
   - Check `if (signal.aborted) return;` after asynchronous operations (`await api.getProductByCode(...)`, `await Promise.allSettled(...)`).
   - In catch block of `api.getProductByCode`, if `signal.aborted` or `err?.name === 'AbortError'`, gracefully return without showing error dialog/state.
   - When resetting or unmounting (or in retry callback), handle appropriately.
2. Ensure existing tests in `product-detail.test.ts` pass and add test verifying that rapid/concurrent invocations of `loadProductData` abort previous promises cleanly.

## TDD Steps:
1. Add test case to `frontend/src/scripts/product-detail.test.ts`:
```typescript
it('aborta consultas anteriores si se invoca loadProductData concurrentemente', async () => {
  const container = document.querySelector('.product-detail-page');
  container?.setAttribute('data-product-code', 'TSHIRT-01');

  // Dos invocaciones casi simultáneas
  const p1 = loadProductData();
  const p2 = loadProductData();

  await Promise.allSettled([p1, p2]);
  expect(document.getElementById('header-product-code')?.textContent).toBe('TSHIRT-01');
});
```
2. Apply changes in `frontend/src/scripts/product-detail.ts`.
3. Verify tests:
`npx vitest run frontend/src/scripts/product-detail.test.ts`
`npm test --prefix frontend -- --run`
4. Do NOT execute git commit or git push. Leave changes in working tree.
