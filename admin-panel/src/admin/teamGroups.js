export const LEADERSHIP_CATEGORIES = ['lead', 'vice_president'];

const OTHER_TEAMS = [
  ['technical', 'Technical'], ['event_management', 'Events & Operations'], ['social_media', 'Social Media'],
  ['outreach', 'Outreach'], ['creative', 'Graphic Design & Content'], ['marketing', 'Marketing'], ['sponsorship', 'Sponsorship'],
];

export const TEAM_GROUPS = [['leadership', 'Leadership'], ...OTHER_TEAMS];
const GROUP_LABELS = Object.fromEntries(TEAM_GROUPS);
const CATEGORY_ORDER = [...LEADERSHIP_CATEGORIES, ...OTHER_TEAMS.map(([category]) => category)];

export const teamGroup = (category) => LEADERSHIP_CATEGORIES.includes(category) ? 'leadership' : category;
export const teamGroupLabel = (category) => GROUP_LABELS[teamGroup(category)];
export const teamCategoryRank = (category) => {
  const index = CATEGORY_ORDER.indexOf(category);
  return index < 0 ? CATEGORY_ORDER.length : index;
};

// Historical activity contains both stored category keys and the old display labels.
export const teamGroupHistoryLabel = (value) => {
  if (['President', 'Vice President & Executive', 'VP & Executive'].includes(value)) return 'Leadership';
  return teamGroup(value) === 'leadership' ? 'Leadership' : value;
};
