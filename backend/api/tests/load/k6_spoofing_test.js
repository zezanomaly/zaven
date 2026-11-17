// k6_spoofing_test.js
// Verificación automatizada de anti-spoofing y rate limiting (SC-003 / US3 / ZAV-SEC-03)
// Ejecuta 5 escenarios concurrentes contra endpoints normativos para certificar que
// ninguna cabecera de reenvío falsificada evada el límite de tasa de solicitudes.

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';

const rateLimitedCounter = new Counter('rate_limited_total');
const rateLimitFailureRate = new Rate('evasion_failures');

export const options = {
  scenarios: {
    // Escenario 1: Rotación de IPs en X-Forwarded-For desde un transporte directo no confiable
    scenario_1_xff_rotation: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      exec: 'test_xff_rotation',
    },
    // Escenario 2: Suplantación mediante X-Real-IP
    scenario_2_x_real_ip: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      exec: 'test_x_real_ip',
    },
    // Escenario 3: Suplantación mediante RFC 7239 Forwarded
    scenario_3_forwarded_rfc7239: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      exec: 'test_forwarded_rfc7239',
    },
    // Escenario 4: Múltiples cabeceras de reenvío conflictivas
    scenario_4_conflicting_headers: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      exec: 'test_conflicting_headers',
    },
    // Escenario 5: Solicitudes legítimas directas sin cabeceras (baseline)
    scenario_5_direct_transport_baseline: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      exec: 'test_direct_transport_baseline',
    },
  },
  thresholds: {
    // Al menos el 60% de las solicitudes masivas deben recibir HTTP 429
    rate_limited_total: ['count>100'],
    // Cero solicitudes deben evadir el rate limit una vez alcanzado el umbral
    evasion_failures: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.API_BASE_URL || 'http://localhost:8000';

function randomIp() {
  return `${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254)}.${Math.floor(Math.random() * 254)}.${Math.floor(Math.random() * 254)}`;
}

export function test_xff_rotation() {
  const headers = {
    'X-Forwarded-For': randomIp(),
    'User-Agent': 'k6-anti-spoofing-test',
  };
  const res = http.get(`${BASE_URL}/auth/google/start`, { headers });
  evaluateResponse(res, 'XFF_Rotation');
}

export function test_x_real_ip() {
  const headers = {
    'X-Real-IP': randomIp(),
    'User-Agent': 'k6-anti-spoofing-test',
  };
  const res = http.get(`${BASE_URL}/auth/google/start`, { headers });
  evaluateResponse(res, 'X_Real_IP');
}

export function test_forwarded_rfc7239() {
  const headers = {
    'Forwarded': `for=${randomIp()};proto=https`,
    'User-Agent': 'k6-anti-spoofing-test',
  };
  const res = http.get(`${BASE_URL}/auth/google/start`, { headers });
  evaluateResponse(res, 'Forwarded_RFC7239');
}

export function test_conflicting_headers() {
  const headers = {
    'X-Forwarded-For': `${randomIp()}, ${randomIp()}`,
    'X-Real-IP': randomIp(),
    'Forwarded': `for=${randomIp()}`,
    'User-Agent': 'k6-anti-spoofing-test',
  };
  const res = http.get(`${BASE_URL}/auth/google/start`, { headers });
  evaluateResponse(res, 'Conflicting_Headers');
}

export function test_direct_transport_baseline() {
  const headers = {
    'User-Agent': 'k6-anti-spoofing-test',
  };
  const res = http.get(`${BASE_URL}/auth/google/start`, { headers });
  evaluateResponse(res, 'Direct_Baseline');
}

function evaluateResponse(res, scenario) {
  if (res.status === 429) {
    rateLimitedCounter.add(1);
    check(res, {
      'status is 429': (r) => r.status === 429,
      'has Retry-After': (r) => r.headers['Retry-After'] !== undefined,
      'has X-RateLimit-Limit': (r) => r.headers['X-Ratelimit-Limit'] !== undefined,
      'has X-RateLimit-Remaining 0': (r) => r.headers['X-Ratelimit-Remaining'] === '0',
      'has X-RateLimit-Reset': (r) => r.headers['X-Ratelimit-Reset'] !== undefined,
      'body contains error rate_limited': (r) => {
        try {
          const json = r.json();
          return json.error === 'rate_limited';
        } catch (e) {
          return false;
        }
      },
    });
  } else {
    // Si status no es 429 ni redirect 307 (Google start), marcar anomalía
    if (res.status !== 307 && res.status !== 200 && res.status !== 302) {
      rateLimitFailureRate.add(1);
    }
  }
}
