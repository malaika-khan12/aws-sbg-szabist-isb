// Optional: fills the site with starter copy, two recruitment positions and one sample event so you can
// click through the whole flow. Everything can be edited or deleted from the admin panel afterwards.
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Settings } from '../models/Settings.js';
import { Position } from '../models/Position.js';
import { Event } from '../models/Event.js';

await connectDB();
await Settings.getMain();
await Settings.updateOne({ key: 'main' }, { $set: {
  'homepage.hero.heading': 'Learn, build, and grow at SZABIST.',
  'homepage.hero.description': 'Free workshops, hackathons and a student community focused on cloud, AI and software development.',
  'homepage.hero.primaryCta': { text: 'Browse events', url: '/events' },
  'homepage.about.title': 'Who we are',
  'homepage.about.body': 'We are a student-led chapter of the AWS Student Builder Group programme. We run events that help students learn technology by building with it.',
  'homepage.whatWeDo': [
    { title: 'Workshops & bootcamps', description: 'Hands-on sessions on cloud, AI and web development.', icon: 'code' },
    { title: 'Hackathons', description: 'Build real projects in teams and get feedback from industry judges.', icon: 'trophy' },
    { title: 'Community', description: 'Study groups, career talks and peers who help each other grow.', icon: 'users' },
  ],
  'homepage.communityCta': { heading: 'Learn with people who build', text: 'Event updates, study help and opportunities in one WhatsApp community.', buttonText: 'Join the community' },
  'homepage.footer.text': 'AWS Student Builder Group at SZABIST — learn, build, grow.',
  'community.description': 'A student community for learning, sharing and building together.',
  'community.rules': 'Be respectful.\nNo spam or unrelated promotions.\nShare knowledge and help others.',
} });

if (!(await Position.countDocuments())) {
  await Position.create([
    { title: 'Technical Team Member', department: 'Technical', description: 'Build workshops, mentor peers and maintain our projects.', openings: 3, order: 1 },
    { title: 'Event Management Member', department: 'Events', description: 'Plan logistics and run on-ground operations for events.', openings: 2, order: 2 },
  ]);
}
if (!(await Event.exists({ slug: 'sample-intro-to-aws-workshop' }))) {
  await Event.create({
    title: 'Sample: Intro to AWS Cloud Workshop', slug: 'sample-intro-to-aws-workshop', category: 'workshop', status: 'published', phase: 'upcoming',
    date: new Date(Date.now() + 14 * 86400000), startTime: '10:00', endTime: '13:00', venue: 'SZABIST Campus — Seminar Hall',
    description: 'A sample event so you can test registration end to end. Edit or delete it in the admin panel.',
    agenda: [{ time: '10:00', title: 'Welcome & cloud basics' }, { time: '11:00', title: 'Hands-on: deploy your first app' }],
    registration: { enabled: true, maxParticipants: 50, waitlistEnabled: true },
  });
}
console.log('Demo content added.');
await mongoose.disconnect();
