import { SessionManager } from '../lib/session';
import { toggleTheme, initThemeSync } from '../lib/theme';

function initLogin(): void {
  // Inicializar sincronización multi-pestaña de tema
  initThemeSync();

  // Conmutador de tema en pantalla de login (esquina superior derecha)
  const btnTheme = document.getElementById('login-theme-toggle');
  if (btnTheme) {
    btnTheme.addEventListener('click', () => {
      toggleTheme();
    });
  }

  const urlParams = new URLSearchParams(window.location.search);
  const isExpired = urlParams.get('expired') === '1';
  const errorCode = urlParams.get('error');
  const rawNext = urlParams.get('next');
  const targetUrl = SessionManager.sanitizeNextUrl(rawNext);

  const alertContainer = document.getElementById('login-alert');

  // Si ya tiene sesión activa y no viene por expiración ni con error, redirigir directo
  if (SessionManager.isAuthenticated() && !isExpired && !errorCode) {
    window.location.replace(targetUrl);
    return;
  }

  // Notificación de mensajes y errores accesibles (#login-alert)
  if (alertContainer) {
    if (isExpired) {
      alertContainer.textContent = 'Tu sesión ha caducado por inactividad o revocación. Por favor, vuelve a ingresar.';
      alertContainer.classList.remove('hidden');
    } else if (errorCode) {
      const errorMessages: Record<string, string> = {
        forbidden_account: 'Tu cuenta de Google no está autorizada para acceder al panel de administración. Acceso denegado.',
        invalid_state: 'La sesión de autenticación ha caducado o el estado CSRF no es válido. Inténtalo de nuevo.',
        auth_cancelled: 'El inicio de sesión con Google fue cancelado o denegado por el usuario.',
        invalid_request: 'Solicitud de autenticación incompleta o parámetros faltantes.',
        token_exchange_failed: 'Error de comunicación al verificar credenciales con el proveedor de identidad.',
        invalid_id_token: 'El token de identidad devuelto por Google no pudo ser validado.',
      };
      alertContainer.textContent = errorMessages[errorCode] || `Error de autenticación: ${errorCode}. Intenta nuevamente.`;
      alertContainer.classList.remove('hidden');
    }
  }

  // Inicio de flujo Google OAuth 2.0 (PKCE en backend FastAPI)
  const btnGoogle = document.getElementById('btn-google-oauth');
  if (btnGoogle) {
    btnGoogle.addEventListener('click', (e) => {
      e.preventDefault();
      const hostname = window.location.hostname;
      const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
      const apiBase = isLocal ? 'http://localhost:8000' : '';
      window.location.href = `${apiBase}/auth/google/start?next=${encodeURIComponent(targetUrl)}`;
    });
  }

  // Opción Modo Demostración
  const btnDemo = document.getElementById('btn-demo-mode');
  if (btnDemo) {
    btnDemo.addEventListener('click', () => {
      SessionManager.setDemoSession('demo@zaven.co');
      window.location.href = targetUrl;
    });
  }

  // Opción Token Manual para Desarrollo Local
  const formManual = document.getElementById('form-manual-token') as HTMLFormElement | null;
  if (formManual) {
    formManual.addEventListener('submit', (e) => {
      e.preventDefault();
      const tokenInput = document.getElementById('manual-token') as HTMLInputElement | null;
      const emailInput = document.getElementById('manual-email') as HTMLInputElement | null;

      const token = tokenInput?.value.trim();
      const email = emailInput?.value.trim() || 'operador@zaven.co';

      if (!token) {
        if (alertContainer) {
          alertContainer.textContent = 'Por favor ingresa un token Bearer válido.';
          alertContainer.classList.remove('hidden');
        }
        return;
      }

      SessionManager.setSession(token, email);
      window.location.href = targetUrl;
    });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLogin);
  } else {
    initLogin();
  }
}
