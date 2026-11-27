async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  // 1. Login Screen
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'screenshot-elevated-login.png' });

  // 2. Distributor Portal
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'screenshot-elevated-distributor.png' });

  // 3. Switch to Direction Usine
  const select = page.locator('select[aria-label="Basculer de profil utilisateur"]');
  if (await select.isVisible()) {
    await select.selectOption({ label: 'ADMIN_USINE — Mohamed DICKO' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'screenshot-elevated-admin.png' });
  }

  // 4. Switch to Agent Guérite
  if (await select.isVisible()) {
    await select.selectOption({ label: 'AGENT_GUERITE — Moussa SANGARÉ' });
    await page.waitForTimeout(1000);
    // Click load test pass
    const demoBtn = page.locator('button:has-text("Charger un bon de test")');
    if (await demoBtn.isVisible()) {
      await demoBtn.click();
      await page.waitForTimeout(600);
    }
    await page.screenshot({ path: 'screenshot-elevated-gate.png' });
  }

  return { success: true };
}
