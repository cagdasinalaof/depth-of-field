import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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

  server.kill();
  throw new Error(`Vite server did not start:\n${output}`);
}

test("sensor select has enough visible width on narrow mobile screens", async () => {
  const port = await getOpenPort();
  const { server, appUrl } = await startVite(port);

  try {
    const browser = await chromium.launch({
      headless: true,
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

    await page.goto(appUrl, { waitUntil: "networkidle" });

    const sensorSelect = page.getByRole("combobox", { name: "Sensör" });
    const width = await sensorSelect.evaluate((select) => ({
      client: select.clientWidth,
      scroll: select.scrollWidth,
    }));

    await browser.close();

    assert.ok(
      width.client >= width.scroll,
      `expected sensor select visible width ${width.client}px to fit ${width.scroll}px of content`
    );
  } finally {
    server.kill();
    await once(server, "exit").catch(() => undefined);
  }
});

test("browser readouts show unbounded physical numbers and a restorable custom sensor", async () => {
  const port = await getOpenPort();
  const { server, appUrl } = await startVite(port);
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  });
  try {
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

  } finally {
    await browser.close();
    server.kill();
    await once(server, "exit").catch(() => undefined);
  }
});
