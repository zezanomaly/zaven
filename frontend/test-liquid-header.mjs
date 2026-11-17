import { chromium } from 'playwright';

async function run() {
  console.log('🚀 Iniciando Playwright en modo visible (headless: false)...');
  
  const browser = await chromium.launch({
    headless: false,
    slowMo: 100, // movimiento visible para el usuario
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });

  const page = await context.newPage();

  const consoleLogs = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    const text = msg.text();
    consoleLogs.push({ type: msg.type(), text });
    console.log(`[BROWSER CONSOLE] [${msg.type()}] ${text}`);
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
    console.error(`[BROWSER ERROR] ${err.message}`);
  });

  console.log('🌐 Navegando a http://localhost:4321/...');
  await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });

  // 1. Diagnóstico del DOM Inicial (scrollY = 0)
  console.log('\n--- 1. Estado Inicial (scrollY = 0) ---');
  const headerExists = await page.$eval('#main-public-header', (el) => !!el).catch(() => false);
  const capsuleExists = await page.$eval('#liquid-capsule-container', (el) => !!el).catch(() => false);
  const canvasExists = await page.$eval('[data-liquid-canvas-slot="capsule"] canvas', (el) => !!el).catch(() => false);
  
  const capsuleInfo = await page.evaluate(() => {
    const el = document.getElementById('liquid-capsule-container');
    if (!el) return null;
    const computed = window.getComputedStyle(el);
    return {
      classList: Array.from(el.classList),
      opacity: computed.opacity,
      visibility: computed.visibility,
      display: computed.display,
      transform: computed.transform,
      rect: el.getBoundingClientRect(),
    };
  });

  console.log('¿Header principal existe?:', headerExists);
  console.log('¿Cápsula de líquido existe?:', capsuleExists);
  console.log('¿Canvas Three.js WebGL existe?:', canvasExists);
  console.log('Cápsula info inicial:', JSON.stringify(capsuleInfo, null, 2));

  // 2. Realizar scroll progresivo a 100px, 200px, 350px
  console.log('\n--- 2. Probando Scroll Progresivo ---');
  for (const targetScroll of [100, 200, 350]) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), targetScroll);
    await page.waitForTimeout(800);

    const scrollState = await page.evaluate(() => {
      const el = document.getElementById('liquid-capsule-container');
      if (!el) return null;
      const computed = window.getComputedStyle(el);
      return {
        scrollY: window.scrollY,
        classList: Array.from(el.classList),
        opacity: computed.opacity,
        visibility: computed.visibility,
      };
    });
    console.log(`Scroll a ${targetScroll}px -> Estado:`, JSON.stringify(scrollState));
  }

  // 3. Probar interacción de puntero y clic en la cápsula
  console.log('\n--- 3. Probando interacción con puntero sobre la cápsula ---');
  const capsuleBox = await page.evaluate(() => {
    const el = document.getElementById('liquid-capsule-container');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });

  if (capsuleBox) {
    const centerX = capsuleBox.x + capsuleBox.width / 2;
    const centerY = capsuleBox.y + capsuleBox.height / 2;

    console.log(`Moviendo cursor a través de la cápsula (${centerX}, ${centerY})...`);
    for (let offset = -150; offset <= 150; offset += 30) {
      await page.mouse.move(centerX + offset, centerY);
      await page.waitForTimeout(60);
    }

    console.log('Haciendo clic en la superficie libre de la cápsula...');
    await page.mouse.click(centerX, centerY);
    await page.waitForTimeout(500);
  }

  // Tomar captura de pantalla
  const screenshotPath = 'd:/PROYECTOS PYTHON/ZAVEN/playwright-header-test.png';
  await page.screenshot({ path: screenshotPath, fullPage: false });
  console.log(`📸 Captura guardada en: ${screenshotPath}`);

  // Mantener navegador abierto 4 segundos adicionales para visualización
  console.log('Esperando 4 segundos con el navegador visible...');
  await page.waitForTimeout(4000);

  await browser.close();
  console.log('🏁 Prueba finalizada con éxito.');
}

run().catch((err) => {
  console.error('Error durante la ejecución:', err);
  process.exit(1);
});

