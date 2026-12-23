const format = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

/** The time so many minutes after midnight. */
export const clock = (minute: number) => format.format(new Date(2026, 0, 1, 0, minute % 1440))
