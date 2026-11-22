import { SessionManager } from '../lib/session';

function initReauth(): void {
  const modal = document.getElementById('modal-reauth') as HTMLDialogElement | null;
  const form = document.getElementById('form-reauth') as HTMLFormElement | null;
  const errorEl = document.getElementById('reauth-error');
  const btnCancel = document.getElementById('btn-reauth-cancel');

  // Escuchar evento de 401 emitido por api.ts o peticiones fetch
  window.addEventListener('zaven:auth:unauthorized', () => {
    if (modal && !modal.open) {
      if (form) form.reset();
      if (errorEl) errorEl.classList.add('hidden');
      modal.showModal();
    }
  });

  // Fallback para light-dismiss en navegadores sin soporte nativo de closedby (MWG: light-dismiss-a-dialog)
  if (modal && !('closedBy' in HTMLDialogElement.prototype)) {
    modal.addEventListener('click', (event: MouseEvent) => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      const isInside = (
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      );
      if (!isInside) {
        modal.close();
      }
    });
  }

  btnCancel?.addEventListener('click', () => {
    modal?.close();
    SessionManager.clearSession();
    const currentPath = window.location.pathname + window.location.search + window.location.hash;
    window.location.href = `/admin/login?expired=1&next=${encodeURIComponent(currentPath)}`;
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const tokenInput = document.getElementById('reauth-token') as HTMLInputElement | null;
    const emailInput = document.getElementById('reauth-email') as HTMLInputElement | null;

    const token = tokenInput?.value.trim();
    const email = emailInput?.value.trim() || 'operador@zaven.co';

    if (!token) {
      if (errorEl) {
        errorEl.textContent = 'Ingresa un token válido.';
        errorEl.classList.remove('hidden');
      }
      return;
    }

    SessionManager.setSession(token, email);
    modal?.close();

    // Notificar que la sesión se renovó para que peticiones pendientes puedan reintentarse
    window.dispatchEvent(new CustomEvent('zaven:auth:renewed'));
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReauth);
  } else {
    initReauth();
  }
}
