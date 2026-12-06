import type { SVGProps } from "react";

/**
 * Every icon the app draws, in one place, so a view imports the shape it needs
 * instead of copy-pasting paths. A shape then only ever changes once.
 *
 * Icons take the standard SVG props: pass `className` for size and colour, or
 * override `strokeWidth` / `viewBox` where a spot needs something different.
 */
export type IconProps = SVGProps<SVGSVGElement>;

/** Shared geometry for the 24px outline set: stroked in the current text colour. */
const OUTLINE = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/* ── navigation & chrome ─────────────────────────────────────────── */

/** Disclosure chevron. Rotate it with a wrapper class (e.g. `rotate-180`). */
export function ChevronIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} strokeWidth={2} className={className} {...props}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function GearIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.4.4.75.74 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function BookmarkIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M18.507 19.853V6.034C18.5116 5.49905 18.3034 4.98422 17.9283 4.60277C17.5532 4.22131 17.042 4.00449 16.507 4H8.50705C7.9721 4.00449 7.46085 4.22131 7.08577 4.60277C6.7107 4.98422 6.50252 5.49905 6.50705 6.034V19.853C6.45951 20.252 6.65541 20.6407 7.00441 20.8399C7.35342 21.039 7.78773 21.0099 8.10705 20.766L11.907 17.485C12.2496 17.1758 12.7705 17.1758 13.113 17.485L16.9071 20.767C17.2265 21.0111 17.6611 21.0402 18.0102 20.8407C18.3593 20.6413 18.5551 20.2522 18.507 19.853Z"
      />
    </svg>
  );
}

/** A globe: the worldbuilding sheets. */
export function WorldIcon({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9z" />
    </svg>
  );
}

export function CharacterIcon({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} strokeWidth={0} fill="currentColor" className={className} {...props}>
      <path fillRule="evenodd" 
        d="M3.5 8a5.5 5.5 0 118.596 4.547 9.005 9.005 0 015.9 8.18.75.75 0 01-1.5.045 7.5 7.5 0 00-14.993 0 .75.75 0 01-1.499-.044 9.005 9.005 0 015.9-8.181A5.494 5.494 0 013.5 8zM9 4a4 4 0 100 8 4 4 0 000-8z" />
      <path d="M17.29 8c-.148 0-.292.01-.434.03a.75.75 0 11-.212-1.484 4.53 4.53 0 013.38 8.097 6.69 6.69 0 013.956 6.107.75.75 0 01-1.5 0 5.193 5.193 0 00-3.696-4.972l-.534-.16v-1.676l.41-.209A3.03 3.03 0 0017.29 8z" />
    </svg>
  );
}

export function ListAdd({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} viewBox="0 0 21 21" className={className} {...props}>
      <path 
        d="M3 17H10M15 16H18M18 16H21M18 16V19M18 16V13M3 12H14M3 7H14" 
      />
   </svg>
  );
}

export function ListRemove({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} viewBox="0 0 21 21" className={className} {...props}>
      <path 
        d="M3 17H10M15 16H21M3 12H14M3 7H14"
      />
   </svg>
  );
}

export function FolderAdd({ className = "h-6 w-6 -ml-0.5 -mt-0.5", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} viewBox="0 0 22 22" className={className} {...props}>
      <path d="M12 11L12 16" />
      <path d="M14.5 13.5L9.5 13.5" />
      <path d="M3 9.312C3 4.93757 3.93757 4 8.312 4H9.92963C10.5983 4 11.2228 4.3342 11.5937 4.8906L12.4063 6.1094C12.7772 6.6658 13.4017 7 14.0704 7C15.9647 7 17.8145 7 19.1258 7C20.1807 7 21.0128 7.82095 21.0029 8.8758C21.0013 9.05376 21 9.20638 21 9.312V14.688C21 19.0624 20.0624 20 15.688 20H8.312C3.93757 20 3 19.0624 3 14.688V9.312Z" />
   </svg>
  );
}

export function IndexAdd({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} viewBox="0 0 31 31" strokeWidth={2} className={className} {...props}>
      <ellipse cx="14" cy="8" rx="10" ry="5"/>
      <circle cx="24" cy="23" r="7"/>
      <line x1="24" y1="20" x2="24" y2="26"/>
      <line x1="21" y1="23" x2="27" y2="23"/>
      <line x1="24" y1="16" x2="24" y2="8"/>
      <path d="M4,8v8c0,2.8,4.5,5,10,5c1.2,0,2.3-0.1,3.4-0.3"/>
      <path d="M4,16v8c0,2.8,4.5,5,10,5c2,0,3.8-0.3,5.3-0.8"/>
   </svg>
  );
}

export function IndexRemove({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} viewBox="0 0 31 31" strokeWidth={2} className={className} {...props}>
      <circle cx="24" cy="23" r="7"/>
      <line x1="21.9" y1="20.9" x2="26.1" y2="25.1"/>
      <line x1="21.9" y1="25.1" x2="26.1" y2="20.9"/>
      <ellipse cx="14" cy="8" rx="10" ry="5"/>
      <line x1="24" y1="16" x2="24" y2="8"/>
      <path d="M4,8v8c0,2.8,4.5,5,10,5c1.2,0,2.3-0.1,3.4-0.3"/>
      <path d="M4,16v8c0,2.8,4.5,5,10,5c2,0,3.8-0.3,5.3-0.8"/>
   </svg>
  );
}

export function SearchIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} strokeWidth={2} className={className} {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

export function BooksIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} fill="currentColor" strokeWidth={0} viewBox="0 0 51 51" className={className} {...props}>
      <path d="M46.072,31.384c-0.011-0.026-0.025-0.048-0.039-0.073c-0.036-0.064-0.077-0.125-0.123-0.182 c-0.018-0.022-0.034-0.044-0.053-0.064c-0.034-0.036-0.068-0.07-0.105-0.104c-0.062-0.055-0.431-0.3-0.819-0.559 c-1.958-1.307-7.465-4.978-9.424-6.284c-0.388-0.258-0.703-0.845-0.703-1.312V3.938c0-0.401-0.19-0.777-0.512-1.017 c-0.322-0.239-0.739-0.311-1.122-0.193L15.015,8.254c-0.446,0.136-1.154,0.097-1.583-0.086l-1.094-0.467 c-0.428-0.184-0.414-0.442,0.031-0.578l15.213-4.646c0.668-0.204,1.045-0.911,0.841-1.58s-0.912-1.047-1.58-0.841L7.507,5.961 C7.454,5.982,7.429,5.994,7.403,6.005C7.338,6.031,7.276,6.062,7.217,6.097C7.205,6.104,7.191,6.108,7.178,6.116 c-0.015,0.01-0.026,0.025-0.041,0.035C7.081,6.191,7.03,6.236,6.982,6.284c-0.02,0.021-0.041,0.039-0.06,0.062 C6.864,6.412,6.813,6.485,6.77,6.562C6.716,6.659,6.683,6.748,6.658,6.838C6.651,6.864,6.648,6.89,6.642,6.916 C6.628,6.985,6.619,7.054,6.616,7.125C6.615,7.142,6.61,7.156,6.61,7.173V29.85c0,0.466-0.036,0.86-0.081,0.88l-0.081,0.036 c-0.109,0.058-0.18,0.101-0.246,0.15c-0.025,0.018-0.046,0.037-0.069,0.058c-0.056,0.049-0.107,0.103-0.154,0.161 c-0.015,0.019-0.032,0.035-0.046,0.056c-0.057,0.079-0.105,0.164-0.142,0.257c-0.006,0.015-0.008,0.03-0.014,0.045 c-0.029,0.077-0.049,0.158-0.062,0.241c-0.002,0.015-0.009,0.027-0.01,0.042c-0.002,0.018,0.002,0.036,0.001,0.054 c-0.003,0.031-0.009,0.062-0.009,0.094v7.312c0,0.393,0.182,0.762,0.493,1.002l14.766,11.391c0.226,0.175,0.499,0.264,0.773,0.264 c0.212,0,0.424-0.053,0.616-0.16l23.203-12.938c0.401-0.224,0.649-0.646,0.649-1.105v-5.766c0-0.09-0.01-0.177-0.027-0.261 C46.145,31.555,46.113,31.468,46.072,31.384z M15.4,11.625c0-0.466,0.361-0.953,0.807-1.089l15.261-4.645 c0.446-0.136,0.807,0.132,0.807,0.598v14.63c0,0.467-0.314,0.635-0.702,0.376l-1.127-0.752c-0.361-0.24-0.819-0.278-1.216-0.104 l-13.059,5.805c-0.426,0.189-0.771-0.034-0.771-0.501C15.4,25.943,15.4,11.625,15.4,11.625z M28.851,23.579 c0.425-0.189,1.085-0.134,1.473,0.125l11.43,7.62c0.388,0.259,0.368,0.644-0.045,0.86l-18.404,9.662 c-0.412,0.216-1.047,0.163-1.418-0.121l-11.789-9.001c-0.371-0.283-0.326-0.665,0.1-0.854L28.851,23.579z M9.142,9.932 c0-0.466,0.348-0.695,0.776-0.512l2.174,0.929c0.429,0.183,0.776,0.708,0.776,1.175v2.158c-1.57-0.068-2.894-0.916-3.727-1.61 L9.142,9.932L9.142,9.932z M9.142,13.152c0.931,0.671,2.22,1.323,3.727,1.372v7.633c-1.57-0.066-2.894-0.915-3.727-1.609 C9.142,20.548,9.142,13.152,9.142,13.152z M9.142,21.627c0.931,0.671,2.22,1.323,3.727,1.372v3.992c0,0.466-0.35,0.985-0.782,1.16 l-2.163,0.876c-0.432,0.175-0.782-0.061-0.782-0.527V21.627z M43.666,36.101c0,0.467-0.33,1.027-0.737,1.255L22.578,48.702 c-0.407,0.228-1.036,0.18-1.405-0.104L8.897,39.127c-0.369-0.284-0.668-0.893-0.668-1.358v-2.444c0-0.466,0.3-0.614,0.671-0.332 l12.764,9.748c0.225,0.171,0.496,0.26,0.768,0.26c0.201,0,0.403-0.048,0.588-0.146l19.899-10.447 c0.413-0.217,0.747-0.015,0.747,0.452V36.101z"/> 
      <path d="M33.81,34.064c0.072,0.049,0.155,0.073,0.239,0.073c0.072,0,0.145-0.018,0.209-0.055l4.505-2.575 c0.126-0.072,0.207-0.204,0.212-0.349c0.006-0.146-0.063-0.283-0.183-0.365l-9.011-6.192c-0.118-0.08-0.268-0.097-0.399-0.042 l-5.157,2.123c-0.143,0.059-0.243,0.191-0.259,0.346c-0.017,0.154,0.053,0.304,0.181,0.392L33.81,34.064z M29.492,25.426 l8.269,5.682l-3.692,2.11l-8.803-6.052L29.492,25.426z"/>
    </svg>
  );
}

export function LibraryIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} fill="currentColor" strokeWidth={1} viewBox="0 0 297 297" className={className} {...props}>
      <path d="M271.519,297c5.546,0,10.043-4.497,10.043-10.043V10.042C281.562,4.496,277.065,0,271.519,0H25.481 c-5.546,0-10.043,4.496-10.043,10.042v276.915c0,5.546,4.497,10.043,10.043,10.043H271.519z M230.724,184.607h-10.672v-41.45h10.672 V184.607z M261.477,112.387v72.221h-10.668v-51.492c0-5.547-4.497-10.043-10.042-10.043H210.01c-5.546,0-10.043,4.496-10.043,10.043 v51.492h-23.228l12.259-49.059c1.345-5.38-1.928-10.833-7.31-12.178c-5.374-1.337-10.831,1.928-12.177,7.31l-13.476,53.927h-10.054 l12.26-49.058c1.346-5.381-1.927-10.833-7.308-12.177c-5.382-1.345-10.832,1.926-12.177,7.307l-13.476,53.928H35.523v-72.221 H261.477z M76.948,92.302H66.276V50.853h10.672V92.302z M261.477,20.084v72.218h-89.758l-13.477-53.927 c-1.346-5.381-6.8-8.657-12.178-7.307c-5.38,1.344-8.652,6.796-7.307,12.177l12.26,49.057h-10.054L127.49,38.376 c-1.346-5.382-6.8-8.651-12.177-7.309c-5.382,1.345-8.653,6.796-7.31,12.177l12.257,49.058H97.033V40.811 c0-5.546-4.497-10.043-10.043-10.043H56.233c-5.546,0-10.042,4.497-10.042,10.043v51.491H35.523V20.084H261.477z M35.523,245.5 l7.85,31.415h-7.85V245.5z M92.324,276.915h-10.67v-41.452h10.67V276.915z M148.401,276.915h-10.672v-41.452h10.672V276.915z  M261.477,204.692v72.223h-92.991V225.42c0-5.546-4.496-10.042-10.042-10.042h-30.756c-5.546,0-10.042,4.496-10.042,10.042v51.495 h-5.236V225.42c0-5.546-4.496-10.042-10.042-10.042H71.612c-5.546,0-10.043,4.496-10.043,10.042v41.465l-10.969-43.898 c-1.346-5.383-6.801-8.656-12.178-7.309c-1.055,0.264-2.025,0.689-2.9,1.237v-12.222H261.477z" />
    </svg>
  );
}

export function LockIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} fill="currentColor" viewBox="0 0 32 32" className={className} {...props}>
      <path d="M25 12h-1v-3.816c0-4.589-3.32-8.184-8.037-8.184-4.736 0-7.963 3.671-7.963 8.184v3.816h-1c-2.206 0-4 1.794-4 4v12c0 2.206 1.794 4 4 4h18c2.206 0 4-1.794 4-4v-12c0-2.206-1.794-4-4-4zM10 8.184c0-3.409 2.33-6.184 5.963-6.184 3.596 0 6.037 2.716 6.037 6.184v3.816h-12v-3.816zM27 28c0 1.102-0.898 2-2 2h-18c-1.103 0-2-0.898-2-2v-12c0-1.102 0.897-2 2-2h18c1.102 0 2 0.898 2 2v12zM16 18c-1.104 0-2 0.895-2 2 0 0.738 0.405 1.376 1 1.723v3.277c0 0.552 0.448 1 1 1s1-0.448 1-1v-3.277c0.595-0.346 1-0.985 1-1.723 0-1.105-0.895-2-2-2z" />
    </svg>
  );
}

export function UnlockIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} fill="currentColor" viewBox="0 0 32 32" className={className} {...props}>
      <path d="M25 12.034l-14.28 0-0.518-2.321c-0.883-3.293 0.65-6.576 4.159-7.516 3.473-0.93 6.534 1.061 7.432 4.41l0.425 1.686c0.143 0.534 0.691 0.85 1.225 0.707s0.85-0.691 0.707-1.225l-0.425-1.687c-1.187-4.433-5.325-7.045-9.881-5.824-4.574 1.226-6.741 5.607-5.573 9.966l0.402 1.803h-1.673c-2.206 0-4 1.794-4 4v12c0 2.206 1.794 4 4 4h18c2.206 0 4-1.794 4-4v-12c0-2.206-1.794-4-4-4zM27 28.035c0 1.102-0.898 2-2 2h-18c-1.103 0-2-0.898-2-2v-12c0-1.102 0.897-2 2-2h18c1.102 0 2 0.898 2 2v12zM16 18.035c-1.104 0-2 0.895-2 2 0 0.738 0.405 1.376 1 1.723v3.277c0 0.552 0.448 1 1 1s1-0.448 1-1v-3.277c0.595-0.346 1-0.985 1-1.723 0-1.105-0.895-2-2-2z" />
    </svg>
  );
}

/** Small X for clearing an input. */
export function ClearIcon({ className = "h-2.5 w-2.5", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 13 13"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M2 2l8 8M10 2l-8 8" />
    </svg>
  );
}

/* ── content & actions ───────────────────────────────────────────── */

/** Chat bubble with typing dots, used as the list → chat shortcut. */
export function ChatIcon({ className = "h-4 w-4 inline", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M8 12H8.009M11.991 12H12M15.991 12H16" />
      <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 13.5997 2.37562 15.1116 3.04346 16.4525C3.22094 16.8088 3.28001 17.2161 3.17712 17.6006L2.58151 19.8267C2.32295 20.793 3.20701 21.677 4.17335 21.4185L6.39939 20.8229C6.78393 20.72 7.19121 20.7791 7.54753 20.9565C8.88837 21.6244 10.4003 22 12 22Z" />
    </svg>
  );
}

/** Open book, used for citation chips. */
export function BookIcon({ className = "h-4 w-4 flex-none", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M12 6.5V18.5" />
      <path d="M20.5 6.5V18.5" />
      <path d="M3.5 6.5V18.5" />
      <path d="M20.5 18.5C20.5 18.5 19.5 16.5 16 16.5C12.5 16.5 12 18.5 12 18.5" />
      <path d="M3.5 18.5C3.5 18.5 4.5 16.5 8 16.5C11.5 16.5 12 18.5 12 18.5" />
      <path d="M20.5 6.5C20.5 6.5 19.5 4.5 16 4.5C12.5 4.5 12 6.5 12 6.5" />
      <path d="M3.5 6.5C3.5 6.5 4.5 4.5 8 4.5C11.5 4.5 12 6.5 12 6.5" />
    </svg>
  );
}

export function TrashIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M9.1709 4C9.58273 2.83481 10.694 2 12.0002 2C13.3064 2 14.4177 2.83481 14.8295 4" />
      <path d="M20.5001 6H3.5" />
      <path d="M18.8332 8.5L18.3732 15.3991C18.1962 18.054 18.1077 19.3815 17.2427 20.1907C16.3777 21 15.0473 21 12.3865 21H11.6132C8.95235 21 7.62195 21 6.75694 20.1907C5.89194 19.3815 5.80344 18.054 5.62644 15.3991L5.1665 8.5" />
      <path d="M9.5 11L10 16" />
      <path d="M14.5 11L14 16" />
    </svg>
  );
}

/** A clipboard with a list: the scene plan. */
export function PlanIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" />
      <path d="M9 12h6M9 16h4" />
    </svg>
  );
}

export function EditIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M14.3601 4.07866L15.2869 3.15178C16.8226 1.61607 19.3125 1.61607 20.8482 3.15178C22.3839 4.68748 22.3839 7.17735 20.8482 8.71306L19.9213 9.63993M14.3601 4.07866C14.3601 4.07866 14.4759 6.04828 16.2138 7.78618C17.9517 9.52407 19.9213 9.63993 19.9213 9.63993M14.3601 4.07866L5.83882 12.5999C5.26166 13.1771 4.97308 13.4656 4.7249 13.7838C4.43213 14.1592 4.18114 14.5653 3.97634 14.995C3.80273 15.3593 3.67368 15.7465 3.41556 16.5208L2.32181 19.8021M19.9213 9.63993L11.4001 18.1612C10.8229 18.7383 10.5344 19.0269 10.2162 19.2751C9.84082 19.5679 9.43469 19.8189 9.00498 20.0237C8.6407 20.1973 8.25352 20.3263 7.47918 20.5844L4.19792 21.6782M4.19792 21.6782L3.39584 21.9456C3.01478 22.0726 2.59466 21.9734 2.31063 21.6894C2.0266 21.4053 1.92743 20.9852 2.05445 20.6042L2.32181 19.8021M4.19792 21.6782L2.32181 19.8021" />
    </svg>
  );
}

/** Filled X, for dismissing a form. */
export function CancelIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M20.7457 3.32851C20.3552 2.93798 19.722 2.93798 19.3315 3.32851L12.0371 10.6229L4.74275 3.32851C4.35223 2.93798 3.71906 2.93798 3.32854 3.32851C2.93801 3.71903 2.93801 4.3522 3.32854 4.74272L10.6229 12.0371L3.32856 19.3314C2.93803 19.722 2.93803 20.3551 3.32856 20.7457C3.71908 21.1362 4.35225 21.1362 4.74277 20.7457L12.0371 13.4513L19.3315 20.7457C19.722 21.1362 20.3552 21.1362 20.7457 20.7457C21.1362 20.3551 21.1362 19.722 20.7457 19.3315L13.4513 12.0371L20.7457 4.74272C21.1362 4.3522 21.1362 3.71903 20.7457 3.32851Z" />
    </svg>
  );
}

/** Sparkles */
export function SparklesIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} viewBox="0 0 24 24" className={className} {...props}>
      <path d="M19 3V7M17 5H21M19 17V21M17 19H21M10 5L8.53001 8.72721C8.3421 9.20367 8.24814 9.4419 8.10427 9.64278C7.97675 9.82084 7.82084 9.97675 7.64278 10.1043C7.4419 10.2481 7.20367 10.3421 6.72721 10.53L3 12L6.72721 13.47C7.20367 13.6579 7.4419 13.7519 7.64278 13.8957C7.82084 14.0233 7.97675 14.1792 8.10427 14.3572C8.24814 14.5581 8.3421 14.7963 8.53001 15.2728L10 19L11.47 15.2728C11.6579 14.7963 11.7519 14.5581 11.8957 14.3572C12.0233 14.1792 12.1792 14.0233 12.3572 13.8957C12.5581 13.7519 12.7963 13.6579 13.2728 13.47L17 12L13.2728 10.53C12.7963 10.3421 12.5581 10.2481 12.3572 10.1043C12.1792 9.97675 12.0233 9.82084 11.8957 9.64278C11.7519 9.4419 11.6579 9.20367 11.47 8.72721L10 5Z" />
    </svg>
  );
}

/** Filled tick, for confirming a form. */
export function ValidateIcon({ className = "h-4 w-4 inline", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 12 18"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M4.63 15.638a1.028 1.028 0 0 1-.79-.37L.36 11.09a1.03 1.03 0 1 1 1.58-1.316l2.535 3.043L9.958 3.32a1.029 1.029 0 0 1 1.783 1.03L5.52 15.122a1.03 1.03 0 0 1-.803.511.89.89 0 0 1-.088.004z" />
    </svg>
  );
}

/**
 * Selection tick used on cards. Hide it with `text-transparent` rather than not
 * rendering it, so the checkbox keeps its size.
 */
export function CheckIcon({ className = "h-3 w-3", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Open eye: "shown". */
export function EyeIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Struck-through eye: "hidden". */
export function EyeOffIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m3 3 18 18" />
    </svg>
  );
}

const THOUGHT_CLOUD =
  "M7.5 15.5a3.5 3.5 0 0 1-.6-6.95 4.5 4.5 0 0 1 8.3-1.6 4.25 4.25 0 0 1 1.3 8.4 3.2 3.2 0 0 1-4.5.85 3.4 3.4 0 0 1-4.5-.7z";

/** A thought bubble: the model reasons before answering. */
export function ThoughtIcon({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <path d={THOUGHT_CLOUD} />
      <circle cx="6" cy="19" r="1.4" />
      <circle cx="3.2" cy="22" r="0.6" />
    </svg>
  );
}

/** A thought bubble inside a "no" sign: reasoning is switched off. */
export function NoThoughtIcon({ className = "h-6 w-6", ...props }: IconProps) {
  return (
    <svg {...OUTLINE} className={className} {...props}>
      <circle cx="12" cy="12" r="10.5" />
      <g transform="translate(4.6 4.2) scale(0.62)" strokeWidth={2.4}>
        <path d={THOUGHT_CLOUD} />
        <circle cx="6" cy="19.5" r="1.2" />
      </g>
      <path d="m4.6 4.6 14.8 14.8" />
    </svg>
  );
}
