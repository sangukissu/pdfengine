// Hairline Icons · MIT License
// Copyright (c) 2026 Hairline UI · https://hairlineui.com/icons

import { HairlineLiveIcon, type LiveIconProps } from './icon-live';

const body = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M11.65 7 L12.35 7 C17.17 7 18 7.66 18 11.65 L18 12.35 C18 17.17 17.17 18 12.35 18 L11.65 18 C7.66 18 7 17.17 7 12.35 L7 11.65 C7 7.66 7.66 7 11.65 7 Z" fill="#000" stroke="#000" stroke-width="4.75" stroke-linejoin="round"/></mask><g mask="url(#__ID__0)"><path d="M7.65 2 L8.35 2 C12.34 2 13 2.82 13 7.65 L13 8.35 C13 12.34 12.34 13 8.35 13 L7.65 13 C2.82 13 2 12.34 2 8.35 L2 7.65 C2 2.82 2.82 2 7.65 2 Z" class="lv-back"/></g><path d="M11.65 7 L12.35 7 C17.17 7 18 7.66 18 11.65 L18 12.35 C18 17.17 17.17 18 12.35 18 L11.65 18 C7.66 18 7 17.17 7 12.35 L7 11.65 C7 7.66 7.66 7 11.65 7 Z"/><path d="M9.5 12.25 L10.6 13.43 C11.07 14.03 11.86 13.96 12.26 13.29 L14.87 10.25" class="lv-draw" pathLength="1"/>';

/** Copy, live. Copy → Copied. Pass active to play the change. */
export function LiveCopyIcon(props: LiveIconProps) {
  return <HairlineLiveIcon {...props} body={body} />;
}
