const Joi = require("joi");

const email = Joi.string().email().max(254).lowercase().trim().required();
// bcrypt ignores everything after 72 bytes, so longer passwords are refused.
const newPassword = Joi.string()
  .min(8)
  .max(72, "utf8")
  .pattern(/[a-z]/, "lowercase letter")
  .pattern(/[A-Z]/, "uppercase letter")
  .pattern(/\d/, "digit")
  .pattern(/[^A-Za-z0-9]/, "symbol")
  .required();
const password = Joi.string().max(200).required();

const schemas = {
  signup: Joi.object({
    name: Joi.string().trim().min(2).max(40).required(),
    email,
    password: newPassword,
  }),
  login: Joi.object({ email, password }),
  updatePassword: Joi.object({ currentPassword: password, newPassword }),
};

function validate(schema) {
  return (req, res, next) => {
    const { value, error } = schema.validate(req.body ?? {});
    if (error) return res.status(422).json({ error: error.message });
    req.body = value;
    next();
  };
}

module.exports = { schemas, validate };
