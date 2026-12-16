export const PERMISSIONS = [
  'dashboard', 'events', 'registrations', 'team', 'cards', 'sponsors',
  'settings', 'recruitment', 'messages', 'media', 'users',
];

export const ROLES = ['super_admin', 'admin', 'event_manager', 'content_manager', 'recruitment_manager', 'custom'];

// Only Super Admins can open Admin users (see other admins, their roles and status). No role or extra permission grants it.
export const SUPER_ONLY = ['users'];

// Given only by ticking it for a person (Admin users > Extra permissions); no role below Super Admin includes it.
export const ASSIGN_ONLY = ['cards'];

export const ROLE_PERMISSIONS = {
  super_admin: PERMISSIONS,
  admin: PERMISSIONS.filter((p) => p !== 'users' && !ASSIGN_ONLY.includes(p)),
  event_manager: ['dashboard', 'events', 'registrations', 'messages', 'media'],
  content_manager: ['dashboard', 'settings', 'team', 'sponsors', 'messages', 'media'],
  recruitment_manager: ['dashboard', 'recruitment'],
  custom: [], // nothing by default: access comes only from the permissions ticked for that person
};

// Order here = order of groups on the public Team page
export const TEAM_CATEGORIES = [
  ['lead', 'President'],
  ['vice_president', 'Vice President & Executive'],
  ['technical', 'Technical Team'],
  ['event_management', 'Events & Operations'],
  ['social_media', 'Social Media'],
  ['outreach', 'Outreach'],
  ['creative', 'Graphic Design & Content'],
  ['marketing', 'Marketing'],
  ['sponsorship', 'Sponsorship'],
];

export const SPONSOR_CATEGORIES = ['title', 'gold', 'silver', 'bronze', 'community', 'media', 'partner'];
export const EVENT_CATEGORIES = ['workshop', 'hackathon', 'seminar', 'bootcamp', 'competition', 'meetup', 'webinar', 'other'];
export const APPLICATION_STATUSES = ['submitted', 'under_review', 'shortlisted', 'interview', 'accepted', 'rejected'];
export const MESSAGE_TYPES = ['contact', 'sponsor', 'speaker', 'judge', 'partner'];
export const MEDIA_FOLDERS = ['posters', 'banners', 'team', 'sponsors', 'gallery', 'community', 'general'];
