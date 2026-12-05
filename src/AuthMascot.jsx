import React from 'react';

// Only the field interaction state is passed in; never pass the password.
export default function AuthMascot({ state = 'idle' }) {
  return <svg className={`auth-mascot mascot-${state}`} viewBox="0 0 180 148" aria-hidden="true" focusable="false">
    <ellipse cx="90" cy="136" rx="53" ry="5" fill="#202738" opacity=".09" />
    <g className="mascot-coin">
      <circle cx="90" cy="15" r="11" fill="#ef8059" stroke="#202738" strokeWidth="2.5" />
      <path d="M90 9v12m-4-8h7m-7 4h7" stroke="#fff8eb" strokeWidth="1.8" strokeLinecap="round" />
    </g>
    <ellipse cx="46" cy="42" rx="17" ry="18" fill="#f3d6b6" stroke="#202738" strokeWidth="3" />
    <ellipse cx="134" cy="42" rx="17" ry="18" fill="#f3d6b6" stroke="#202738" strokeWidth="3" />
    <circle cx="46" cy="42" r="8" fill="#e9a98d" /><circle cx="134" cy="42" r="8" fill="#e9a98d" />
    <rect x="44" y="81" width="92" height="50" rx="25" fill="#f3d6b6" stroke="#202738" strokeWidth="3" />
    <ellipse cx="90" cy="111" rx="23" ry="15" fill="#fff5e7" />
    <path d="M80 108h20" stroke="#202738" strokeWidth="3.5" strokeLinecap="round" />
    <ellipse cx="63" cy="130" rx="16" ry="7" fill="#e9ba92" stroke="#202738" strokeWidth="2.5" />
    <ellipse cx="117" cy="130" rx="16" ry="7" fill="#e9ba92" stroke="#202738" strokeWidth="2.5" />
    <rect x="40" y="30" width="100" height="75" rx="35" fill="#f3d6b6" stroke="#202738" strokeWidth="3" />
    <path d="M78 38h24" stroke="#202738" strokeWidth="3.5" strokeLinecap="round" />
    <g className="mascot-eyes">
      <ellipse cx="69" cy="66" rx="9" ry="11" fill="#fffdf9" /><ellipse cx="111" cy="66" rx="9" ry="11" fill="#fffdf9" />
      <g className="mascot-pupils" fill="#202738"><circle cx="70" cy="66" r="4.5" /><circle cx="112" cy="66" r="4.5" /></g>
    </g>
    <ellipse cx="90" cy="84" rx="19" ry="13" fill="#fff5e7" />
    <path d="M85 78q5-4 10 0l-5 5z" fill="#202738" /><path d="M90 83v3m-6 1q6 6 12 0" fill="none" stroke="#202738" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="56" cy="82" r="5" fill="#ea967e" opacity=".7" /><circle cx="124" cy="82" r="5" fill="#ea967e" opacity=".7" />
    <g className="mascot-paw mascot-paw-left"><rect x="36" y="93" width="26" height="32" rx="13" fill="#e9ba92" stroke="#202738" strokeWidth="2.5" /><path d="M44 99v5m8-5v5" stroke="#202738" strokeWidth="1.5" strokeLinecap="round" /></g>
    <g className="mascot-paw mascot-paw-right"><rect x="118" y="93" width="26" height="32" rx="13" fill="#e9ba92" stroke="#202738" strokeWidth="2.5" /><path d="M126 99v5m8-5v5" stroke="#202738" strokeWidth="1.5" strokeLinecap="round" /></g>
  </svg>;
}
