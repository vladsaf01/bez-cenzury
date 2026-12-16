import {jsx as _jsx} from "react/jsx-runtime";// Иконки плеера и меню — одним SVG-путём каждая.
const ICONS = {
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  prev: 'M6 5h2v14H6zM20 5v14l-11-7z',
  next: 'M16 5h2v14h-2zM4 5l11 7-11 7z',
  skip: 'M4 5l10 7-10 7zM16 5h2v14h-2z',
  queue: 'M4 6h12v2H4zM4 10h12v2H4zM4 14h8v2H4zM18 9v6l-4-3z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z',
  list: 'M4 6h16v2H4zM4 10h16v2H4zM4 14h10v2H4z',
  heart:
    'M12 21s-7.5-4.6-9.5-8.4C.7 9.4 2.6 6 6 6c2 0 3.2 1 2.5 1.6C9.3 6.4 10.4 6 12 6s2.7.4 3.5 1.6C14.8 7 16 6 18 6c3.4 0 5.3 3.4 3.5 6.8C19.5 16.4 12 21 12 21z',
  dislike:
    'M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z',
  close: 'M6.4 5L12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z',
  edit: 'M4 17.2V20h2.8L17 9.8 14.2 7 4 17.2zM19.7 7.3a1 1 0 0 0 0-1.4l-1.6-1.6a1 1 0 0 0-1.4 0l-1.4 1.4L18.3 8.6l1.4-1.3z',
  trash: 'M9 3h6l1 2h4v2H4V5h4l1-2zM6 8h12l-1 12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 8zm4 3v9h2v-9h-2zm4 0v9h2v-9h-2z',
  share: 'M12 3l4 4h-3v6h-2V7H8l4-4zM5 10h3v2H7v9h10v-9h-2v-2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1z',
  pin: 'M16 12V4h1V2H7v2h1v8l-2 2v2h5v6h2v-6h5v-2z',
  up: 'M12 4l8 8h-5v8H9v-8H4z',
  down: 'M12 20l-8-8h5V4h6v8h5z',
  repeat:
    'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
  shuffle:
    'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
};

export default function Icon({ name, size = 22 }) {
  return (
    _jsx('svg', { viewBox: "0 0 24 24"   , width: size, height: size, fill: "currentColor", 'aria-hidden': "true", children: 
      _jsx('path', { d: ICONS[name],} )
    })
  );
}
