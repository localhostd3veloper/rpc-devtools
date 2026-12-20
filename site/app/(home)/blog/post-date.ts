const postDateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function formatPostDate(date: string | Date) {
  return postDateFormat.format(new Date(date));
}
