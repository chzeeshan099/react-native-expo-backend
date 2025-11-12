// models/Counter.js
import mongoose from "mongoose";

/**
 * Counter used for atomic increments (to assign unique binary positions)
 * Urdu: position assign karne ke liye atomic counter (race-condition se bachne ke liye)
 */
const counterSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.models.Counter || mongoose.model("Counter", counterSchema);
export default Counter;
