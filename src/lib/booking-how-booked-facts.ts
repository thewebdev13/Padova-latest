/**
 * Plan How booked lives on the Costs tab (it decides the cost lines).
 * Not its own tab. Blank stays Incomplete — never invent a preset or $0.
 */

export type BookingHowBookedFact = {
  id: string;
  label: string;
  value: string;
  incomplete?: boolean;
};

function text(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

export function bookingHowBookedCostFacts(input: {
  how_booked?: string | null;
  hotel_paid_by?: string | null;
  gds_commissionable?: string | null;
  program_rate_name?: string | null;
  program_perks?: string | null;
  source_profile_name?: string | null;
  award_program_name?: string | null;
} | null | undefined): BookingHowBookedFact[] {
  const how = text(input?.how_booked);
  const facts: BookingHowBookedFact[] = [
    {
      id: 'how',
      label: 'How booked',
      value: how || 'Incomplete',
      incomplete: !how,
    },
  ];
  if (!how) return facts;

  const extra = (id: string, label: string, value: unknown) => {
    const v = text(value);
    facts.push({
      id,
      label,
      value: v || 'Incomplete',
      incomplete: !v,
    });
  };

  if (how === 'Cash / GDS') extra('gds', 'Commissionable', input?.gds_commissionable);
  else if (how === 'Capital One') extra('profile', 'Cap1 profile', input?.source_profile_name);
  else if (how === 'Points (Padova-owned)') extra('program', 'Program', input?.award_program_name);
  else if (how === 'Hotel with commission') extra('hotel_paid', 'Hotel paid by', input?.hotel_paid_by);
  else if (how === 'Hotel at program rate (FHR)') {
    extra('program_rate', 'Program', input?.program_rate_name);
    const perks = text(input?.program_perks);
    if (perks) facts.push({ id: 'perks', label: 'Program perks', value: perks });
  }
  return facts;
}
