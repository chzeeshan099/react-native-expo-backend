import StackingPlan from "../modules/stacking/stackingPlansModel.js";

const defaultPlans = [
  {
    levelName: "Starter",
    level: 1,
    investment: 10,
    totalEarning: 20,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Basic",
    level: 2,
    investment: 20,
    totalEarning: 40,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Silver",
    level: 3,
    investment: 40,
    totalEarning: 80,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Gold",
    level: 4,
    investment: 80,
    totalEarning: 160,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Platinum",
    level: 5,
    investment: 160,
    totalEarning: 320,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Diamond",
    level: 6,
    investment: 320,
    totalEarning: 640,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Elite",
    level: 7,
    investment: 640,
    totalEarning: 1280,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Pro",
    level: 8,
    investment: 1280,
    totalEarning: 2560,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Premium",
    level: 9,
    investment: 2560,
    totalEarning: 5120,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  },
  {
    levelName: "Master",
    level: 10,
    investment: 5120,
    totalEarning: 10240,
    earned: 0,
    lossAmount: 0,
    status: "inActive",
  }
];


export async function seedStackingPlans() {
  try {
    for (const p of defaultPlans) {
      const existing = await StackingPlan.findOne({ level: p.level });
      if (!existing) {
        await StackingPlan.create(p);
        console.log(`Seeded plan level ${p.level} - ${p.levelName}`);
      } else {
        // optionally update plan fields if you want to keep DB in sync
        await StackingPlan.updateOne({ level: p.level }, { $set: p });
      }
    }
    console.log("StackingPlan seeding completed.");
  } catch (err) {
    console.error("StackingPlan seeding error:", err);
  }
}
