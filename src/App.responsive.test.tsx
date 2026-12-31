import test from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const VITE_BIN = fileURLToPath(
  new URL("../node_modules/vite/bin/vite.js", import.meta.url)
);

async function getOpenPort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  server.close();
  await once(server, "close");

  if (!address || typeof address === "string") {
    throw new Error("Could not allocate a local test port");
  }

  return address.port;
}

async function startVite(port: number) {
  const appUrl = `http://127.0.0.1:${port}/depth-of-field/`;
  const server = spawn(
    process.execPath,
    [VITE_BIN, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let output = "";
  server.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(appUrl);
      if (response.ok) {
        return { server, appUrl };
      }
    } catch {
      // Keep polling until the dev server accepts connections.
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  await stopVite(server);
  throw new Error(`Vite server did not start:\n${output}`);
}

async function stopVite(server: ChildProcess) {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, "exit");
  server.kill();
  await exited;
}

const launchChromium = () => chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
});

async function withViteBrowser<T extends { close(): Promise<void> }>(
  launchBrowser: (appUrl: string) => Promise<T>,
  run: (browser: T, appUrl: string) => Promise<void>,
) {
  const port = await getOpenPort();
  const { server, appUrl } = await startVite(port);
  let browser: T | undefined;
  try {
    browser = await launchBrowser(appUrl);
    await run(browser, appUrl);
  } finally {
    try {
      await browser?.close();
    } finally {
      await stopVite(server);
    }
  }
}

test("Vite shuts down when browser launch fails", async () => {
  let appUrl: string | undefined;
  await assert.rejects(
    withViteBrowser(async (url) => {
      appUrl = url;
      assert.equal((await fetch(url)).ok, true);
      throw new Error("simulated browser launch failure");
    }, async () => assert.fail("browser callback must not run after launch failure")),
    /simulated browser launch failure/,
  );
  assert.ok(appUrl);
  await assert.rejects(fetch(appUrl), TypeError);
});

test("Vite shuts down even when browser cleanup fails", async () => {
  let appUrl: string | undefined;
  await assert.rejects(
    withViteBrowser(async (url) => {
      appUrl = url;
      assert.equal((await fetch(url)).ok, true);
      return { close: async () => { throw new Error("simulated browser cleanup failure"); } };
    }, async () => undefined),
    /simulated browser cleanup failure/,
  );
  assert.ok(appUrl);
  await assert.rejects(fetch(appUrl), TypeError);
});

test("sensor select has enough visible width on narrow mobile screens", async () => {
  await withViteBrowser(launchChromium, async (browser, appUrl) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

    await page.goto(appUrl, { waitUntil: "networkidle" });

    const sensorSelect = page.getByRole("combobox", { name: "Sensör" });
    const width = await sensorSelect.evaluate((select) => ({
      client: select.clientWidth,
      scroll: select.scrollWidth,
    }));

    assert.ok(
      width.client >= width.scroll,
      `expected sensor select visible width ${width.client}px to fit ${width.scroll}px of content`
    );
  });
});

test("browser readouts show unbounded physical numbers and a restorable custom sensor", async () => {
  await withViteBrowser(launchChromium, async (browser, appUrl) => {
    const page = await browser.newPage();
    await page.goto(appUrl + "?d=196.8503937007874&f=50&n=8", { waitUntil: "networkidle" });
    assert.match(await page.getByTestId("dof-near").innerText(), /3\.43 m/);
    assert.match(await page.getByTestId("dof-far").innerText(), /9\.25 m/);
    assert.match(await page.getByTestId("dof-total").innerText(), /5\.82 m/);
    await page.goto(appUrl + "?d=400&f=200&n=2.8&s=35mm+%28full+frame%29", { waitUntil: "networkidle" });
    assert.match(await page.getByTestId("dof-near").innerText(), /9\.96 m/);
    assert.match(await page.getByTestId("dof-far").innerText(), /10\.37 m/);
    assert.doesNotMatch(await page.getByTestId("dof-total").innerText(), /∞/);

    await page.goto(appUrl + "?d=100&f=50&n=8&s=Custom&w=23.5&h=15.6", { waitUntil: "networkidle" });
    const sensor = page.getByRole("combobox", { name: "Sensör" });
    assert.equal(await sensor.inputValue(), "Custom");
    const dimensions = page.getByRole("spinbutton");
    assert.equal(await dimensions.nth(0).inputValue(), "23.5");
    assert.equal(await dimensions.nth(1).inputValue(), "15.6");
    await dimensions.nth(0).fill("0");
    await dimensions.nth(0).press("Tab");
    assert.equal(await dimensions.nth(0).inputValue(), "23.5");
    await dimensions.nth(0).fill("30");
    await dimensions.nth(0).press("Tab");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await dimensions.nth(0).inputValue(), "30");
    assert.equal(await dimensions.nth(1).inputValue(), "15.6");
    assert.doesNotMatch(await page.getByTestId("dof-near").innerText(), /NaN/);
    // Exercise actual camera/exposure state, not just the pure shutter formula.
    await page.goto(appUrl + "?d=100&f=50&n=1.8", { waitUntil: "networkidle" });
    await page.getByRole("combobox", { name: "Kamera", exact: true }).selectOption("sony-a7iv");
    await page.locator('select').filter({ has: page.locator('option').filter({ hasText: "S-Log3" }) }).selectOption({ label: "S-Log3" });
    await page.getByText("A (diyafram önceliği)", { exact: true }).click();
    assert.equal(await page.getByRole("radio", { name: /A \(/ }).isChecked(), true);
    const monitor = await page.locator("[data-monitor-svg]").textContent() ?? "";
    assert.match(monitor, /ISO 800/);
    assert.doesNotMatch(monitor, /\+3\.0 EV/);
  });
});
