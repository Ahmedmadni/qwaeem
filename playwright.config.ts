import { defineConfig } from "@playwright/test";
import { createReadStream, createWriteStream } from "node:fs";
import { access, chmod, mkdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { createBrotliDecompress } from "node:zlib";

const execFileAsync = promisify(execFile);
const chromiumCache = join(process.cwd(), "node_modules", ".cache", "qwaeem-chromium");
const chromiumPackageRoot = join(
  dirname(fileURLToPath(import.meta.resolve("@sparticuz/chromium"))),
  "..",
);

async function existsWithContent(path: string) {
  try {
    return (await stat(path)).size > 0;
  } catch {
    return false;
  }
}

async function prepareChromium() {
  await mkdir(chromiumCache, { recursive: true });
  const executable = join(chromiumCache, "chromium");
  if (!(await existsWithContent(executable))) {
    await pipeline(
      createReadStream(join(chromiumPackageRoot, "bin", "chromium.br")),
      createBrotliDecompress(),
      createWriteStream(executable, { mode: 0o700 }),
    );
    await chmod(executable, 0o700);
  }

  const fontsDirectory = join(chromiumCache, "fonts");
  try {
    await access(fontsDirectory);
  } catch {
    const fontsArchive = join(chromiumCache, "fonts.tar");
    await pipeline(
      createReadStream(join(chromiumPackageRoot, "bin", "fonts.tar.br")),
      createBrotliDecompress(),
      createWriteStream(fontsArchive),
    );
    await execFileAsync("tar", [
      "--extract",
      "--file",
      fontsArchive,
      "--directory",
      chromiumCache,
      "--no-same-owner",
    ]);
  }
  process.env.FONTCONFIG_PATH = fontsDirectory;
  return executable;
}

const executablePath = await prepareChromium();

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"]],
  expect: {
    timeout: 8_000,
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
    },
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    locale: "ar-SA",
    timezoneId: "Asia/Riyadh",
    colorScheme: "light",
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    launchOptions: {
      executablePath,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--use-gl=disabled",
        "--font-render-hinting=none",
      ],
    },
  },
  snapshotPathTemplate: "{testDir}/{testFileDir}/{testFileName}-snapshots/{arg}{ext}",
  webServer: {
    command: process.env.QWAEEM_PWA_PROD === "1"
      ? "npm run preview -- --host 127.0.0.1 --port 4173"
      : "npm run dev -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
