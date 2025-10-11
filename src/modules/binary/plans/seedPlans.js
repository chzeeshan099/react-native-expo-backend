import Plan from "./Plan_model.js";

export const generatePlans = () => {
  return [
    { level: 1, name: 'Beginner', teamMembers: '2', totalIncome: '10', upgrade: '10', singleUserUpgradeAmount: '5', netProfit: '0', loss: '0', directMembers: 0 },
    { level: 2, name: 'Influencer', teamMembers: '4', totalIncome: '40', upgrade: '20', singleUserUpgradeAmount: '10', netProfit: '20', loss: '0', directMembers: 1 },
    { level: 3, name: 'Achiever', teamMembers: '8', totalIncome: '160', upgrade: '40', singleUserUpgradeAmount: '20', netProfit: '120', loss: '0', directMembers: 5 },
    { level: 4, name: 'Ambassador', teamMembers: '16', totalIncome: '640', upgrade: '80', singleUserUpgradeAmount: '40', netProfit: '560', loss: '0', directMembers: 10 },
    { level: 5, name: 'Pioneer', teamMembers: '32', totalIncome: '2,560', upgrade: '160', singleUserUpgradeAmount: '80', netProfit: '2,400', loss: '0', directMembers: 10 },
    { level: 6, name: 'Mentor', teamMembers: '64', totalIncome: '10,240', upgrade: '320', singleUserUpgradeAmount: '160', netProfit: '9,920', loss: '0', directMembers: 20 },
    { level: 7, name: 'Champion', teamMembers: '128', totalIncome: '40,960', upgrade: '640', singleUserUpgradeAmount: '320', netProfit: '40,320', loss: '0', directMembers: 20 },
    { level: 8, name: 'Director', teamMembers: '256', totalIncome: '163,840', upgrade: '1,280', singleUserUpgradeAmount: '640', netProfit: '162,560', loss: '0', directMembers: 20 },
    { level: 9, name: 'Titan', teamMembers: '512', totalIncome: '655,360', upgrade: '2,560', singleUserUpgradeAmount: '1,280', netProfit: '652,800', loss: '0', directMembers: 20 },
    { level: 10, name: 'Icon', teamMembers: '1,024', totalIncome: '2,621,440', upgrade: '5,120', singleUserUpgradeAmount: '2,560', netProfit: '2,616,320', loss: '0', directMembers: 20 },
    { level: 11, name: 'Legend', teamMembers: '2,048', totalIncome: '10,485,760', upgrade: '10,240', singleUserUpgradeAmount: '5,120', netProfit: '10,475,520', loss: '0', directMembers: 40 },
    { level: 12, name: 'Emperor', teamMembers: '4,096', totalIncome: '41,943,040', upgrade: '20,480', singleUserUpgradeAmount: '10,240', netProfit: '41,922,560', loss: '0', directMembers: 40 },
    { level: 13, name: 'Conqueror', teamMembers: '8,192', totalIncome: '167,772,160', upgrade: '40,960', singleUserUpgradeAmount: '20,480', netProfit: '167,731,200', loss: '0', directMembers: 40 },
    { level: 14, name: 'Chancellor', teamMembers: '16,384', totalIncome: '671,088,640', upgrade: '81,920', singleUserUpgradeAmount: '40,960', netProfit: '671,006,720', loss: '0', directMembers: 40 },
    { level: 15, name: 'Creator', teamMembers: '32,768', totalIncome: '2,684,354,560', upgrade: '163,840', singleUserUpgradeAmount: '81,920', netProfit: '2,684,190,720', loss: '0', directMembers: 40 },
  ];
};


export const reseedPlans = async () => {
  try {
    const plans = generatePlans();
    for (const plan of plans) {
        // commas remove karo har numeric string se
      plan.teamMembers = plan.teamMembers.replace(/,/g, '');
      plan.totalIncome = plan.totalIncome.replace(/,/g, '');
      plan.upgrade = plan.upgrade.replace(/,/g, '');
      plan.singleUserUpgradeAmount = plan.singleUserUpgradeAmount.replace(/,/g, '');
      plan.netProfit = plan.netProfit.replace(/,/g, '');

      // Agar schema mein number chahiye toh string ko number mein bhi convert karo:
      plan.teamMembers = Number(plan.teamMembers);
      plan.totalIncome = Number(plan.totalIncome);
      plan.upgrade = Number(plan.upgrade);
      plan.singleUserUpgradeAmount = Number(plan.singleUserUpgradeAmount);
      plan.netProfit = Number(plan.netProfit);
      await Plan.updateOne(
        { level: plan.level },
        { $set: plan },
        { upsert: true } // agar plan nahi hai to create, warna update
      );
      console.log(`✅ Plan upserted: Level ${plan.level}`);
    }
    console.log("🎉 Plans seeding complete!");
  } catch (error) {
    console.error("❌ Error seeding plans:", error);
  }
};
