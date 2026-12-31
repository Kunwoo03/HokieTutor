export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const BUSY_DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const SHORT_TO_LONG_DAY = {
  Sun: "Sunday",
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
};

export const LONG_TO_SHORT_DAY = {
  Sunday: "Sun",
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
};

export const TIME_SLOTS = [
  { hour: 8, label: "8:00 AM" },
  { hour: 9, label: "9:00 AM" },
  { hour: 10, label: "10:00 AM" },
  { hour: 11, label: "11:00 AM" },
  { hour: 12, label: "12:00 PM" },
  { hour: 13, label: "1:00 PM" },
  { hour: 14, label: "2:00 PM" },
  { hour: 15, label: "3:00 PM" },
  { hour: 16, label: "4:00 PM" },
  { hour: 17, label: "5:00 PM" },
  { hour: 18, label: "6:00 PM" },
  { hour: 19, label: "7:00 PM" },
  { hour: 20, label: "8:00 PM" },
  { hour: 21, label: "9:00 PM" },
];

export const DEFAULT_COURSES = [
  {
    id: "course_1226",
    code: "MATH 1226 (Juste CRN 87487)",
    name: "Calculus of a Single Variable II",
    term: "2026 Fall",
    currentGrade: 84.5,
    letterGrade: "B",
    goalGrade: "A",
    confidence: "low",
    weeklyHours: 4,
    enabled: true,
    color: "#861F41",
    focusTopics:
      "Integration by Parts, Power Series & Taylor Polynomials, Parametric Equations",
    nextExam: {
      name: "Midterm 1: Integration & Series",
      daysAway: 4,
      date: "2026-09-23",
    },
  },
  {
    id: "course_psyc",
    code: "PSYC 1004",
    name: "Introductory Psychology",
    term: "2026 Fall",
    currentGrade: 91.5,
    letterGrade: "A-",
    goalGrade: "A",
    confidence: "high",
    weeklyHours: 2,
    enabled: true,
    color: "#7c3aed",
    focusTopics:
      "Cognitive Development, Memory Consolidation, Behavioral Conditioning",
    nextExam: {
      name: "Unit 2 Exam: Brain & Cognition",
      daysAway: 12,
      date: "2026-10-01",
    },
  },
  {
    id: "course_enge",
    code: "ENGE 1215",
    name: "Foundations of Green Engineering",
    term: "2026 Fall",
    currentGrade: 87.0,
    letterGrade: "B+",
    goalGrade: "A-",
    confidence: "medium",
    weeklyHours: 3,
    enabled: true,
    color: "#059669",
    focusTopics:
      "Life Cycle Assessment (LCA), Carbon Metrics, Sustainable Materials",
    nextExam: {
      name: "Design Milestone 1",
      daysAway: 8,
      date: "2026-09-27",
    },
  },
  {
    id: "course_2114",
    code: "CS 2114",
    name: "Software Design & Data Structures",
    term: "2026 Fall",
    currentGrade: 83.2,
    letterGrade: "B",
    goalGrade: "A-",
    confidence: "medium",
    weeklyHours: 4,
    enabled: true,
    color: "#E87722",
    focusTopics: "Binary Search Trees, Recursion, Memory Allocation",
    nextExam: {
      name: "Project 2: Linked Deque",
      daysAway: 6,
      date: "2026-09-25",
    },
  },
];