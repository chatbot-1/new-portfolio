import {
  FiActivity,
  FiCheckSquare,
  FiCloudRain,
  FiFileText,
  FiGithub,
  FiInstagram,
  FiLinkedin,
  FiMail,
  FiRadio,
  FiStar,
} from "react-icons/fi";
import { FaXTwitter } from "react-icons/fa6";

const social = {
  github: FiGithub,
  linkedin: FiLinkedin,
  x: FaXTwitter,
  instagram: FiInstagram,
  email: FiMail,
  resume: FiFileText,
};

export const SocialIcon = ({ icon, ...rest }) => {
  const Icon = social[icon];
  return Icon ? <Icon aria-hidden="true" {...rest} /> : null;
};

const project = {
  radar: FiRadio,
  judge: FiCheckSquare,
  gauge: FiActivity,
  rain: FiCloudRain,
  star: FiStar,
};

/** A project's tile: its icon in a rounded, dashed frame. */
export const ProjectIcon = ({ icon, size = "md" }) => {
  const Icon = project[icon] || FiActivity;
  return (
    <span className={`project-icon project-icon-${size}`} aria-hidden="true">
      <Icon />
    </span>
  );
};
