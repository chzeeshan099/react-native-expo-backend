import History from './model.js';

export const createHistory = async (req, res, next) => {
    try {
        console.log(req.body, 'req.body1212');
        const { user, imageUrl, dateTime, youtubeUrl, mood } = req.body;

        const history = new History({
            user,
            imageUrl,
            dateTime,
            youtubeUrl,
            mood,
        });
        console.log(history, 'history12');
        await history.save();
        res.status(201).json({ success: true, history });
    } catch (err) {
        next(err);
    }
};

export const getUserHistory = async (req, res, next) => {
    try {
        const { userId } = req.params;
        console.log(userId, 'reqqqqqqqq')
        const history = await History.find({ user: userId }).sort({ dateTime: -1 });
        if (!history || history.length === 0) {
            return res.status(404).json({ success: false, message: 'No history found for this user' });
        }

        res.status(200).json({ success: true, history });
    }
    catch (err) {
        next(err)
    }
}
// Delete a history by ID
export const deleteHistory = async (req, res, next) => {
    try {
        const { id } = req.params;
        console.log(id, 'idddddddddd11111');
        const history = await History.findByIdAndDelete(id);
        console.log(history, 'historyyyyyyyyyyyyyyyyyy');

        if (!history) {
            return res.status(404).json({ success: false, message: "History not found" });
        }

        res.status(200).json({ success: true, message: "History deleted successfully" });
    } catch (error) {
        console.error(error);
        next(error);
    }
};

