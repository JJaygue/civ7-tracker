import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const ICONS_DIR = path.join(ROOT, "assets", "icons");

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  return JSON.parse(raw);
}

function normalizeAssetPath(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function collectFilesRecursive(dir, baseDir = ROOT) {
  const result = new Set();
  if (!fs.existsSync(dir)) return result;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const nested of collectFilesRecursive(fullPath, baseDir)) {
        result.add(nested);
      }
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
      result.add(rel);
    }
  }
  return result;
}

function collectIconEntries(jsonData, sourceName) {
  const entries = [];
  if (!jsonData) return entries;

  if (Array.isArray(jsonData)) {
    jsonData.forEach((item, idx) => {
      const rawPath = item?.ICONO ?? item?.icono ?? item?.icon ?? "";
      const key = item?.CATEGORIA ?? item?.categoria ?? `item[${idx}]`;
      entries.push({ source: sourceName, key, rawPath });
    });
  } else if (typeof jsonData === "object") {
    for (const [key, val] of Object.entries(jsonData)) {
      const rawPath = typeof val === "string" ? val : val?.ICONO ?? val?.icono ?? val?.icon ?? "";
      entries.push({ source: sourceName, key, rawPath });
    }
  }
  return entries;
}

const existingExact = collectFilesRecursive(ICONS_DIR);
const existingLowerMap = new Map([...existingExact].map(p => [p.toLowerCase(), p]));

const categoriesJson = readJsonIfExists(path.join(DATA_DIR, "categories.json"));
const civIconsJson = readJsonIfExists(path.join(DATA_DIR, "civ-icons.json"));

if (!categoriesJson && !civIconsJson) {
  console.error("No se encontraron data/categories.json ni data/civ-icons.json");
  process.exit(1);
}

const entries = [
  ...collectIconEntries(categoriesJson, "categories.json"),
  ...collectIconEntries(civIconsJson, "civ-icons.json")
];

const missing = [];
const caseMismatch = [];
const emptyRefs = [];
const referencedExact = new Set();

for (const entry of entries) {
  const norm = normalizeAssetPath(entry.rawPath);
  if (!norm) {
    emptyRefs.push(entry);
    continue;
  }

  if (existingExact.has(norm)) {
    referencedExact.add(norm);
    continue;
  }

  const matchedCase = existingLowerMap.get(norm.toLowerCase());
  if (matchedCase) {
    caseMismatch.push({ ...entry, norm, matchedCase });
  } else {
    missing.push({ ...entry, norm });
  }
}

const unusedIcons = [...existingExact].filter(file => !referencedExact.has(file));

console.log(`Total de entradas revisadas: ${entries.length}`);
console.log(`Archivos en assets/icons: ${existingExact.size}`);

if (emptyRefs.length) {
  console.warn(`\n[AVISO] Entradas sin ruta de icono (${emptyRefs.length}):`);
  for (const e of emptyRefs) console.warn(`  - ${e.source} -> ${e.key}`);
}

if (caseMismatch.length) {
  console.error(`\n[ERROR MAYÚSCULAS/MINÚSCULAS] (${caseMismatch.length}):`);
  for (const m of caseMismatch) {
    console.error(`  - ${m.source} [${m.key}]: JSON tiene "${m.norm}" pero en disco existe "${m.matchedCase}"`);
  }
}

if (missing.length) {
  console.error(`\n[ERROR NO EXISTEN] (${missing.length}):`);
  for (const m of missing) {
    console.error(`  - ${m.source} [${m.key}]: no existe "${m.norm}"`);
  }
}

if (unusedIcons.length) {
  console.log(`\n[INFO] Iconos en disco no referenciados en JSON (${unusedIcons.length}):`);
  for (const u of unusedIcons) console.log(`  - ${u}`);
}

if (caseMismatch.length || missing.length) {
  process.exit(1);
}

console.log("\nOK: Todos los iconos referenciados existen con coincidencia exacta.");
