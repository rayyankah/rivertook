// What the law asks, place by place. Every rule names its source. The page reports facts and never says who owns land.
const day = 86400000, YEAR = 365.25 * day;
export const span = (lost, back) => ({
  least: Math.max(0, (new Date(back.after) - new Date(lost.before)) / YEAR),
  most: (new Date(back.before) - new Date(lost.after)) / YEAR
});

export const PLACES = {
  none: { name: 'Another place', sources: [], read: () => [['note', 'We have no rule on file for this place. The dates above still stand on their own. Ask a local lawyer or land office which of them matter.']] },
  us: {
    name: 'United States',
    sources: [['Oklahoma v. Texas, 260 U.S. 606 (1922), pages 636 to 638', 'https://www.govinfo.gov/content/pkg/USREPORTS-260/pdf/USREPORTS-260-606.pdf'], ['Moving Water, Texas Real Estate Research Center (2022)', 'https://trerc.tamu.edu/wp-content/uploads/files/PDFs/Articles/2361.pdf']],
    read: ({ lost }) => {
      const w = lost.how?.word;
      return [
        ['rule', 'If a river wears a bank away, the boundary moves with the river, even when the bank falls in fast. If the river leaves its bed and cuts a new one, the boundary stays where the old river was.'],
        how(lost),
        ...(w === 'washed away' ? [['no', 'That is the first case, so under this rule the boundary moved with the river and the land went with it.']]
          : w === 'new bed' ? [['yes', 'That is the second case, so under this rule the boundary stays where the old river was.']] : []),
        ['note', 'This is the general rule. States have their own exceptions, and whoever claims the change has to prove it.']];
    }
  },
  ca: {
    name: 'Canada',
    sources: [['ABlawg on Andriet v. County of Strathcona and Chuckry v. The Queen', 'https://ablawg.ca/2008/03/26/andriet-v-county-of-strathcona-no-20-court-of-appeal-conjures-a-creative-accretion-approach/']],
    read: ({ lost }) => [
      ['rule', 'If your title names the river bank as the boundary, the boundary moves as the river slowly moves. If your title gives a fixed line, it does not.'],
      how(lost), ['note', 'Read the words on the title first. They decide which rule applies.']]
  },
  ph: {
    name: 'Philippines',
    sources: [['Civil Code, articles 457, 459, 461 and 463', 'https://lawphil.net/statutes/repacts/ra1949/ra_386_1949.html']],
    read: ({ lost }) => [
      ['rule', 'Land that a river slowly adds belongs to the owner of that bank. If the river splits and cuts a piece off, the owner keeps it. If it takes a new course, the owners who lost land share the old bed.'],
      how(lost),
      ['note', 'A piece that is torn off and carried to another estate must be removed within two years.']]
  },
  bd: {
    name: 'Bangladesh',
    sources: [['State Acquisition and Tenancy Act 1950, section 86', 'https://bdlaws.minlaw.gov.bd/act-print-241/section-print-7064.html'], ['Civil Appeal No. 364 of 2002, Appellate Division', 'https://supremecourt.gov.bd/resources/documents/668217_Civil_Appeal_No_364_of_2002.pdf']],
    read: ({ lost, back }) => {
      const out = [['rule', 'Land that a river takes after 13 July 1994 stays the owner’s if it comes back in the same place within 30 years.']], cut = '1994-07-13';
      if (lost.before <= cut) return [...out, ['no', 'This land was lost before that day, so this right does not cover it.']];
      if (lost.after < cut) return [...out, ['unsure', 'The loss falls in the months around that day. The pictures cannot say which side of it.']];
      out.push(['yes', 'The land was lost after that day.']);
      if (!back) return [...out, ['note', `It has not come back in the pictures. The 30 years end between ${+lost.after.slice(0, 4) + 30} and ${+lost.before.slice(0, 4) + 30}.`], LIMIT];
      const s = span(lost, back);
      out.push(s.most <= 30 ? ['yes', 'It came back within 30 years.'] : s.least > 30 ? ['no', 'It was gone for more than 30 years.'] : ['unsure', 'The pictures cannot say whether it was back within 30 years.']);
      return [...out, LIMIT];
    }
  }
};
const LIMIT = ['note', 'One family can hold at most 60 bighas in total. Land raised by government works is not covered.'];
function how(lost) {
  const w = lost.how?.word;
  if (w === 'new bed') return ['here', 'The pictures show a new bed: the land between the old river and this field was still standing.'];
  if (w === 'washed away') return ['here', 'The pictures show the bank being washed away up to this field.'];
  return ['unsure', 'The pictures cannot say whether the bank washed away or the river cut a new bed.'];
}
