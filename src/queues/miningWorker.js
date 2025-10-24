// import { Worker } from 'bullmq';
// import { connection } from './miningQueue.js';
// import User from '../modules/auth/users/model.js';
// import { io } from '../server.js';

// const worker = new Worker(
//   'miningQueue',
//   async (job) => {
//     console.log('👷 Processing job:', job.name, 'with data:', job.data);
//     const { userId } = job.data;
//     const user = await User.findById(userId);

//     if (user && user.status === 'active') {
//       user.status = 'inactive';
//       await user.save();

//       io.emit('statusUpdated', { userId, status: 'inactive' });
//       console.log(`⏳ User ${user._id} set to inactive`);
//     }
//   },
//   { connection }
// );

// worker.on('completed', (job) => {
//   console.log(`✅ Job ${job.id} completed`);
// });

// worker.on('failed', (job, err) => {
//   console.error(`❌ Job ${job?.id} failed:`, err);
// });
