import avatar from "../../assets/headshot.jpg";
import { profile, socialBy } from "../../data/portfolio";
import { NameMark } from "./bits";
import { SocialIcon } from "./icons";

/** Avatar, name and handle, with "Connect on LinkedIn": the whole pill opens LinkedIn. */
const ProfilePill = ({ className = "" }) => {
  const linkedin = socialBy("linkedin");
  return (
    <a className={`profile-pill ${className}`} href={linkedin.url} target="_blank" rel="noreferrer">
      <img className="profile-pill-avatar" src={avatar} alt="" width="40" height="40" />
      <span className="profile-pill-text">
        <span className="profile-pill-name">{profile.name} <NameMark /></span>
        <span className="profile-pill-handle">@{linkedin.handle}</span>
      </span>
      <span className="profile-pill-cta">
        Connect on <SocialIcon icon="linkedin" />
        <span className="visually-hidden">LinkedIn</span>
      </span>
    </a>
  );
};

export default ProfilePill;
