import { Router } from 'express';
import mongoose from 'mongoose';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { TeamMember } from '../../models/TeamMember.js';
import { Sponsor } from '../../models/Sponsor.js';
import { Application } from '../../models/Application.js';
import { Message } from '../../models/Message.js';
import { Settings } from '../../models/Settings.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { isCloudinaryConfigured } from '../../utils/cloudinary.js';

const router = Router();

// Every number comes from the database; sections are included only if the admin has that permission.
router.get('/', asyncHandler(async (req, res) => {
  const has = (p) => req.admin.hasPermission(p);
  const s = await Settings.getMain();
  const { open, deadline } = s.recruitment;
  const out = {
    website: {
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      mediaStorage: isCloudinaryConfigured() ? 'configured' : 'not configured',
      settingsUpdatedAt: s.updatedAt,
    },
    communityMembers: s.community.memberCount ?? null, // only when an admin entered a verified figure
  };

  const jobs = [];
  if (has('events')) {
    jobs.push(Promise.all([
      Event.countDocuments(), Event.countDocuments({ phase: 'upcoming' }), Event.countDocuments({ phase: 'completed' }),
      Event.countDocuments({ status: 'published' }), Event.find().sort({ createdAt: -1 }).limit(5).select('title slug status phase date createdAt').lean(),
    ]).then(([total, upcoming, past, published, recent]) => { out.events = { total, upcoming, past, published, recent }; }));
  }
  if (has('registrations')) {
    jobs.push(Promise.all([
      Registration.countDocuments(), Registration.find().sort({ createdAt: -1 }).limit(8).populate('event', 'title').select('name email status event createdAt').lean(),
    ]).then(([total, recent]) => { out.registrations = { total, recent }; }));
  }
  // One person can have two entries (two roles); count distinct names so they're counted once
  if (has('team')) jobs.push(TeamMember.find({ active: true }).select('name').lean().then((list) => {
    out.coreTeamMembers = new Set(list.map((m) => String(m.name || m._id).toLowerCase().replace(/\s+/g, ' ').trim())).size;
  }));
  if (has('sponsors')) jobs.push(Sponsor.countDocuments({ active: true }).then((n) => { out.sponsors = n; }));
  if (has('messages')) {
    jobs.push(Promise.all([
      Message.countDocuments({ status: 'unread' }), Message.find().sort({ createdAt: -1 }).limit(5).select('type name email subject status createdAt').lean(),
    ]).then(([unread, recent]) => { out.messages = { unread, recent }; }));
  }
  if (has('recruitment')) {
    jobs.push(Promise.all([
      Application.countDocuments(), Application.find().sort({ createdAt: -1 }).limit(5).populate('position', 'title').select('name email status position createdAt').lean(),
    ]).then(([total, recent]) => {
      out.recruitment = { open: !!open && (!deadline || deadline > new Date()), deadline, totalApplications: total, recent };
    }));
  }
  await Promise.all(jobs);
  res.json(out);
}));

export default router;
