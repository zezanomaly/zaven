import { chromium } from 'playwright';

async function testInteractive() {
  console.log('🚀 Abriendo navegador visible en http://localhost:4321/ ...');
  const browser = await chromium.launch({
    headless: false,
    slowMo: 50,
  });

  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });

  page.on('console', (msg) => console.log(`[PÁGINA ${msg.type()}]:`, msg.text()));
  page.on('pageerror', (err) => console.error('[ERROR PÁGINA]:', err.message));

  await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
  console.log('✅ Página de inicio cargada en scrollY = 0');

  // Esperar 1.5s en la cabecera flotante inicial
  await page.waitForTimeout(1500);

  console.log('📜 Haciendo scroll hacia abajo para activar la cápsula de cristal líquido...');
  // Scroll suave hacia abajo hasta 350px donde la cápsula está 100% activa
  for (let y = 0; y <= 350; y += 25) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(40);
  }

  await page.waitForTimeout(1000);

  // Obtener posición de la cápsula
  const capsule = await page.evaluate(() => {
    const el = document.getElementById('liquid-capsule-container');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const computed = window.getComputedStyle(el);
    return {
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      opacity: computed.opacity,
      visibility: computed.visibility,
      classList: Array.from(el.classList),
    };
  });

  console.log('Estado de la Cápsula a 350px de scroll:', JSON.stringify(capsule, null, 2));

  if (capsule) {
    // Mover el ratón sobre la cápsula en áreas libres (evitando hacer click en enlaces)
    const startX = capsule.rect.x + 30; // zona izquierda
    const endX = capsule.rect.x + capsule.rect.width - 30;
    const centerY = capsule.rect.y + capsule.rect.height / 2;

    console.log('🌊 Simulando movimiento orgánico del cursor a través de la cápsula...');
    for (let x = startX; x <= endX; x += 15) {
      await page.mouse.move(x, centerY);
      await page.waitForTimeout(25);
    }

    for (let x = endX; x >= startX; x -= 15) {
      await page.mouse.move(x, centerY);
      await page.waitForTimeout(25);
    }

    // Clic en zona libre de la cápsula (lado izquierdo libre de links)
    const freeAreaX = capsule.rect.x + 130;
    const freeAreaY = capsule.rect.y + 20;
    console.log(`💥 Haciendo clic en zona libre (${freeAreaX}, ${freeAreaY}) para disparar salpicadura radial...`);
    await page.mouse.click(freeAreaX, freeAreaY);
    await page.waitForTimeout(600);

    // Mover más el cursor
    await page.mouse.move(freeAreaX + 100, freeAreaY);
    await page.waitForTimeout(400);
  }

  // Capturar screenshot específico de la cápsula
  const screenshotPath = 'd:/PROYECTOS PYTHON/ZAVEN/playwright-capsule-active.png';
  await page.screenshot({ path: screenshotPath });
  console.log(`📸 Captura de la cápsula activa guardada en: ${screenshotPath}`);

  console.log('⏳ Manteniendo el navegador abierto durante 8 segundos para que puedas verlo en pantalla...');
  await page.waitForTimeout(8000);

  await browser.close();
  console.log('✨ Prueba finalizada.');
}

testInteractive().catch(console.error);

