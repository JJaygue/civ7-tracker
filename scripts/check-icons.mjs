import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const ICONS_DIR = path.join(ROOT, "assets", "icons");
const ASSETS_DIR = path.join(ROOT, "assets");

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
const existingAssetsExact = collectFilesRecursive(ASSETS_DIR);
const existingAssetsLowerMap = new Map([...existingAssetsExact].map(p => [p.toLowerCase(), p]));

const categoriesJson = readJsonIfExists(path.join(DATA_DIR, "categories.json"));
const civIconsJson = readJsonIfExists(path.join(DATA_DIR, "civ-icons.json"));
const challengesJson = readJsonIfExists(path.join(DATA_DIR, "challenges.json"));

if (!categoriesJson && !civIconsJson) {
  console.error("No se encontraron data/categories.json ni data/civ-icons.json");
  process.exit(1);
}
if (!Array.isArray(challengesJson)) {
  console.error("No se encontró data/challenges.json válido como arreglo");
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
const challengeInvalidPaths = [];
const challengeMissingPaths = [];
const challengeCaseMismatch = [];
const validatedChallengeIcons = new Set();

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

for (const [index, challenge] of challengesJson.entries()) {
  const rawPath = challenge?.ICONO;
  if (rawPath === undefined || rawPath === null || rawPath === "") continue;
  if (typeof rawPath === "string" && rawPath.trim() === "") continue;

  const id = challenge?.ID || `registro[${index}]`;
  const relativePath = typeof rawPath === "string" && rawPath.startsWith("./assets/")
    ? rawPath.slice(2)
    : "";
  const segments = relativePath.split("/");
  const isCleanPath = typeof rawPath === "string" &&
    rawPath === rawPath.trim() &&
    rawPath.startsWith("./assets/") &&
    !rawPath.includes("\\") &&
    !/[?#\u0000-\u001f]/.test(rawPath) &&
    segments.length > 1 &&
    segments.every(segment => segment && segment !== "." && segment !== "..") &&
    path.posix.normalize(relativePath) === relativePath;

  if (!isCleanPath) {
    challengeInvalidPaths.push({ id, rawPath });
    continue;
  }

  if (existingAssetsExact.has(relativePath)) {
    validatedChallengeIcons.add(relativePath);
    referencedExact.add(relativePath);
    continue;
  }

  const matchedCase = existingAssetsLowerMap.get(relativePath.toLowerCase());
  if (matchedCase) {
    challengeCaseMismatch.push({ id, rawPath, relativePath, matchedCase });
  } else {
    challengeMissingPaths.push({ id, rawPath, relativePath });
  }
}

const unusedIcons = [...existingExact].filter(file => !referencedExact.has(file));

console.log(`Total de entradas revisadas: ${entries.length}`);
console.log(`Archivos en assets/icons: ${existingExact.size}`);
console.log(`Rutas ICONO únicas validadas en challenges.json: ${validatedChallengeIcons.size}`);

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

if (challengeInvalidPaths.length) {
  console.error(`\n[ERROR RUTA ICONO NO VÁLIDA] (${challengeInvalidPaths.length}):`);
  for (const entry of challengeInvalidPaths) {
    console.error(`  - challenges.json [${entry.id}]: ruta inválida ${JSON.stringify(entry.rawPath)}`);
  }
}

if (challengeCaseMismatch.length) {
  console.error(`\n[ERROR MAYÚSCULAS/MINÚSCULAS EN challenges.json] (${challengeCaseMismatch.length}):`);
  for (const entry of challengeCaseMismatch) {
    console.error(`  - [${entry.id}]: JSON tiene "${entry.rawPath}" pero en disco existe "${entry.matchedCase}"`);
  }
}

if (challengeMissingPaths.length) {
  console.error(`\n[ERROR ICONO NO EXISTE EN challenges.json] (${challengeMissingPaths.length}):`);
  for (const entry of challengeMissingPaths) {
    console.error(`  - [${entry.id}]: no existe "${entry.rawPath}"`);
  }
}

if (unusedIcons.length) {
  console.log(`\n[INFO] Iconos en disco no referenciados en JSON (${unusedIcons.length}):`);
  for (const u of unusedIcons) console.log(`  - ${u}`);
}

if (
  caseMismatch.length ||
  missing.length ||
  challengeInvalidPaths.length ||
  challengeCaseMismatch.length ||
  challengeMissingPaths.length
) {
  process.exit(1);
}

console.log("\nOK: Todos los iconos referenciados existen con coincidencia exacta.");
