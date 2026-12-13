interface LogoProps {
  variant?: "full" | "mark";
  className?: string;
}

export const Logo = ({ variant = "full", className }: LogoProps) => {
  if (variant === "mark") {
    return <img src="/icon.svg" alt="Jogo Bonito" className={className} />;
  }

  return (
    <svg
      viewBox="0 0 190 32"
      className={className}
      role="img"
      aria-label="Jogo Bonito"
    >
      <title>Jogo Bonito</title>
      <g
        fill="currentColor"
        fillRule="evenodd"
        transform="translate(2 0) skewX(-6)"
      >
        {/* JOG */}
        <path d="M4 4H16V21Q16 28.4 8.5 28.4T1 21V18H6V21Q6 24 8.5 24T11 21V8.5H4Z" />
        <O x={19} />
        <path d="M53 12H48V11Q48 8 45 8T42 11V21Q42 24 45 24T48 21V18.5H45V14.5H53V21Q53 28.4 45 28.4T37 21V11Q37 3.6 45 3.6T53 11Z" />

        {/* BONITO */}
        <path d="M90 4H98Q105 4 105 10V11Q105 14.5 102 15.6Q105.5 16.7 105.5 21V22Q105.5 28 98.5 28H90ZM95 8.3V13.6H97.5Q100 13.6 100 11V10.8Q100 8.3 97.5 8.3ZM95 17.8V23.7H98Q100.5 23.7 100.5 21V20.5Q100.5 17.8 98 17.8Z" />
        <O x={108} />
        <path d="M126 28V4H131L137 17.5V4H142V28H137L131 14.5V28Z" />
        <path d="M146 4H151V28H146ZM154 4H169V8.5H164V28H159V8.5H154Z" />
        <O x={171} />
      </g>
      <image href="/icon.svg" x="56.5" y="3" width="26" height="26" />
    </svg>
  );
};

const O = ({ x }: { x: number }) => (
  <path
    transform={`translate(${x} 0)`}
    d="M0 11Q0 3.6 7.5 3.6T15 11V21Q15 28.4 7.5 28.4T0 21ZM5 11V21Q5 24 7.5 24T10 21V11Q10 8 7.5 8T5 11Z"
  />
);
