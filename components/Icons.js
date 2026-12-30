// Inline SVG icons (stroke style, 24 viewBox). No emoji in the UI.
const p = (props) => ({
  width: props.size || 20,
  height: props.size || 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
});

export function IconLogo({ size = 26, light = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="url(#sa-g)" />
      <defs>
        <linearGradient id="sa-g" x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <path d="M16 6a5 5 0 0 1 5 5v3.2l1.2 2.8H9.8L11 14.2V11a5 5 0 0 1 5-5Z" fill="#fff" />
      <path d="M13.4 20.2a2.8 2.8 0 0 0 5.2 0" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <circle cx="16" cy="8.6" r="1" fill="#fff" />
    </svg>
  );
}

export const IconHome = (props) => (
  <svg {...p(props)}><path d="m3 10.5 9-7 9 7V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1Z" /></svg>
);
export const IconUsers = (props) => (
  <svg {...p(props)}><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-2.8 2.8-4.2 5.5-4.2s4.9 1.4 5.5 4.2M16 5.4a3.2 3.2 0 0 1 0 5.6M17.8 14.9c1.5.7 2.5 2 2.8 4.1" /></svg>
);
export const IconSend = (props) => (
  <svg {...p(props)}><path d="M21 3 10.2 13.8M21 3l-6.8 18-3.9-7.4L3 9.8Z" /></svg>
);
export const IconBell = (props) => (
  <svg {...p(props)}><path d="M6 9a6 6 0 0 1 12 0c0 4 1.2 5.4 1.2 5.4H4.8S6 13 6 9ZM10 18a2.2 2.2 0 0 0 4 0" /></svg>
);
export const IconKey = (props) => (
  <svg {...p(props)}><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M8 10.5h8M8 14h4" /></svg>
);
export const IconGear = (props) => (
  <svg {...p(props)}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8" /></svg>
);
export const IconPlus = (props) => (
  <svg {...p(props)}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconSearch = (props) => (
  <svg {...p(props)}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
);
export const IconMail = (props) => (
  <svg {...p(props)}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
);
export const IconChat = (props) => (
  <svg {...p(props)}><path d="M21 12a8 8 0 0 1-8 8c-1.3 0-2.6-.3-3.7-.9L4 20l.9-5.3A8 8 0 1 1 21 12Z" /><path d="M8.5 10.5h7M8.5 13.5h4" /></svg>
);
export const IconRenew = (props) => (
  <svg {...p(props)}><path d="M20 12a8 8 0 1 1-2.3-5.7M20 3v4h-4" /></svg>
);
export const IconEdit = (props) => (
  <svg {...p(props)}><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17Z" /><path d="m13.5 6.5 3 3" /></svg>
);
export const IconTrash = (props) => (
  <svg {...p(props)}><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg>
);
export const IconX = (props) => (
  <svg {...p(props)}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconCheck = (props) => (
  <svg {...p(props)}><path d="m4.5 12.5 5 5 10-11" /></svg>
);
export const IconDownload = (props) => (
  <svg {...p(props)}><path d="M12 4v11m0 0 4-4m-4 4-4-4M4 19h16" /></svg>
);
export const IconUpload = (props) => (
  <svg {...p(props)}><path d="M12 15V4m0 0 4 4m-4-4L8 8M4 19h16" /></svg>
);
export const IconAlert = (props) => (
  <svg {...p(props)}><path d="M12 4 2.8 20h18.4ZM12 10v4.5M12 17.4v.1" /></svg>
);
export const IconClock = (props) => (
  <svg {...p(props)}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
);
export const IconPlay = (props) => (
  <svg {...p(props)} fill="currentColor" stroke="none"><path d="M7 4.8v14.4L19 12Z" /></svg>
);
export const IconShield = (props) => (
  <svg {...p(props)}><path d="M12 3 5 5.6v5.6c0 4.6 3 7.9 7 9.3 4-1.4 7-4.7 7-9.3V5.6Z" /><path d="m9 11.8 2.2 2.2 4-4.2" /></svg>
);
export const IconDatabase = (props) => (
  <svg {...p(props)}><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" /></svg>
);
