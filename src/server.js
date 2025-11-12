import dotenv from 'dotenv';
// import './cron-jobs/autoInactive.js';
// import './cron-jobs/resetTodayIncome.js';
// import './cron-jobs/dailyDirectIncome.js';
import connectDB from './config/db.js';
import app from './app.js';
import http from 'http';
import { Server } from 'socket.io';
// import Plan from './modules/binary/plans/Plan_model.js';
// import { generatePlans } from './modules/binary/plans/seedPlans.js';
// import { reseedPlans } from './modules/binary/plans/seedPlans.js';
import { seedStackingPlans } from './seed/stackingSeedPlans.js';
import stakingQueue from './queues/stakingQueue.js';


dotenv.config();
connectDB();

const PORT = process.env.PORT || 5001;

// STEP 1: HTTP server manually create kiya
const server = http.createServer(app);

// STEP 2: Socket.IO server attach kiya
const io = new Server(server, { cors: { origin: '*' } });

// STEP 3: Socket.IO connection handle kiya
io.on('connection', (socket) => {
  console.log("✅ New client connected:", socket.id);

  // Client join karega apna userId ke saath
  socket.on('join', (userId) => {
    socket.join(userId); // room join karega userId ke naam se
    console.log(`📌 User joined room: ${userId}`);
  });

  socket.on('disconnect', () => {
    console.log("❌ Client disconnected:", socket.id);
  });
});
///////////////////////////////////////////////
(async () => {
  try {
    // 🕛 Schedule daily staking release at 12:00 AM
    await stakingQueue.add(
      "daily-staking-job",
      {},
      { repeat: { cron: "0 0 * * *" } } 
    );
    console.log("✅ Scheduled daily staking job at 12:00 AM");
  } catch (err) {
    console.error("❌ Failed to schedule staking job:", err);
  }
})();
///////////////////////////////////////////////

// STEP 4: HTTP + WebSocket dono ke liye listen
export { io };
server.listen(PORT, async () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  await seedStackingPlans(); // 🔹 Auto seed your plans here});
  // await reseedPlans(); // 🔹 Auto seed your plans here});
})