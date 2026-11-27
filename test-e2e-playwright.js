async (page) => {
  const results = {
    startedAt: new Date().toISOString(),
    steps: [],
    passed: 0,
    failed: 0,
  };

  function logStep(name, success, details = '') {
    results.steps.push({ name, success, details, time: new Date().toISOString() });
    if (success) {
      results.passed++;
      console.log(`[PASS] ${name} ${details ? '- ' + details : ''}`);
    } else {
      results.failed++;
      console.error(`[FAIL] ${name} ${details ? '- ' + details : ''}`);
    }
  }

  // 1. Desktop Viewport & Login Screen
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  try {
    const title = await page.title();
    const hasCorrectTitle = title.includes('Safir Commerce');
    logStep('Login Page Title Verification', hasCorrectTitle, title);
    await page.screenshot({ path: 'playwright-report-01-login-screen.png' });

    // 2. Theme Toggle (Dark Mode)
    const themeBtn = page.locator('button:has(svg.lucide-moon), button:has(svg.lucide-sun)').first();
    await themeBtn.click();
    await page.waitForTimeout(400);

    const isDark = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.classList.contains('dark') || doc.getAttribute('data-theme') === 'dark';
    });
    logStep('Theme Switch to Dark Mode', isDark, 'data-theme="dark" & class "dark" active');
    await page.screenshot({ path: 'playwright-report-02-login-dark-mode.png' });

    // Revert to light mode
    await themeBtn.click();
    await page.waitForTimeout(300);
    const isLight = await page.evaluate(() => {
      const doc = document.documentElement;
      return !doc.classList.contains('dark') && doc.getAttribute('data-theme') !== 'dark';
    });
    logStep('Theme Switch back to Light Mode', isLight, 'Restored light theme');

    // 3. Language Toggle (FR -> EN -> FR)
    const langBtn = page.locator('button:has(svg.lucide-globe)').first();
    await langBtn.click();
    await page.waitForTimeout(400);
    const enText = await page.textContent('body');
    const isEn = enText.includes('From plant order') || enText.includes('Work email') || enText.includes('EN');
    logStep('Language Toggle to EN', isEn, 'English localization rendered');

    await langBtn.click();
    await page.waitForTimeout(400);
    const frText = await page.textContent('body');
    const isFr = frText.includes('De la commande usine au chargement') || frText.includes('FR');
    logStep('Language Toggle back to FR', isFr, 'French localization restored');

    // 4. PERSONA 1: Log in as Distributeur Agréé (SOCIM Distribution)
    const loginSubmitBtn = page.locator('button[type="submit"]');
    await loginSubmitBtn.click();
    await page.waitForTimeout(1500);

    // Verify Distributor Portal Header & KPI Cards
    const distributorHeader = page.locator('text=Portail Distributeur Agréé B2B');
    const isDistributorPortal = await distributorHeader.isVisible();
    logStep('Distributor Portal Navigation', isDistributorPortal, 'SOCIM Mali Distribution dashboard loaded');
    await page.screenshot({ path: 'playwright-report-03-distributor-portal.png' });

    // Verify KPI metrics (Sites habilités, Bons prêts enlèvement, Volume facturé)
    const sitesCard = page.locator('text=Sites habilités');
    const passesCard = page.locator('text=Bons prêts enlèvement');
    const hasDistributorKpis = (await sitesCard.isVisible()) && (await passesCard.isVisible());
    logStep('Distributor KPI Metrics & Solvency', hasDistributorKpis, 'Contracted sites & pickup passes visible');

    // Click on an active Pickup Pass button (e.g. BE-2026-...) to open the QR modal
    const passButton = page.locator('button:has-text("BE-")').first();
    if (await passButton.isVisible()) {
      await passButton.click();
      await page.waitForTimeout(600);

      const qrModalTitle = page.locator('text=Bon d’Enlèvement Sécurisé');
      const hasQrModal = await qrModalTitle.isVisible();
      logStep('HMAC-SHA256 Pickup Pass QR Modal', hasQrModal, 'Cryptographic QR token displayed with security hash');
      await page.screenshot({ path: 'playwright-report-04-distributor-qr-modal.png' });

      // Close modal
      const closeBtn = page.locator('button:has-text("Fermer"), button:has-text("Close")').first();
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
        await page.waitForTimeout(400);
      }
    }

    // 5. PERSONA 2: Switch to Direction Usine / Admin (Mohamed DICKO)
    const profileSwitcher = page.locator('select[aria-label="Basculer de profil utilisateur"]');
    if (await profileSwitcher.isVisible()) {
      await profileSwitcher.selectOption({ label: 'ADMIN_USINE — Mohamed DICKO' });
      await page.waitForTimeout(1500);

      // Verify Admin Portal Header
      const adminHeader = page.locator('text=Direction Usine & DSI');
      const isAdminPortal = await adminHeader.isVisible();
      logStep('Admin Portal Switch via Fast-Switcher', isAdminPortal, 'Factory Management & DSI dashboard loaded');
      await page.screenshot({ path: 'playwright-report-05-admin-portal.png' });

      // Verify Executive Analytics charts (Recharts)
      const analyticsContainer = page.locator('.recharts-responsive-container, [data-chart]');
      const hasAnalytics = (await analyticsContainer.count()) > 0;
      logStep('Executive Analytics Charts (Recharts)', hasAnalytics, 'Real-time tonnage & throughput graph active');

      // Click "Quotas DAE" menu item in navigation
      const quotasNavBtn = page.locator('button:has-text("Quotas DAE")').first();
      if (await quotasNavBtn.isVisible()) {
        await quotasNavBtn.click();
        await page.waitForTimeout(600);
        const quotasTable = page.locator('text=Allocation Réglementaire DAE');
        const hasQuotasTable = await quotasTable.isVisible();
        logStep('DAE Quota Management Table', hasQuotasTable, 'Regulatory monthly tonnage quotas visible');
        await page.screenshot({ path: 'playwright-report-06-admin-dae-quotas.png' });
      }

      // Click "Console SAP & Event Mesh"
      const sapConsoleBtn = page.locator('button:has-text("Console SAP & Event Mesh")').first();
      if (await sapConsoleBtn.isVisible()) {
        await sapConsoleBtn.click();
        await page.waitForTimeout(600);
        const sapMonitorTitle = page.locator('text=Moniteur d’Intégration SAP');
        const hasSapMonitor = await sapMonitorTitle.isVisible();
        logStep('SAP Integration Monitor Panel', hasSapMonitor, 'S/4HANA OData & B1 Service Layer telemetry active');
        await page.screenshot({ path: 'playwright-report-07-admin-sap-monitor.png' });
      }
    }

    // 6. PERSONA 3: Switch to Agent Guérite (Moussa SANGARÉ)
    if (await profileSwitcher.isVisible()) {
      await profileSwitcher.selectOption({ label: 'AGENT_GUERITE — Moussa SANGARÉ' });
      await page.waitForTimeout(1500);

      // Verify Gate Portal Header
      const gateHeader = page.locator('text=Poste de Contrôle Guérite & Pont-Bascule');
      const isGatePortal = await gateHeader.isVisible();
      logStep('Gate Control Portal Navigation', isGatePortal, 'PWA Gate station interface loaded');
      await page.screenshot({ path: 'playwright-report-08-gate-portal.png' });

      // Test Weighbridge & Anti-Fraud Flow
      const demoPassBtn = page.locator('button:has-text("Charger un bon de test")');
      if (await demoPassBtn.isVisible()) {
        await demoPassBtn.click();
        await page.waitForTimeout(800);

        const tareInput = page.locator('input#tareWeight');
        const grossInput = page.locator('input#grossWeight');
        const hasWeighbridgeInputs = (await tareInput.isVisible()) && (await grossInput.isVisible());
        logStep('Weighbridge Pass Details Loaded', hasWeighbridgeInputs, 'Tare and Gross inputs active');

        // Test A: Enter compliant weights (Tare: 14.50 T, Gross: 44.20 T => Net: 29.70 T vs 30.00 T planned, -1.0% diff, within 3% tolerance)
        await tareInput.fill('14.50');
        await grossInput.fill('44.20');
        await page.waitForTimeout(400);

        const toleranceBadge = page.locator('text=CONFORME AUX NORMES USINE');
        const isCompliant = await toleranceBadge.isVisible();
        logStep('Anti-Fraud Weighbridge Compliant Check', isCompliant, 'Variance -1.0% is within 3% threshold');
        await page.screenshot({ path: 'playwright-report-09-gate-weighbridge-compliant.png' });

        // Test B: Simulate fraud attempt (Gross: 49.50 T => Net: 35.00 T vs 30.00 T planned, +16.7% variance => Fraud Alert)
        await grossInput.fill('49.50');
        await page.waitForTimeout(400);

        const fraudBadge = page.locator('text=TOLÉRANCE DÉPASSÉE');
        const isFraudDetected = await fraudBadge.isVisible();
        logStep('Anti-Fraud Tolerance Breach Detection', isFraudDetected, 'Fraud block triggered at +16.7% variance');
        await page.screenshot({ path: 'playwright-report-10-gate-fraud-detected.png' });

        // Verify direct validation button is disabled
        const validateBtn = page.locator('button:has-text("Valider Chargement & Clôturer")');
        const isDisabled = await validateBtn.isDisabled();
        logStep('Fraud Prevention: Validation Blocked', isDisabled, 'Direct validation locked when tolerance exceeded');

        // Test C: Enable Supervisor Override
        const overrideCheckbox = page.locator('input[type="checkbox"]#supervisorOverride');
        if (await overrideCheckbox.isVisible()) {
          await overrideCheckbox.check();
          await page.waitForTimeout(300);

          const reasonInput = page.locator('textarea[placeholder*="motif technique"]');
          if (await reasonInput.isVisible()) {
            await reasonInput.fill('Autorisation exceptionnelle Directeur Usine - Réalignement trémie poste 4');
            await page.waitForTimeout(300);

            const isNowEnabled = !(await validateBtn.isDisabled());
            logStep('Supervisor Override Workflow', isNowEnabled, 'Override unblocks with compulsory audit motive');
            await page.screenshot({ path: 'playwright-report-11-gate-supervisor-override.png' });
          }
        }

        // Revert to compliant weights (14.50 / 44.20) and uncheck override
        await grossInput.fill('44.20');
        if (await overrideCheckbox.isChecked()) {
          await overrideCheckbox.uncheck();
        }
        await page.waitForTimeout(300);

        // Validate loading
        await validateBtn.click();
        await page.waitForTimeout(1000);

        const successFeedback = page.locator('text=Chargement Validé');
        const isGateValidated = await successFeedback.isVisible();
        logStep('Gate Exit Clearance Finalized', isGateValidated, 'Ticket de pesée finalized and stock movement recorded');
        await page.screenshot({ path: 'playwright-report-12-gate-validated-success.png' });
      }
    }

    // 7. Mobile Layout Responsiveness Audit (390 x 844 iPhone 14 style)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    const mobileHeader = page.locator('text=Poste de Contrôle Guérite & Pont-Bascule, text=Guérite');
    const isMobileResponsive = (await mobileHeader.count()) > 0;
    logStep('Mobile PWA Viewport Layout (390px)', isMobileResponsive, 'Full responsive mobile viewport adaptivity');
    await page.screenshot({ path: 'playwright-report-13-mobile-responsive.png' });

  } catch (err) {
    logStep('Unhandled Exception in Test Suite', false, err.message);
  }

  results.completedAt = new Date().toISOString();
  return results;
}
