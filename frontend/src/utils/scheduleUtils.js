import {
  DAYS_OF_WEEK,
  LONG_TO_SHORT_DAY,
  SHORT_TO_LONG_DAY,
  TIME_SLOTS,
} from "../data/defaultCourses";

export const API_BASE_URL = "http://localhost:8080";
export const CALENDAR_HOUR_PX = 44;

export const COURSE_COLOR_PALETTE = [
  "#861F41",
  "#E87722",
  "#059669",
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#b45309",
];

export function parseTimeToMinutes(hhmm) {
  if (!hhmm) return null;
  const trimmed = hhmm.trim();
  if (trimmed === "24:00") return 1440;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatMinutesTo24h(mins) {
  if (mins === 1440) return "24:00";
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${h}:${mm}`;
}

export function formatTimeAmPm(hhmm) {
  if (!hhmm) return "";
  const parts = String(hhmm).split(":");
  let h = parseInt(parts[0], 10) || 0;
  const m = parts[1] || "00";
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${period}`;
}

export function normalizeDayToShort(day) {
  if (SHORT_TO_LONG_DAY[day]) return day;
  if (LONG_TO_SHORT_DAY[day]) return LONG_TO_SHORT_DAY[day];
  return null;
}

export function mergeIntervals(intervals) {
  const sorted = intervals
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s)
    .sort((a, b) => a[0] - b[0]);

  const merged = [];
  for (const [s, e] of sorted) {
    if (!merged.length || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    }
  }
  return merged;
}

export function getMergedBusyIntervalsByDay(busyBlocks = [], busySlots = {}) {
  const result = {};

  DAYS_OF_WEEK.forEach((longDay) => {
    const shortDay = LONG_TO_SHORT_DAY[longDay];
    const intervals = [];

    busyBlocks.forEach((block) => {
      if (normalizeDayToShort(block.day) !== shortDay) return;
      const s = parseTimeToMinutes(block.start);
      const eBase = parseTimeToMinutes(block.end);
      if (s === null || eBase === null || eBase <= s) return;
      const buffer = Math.max(0, Math.min(60, Number(block.bufferMin) || 0));
      intervals.push([s, Math.min(1440, eBase + buffer)]);
    });

    TIME_SLOTS.forEach((slot) => {
      if (busySlots[`${longDay}-${slot.hour}`]) {
        intervals.push([slot.hour * 60, (slot.hour + 1) * 60]);
      }
    });

    result[longDay] = mergeIntervals(intervals);
  });

  return result;
}

export function calculateFreeHours(busyBlocks = [], busySlots = {}) {
  const mergedByDay = getMergedBusyIntervalsByDay(busyBlocks, busySlots);
  let totalBusyMinutes = 0;

  DAYS_OF_WEEK.forEach((day) => {
    const intervals = mergedByDay[day] || [];
    totalBusyMinutes += intervals.reduce((sum, [s, e]) => sum + (e - s), 0);
  });

  return Math.max(0, (DAYS_OF_WEEK.length * 1440 - totalBusyMinutes) / 60);
}

export function calculateEndTime(startTime, durationMinutes) {
  const parts = String(startTime).split(":");
  const hours = parseInt(parts[0], 10) || 0;
  const mins = parseInt(parts[1], 10) || 0;

  const totalMins = hours * 60 + mins + durationMinutes;
  const endHour = Math.floor(totalMins / 60) % 24;
  const endMinute = totalMins % 60;

  const timeString = `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`;
  const period = endHour >= 12 ? "PM" : "AM";
  const displayHour = endHour % 12 === 0 ? 12 : endHour % 12;
  const displayString = `${displayHour}:${String(endMinute).padStart(2, "0")} ${period}`;

  return { timeString, displayString };
}

export function generateStudySessions(courses, busyBlocks, busySlots, studyHabits) {
  const activeCourses = courses.filter((c) => c.enabled);
  if (activeCourses.length === 0) return [];

  const sessionDuration = studyHabits?.sessionLength || 45;
  const mergedByDay = getMergedBusyIntervalsByDay(busyBlocks, busySlots);
  const freeSlots = [];
  const searchStartMin = 8 * 60;
  const searchEndMin = 23 * 60;

  DAYS_OF_WEEK.forEach((day) => {
    const busy = mergedByDay[day] || [];
    let cursor = searchStartMin;

    for (const [bStart, bEnd] of busy) {
      const windowEnd = Math.min(bStart, searchEndMin);
      while (cursor + sessionDuration <= windowEnd) {
        freeSlots.push({ day, startMin: cursor });
        cursor += sessionDuration;
      }
      cursor = Math.max(cursor, bEnd);
    }

    while (cursor + sessionDuration <= searchEndMin) {
      freeSlots.push({ day, startMin: cursor });
      cursor += sessionDuration;
    }
  });

  if (freeSlots.length === 0) {
    DAYS_OF_WEEK.forEach((day) => {
      [17 * 60, 18 * 60, 19 * 60].forEach((startMin) =>
        freeSlots.push({ day, startMin })
      );
    });
  }

  const courseDemands = [];
  activeCourses.forEach((course) => {
    const weeklyMinutes = (course.weeklyHours || 3) * 60;
    const sessionCount = Math.max(1, Math.round(weeklyMinutes / sessionDuration));
    const topicsArr = course.focusTopics
      ? course.focusTopics
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : ["Core Concept Review", "Practice Problem Set"];

    for (let i = 0; i < sessionCount; i++) {
      courseDemands.push({
        courseCode: course.code,
        courseName: course.name,
        color: course.color,
        topic: topicsArr[i % topicsArr.length] || "Exam Review",
        confidence: course.confidence,
        duration: sessionDuration,
      });
    }
  });

  courseDemands.sort(() => Math.random() - 0.5);

  const totalSlots = freeSlots.length;
  const step = Math.max(1, Math.floor(totalSlots / courseDemands.length));

  return courseDemands.map((demand, index) => {
    const slot = freeSlots[(index * step) % totalSlots];
    const startTime = formatMinutesTo24h(slot.startMin);
    const endTimeObj = calculateEndTime(startTime, demand.duration);

    return {
      id: `session_${Date.now()}_${index}`,
      course: demand.courseCode,
      topic: demand.topic,
      day: slot.day,
      startTime,
      endTime: endTimeObj.timeString,
      displayTime: `${formatTimeAmPm(startTime)} - ${endTimeObj.displayString}`,
      durationMinutes: demand.duration,
      studyFormat:
        studyHabits?.tutoringStyle === "practice"
          ? "Practice Problems"
          : "Syllabus Review",
      completed: false,
    };
  });
}

function decodeHtmlEntities(html) {
  const el = document.createElement("textarea");
  el.innerHTML = html;
  return el.value;
}

export function extractCourseLabelFromDescription(descriptionHtml) {
  if (!descriptionHtml) return null;
  const match = descriptionHtml.match(
    />\s*([A-Z]{2,5}\s?\d{3,4}[A-Za-z0-9-]*)\s*·\s*([^·<]+?)\s*·\s*([^<]+?)\s*<\/div>/
  );
  if (!match) return null;
  return {
    code: decodeHtmlEntities(match[1]).trim(),
    name: decodeHtmlEntities(match[2]).trim(),
    term: decodeHtmlEntities(match[3]).trim(),
  };
}

export function exportScheduleToIcs(studySessions) {
  if (!studySessions || studySessions.length === 0) {
    return false;
  }

  const icsLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HokieTutor Web App//VT Hacks//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  const dateStamp = `${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;

  studySessions.forEach((session, index) => {
    icsLines.push("BEGIN:VEVENT");
    icsLines.push(`UID:hokietutor-${session.id || index}@vt.edu`);
    icsLines.push(`DTSTAMP:${dateStamp}`);
    icsLines.push(`SUMMARY:[HokieTutor] ${session.course} - ${session.topic}`);
    icsLines.push(
      `DESCRIPTION:Study Session\\nCourse: ${session.course}\\nFormat: ${session.studyFormat}\\nDuration: ${session.durationMinutes} mins`
    );
    icsLines.push("STATUS:CONFIRMED");
    icsLines.push("END:VEVENT");
  });

  icsLines.push("END:VCALENDAR");
  const blob = new Blob([icsLines.join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "HokieTutor_Fall2026_Schedule.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}