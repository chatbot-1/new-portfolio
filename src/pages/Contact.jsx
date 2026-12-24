import { useEffect, useState } from "react";
import { FiArrowUpRight, FiCheck, FiCopy, FiExternalLink, FiMail, FiSend, FiUsers } from "react-icons/fi";
import { Hang } from "../components/ui/bits";
import { SocialIcon } from "../components/ui/icons";
import ProfilePill from "../components/ui/ProfilePill";
import { profile, socialBy, socials } from "../data/portfolio";
import { usePageTitle, useReveal } from "../lib/hooks";
import { formatTime, gapFrom, useNow } from "../lib/time";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fields = [
  { name: "name", label: "Name", type: "text", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email", hint: "So I can write back." },
  { name: "subject", label: "Subject", type: "text", autoComplete: "off" },
  { name: "message", label: "Message", type: "textarea" },
];

const check = (name, value) => {
  const text = value.trim();
  if (name === "email") {
    if (!text) return "Add your email so I can reply.";
    if (!emailPattern.test(text)) return "This email looks incomplete. Check it has an @ and a domain, like name@example.com.";
    return "";
  }
  if (!text) {
    return {
      name: "Add your name so I know who’s writing.",
      subject: "Add a subject, even a few words.",
      message: "Write a message before sending.",
    }[name];
  }
  return "";
};

/**
 * There is no server behind the site, so sending opens the visitor's email
 * app with the message already written, addressed to me.
 */
const MessageForm = () => {
  const [values, setValues] = useState({ name: "", email: "", subject: "", message: "" });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((v) => ({ ...v, [name]: value }));
    // A fixed field stops complaining straight away.
    if (errors[name] && !check(name, value)) setErrors((e) => ({ ...e, [name]: "" }));
  };
  const blur = (event) => {
    const { name, value } = event.target;
    setErrors((e) => ({ ...e, [name]: check(name, value) }));
  };

  const submit = (event) => {
    event.preventDefault();
    const found = Object.fromEntries(fields.map(({ name }) => [name, check(name, values[name])]));
    setErrors(found);
    const firstBad = fields.find(({ name }) => found[name]);
    if (firstBad) {
      event.currentTarget.elements[firstBad.name].focus();
      return;
    }
    const body = `Hi ${profile.name.split(" ")[0]},\n\n${values.message.trim()}\n\n${values.name.trim()}\n${values.email.trim()}`;
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(values.subject.trim())}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {fields.map((field) => {
        const id = `contact-${field.name}`;
        const error = errors[field.name];
        const describedBy = [error && `${id}-error`, field.hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
        const common = {
          id,
          name: field.name,
          value: values[field.name],
          onChange: update,
          onBlur: blur,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
          required: true,
        };
        return (
          <div key={field.name} className={`field ${error ? "has-error" : ""} ${field.type === "textarea" ? "field-area" : ""}`}>
            <label htmlFor={id}>{field.label} <span aria-hidden="true">*</span></label>
            {field.type === "textarea"
              ? <textarea rows="5" {...common} />
              : <input type={field.type} autoComplete={field.autoComplete} {...common} />}
            {field.hint && !error && <p id={`${id}-hint`} className="field-hint">{field.hint}</p>}
            {error && <p id={`${id}-error`} className="field-error">{error}</p>}
          </div>
        );
      })}
      <button type="submit" className="submit">
        <FiSend aria-hidden="true" /> Send message
      </button>
      <p className="form-note" aria-live="polite">
        {sent
          ? <>Your email app should now be open with the message ready to send. If it isn’t, write to <a href={`mailto:${profile.email}`}>{profile.email}</a>.</>
          : "Sending opens your email app with this message already written."}
      </p>
    </form>
  );
};

const Elsewhere = () => {
  const now = useNow();
  const gap = gapFrom(now);
  const links = [
    ...socials.map((social) => ({ name: social.name, detail: `@${social.handle}`, url: social.url, icon: social.icon })),
    { name: "Résumé", detail: "Google Drive", url: profile.resumeUrl, icon: "resume" },
  ];
  return (
    <div className="elsewhere">
      <ul className="link-list">
        {links.map((link) => (
          <li key={link.name}>
            <a href={link.url} target="_blank" rel="noreferrer">
              <span className="icon-circle"><SocialIcon icon={link.icon} /></span>
              <span className="link-list-name">{link.name}</span>
              <span className="link-list-detail">{link.detail}</span>
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <p className="clock-line">
        <time dateTime={now.toISOString()}>{formatTime(now)}</time>
        <span>in India right now{gap ? `, ${gap}` : ""}.</span>
      </p>
    </div>
  );
};

const Contact = () => {
  usePageTitle("Contact");
  useReveal();
  const [tab, setTab] = useState("message");
  const [copied, setCopied] = useState(false);
  const x = socialBy("x");

  useEffect(() => {
    if (!copied) return undefined;
    const id = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(id);
  }, [copied]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  };

  return (
    <div className="container page contact">
      <div className="contact-top" data-reveal>
        <div className="contact-row">
          <ProfilePill />
          <a className="icon-circle icon-circle-lg" href={x.url} target="_blank" rel="noreferrer" aria-label="X">
            <SocialIcon icon="x" />
          </a>
        </div>

        <div className="email-pill">
          <button type="button" onClick={copyEmail} aria-label={copied ? "Email address copied" : `Copy ${profile.email}`}>
            {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
            <span>{copied ? "Copied to clipboard" : profile.email}</span>
          </button>
          <a href={`mailto:${profile.email}`} aria-label="Write an email">
            <FiExternalLink aria-hidden="true" />
          </a>
          <span className="visually-hidden" aria-live="polite">{copied ? "Email address copied" : ""}</span>
        </div>

        <div className="segmented" role="group" aria-label="Ways to reach me">
          <button type="button" aria-pressed={tab === "message"} aria-controls="panel-message" onClick={() => setTab("message")}>
            <FiMail aria-hidden="true" /> Send a message
          </button>
          <button type="button" aria-pressed={tab === "online"} aria-controls="panel-online" onClick={() => setTab("online")}>
            <FiUsers aria-hidden="true" /> Find me online
          </button>
        </div>
      </div>

      <section className="card contact-card" data-reveal data-reveal-delay="80">
        <Hang side="right" />
        <div id="panel-message" hidden={tab !== "message"}>
          <h1 className="contact-title">Start a <span>conversation.</span></h1>
          <MessageForm />
        </div>
        <div id="panel-online" hidden={tab !== "online"}>
          <h2 className="contact-title">Find me <span>online.</span></h2>
          <Elsewhere />
        </div>
      </section>
    </div>
  );
};

export default Contact;
