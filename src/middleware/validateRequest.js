import { apiError } from '../utils/apiErrorHandler.js';

// middleware/validateRequest.js
export const validateRequest = (validateFn, context) => {
    return (req, res, next) => {
        const { error, msg } = validateFn(req.body);
        if (error) return next(apiError?.badRequest(msg, context));
        next();
    };
};
