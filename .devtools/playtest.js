// Golden Acre — automated playtest + screenshot taker.
// Serves game/ on :8080, plays the game with real keys and clicks
// in headless Chromium, checks for console errors and failed
// requests, then takes the 4 deterministic screenshots from ?shot=
// states. Run: node .devtools/playtest.js   (from the repo root)

const { chromium } = require('/home/hatch/workspace/makefun/point-and-click-game/.devtools/node_modules/playwright-core');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'shots.json'), 'utf8'));
const BASE = 'http://127.0.0.1:8080';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', '8080'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));

  const errors = [];
  const failedRequests = [];
  const requests = [];
  let passes = 0;
  let checks = 0;
  try {
    await sleep(1200);
    const browser = await chromium.launch({
      executablePath: path.join(
        process.env.HOME,
        '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
      ),
      args: ['--no-sandbox'],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => failedRequests.push(`${r.url()} ${r.failure()?.errorText}`));
    page.on('request', (r) => requests.push(r.url()));

    const state = async () => page.evaluate(() => {
      const s = window.__farm.state;
      return {
        screen: s.screen,
        day: s.day,
        season: s.season,
        gold: s.gold,
        goldEarned: s.goldEarned,
        seeds: { ...s.seeds },
        harvest: { ...s.harvest },
        sold: { ...s.sold },
        tool: s.tool,
        farmer: { ...s.farmer },
        tilled: s.plots.filter((p) => p.tilled).length,
        planted: s.plots.filter((p) => p.crop).length,
        ripe: s.plots.filter((p) => p.crop && p.growth >= 1).length,
        watered: s.plots.filter((p) => p.watered).length,
        stats: { ...s.stats },
        order: { ...s.order },
        orderDone: s.orderDone,
      };
    });
    const check = (name, cond, extra = '') => {
      checks += 1;
      if (cond) passes += 1;
      console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
      if (!cond) errors.push(`check failed: ${name}`);
    };

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await sleep(600);
    let st = await state();
    check('title screen shows', st.screen === 'title', JSON.stringify(st.screen));

    // Enter starts the game.
    await page.keyboard.press('Enter');
    await sleep(400);
    st = await state();
    check('Enter starts the game', st.screen === 'play' && st.day === 1, JSON.stringify(st));

    // Farmer moves with arrow keys.
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await sleep(200);
    st = await state();
    check('arrow keys move the farmer', st.farmer.col === 3 && st.farmer.row === 2,
      JSON.stringify(st.farmer));

    // Hoe: press 1, then Space on the farmer's plot to till.
    await page.keyboard.press('1');
    await page.keyboard.press(' ');
    await sleep(200);
    st = await state();
    check('hoe tills the plot (keyboard)', st.tilled === 1 && st.stats.tilled === 1,
      JSON.stringify({ tilled: st.tilled }));

    // Seeds: press 2, Space plants wheat (3 seeds to start).
    const wheatBefore = st.seeds.wheat;
    await page.keyboard.press('2');
    await page.keyboard.press(' ');
    await sleep(200);
    st = await state();
    check('seeds plant wheat, seed count drops', st.planted === 1 && st.seeds.wheat === wheatBefore - 1,
      JSON.stringify({ planted: st.planted, wheat: st.seeds.wheat }));

    // Water: press 3, Space waters the crop.
    await page.keyboard.press('3');
    await page.keyboard.press(' ');
    await sleep(200);
    st = await state();
    check('water marks the plot watered', st.watered === 1 && st.stats.watered === 1,
      JSON.stringify({ watered: st.watered }));

    // Click a plot with the hoe: move farmer by clicking.
    await page.keyboard.press('1');
    // Plot (0,0) centre: FIELD.x=28, plotW=128, gap=12 -> x=28+64=92; y=84+59=143.
    await page.mouse.click(92, 143);
    await sleep(200);
    st = await state();
    check('clicking a plot tills it and moves the farmer',
      st.tilled === 2 && st.farmer.col === 0 && st.farmer.row === 0,
      JSON.stringify({ tilled: st.tilled, farmer: st.farmer }));

    // Plant a carrot on the new plot via the test hook (Q cycles seed).
    await page.keyboard.press('q'); // wheat -> carrot
    await page.keyboard.press('2');
    await page.mouse.click(92, 143);
    await sleep(200);
    st = await state();
    check('Q cycles seed, click plants carrot', st.planted === 2 && st.seeds.carrot === 1,
      JSON.stringify({ planted: st.planted, carrot: st.seeds.carrot }));

    // End the day with N: watered wheat grows a full step (2-day
    // crop -> ripe after 2 watered days), carrot grows half a step.
    const dayBefore = st.day;
    await page.keyboard.press('n');
    await sleep(300);
    st = await state();
    check('N ends the day, day counter advances', st.day === dayBefore + 1,
      `day ${dayBefore} -> ${st.day}`);

    // Water the wheat again and end another day: wheat should be ripe.
    await page.evaluate(() => {
      const s = window.__farm.state;
      s.tool = 'water';
      window.__farm.applyTool(3, 2);
    });
    await page.keyboard.press('n');
    await sleep(300);
    st = await state();
    check('watered wheat ripens after two watered days', st.ripe >= 1,
      JSON.stringify({ ripe: st.ripe }));

    // Harvest the ripe wheat with the sickle (key 4 + Space on it).
    const harvestBefore = st.harvest.wheat;
    await page.evaluate(() => {
      const s = window.__farm.state;
      s.tool = 'harvest';
      s.farmer.col = 3;
      s.farmer.row = 2;
    });
    await page.keyboard.press('4');
    await page.keyboard.press(' ');
    await sleep(200);
    st = await state();
    check('sickle harvests ripe wheat into inventory',
      st.harvest.wheat === harvestBefore + 1 && st.stats.harvested === 1,
      JSON.stringify({ wheat: st.harvest.wheat }));

    // Sell the wheat via the test hook: gold rises, harvest drops.
    const goldBefore = st.gold;
    await page.evaluate(() => window.__farm.sellCrop('wheat', 1));
    await sleep(200);
    st = await state();
    check('selling wheat pays gold and clears inventory',
      st.gold === goldBefore + 12 && st.harvest.wheat === harvestBefore,
      JSON.stringify({ gold: st.gold, wheat: st.harvest.wheat }));

    // Shop: buy a pumpkin seed (20g) via the test hook.
    const goldBeforeBuy = st.gold;
    await page.evaluate(() => window.__farm.buySeed('pumpkin'));
    await sleep(200);
    st = await state();
    check('shop sells a pumpkin seed for 20g',
      st.gold === goldBeforeBuy - 20 && st.seeds.pumpkin === 1,
      JSON.stringify({ gold: st.gold, pumpkin: st.seeds.pumpkin }));

    // Season order: selling the ordered crop counts toward it.
    check('season order is Spring carrot x3',
      st.order.crop === 'carrot' && st.order.amount === 3 && st.orderDone === false,
      JSON.stringify(st.order));

    // Click the End Day toolbar button (x 700-856, y 652-708).
    const dayBeforeBtn = st.day;
    await page.mouse.click(778, 680);
    await sleep(300);
    st = await state();
    check('End Day button advances the day', st.day === dayBeforeBtn + 1,
      `day ${dayBeforeBtn} -> ${st.day}`);

    // ---- screenshots from the deterministic ?shot= states ----
    for (const shot of SHOTS) {
      await page.goto(`${BASE}/${shot.query}`, { waitUntil: 'networkidle' });
      await sleep(700);
      const out = path.join(ROOT, 'screenshots', shot.name);
      await page.screenshot({ path: out, type: 'jpeg', quality: 80 });
      const bytes = fs.statSync(out).size;
      console.log(`SHOT  ${shot.name} — ${bytes} bytes (max 262144)`);
      if (bytes > 262144) errors.push(`screenshot too big: ${shot.name}`);
    }

    const external = requests.filter((u) => !u.startsWith(BASE));
    console.log(`\nchecks passed: ${passes}/${checks}`);
    console.log(`requests made: ${requests.length} (external: ${external.length})`);
    for (const u of requests) console.log(`  ${u}`);
    console.log(`console errors: ${errors.length}`);
    for (const e of errors) console.log(`  ${e}`);
    console.log(`failed requests: ${failedRequests.length}`);
    for (const f of failedRequests) console.log(`  ${f}`);
    console.log(`server log: ${serverLog.trim()}`);

    await browser.close();
  } finally {
    server.kill();
  }
  console.log(errors.length === 0 && failedRequests.length === 0 ? '\nPLAYTEST OK' : '\nPLAYTEST HAD FAILURES');
  process.exit(errors.length === 0 && failedRequests.length === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
