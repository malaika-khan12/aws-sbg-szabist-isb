import { Router } from 'express';
import { requireAuth, can } from '../../middleware/auth.js';
import { recordActivity } from '../../middleware/activity.js';
import dashboard from './dashboard.js';
import events from './events.js';
import registrations from './registrations.js';
import team from './team.js';
import cards from './cards.js';
import sponsors from './sponsors.js';
import settings from './settings.js';
import recruitment from './recruitment.js';
import messages from './messages.js';
import media from './media.js';
import users from './users.js';
import { AppError } from '../../utils/AppError.js';

const router = Router();
router.use(requireAuth); // everything below needs a valid session
router.use(recordActivity); // every change (and export) is kept for Super Admins: Admin users > Activity

router.use('/dashboard', can('dashboard'), dashboard);
router.use('/events', can('events'), events);
router.use('/registrations', can('registrations'), registrations);
router.use('/team', can('team'), team);
router.use('/cards', can('cards'), cards);
router.use('/sponsors', can('sponsors'), sponsors);
router.use('/settings', settings); // permission checked per section inside
router.use('/recruitment', can('recruitment'), recruitment);
router.use('/messages', can('messages'), messages);
router.use('/media', can('media'), media);
// Admin users: Super Admins manage everything; Admins may only see the list and add accounts below Super Admin
const adminAccounts = (req, res, next) => (['super_admin', 'admin'].includes(req.admin?.role) ? next() : next(new AppError('You do not have permission to do this', 403)));
router.use('/users', adminAccounts, users);

export default router;
