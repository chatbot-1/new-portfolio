import { useEffect, useState } from "react";
import { profile } from "../data/portfolio";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: profile.timeZone,
});

export const formatTime = (date) => timeFormat.format(date);

/** A time zone's offset from UTC in minutes, or null if the browser can't say. */
const offsetOf = (timeZone, date) => {
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value;
    if (name === "GMT") return 0;
    const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name || "");
    if (!match) return null;
    return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] || 0));
  } catch {
    return null;
  }
};

/** "5 h 30 min ahead of you", from India's offset and the visitor's. */
export const gapFrom = (date) => {
  const here = offsetOf(profile.timeZone, date);
  const there = offsetOf(undefined, date);
  if (here === null || there === null) return null;
  const minutes = here - there;
  if (minutes === 0) return "the same time as where you are";
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  const span = [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
  return `${span} ${minutes > 0 ? "ahead of" : "behind"} you`;
};

/** The current time, refreshed every 15 seconds. */
export const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
};
