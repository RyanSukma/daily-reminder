import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const baseProps: IconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 20 20',
  fill: 'none',
  'aria-hidden': true,
}

export function TodayIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M2.5 14.5H17.5M5.5 14.5A4.5 4.5 0 0 1 14.5 14.5M10 3.5V6M4.7 6.2L6.4 7.9M15.3 6.2L13.6 7.9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function TaskLedgerIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="4" width="3.5" height="3.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M9.5 5.75H17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
      <rect x="3" y="12" width="3.5" height="3.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M9.5 13.75H17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    </svg>
  )
}

export function SettingsSlidersIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M3 6.5H17M3 13.5H17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
      <rect
        x="6.5"
        y="4.25"
        width="3"
        height="4.5"
        fill="var(--bg-canvas)"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <rect
        x="11"
        y="11.25"
        width="3"
        height="4.5"
        fill="var(--bg-canvas)"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  )
}

export function SidebarToggleIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="2.75" y="3.25" width="14.5" height="13.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M7.5 3.5V16.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M4.5 10.5L8.25 14.25L15.75 6.25"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M10 4V16M4 10H16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" />
    </svg>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M5 5L15 15M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="8.75" cy="8.75" r="5" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M12.5 12.5L16.5 16.5"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function GripIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="6" y="4" width="2" height="2" fill="currentColor" />
      <rect x="12" y="4" width="2" height="2" fill="currentColor" />
      <rect x="6" y="9" width="2" height="2" fill="currentColor" />
      <rect x="12" y="9" width="2" height="2" fill="currentColor" />
      <rect x="6" y="14" width="2" height="2" fill="currentColor" />
      <rect x="12" y="14" width="2" height="2" fill="currentColor" />
    </svg>
  )
}

export function GoalFlagIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M4.5 3.5V16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
      <path
        d="M4.5 4.25H15.25L13.25 7.5L15.25 10.75H4.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="miter"
      />
    </svg>
  )
}

export function ReviewJournalIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3.5" y="3" width="13" height="14" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M7 7H13M7 10.25H13M7 13.5H10.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
      />
    </svg>
  )
}
