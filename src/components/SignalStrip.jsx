const themes = ["Product engineering", "Applied AI", "Climate & risk", "Open source", "Always learning"];

const SignalStrip = () => (
  <div className="signal-strip" role="region" aria-label="Areas I work across">
    <div className="signal-track">
      {[...themes, ...themes].map((theme, index) => (
        <span key={`${theme}-${index}`} aria-hidden={index >= themes.length}>
          {theme}<i />
        </span>
      ))}
    </div>
  </div>
);

export default SignalStrip;
