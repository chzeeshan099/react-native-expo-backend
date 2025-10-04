import Joi from 'joi';
import MESSAGES from '../../../constants/messages.js';
//mining api validations
export const validateBuyPlansInputs = (data) => {
    const Schema = Joi.object({
        userId: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('userId'),
        }),
        planId: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('planId'),
        }),
        clientAmount: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('clientAmount'),
        }),
        paymentId: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('paymentId'),
        }),
    });

    const result = Schema.validate(data);
    return {
        error: result?.error,
        msg: result?.error ? result?.error.details[0]?.message : null,
    };
};