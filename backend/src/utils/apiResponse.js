// backend/src/utils/apiResponse.js
// Helpers that ensure EVERY API response has the same JSON shape:
//   { success, message, data }   – for success
//   { success, message, errors } – for errors

/**
 * 2xx success response.
 */
export const sendSuccess = (res, data = null, message = 'Success', statusCode = 200) => {
  res.status(statusCode).json({ success: true, message, data });
};

/**
 * 4xx / 5xx error response.
 */
export const sendError = (res, message = 'Something went wrong', statusCode = 500, errors = null) => {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  res.status(statusCode).json(body);
};
