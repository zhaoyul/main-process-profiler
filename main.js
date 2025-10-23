const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let profiler = null; // lazy-loaded when needed

function ensureDir(p) {
  try {
    fs.mkdirSync(p, { recursive: true });
  } catch {}
}

function timestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

// A synchronous CPU burner for demonstration (to profile main thread)
function burnCPU(ms = 1500) {
  const start = Date.now();
  let x = 0;
  while (Date.now() - start < ms) {
    // some math to avoid being optimized away
    x = (x * 1664525 + 1013904223) >>> 0;
  }
  return x;
}

function tryLoadProfiler() {
  if (profiler) return profiler;
  try {
    // v8-profiler-next is optional; only load when needed
    profiler = require('v8-profiler-next');
    profiler.setGenerateType(1); // Chrome DevTools compatible
    return profiler;
  } catch (e) {
    console.warn('[profile] v8-profiler-next not available. Install it to enable programmatic profiling.');
    return null;
  }
}

async function exportProfileToFile(title, prof) {
  return new Promise((resolve, reject) => {
    try {
      const outDir = path.join(__dirname, 'profiles');
      ensureDir(outDir);
      const outFile = path.join(outDir, `${title}-${timestamp()}.cpuprofile`);
      prof.export((err, result) => {
        try {
          if (err) return reject(err);
          fs.writeFileSync(outFile, result);
          prof.delete();
          resolve(outFile);
        } catch (e) {
          reject(e);
        }
      });
    } catch (e) {
      reject(e);
    }
  });
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 900,
    height: 620,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await win.loadFile('renderer/index.html');
}

// IPC: Trigger a synchronous CPU burn on main thread (for profiling purposes)
ipcMain.handle('cpu:burn', async (_evt, ms = 1500) => {
  const t0 = Date.now();
  const r = burnCPU(ms);
  const t1 = Date.now();
  return { tookMs: t1 - t0, result: r };
});

// IPC: Programmatic CPU profiling for a given duration
ipcMain.handle('profile:cpu', async (_evt, ms = 1500, title = 'manual-profile') => {
  const p = tryLoadProfiler();
  if (!p) {
    return { ok: false, error: 'v8-profiler-next not installed' };
  }
  const startTitle = `${title}`;
  p.startProfiling(startTitle, true);
  burnCPU(ms);
  const prof = p.stopProfiling(startTitle);
  try {
    const file = await exportProfileToFile(title, prof);
    return { ok: true, file };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

// Auto profiling demo at startup when PROFILE_MAIN=1
async function maybeRunProfileDemo() {
  if (!process.env.PROFILE_MAIN) return;
  const p = tryLoadProfiler();
  if (!p) {
    console.warn('[profile] PROFILE_MAIN set, but v8-profiler-next is missing. Skip demo.');
    return;
  }
  const title = 'startup-demo';
  p.startProfiling(title, true);
  burnCPU(2000);
  const prof = p.stopProfiling(title);
  try {
    const file = await exportProfileToFile(title, prof);
    console.log(`[profile] Wrote ${file}`);
  } catch (e) {
    console.error('[profile] Failed to export profile:', e);
  }
}

app.whenReady().then(async () => {
  await createWindow();
  await maybeRunProfileDemo();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

