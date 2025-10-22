import Joi from 'joi';
import MESSAGES from '../../constants/messages.js';
//mining api validations
export const validateMiningInputs = (data) => {
    const Schema = Joi.object({
        userId: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('userId'),
        }),
        amount: Joi.number().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('amount'),
        }),
        miningTime: Joi.date().iso().required().messages({
            'date.base': MESSAGES?.VALID_MESSAGE('miningTime'),
            'date.format': MESSAGES?.VALID_MESSAGE('miningTime'),
            'any.required': MESSAGES?.REQUIRED_MESSAGE('miningTime'),
        }),
        feeTxHash: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('feeTxHash'),
        }),
        walletAddress: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('walletAddress'),
        }),
    });

    const result = Schema.validate(data);
    return {
        error: result?.error,
        msg: result?.error ? result?.error.details[0]?.message : null,
    };
};

export const validateGetTeamStatsInputs = (data) => {
  const Schema = Joi.object({
    walletAddress: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('walletAddress'),
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
export const validateAllStackingPlansWithTeamData = (data) => {
  const Schema = Joi.object({
      userId: Joi.string().required().messages({
            'string.empty': MESSAGES?.REQUIRED_MESSAGE('userId'),
        }),
    walletAddress: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('walletAddress'),
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
