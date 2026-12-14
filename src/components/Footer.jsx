import { FiArrowUp } from "react-icons/fi";
import { profile, navLinks } from "../data/portfolio";

const Footer = () => <footer className="site-footer"><div className="container-x footer-main"><a href="#home" className="footer-brand">Atul Singh<span>.</span><small>Curious, always.</small></a><nav>{navLinks.map((link) => <a key={link.id} href={`#${link.id}`}>{link.label}</a>)}</nav><a href="#home" className="back-to-top">Back to top <FiArrowUp /></a></div><div className="container-x footer-legal"><span>© {new Date().getFullYear()} {profile.name}</span><span>Made with curiosity & too much coffee.</span><span>India · IST</span></div></footer>;
export default Footer;
