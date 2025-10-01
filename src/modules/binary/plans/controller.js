import Plan from "./model.js";

const plans = [
  { name: 'Beginner', teamMembers: 2, totalIncome: 10, upgrade: 10, netProfit: 0, loss: 0, directMembers: 0 },
  { name: 'Influencer', teamMembers: 4, totalIncome: 40, upgrade: 20, netProfit: 20, loss: 0, directMembers: 1 },
  { name: 'Achiever', teamMembers: 8, totalIncome: 160, upgrade: 40, netProfit: 120, loss: 0, directMembers: 5 },
  { name: 'Ambassador', teamMembers: 16, totalIncome: 640, upgrade: 80, netProfit: 560, loss: 0, directMembers: 10 },
  { name: 'Pioneer', teamMembers: 32, totalIncome: 2560, upgrade: 160, netProfit: 2400, loss: 0, directMembers: 10 },
  { name: 'Mentor', teamMembers: 64, totalIncome: 10240, upgrade: 320, netProfit: 9920, loss: 0, directMembers: 20 },
  { name: 'Champion', teamMembers: 128, totalIncome: 40960, upgrade: 640, netProfit: 40320, loss: 0, directMembers: 20 },
  { name: 'Director', teamMembers: 256, totalIncome: 163840, upgrade: 1280, netProfit: 162560, loss: 0, directMembers: 20 },
  { name: 'Titan', teamMembers: 512, totalIncome: 655360, upgrade: 2560, netProfit: 652800, loss: 0, directMembers: 20 },
  { name: 'Icon', teamMembers: 1024, totalIncome: 2621440, upgrade: 5120, netProfit: 2616320, loss: 0, directMembers: 20 },
  { name: 'Legend', teamMembers: 2048, totalIncome: 10485760, upgrade: 10240, netProfit: 10475520, loss: 0, directMembers: 40 },
  { name: 'Emperor', teamMembers: 4096, totalIncome: 41943040, upgrade: 20480, netProfit: 41922560, loss: 0, directMembers: 40 },
  { name: 'Conqueror', teamMembers: 8192, totalIncome: 167772160, upgrade: 40960, netProfit: 167731200, loss: 0, directMembers: 40 },
  { name: 'Chancellor', teamMembers: 16384, totalIncome: 671088640, upgrade: 81920, netProfit: 671006720, loss: 0, directMembers: 40 },
  { name: 'Creator', teamMembers: 32768, totalIncome: 2684354560, upgrade: 163840, netProfit: 2684190720, loss: 0, directMembers: 40 }
];


export const seedPlansIfEmpty = async () => {
    const count = await Plan.countDocuments();
    if (count === 0) {
        await Plan.insertMany(plans);
        console.log("✅ Default Plans Seeded");
    } else {
        console.log("ℹ️ Plans already exist, skipping seed");
    }
};
