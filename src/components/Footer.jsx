import { FiArrowUp } from "react-icons/fi";
import { profile } from "../data/portfolio";

const Footer = () => (
  <footer className="footer" data-nav="dark">
    <div className="wrap footer-inner">
      <p>© {new Date().getFullYear()} {profile.name}</p>
      <a className="text-link" href="#top">Back to top <FiArrowUp aria-hidden="true" /></a>
    </div>
  </footer>
);

export default Footer;
