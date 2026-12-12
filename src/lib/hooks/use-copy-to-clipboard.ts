/** Copies text to the clipboard; resolves once it is there. */
export const useCopyToClipboard = () => (text: string) => navigator.clipboard.writeText(text);
