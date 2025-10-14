import Plan from "./Plan_model.js";

export const generatePlans = () => {
  const planNames = [
    "Beginner",
    "Influencer",
    "Achiever",
    "Ambassador",
    "Pioneer",
    "Mentor",
    "Champion",
    "Director",
    "Titan",
    "Icon",
    "Legend",
    "Emperor",
    "Conqueror",
    "Chancellor",
    "Creator",
  ];

  return Array.from({ length: 15 }, (_, i) => {
    const level = i + 1;
    const basePrice = 5 * Math.pow(2, i); // 5, 10, 20, 40, 80, 160, 320...
    const teamMembers = Math.pow(2, level); // 2, 4, 8, 16, 32, 64...
    const maxIncome = basePrice * teamMembers; // Max possible income from this level
    const upgradeAmount = basePrice * 2; // Amount needed for next upgrade
    const netProfit = maxIncome - upgradeAmount; // same pattern as old code

    return {
      level,
      name: planNames[i],
      price: basePrice,
      teamMembers,
      maxIncome,
      upgradeAmount,
      netProfit,
      dailyReleaseAmount: 2, // $2 daily release for remaining members
      levelUpgradeThreshold: 2, // Number of first members needed for auto upgrade
      uplineDistribution: level, // Which upline level gets the income
      isActive: true,
    };
  });
};

export const reseedPlans = async () => {
  try {
    // Delete existing plans
    await Plan.deleteMany({});

    const plans = generatePlans();
    for (const plan of plans) {
      await Plan.create(plan);
      console.log(`✅ Plan created: Level ${plan.level} - ${plan.name}`);
    }

    console.log("🎉 Binary plans seeding complete!");
    console.log("Summary of created plans:");
    console.table(
      plans.map((p) => ({
        level: p.level,
        name: p.name,
        price: `$${p.price}`,
        teamMembers: p.teamMembers,
        maxIncome: `$${p.maxIncome}`,
        upgradeAmount: `$${p.upgradeAmount}`,
        netProfit: `$${p.netProfit}`,
      }))
    );
  } catch (error) {
    console.error("❌ Error seeding binary plans:", error);
  }
};
