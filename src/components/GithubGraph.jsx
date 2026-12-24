import { useEffect, useMemo, useState } from "react";
import { FiGithub } from "react-icons/fi";
import { profile } from "../data/portfolio";

// Public contribution counts, read from GitHub by a free third-party API.
const API = `https://github-contributions-api.jogruber.de/v4/${profile.githubUser}?y=last`;
const dayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/** Lays the days out in week columns, Sunday on top, like GitHub's own graph. */
const toWeeks = (days) => {
  const weeks = [];
  let week = new Array(new Date(`${days[0].date}T00:00:00Z`).getUTCDay()).fill(null);
  days.forEach((day) => {
    week.push(day);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  });
  if (week.length) weeks.push([...week, ...new Array(7 - week.length).fill(null)]);
  return weeks;
};

/**
 * The past year of contributions as a grid of greys. Shows empty cells while
 * it loads, and removes itself if the counts can't be fetched.
 */
const GithubGraph = () => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(API, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((json) => {
        if (!Array.isArray(json.contributions) || !json.contributions.length) throw new Error("empty");
        setData(json);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const weeks = useMemo(() => (data ? toWeeks(data.contributions) : null), [data]);
  const months = useMemo(() => {
    if (!weeks) return [];
    const labels = [];
    let last = -1;
    weeks.forEach((week, i) => {
      const first = week.find(Boolean);
      if (!first) return;
      const month = new Date(`${first.date}T00:00:00Z`).getUTCMonth();
      if (month !== last && i < weeks.length - 2) {
        labels.push({ i, label: monthFormat.format(new Date(`${first.date}T00:00:00Z`)) });
        last = month;
      }
    });
    // A month that starts in the first column only for a day or two crowds the next label.
    if (labels.length > 1 && labels[1].i - labels[0].i < 3) labels.shift();
    return labels;
  }, [weeks]);

  if (failed) return null;

  const total = data?.total?.lastYear ?? data?.contributions.reduce((sum, day) => sum + day.count, 0);
  const columns = weeks?.length ?? 53;

  return (
    <section className="card panel" aria-labelledby="github-title" data-reveal>
      <h2 id="github-title" className="panel-label">GitHub contributions</h2>
      <div className="graph-scroll">
        <div className="graph" style={{ "--weeks": columns }}>
          <div className="graph-months" aria-hidden="true">
            {months.map((month) => (
              <span key={month.i} style={{ gridColumn: month.i + 1 }}>{month.label}</span>
            ))}
          </div>
          <div className={`graph-cells ${weeks ? "" : "is-loading"}`} role={weeks ? "img" : undefined} aria-label={weeks ? `${total} contributions in the past year` : "Loading contributions"}>
            {(weeks ?? Array.from({ length: columns }, () => new Array(7).fill(null))).map((week, w) =>
              week.map((day, d) => (
                <span
                  key={`${w}-${d}`}
                  className={`graph-cell ${day ? `level-${day.level}` : weeks ? "is-blank" : ""}`}
                  title={day ? `${day.count} contribution${day.count === 1 ? "" : "s"} on ${dayFormat.format(new Date(`${day.date}T00:00:00Z`))}` : undefined}
                />
              )),
            )}
          </div>
        </div>
      </div>
      <div className="graph-foot">
        <p>
          {weeks ? `${total.toLocaleString("en-US")} contributions in the past 365 days on ` : "Loading contributions from "}
          <a href={`https://github.com/${profile.githubUser}`} target="_blank" rel="noreferrer">
            <FiGithub aria-hidden="true" /> GitHub
          </a>
        </p>
        <p className="graph-legend" aria-hidden="true">
          Less
          {[0, 1, 2, 3, 4].map((level) => <span key={level} className={`graph-cell level-${level}`} />)}
          More
        </p>
      </div>
    </section>
  );
};

export default GithubGraph;
