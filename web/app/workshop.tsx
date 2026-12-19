// Original spot illustration. The keyboard, books and display share the same perspective.
export function Workshop() {
  return <svg className="workshop" aria-hidden="true" viewBox="0 0 620 500" fill="none"
    stroke="#080F1B" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="1.35" fill="#329DD2" stroke="none" />
      </pattern>
      <pattern id="keys" width="21" height="13" patternUnits="userSpaceOnUse">
        <rect x="1" y="1" width="17" height="9" rx="2" fill="#24374b" strokeWidth="1.6" />
      </pattern>
      <path id="shine" d="M0 -16 Q1 -1 14 0 Q1 1 0 16 Q-1 1 -14 0 Q-1 -1 0 -16Z" />
      <clipPath id="earth"><circle r="95" /></clipPath>
    </defs>
    <path d="M89 331C16 190 111 78 213 76C326 74 429 15 518 117C625 238 545 382 389 432C216 488 143 437 89 331Z" fill="var(--wash)" stroke="none" />
    <path d="M25 235H200V358H25ZM370 301H565V410H370Z" fill="url(#dots)" stroke="none" opacity=".65" />
    <g stroke="var(--lm-text)">
      <path d="M109 114C26 86 42 31 94 60C157 95 41 129 30 189M491 370C614 381 594 238 498 269C428 290 544 354 562 153" strokeDasharray="6 8" strokeWidth="2.2" />
      <use href="#shine" x="193" y="45" fill="#FF4C2B" />
      <use href="#shine" x="558" y="221" fill="#329DD2" />
      <use href="#shine" x="64" y="382" fill="#329DD2" />
      <path d="M51 230h16m-8-8v16M475 407h18m-9-9v18M383 32h12m-6-6v12" strokeWidth="2.5" />
    </g>
    <g transform="translate(436 173) rotate(18)">
      <circle r="95" fill="#B9E9FA" />
      <g clipPath="url(#earth)">
        <path fill="#329DD2" stroke="none" d="M-67-77L-52-52L-64-39L-38-22L-36-6L-15 1L-11 15L11 18L13 47L-3 68L-13 98H-44L-53 66L-59 36L-98 7V-75ZM-2-91L-4-63L23-64L10-46L17-37L-1-25L9-15L30-23L43-19L21-11L13 14L29 26L44 25L51 56L65 69L81 50L78 11L96-9L94-72L42-109Z"/>
        <g strokeWidth="1.7" opacity=".85">
          <ellipse rx="55" ry="95" /><path d="M0-95V95M-95 0H95M-92-49Q0-16 92-49M-92 49Q0 16 92 49M-62-76Q0-54 62-76M-62 76Q0 54 62 76" />
        </g>
      </g>
      <circle r="95" />
    </g>
    <path d="M491 54L599 24L563 125L538 86L517 105L515 74Z" fill="#FF4C2B" />
    <path d="M515 74L599 24L538 86L517 105Z" fill="#fff" />
    <path d="M517 105L530 76L599 24M530 76L538 86" strokeWidth="2.2" />
    <path fill="var(--lm-text)" opacity=".13" stroke="none" d="M48 382L340 298L555 368L236 476Z"/>
    <g transform="translate(0 5)">
      <path fill="#329DD2" d="M84 327L391 239L522 315V367L222 463Q212 466 200 460L79 390Q68 385 68 370V346Q68 330 84 327Z" />
      <path fill="#146594" d="M210 411L522 315V367L222 463Q212 466 210 457Z" />
      <path fill="#fff" d="M221 418L515 325Q506 348 515 361L221 453Q214 437 221 418Z" />
      <path d="M219 430L372 382M303 419L509 354M435 361L510 337" strokeWidth="1.7" stroke="#89AABD" />
      <path fill="#FF4C2B" d="M401 374L435 364V420L418 412L401 432Z" />
      <path d="M93 336L93 397M103 342V403M178 386V446M188 391V451" strokeWidth="4" />
      <path d="M123 374L158 394" strokeWidth="6" stroke="#fff" />
      <path fill="#61C3EE" d="M78 329L384 237L522 315L211 412Z" />
    </g>
    <path d="M93 301L379 216L505 288Q517 295 517 305V321Q517 331 505 335L231 418Q220 421 211 415L91 346Q81 339 81 326V312Z" fill="#FF4C2B" />
    <path fill="#FFF8EF" d="M94 314L215 385Q206 396 215 409L94 340Z"/>
    <path d="M97 326L164 365M184 377L210 392" strokeWidth="1.7" stroke="#CC9E83"/>
    <path fill="#FF825D" d="M84 307L369 224L509 291L223 388Z" />
    <path d="M240 399L304 380M315 377L336 371" stroke="#fff" strokeWidth="5" />
    <path d="M473 307V344M482 304V340" strokeWidth="4" />
    <path fill="#080F1B" d="M86 295L376 205L514 282V293Q514 298 503 301L231 383Q222 386 212 380L92 310Q86 306 86 295Z" />
    <path fill="#E1F2FA" d="M86 295L376 205L514 282L223 370Z" />
    <g transform="matrix(1 -.3 1 .55 115 295)">
      <rect width="256" height="79" rx="5" fill="#fff" strokeWidth="2.5"/>
      <rect x="3" y="2" width="250" height="75" fill="url(#keys)" stroke="none"/>
      <rect x="82" y="66" width="94" height="9" rx="2" strokeWidth="1.5" fill="#24374b"/>
      <rect x="77" y="86" width="102" height="29" rx="4" strokeWidth="1.6" fill="#A5C5D6"/>
    </g>
    <g transform="matrix(1 -.3 .14 1 59 102)">
      <rect x="-7" y="1" width="293" height="193" rx="12" fill="#329DD2"/>
      <rect width="290" height="193" rx="11" fill="#080F1B"/>
      <rect x="10" y="11" width="270" height="171" rx="5" fill="#16283B" stroke="#466079" strokeWidth="1.8" />
      <path d="M12 38H280M41 39V182" strokeWidth="2" stroke="#36526A"/>
      <circle cx="26" cy="25" r="4.5" fill="#FF4C2B" stroke="none" />
      <circle cx="41" cy="25" r="4.5" fill="#FFD381" stroke="none" />
      <circle cx="56" cy="25" r="4.5" fill="#5ABEEA" stroke="none" />
      <g strokeWidth="6">
        <path d="M58 58H95M81 98H131M59 159H80" stroke="#FF805F"/>
        <path d="M110 58H167M82 78H113M103 118H190M93 159H128" stroke="#67D0FF"/>
        <path d="M128 78H197M147 98H172M81 139H150" stroke="#EFF8FF"/>
      </g>
      <path d="M24 58H29M24 78H29M24 98H29M24 118H29M24 138H29M24 158H29" strokeWidth="4" stroke="#7599B4"/>
    </g>
    <g transform="translate(302 157) skewY(-12)">
      <rect x="6" y="8" width="186" height="139" rx="10" fill="#080F1B"/>
      <rect width="186" height="139" rx="10" fill="white"/>
      <path d="M0 28H186M16 14H19M29 14H32M42 14H45M110 14H170" />
      <rect x="15" y="42" width="74" height="79" rx="5" fill="#C7EEFF" strokeWidth="2.4"/>
      <circle cx="66" cy="62" r="9" fill="#FF4C2B" strokeWidth="2"/>
      <path d="M16 95L41 67L67 98L80 83L89 94V115Q89 121 83 121H21Q15 121 15 115Z" fill="#329DD2" strokeWidth="2.3"/>
      <path d="M105 55H166M105 68H147" strokeWidth="6"/>
      <path d="M105 82H165M105 91H155" stroke="#66859C"/>
      <rect x="104" y="103" width="50" height="16" rx="4" fill="#FF4C2B" strokeWidth="2.2"/>
    </g>
    <path d="M443 234L513 255L485 265L509 296L493 308L470 275L455 298Z" fill="white" strokeWidth="4"/>
    <g transform="translate(13 166) rotate(-10)">
      <rect x="4" y="6" width="98" height="70" rx="15" fill="#080F1B" />
      <rect width="98" height="70" rx="15" fill="#FF4C2B"/>
      <path d="M31 22L16 35L31 48M67 22L82 35L67 48M55 15L43 55" strokeWidth="5.5" stroke="white" />
    </g>
  </svg>
}
