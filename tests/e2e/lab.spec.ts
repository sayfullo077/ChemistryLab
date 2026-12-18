import { expect, test, type Page } from '@playwright/test';

async function enterLab(page: Page) {
  await page.goto('/');
  await page.getByTestId('enter-lab').click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });
}

test('menyu ochiladi, laboratoriyada neytrallanish reaksiyasi ko‘rsatiladi', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'KimyoLab 3D' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Haqiqiy kimyo laboratoriyasi/ })).toBeVisible();
  await page.getByTestId('enter-lab').click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });

  await page.getByTestId('reagent-r-naoh').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  await page.getByTestId('reagent-r-hcl').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');

  await expect(page.getByTestId('reaction-card').first()).toContainText('Neytrallanish');
  await expect(page.getByTestId('equation').first()).toContainText('NaCl');
});

test('tomizish rejimi va laboratoriya ishi bosqichlari', async ({ page }) => {
  await enterLab(page);
  await page.getByTestId('mode-drop').click();
  await page.getByTestId('reagent-r-naoh').click();
  await expect(page.getByTestId('hint')).toContainText('tomchi');
  await page.getByLabel('Topshiriq', { exact: true }).selectOption('lw-precipitates');
  await expect(page.locator('.lw-steps li')).toHaveCount(5);
  await page.getByLabel('Topshiriq', { exact: true }).selectOption('lw-neutralization');
  await expect(page.locator('.lw-steps li')).toHaveCount(4);
  await expect(page.locator('.sidebar')).toHaveCount(0);
});

test('formula sinash: CuSO4 + NaOH laboratoriyada tayyorlanadi', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('formula-input').fill('CuSO4 + NaOH');
  await page.getByTestId('formula-check').click();
  await expect(page.getByTestId('q-result')).toContainText('Cu(OH)₂');
  await page.getByTestId('try-in-lab').click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hint')).toContainText('NaOH');
  await page.getByTestId('vessel-flask-1').dispatchEvent('click');
  await expect(page.getByTestId('reaction-card').first()).toContainText('Mis(II) gidroksid');
  await expect(page.locator('.done-msg')).toBeVisible();
});

test('formula sinash: bazada yo‘q aralashma uchun natija o‘ylab topilmaydi', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('formula-input').fill('NaCl + Na2SO4');
  await page.getByTestId('formula-check').click();
  await expect(page.getByTestId('q-result')).toContainText('reaksiya yo‘q');
  await expect(page.getByTestId('try-in-lab')).toHaveCount(0);
});

test('3 til: rus va ingliz tiliga o‘tish, tanlov saqlanadi', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'RU', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Настоящая химическая лаборатория/ })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('enter-lab')).toHaveText(/Войти в лабораторию/);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByTestId('enter-lab').click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reagent-r-cuso4').click();
  await expect(page.getByTestId('hint')).toContainText('Tap a vessel');
  await page.getByTestId('vessel-tube-2').dispatchEvent('click');
  await page.getByTestId('reagent-r-naoh').click();
  await page.getByTestId('vessel-tube-2').dispatchEvent('click');
  await expect(page.getByTestId('reaction-card').first()).toContainText('Copper(II) hydroxide');
});

test('ustoz doskasi: ochiladi, chiziladi, tozalanadi va yopiladi', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-board').click();
  const canvas = page.getByTestId('board-canvas');
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 200, box.y + 300);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(box.x + 200 + k * 20, box.y + 300 + Math.sin(k) * 30);
  await page.mouse.up();
  const inked = await canvas.evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let k = 3; k < d.length; k += 4) if (d[k]! > 0) n++;
    return n;
  });
  expect(inked).toBeGreaterThan(50);
  await page.getByTestId('tool-eraser').click();
  await page.getByTestId('board-clear').click();
  await page.getByTestId('board-close').click();
  await expect(page.getByTestId('board')).toHaveCount(0);
});

test('o‘lchov asboblari: indikator qog‘oz va termometr', async ({ page }) => {
  await enterLab(page);
  await page.getByTestId('reagent-r-naoh').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  await page.getByTestId('reagent-r-naoh').click(); // reaktiv tanlovini bekor qilish
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  await page.getByTestId('tool-paper').click();
  await expect(page.getByTestId('toast').last()).toContainText('binafsha');
  await page.getByTestId('tool-thermo').click();
  await expect(page.getByTestId('toast').last()).toContainText('°C');
});

test('nazariya, nazorat savollari va tajriba hisoboti', async ({ page }) => {
  await enterLab(page);
  await expect(page.getByTestId('theory')).toBeVisible();
  await page.getByTestId('quiz-open').click();
  const dlg = page.getByTestId('quiz-dialog');
  await expect(dlg).toBeVisible();
  for (let k = 0; k < 10; k++) {
    if (await page.getByTestId('quiz-score').isVisible()) break;
    await page.getByTestId('quiz-option-0').click();
    await expect(dlg.locator('.quiz-feedback')).toBeVisible();
    await page.getByTestId('quiz-next').click();
  }
  await expect(page.getByTestId('quiz-score')).toContainText('Natija');
  await dlg.getByRole('button', { name: 'Yopish' }).last().click();
  await expect(page.getByTestId('quiz-last')).toBeVisible();
  await page.getByTestId('report-open').click();
  await expect(page.getByTestId('report-dialog')).toBeVisible();
  await expect(page.getByTestId('report-quiz')).toContainText('Natija');
});

test('ustoz tekshiruvi: bandlar, tasdiqlash va JSON hisobot', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-review').click();
  await expect(page.getByTestId('review-panel')).toBeVisible();
  await page.getByTestId('rv-approve').click();
  await expect(page.getByRole('alert')).toContainText('barcha bandlarni');
  for (const c of ['eq', 'cond', 'obs', 'safety', 'source', 'tr']) await page.getByTestId(`rv-check-${c}`).check();
  await page.getByTestId('rv-approve').click();
  await expect(page.getByTestId('rv-progress')).toContainText('Tasdiqlangan: 1');
  await page.getByTestId('rv-export').click();
  await expect(page.getByRole('alert')).toContainText('ismini');
  await page.getByTestId('rv-name').fill('Test O‘qituvchi');
  const dl = page.waitForEvent('download');
  await page.getByTestId('rv-export').click();
  expect((await dl).suggestedFilename()).toMatch(/^kimyolab-review-\d{4}-\d{2}-\d{2}\.json$/);
  await page.reload();
  await page.getByTestId('open-review').click();
  await expect(page.getByTestId('rv-progress')).toContainText('Tasdiqlangan: 1');
});

test('davriy jadval: menyudan ochiladi, element tafsilotlari va rejimlar', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-periodic').click();
  await expect(page.getByTestId('periodic')).toBeVisible();
  await page.getByTestId('pt-el-Fe').click();
  const d = page.getByTestId('pt-detail');
  await expect(d).toContainText('Temir');
  await expect(d).toContainText('56');
  await page.getByTestId('pt-search').fill('Cu');
  await page.keyboard.press('Escape'); // 1-marta: tanlangan element yopiladi
  await expect(page.getByTestId('pt-detail')).toHaveCount(0);
  await page.keyboard.press('Escape'); // 2-marta: jadval yopiladi
  await expect(page.getByTestId('periodic')).toHaveCount(0);
});

test('laboratoriyada istalgan juftlik: PbI2 cho‘kmasi, reaksiya kartasi va mikro ko‘rinish', async ({ page }) => {
  await enterLab(page);
  await page.getByTestId('reagent-r-pbno32').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  await page.getByTestId('reagent-r-ki').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  const co = page.getByTestId('reaction-callout');
  await expect(co).toContainText('PbI');
  await expect(page.getByTestId('callout-eq')).toContainText('Pb²⁺');
  await page.getByTestId('micro-open').click();
  await expect(page.getByTestId('micro-view')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('micro-view')).toHaveCount(0);
});

test('ishonchli qoida yo‘q juftlik: natija o‘ylab topilmaydi, ehtiyotkor javob', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('formula-input').fill('CaCl2 + Na2SO4');
  await page.getByTestId('formula-check').click();
  await expect(page.getByTestId('q-result')).toContainText('ishonchli qoida yo‘q');
  await expect(page.getByTestId('try-in-lab')).toHaveCount(0);
  await page.getByTestId('enter-lab').click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reagent-r-cacl2').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  await page.getByTestId('reagent-r-na2so4').click();
  await page.getByTestId('vessel-tube-1').dispatchEvent('click');
  await expect(page.getByTestId('toast').last()).toContainText('taxmin qilmayman');
});
