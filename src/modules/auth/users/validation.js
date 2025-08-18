import Joi from 'joi';
import MESSAGES from '../../../constants/messages.js';
//login validations
export const validateLoginInputs = (data) => {
  const Schema = Joi.object({
    email: Joi.string().email().required().messages({
      'string.email': MESSAGES?.VALID_MESSAGE('Email'),
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('Email'),
    }),

    password: Joi.string().min(8).max(30).required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('Password'),
      'string.min': MESSAGES?.MIN_LIMIT_MESSAGE('Password', 8),
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
//signup validations
export const validateSignUpInputs = (data) => {
  const Schema = Joi.object({
    firstName: Joi.string().min(2).required().messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('First Name'),
      'string.min': MESSAGES?.MIN_LIMIT_MESSAGE('First Name', 2),
    }),

    lastName: Joi.string().min(2).optional().messages({
      'string.max': MESSAGES?.MIN_LIMIT_MESSAGE('Last Name', 20),
    }),

    email: Joi.string().email().required().messages({
      'string.email': MESSAGES?.VALID_MESSAGE('Email'),
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('Email'),
    }),

    password: Joi.string().min(8).max(30).required().regex(/[a-z]/).regex(/[A-Z]/).regex(/\d/).regex(/[@$!%*?&]/).messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('Password'),
      'string.min': MESSAGES?.MIN_LIMIT_MESSAGE('Password', 8),
      'string.regex': MESSAGES?.PASSWORD_FORMATE_MESSAGE,
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
//forgotPassword validations
export const validateForgotPasswordInputs = (data) => {
  const Schema = Joi.object({
    email: Joi.string().email().required().messages({
      'string.email': MESSAGES?.VALID_MESSAGE('Email'),
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('Email'),
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};
//resetPassword validations
export const validateResetPasswordInputs = (data) => {
  const Schema = Joi.object({
    newPassword: Joi.string().min(8).max(30).required().regex(/[a-z]/).regex(/[A-Z]/).regex(/\d/).regex(/[@$!%*?&]/).messages({
      'string.empty': MESSAGES?.REQUIRED_MESSAGE('New Password'),
      'string.min': MESSAGES?.MIN_LIMIT_MESSAGE('New Password', 8),
      'string.regex': MESSAGES?.PASSWORD_FORMATE_MESSAGE,
    }),
  });

  const result = Schema.validate(data);
  return {
    error: result?.error,
    msg: result?.error ? result?.error.details[0]?.message : null,
  };
};