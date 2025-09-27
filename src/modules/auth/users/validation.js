import Joi from 'joi';
import MESSAGES from '../../../constants/messages.js';
//getNonce validations
export const validateGetNonceInputs = (data) => {
  const Schema = Joi.object({
    walletAddress: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('walletAddress'),
    }),
    ref: Joi.string().allow(null, '').messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('referredBy'),
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};

export const validateVerifySignatureInputs = (data) => {
  const Schema = Joi.object({
    walletAddress: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('walletAddress'),
    }),
    signature: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('signature'),
    }),

  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
export const validateReferralsAtLevelInputs = (data) => {
  const Schema = Joi.object({
    walletAddress: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('walletAddress'),
    }),
    level: Joi.number()
      .min(1)
      .max(15)
      .required()
      .messages({
        "number.base": MESSAGES?.MUST_MESSAGE("level", "number"),
        "number.min": MESSAGES?.MIN_LIMIT_MESSAGE("level", 1),
        "number.max": MESSAGES?.MAX_LIMIT_MESSAGE("level", 15),
        "any.required": MESSAGES?.REQUIRED_MESSAGE("level"),
      }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
export const validateUpdateUserImageInputs = (data) => {
  const Schema = Joi.object({
    imageUrl: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('imageUrl'),
    }),
    userID: Joi.string().required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('userID'),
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
