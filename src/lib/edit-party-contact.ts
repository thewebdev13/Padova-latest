/**
 * Plan people screens: compact Edit contact defaults (name · phone · email · WhatsApp).
 * Full Edit profile / rules keeps roles, standing deals, travel rules.
 */

export function editPartyContactDefaults(party: Record<string, unknown>): Record<string, unknown> {
  const id = String(party.party_id || party.id || '');
  const details =
    party.details && typeof party.details === 'object'
      ? (party.details as Record<string, unknown>)
      : {};
  return {
    ...party,
    party_id: id,
    contact_only: true,
    title: 'Edit contact',
    submit_label: 'Save contact',
    reason: 'Update contact details',
    whatsapp: String(details.whatsapp ?? party.whatsapp ?? ''),
  };
}

/** Person header contact line — email · phone · WhatsApp when known; never invent. */
export function personContactSubtitle(party: {
  email?: string | null;
  phone?: string | null;
  details?: { whatsapp?: string | null } | null;
}): string {
  const parts = [
    String(party.email || '').trim(),
    String(party.phone || '').trim(),
    String(party.details?.whatsapp || '').trim()
      ? `WhatsApp ${String(party.details?.whatsapp).trim()}`
      : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'No contact information';
}
