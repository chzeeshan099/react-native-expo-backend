import mongoose from 'mongoose';

const historySchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    imageUrl: { type: String },
    dateTime: { type: String },
    mood: { type: String },
    youtubeUrl: { type: String },
}, { timestamps: true });


const History = mongoose.model('History', historySchema);

export default History;
