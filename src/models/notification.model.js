const Joi = require("joi");

const notificationSchema = Joi.object({
  userId: Joi.string().required(),
  title: Joi.string().max(200).required(),
  body: Joi.string().max(2000).required(),
  type: Joi.string().valid("general", "alert", "reminder", "system").default("general"),
  priority: Joi.string().valid("low", "normal", "high", "urgent").default("normal"),
  placement: Joi.string().valid("feed", "popup", "banner").default("feed"),
  source: Joi.string().max(200).default("system"),
  metadata: Joi.object().default({}),
});

function validateNotificationPayload(payload) {
  const { error, value } = notificationSchema.validate(payload, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const message = error.details.map((detail) => detail.message).join(", ");
    const validationError = new Error(`Request validation failed: ${message}`);
    validationError.status = 400;
    throw validationError;
  }

  return value;
}

module.exports = {
  notificationSchema,
  validateNotificationPayload,
};
