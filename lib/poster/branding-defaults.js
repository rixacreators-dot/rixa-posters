export const DEFAULT_RGU_HEADER_URL = '/branding/rgu-header.png';
export const DEFAULT_INSTITUTION_NAME = 'Rathinam Global University';
export const DEFAULT_CAMPUS_ADDRESS =
  'Rathinam Techzone Campus, Eachanari, Coimbatore - 641021.';
export const DEFAULT_CAMPUS_WEBSITE = 'https://rathinamglobal.edu.in';
export const DEFAULT_CAMPUS_FOOTER = `${DEFAULT_CAMPUS_ADDRESS} | ${DEFAULT_CAMPUS_WEBSITE}`;

/**
 * Resolves branding configuration with the built-in official RGU header banner
 * and campus footer defaults whenever optional admin fields are unset.
 */
export function resolveBrandingWithDefaults(branding = null) {
  const b = branding || {};
  return {
    ...b,
    institutionName: b.institutionName || DEFAULT_INSTITUTION_NAME,
    collegeHeader: b.collegeHeader || DEFAULT_INSTITUTION_NAME,
    officialLogoUrl: b.officialLogoUrl || DEFAULT_RGU_HEADER_URL,
    address: b.address || DEFAULT_CAMPUS_ADDRESS,
    website: b.website || DEFAULT_CAMPUS_WEBSITE,
    collegeFooter: b.collegeFooter || DEFAULT_CAMPUS_FOOTER,
    primaryColor: b.primaryColor || '#159BD0',
    secondaryColor: b.secondaryColor || '#F36C21',
    accentColor: b.accentColor || '#8DBB2B',
  };
}
