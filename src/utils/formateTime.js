export const formatTime = (minutes) => {
  if (typeof minutes !== "number" || isNaN(minutes) || minutes < 0) {
    return "00m";
  }

  const hrs = Math.floor(minutes / 60);
  const mins = Math.floor(minutes % 60);

  if (hrs === 0) {
    // Only show minutes
    return `${String(mins).padStart(2, "0")}m`;
  }

  // Show hours and minutes
  return `${String(hrs).padStart(2, "0")}h : ${String(mins).padStart(2, "0")}m`;
};
