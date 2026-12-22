function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstError = result.error.issues[0];
      return res.status(400).json({
        message: firstError?.message || 'Dữ liệu đầu vào không hợp lệ.',
        errors: result.error.issues,
      });
    }
    req.body = result.data;
    next();
  };
}

module.exports = { validate };
