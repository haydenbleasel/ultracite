// Copied from https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Support/SupportForm.utils.tsx (Apache-2.0).
// The attachments are left out. `calls` is ours.

export const formatMessage = ({
  message,
  error,
}: {
  message: string
  error: string | null | undefined
}) => {
  const errorString = error != null ? `\n\nError: ${error}` : ''

  return `${message}${errorString}`
}

export const calls = {
  null: () => formatMessage({ message: 'Help', error: null }),
  undefined: () => formatMessage({ message: 'Help', error: undefined }),
  '""': () => formatMessage({ message: 'Help', error: '' }),
  'an error': () => formatMessage({ message: 'Help', error: 'timed out' }),
}
