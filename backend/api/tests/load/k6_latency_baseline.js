// k6_latency_baseline.js
// Verificación de latencia y overhead de seguridad (SC-005 / ZAV-SEC-01..05)
// Valida que el p95 de latencia de endpoints protegidos se mantenga <= 25ms (overhead <= 5%).

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const mediaLatency = new Trend('media_endpoint_latency', true);
const authLatency = new Trend('auth_endpoint_latency', true);

export const options = {
  stages: [
    { duration: '5s', target: 20 },  // Rampa de subida
    { duration: '15s', target: 50 }, // Carga sostenida
    { duration: '5s', target: 0 },   // Rampa de bajada
  ],
  thresholds: {
    // SC-005: p95 <= 25ms para peticiones de API local
    http_req_duration: ['p(95)<25', 'p(99)<50'],
    media_endpoint_latency: ['p(95)<25'],
    auth_endpoint_latency: ['p(95)<25'],
    // 99% de peticiones exitosas o esperadas
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.API_BASE_URL || 'http://localhost:8000';

export default function () {
  // 1. Verificación de latencia en entrega confinada de multimedia
  const resMedia = http.get(`${BASE_URL}/media/fallback_prototype.jpeg`);
  mediaLatency.add(resMedia.timings.duration);
  check(resMedia, {
    'media responded with 200 or 404': (r) => r.status === 200 || r.status === 404,
  });

  // 2. Verificación de latencia en endpoints de autenticación protegidos
  const resAuth = http.get(`${BASE_URL}/auth/google/start`);
  authLatency.add(resAuth.timings.duration);
  check(resAuth, {
    'auth start responded with 307 or 302': (r) => r.status === 307 || r.status === 302,
  });

  sleep(0.05);
}
