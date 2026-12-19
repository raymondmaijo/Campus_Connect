import { LostFoundMessage } from '../types/campus';

export const FOUND_CONFIRMATION_PREFIX = '[FOUND_IT_CONFIRMED]';

export interface ParsedFoundConfirmation {
  isFoundConfirmation: boolean;
  contactDetails: string;
  note: string;
}

export function formatFoundConfirmationMessage(contactDetails: string, note: string): string {
  const cleanContact = contactDetails.replace(/\r?\n/g, ' ').trim();
  const cleanNote = note.trim();
  return `${FOUND_CONFIRMATION_PREFIX}\nContact: ${cleanContact}\nNote: ${cleanNote}`;
}

export function parseFoundConfirmationMessage(rawMessage: string): ParsedFoundConfirmation {
  const trimmed = rawMessage.trim();
  if (!trimmed.startsWith(FOUND_CONFIRMATION_PREFIX)) {
    return {
      isFoundConfirmation: false,
      contactDetails: '',
      note: rawMessage,
    };
  }

  const lines = trimmed.slice(FOUND_CONFIRMATION_PREFIX.length).trim().split(/\r?\n/);
  let contactDetails = '';
  const noteLines: string[] = [];
  let inNote = false;

  for (const line of lines) {
    if (!inNote && /^Contact:\s*/i.test(line)) {
      contactDetails = line.replace(/^Contact:\s*/i, '').trim();
    } else if (/^Note:\s*/i.test(line)) {
      inNote = true;
      const firstNote = line.replace(/^Note:\s*/i, '').trim();
      if (firstNote) noteLines.push(firstNote);
    } else if (inNote) {
      noteLines.push(line);
    }
  }

  return {
    isFoundConfirmation: true,
    contactDetails,
    note: noteLines.join('\n').trim(),
  };
}

export function getFoundConfirmationsForReport(
  reportId: string,
  messages: LostFoundMessage[]
): Array<LostFoundMessage & { contactDetails: string; note: string }> {
  return messages
    .filter((m) => m.reportId === reportId)
    .map((m) => {
      const parsed = parseFoundConfirmationMessage(m.message);
      if (!parsed.isFoundConfirmation) return null;
      return {
        ...m,
        contactDetails: parsed.contactDetails,
        note: parsed.note,
      };
    })
    .filter(
      (item): item is LostFoundMessage & { contactDetails: string; note: string } => Boolean(item)
    );
}
