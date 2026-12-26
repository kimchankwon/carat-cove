import { cronJobs } from 'convex/server';
import { internal } from './_generated/api.js';

const crons = cronJobs();
crons.interval('close islands whose owner has gone', { hours: 1 }, internal.visits.closeStale, {});

export default crons;
