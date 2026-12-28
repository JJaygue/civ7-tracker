import { ERA_ORDER } from "./constants.js";
import { dayNumberToDateKey, getDateKeyDayNumber, getLocalDateKey, normalizeEraKey } from "./utils.js";
import { getCollectionSummary } from "./data.js";
import { filterChallengesByCollection } from "./filters.js";

export function calculateXpStats(challenges) {
  const completed = challenges.filter(challenge => challenge.ESTADO);
  const xpFor = challenge =>
    typeof challenge.XP === "number" && Number.isFinite(challenge.XP) && challenge.XP > 0
      ? challenge.XP
      : 0;
  const xpTotal = challenges.reduce((total, challenge) => total + xpFor(challenge), 0);
  const xpEarned = completed.reduce((total, challenge) => total + xpFor(challenge), 0);
  const datedCompleted = completed.filter(challenge =>
    Number.isFinite(getDateKeyDayNumber(challenge.FECHA_COMPLETADO))
  ).length;
  const total = challenges.length;
  const completedCount = completed.length;
  return {
    xpEarned,
    xpTotal,
    xpPercent: xpTotal ? Math.round((xpEarned / xpTotal) * 100) : 0,
    total,
    completed: completedCount,
    completionPercent: total ? Math.round((completedCount / total) * 100) : 0,
    datedCompleted,
    undatedCompleted: completedCount - datedCompleted
  };
}


export function calculateActivityStats(challenges, {
  today = getLocalDateKey(),
  heatmapWeeks = 16,
  monthCount = 12
} = {}) {
  const todayDay = getDateKeyDayNumber(today);
  if (!Number.isFinite(todayDay)) {
    return {
      datedCompletions: 0,
      heatmap: [],
      currentStreak: 0,
      bestStreak: 0,
      mostProductiveDay: null,
      months: []
    };
  }

  const allDateCounts = new Map();
  for (const challenge of challenges) {
    if (!challenge.ESTADO) continue;
    const dateKey = String(challenge.FECHA_COMPLETADO || "");
    if (!Number.isFinite(getDateKeyDayNumber(dateKey))) continue;
    allDateCounts.set(dateKey, (allDateCounts.get(dateKey) || 0) + 1);
  }

  const datedCompletions = [...allDateCounts.values()].reduce((sum, count) => sum + count, 0);
  const dateCounts = new Map([...allDateCounts].filter(([dateKey]) =>
    getDateKeyDayNumber(dateKey) <= todayDay
  ));
  const weekDay = new Date(todayDay * 86400000).getUTCDay();
  const startDay = todayDay - ((weekDay + 6) % 7) - (Math.max(1, Math.floor(heatmapWeeks)) - 1) * 7;
  const heatmap = Array.from({ length: Math.max(1, Math.floor(heatmapWeeks)) * 7 }, (_, index) => {
    const date = dayNumberToDateKey(startDay + index);
    const count = dateCounts.get(date) || 0;
    return {
      date,
      count,
      level: count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4
    };
  });

  let currentStreak = 0;
  let streakCursor = todayDay;
  if (!dateCounts.has(dayNumberToDateKey(streakCursor)) &&
      dateCounts.has(dayNumberToDateKey(streakCursor - 1))) {
    streakCursor--;
  }
  while (dateCounts.has(dayNumberToDateKey(streakCursor))) {
    currentStreak++;
    streakCursor--;
  }

  const sortedDays = [...dateCounts.keys()]
    .map(getDateKeyDayNumber)
    .sort((a, b) => a - b);
  let bestStreak = 0;
  let runningStreak = 0;
  let previousDay = NaN;
  for (const day of sortedDays) {
    runningStreak = day === previousDay + 1 ? runningStreak + 1 : 1;
    bestStreak = Math.max(bestStreak, runningStreak);
    previousDay = day;
  }

  const mostProductiveDay = [...dateCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] || null;

  const [year, month] = today.split("-").map(Number);
  const months = Array.from({ length: Math.max(1, Math.floor(monthCount)) }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (Math.max(1, Math.floor(monthCount)) - index - 1), 1));
    const monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const count = [...dateCounts.entries()].reduce((sum, [dateKey, value]) =>
      dateKey.startsWith(monthKey) ? sum + value : sum, 0
    );
    return { month: monthKey, count };
  });

  return {
    datedCompletions,
    heatmap,
    currentStreak,
    bestStreak,
    mostProductiveDay: mostProductiveDay
      ? { date: mostProductiveDay[0], count: mostProductiveDay[1] }
      : null,
    months
  };
}


export function calculateMilestoneStats(challenges) {
  const categories = new Map();
  const civilizations = [];
  const wonders = [];
  for (const challenge of challenges) {
    const category = String(challenge.CATEGORIA || "").trim();
    if (category) {
      const progress = categories.get(category) || { total: 0, completed: 0 };
      progress.total++;
      if (challenge.ESTADO) progress.completed++;
      categories.set(category, progress);
    }

    if (normalizeEraKey(challenge.ERA) === "todas") continue;
    if (/^CIV-/i.test(String(challenge.ID || ""))) civilizations.push(challenge);
    if (/^MAR-/i.test(String(challenge.ID || ""))) wonders.push(challenge);
  }
  return {
    completedCategories: [...categories.values()].filter(item => item.total && item.total === item.completed).length,
    totalCategories: categories.size,
    completedCivilizations: civilizations.filter(challenge => challenge.ESTADO).length,
    totalCivilizations: civilizations.length,
    completedWonders: wonders.filter(challenge => challenge.ESTADO).length,
    totalWonders: wonders.length
  };
}


export function calculateCollectionStats(challenges, options = {}) {
  return {
    xp: calculateXpStats(challenges),
    activity: calculateActivityStats(challenges, options),
    milestones: calculateMilestoneStats(challenges)
  };
}


export function shouldShowChangelogNotice({ storedVersion, currentVersion, hasPriorProgress }) {
  return Boolean(hasPriorProgress) && String(storedVersion || "") !== String(currentVersion || "");
}


export function buildShareCardData(challenges, {
  lang = "es",
  collectionMode = "all",
  enabledDlcPackIds = null,
  today = getLocalDateKey()
} = {}) {
  const language = lang === "en" ? "en" : "es";
  const date = Number.isFinite(getDateKeyDayNumber(today)) ? String(today) : getLocalDateKey();
  const collectionSelection = enabledDlcPackIds || collectionMode;
  const collectionLabel = getCollectionSummary(collectionSelection, language);
  const copy = language === "en"
    ? {
        title: "Civ VII · Challenges",
        collection: collectionLabel,
        labels: {
          global: "GLOBAL PROGRESS",
          completed: "CHALLENGES COMPLETED",
          xp: "CONFIRMED XP",
          eras: "PROGRESS BY AGE",
          milestones: "HIGHLIGHTS",
          categories: "Categories/leaders at 100%",
          civilizations: "Civilizations completed",
          wonders: "Wonders completed",
          currentStreak: "Current streak",
          bestStreak: "Best streak",
          streakSummary: "Current / best streak",
          days: "days",
          eraNames: {
            antiguedad: "Antiquity",
            exploracion: "Exploration",
            moderna: "Modern",
            todas: "All"
          }
        }
      }
    : {
        title: "Civ VII · Desafíos",
        collection: collectionLabel,
        labels: {
          global: "PROGRESO GLOBAL",
          completed: "DESAFÍOS COMPLETADOS",
          xp: "XP CONFIRMADA",
          eras: "PROGRESO POR ERA",
          milestones: "HITOS DESTACADOS",
          categories: "Categorías/líderes al 100%",
          civilizations: "Civilizaciones completadas",
          wonders: "Maravillas completadas",
          currentStreak: "Racha actual",
          bestStreak: "Mejor racha",
          streakSummary: "Racha actual / mejor",
          days: "días",
          eraNames: {
            antiguedad: "Antigüedad",
            exploracion: "Exploración",
            moderna: "Moderna",
            todas: "Todas"
          }
        }
      };
  const activeChallenges = filterChallengesByCollection(challenges, collectionSelection);
  const stats = calculateCollectionStats(activeChallenges, { today: date });
  const eraBars = ERA_ORDER.map(key => {
    const eraChallenges = activeChallenges.filter(challenge => normalizeEraKey(challenge.ERA) === key);
    const completed = eraChallenges.filter(challenge => challenge.ESTADO).length;
    return {
      key,
      label: copy.labels.eraNames[key],
      completed,
      total: eraChallenges.length,
      percent: eraChallenges.length ? Math.round((completed / eraChallenges.length) * 100) : 0
    };
  });
  eraBars.push({
    key: "todas",
    label: copy.labels.eraNames.todas,
    completed: stats.xp.completed,
    total: stats.xp.total,
    percent: stats.xp.completionPercent
  });

  return {
    language,
    title: copy.title,
    collection: copy.collection,
    date,
    filename: `civ7-tracker-progress-${date}.png`,
    footer: "jjaygue.github.io/civ7-tracker",
    labels: copy.labels,
    progress: {
      completed: stats.xp.completed,
      total: stats.xp.total,
      percent: stats.xp.completionPercent
    },
    xp: {
      earned: stats.xp.xpEarned,
      total: stats.xp.xpTotal,
      percent: stats.xp.xpPercent
    },
    eras: eraBars,
    milestones: {
      completedCategories: stats.milestones.completedCategories,
      totalCategories: stats.milestones.totalCategories,
      completedCivilizations: stats.milestones.completedCivilizations,
      totalCivilizations: stats.milestones.totalCivilizations,
      completedWonders: stats.milestones.completedWonders,
      totalWonders: stats.milestones.totalWonders
    },
    streaks: {
      current: stats.activity.currentStreak,
      best: stats.activity.bestStreak
    }
  };
}
