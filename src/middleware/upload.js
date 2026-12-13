const path = require('path');
const os = require('os');
const multer = require('multer');
const { UPLOAD, HTTP } = require('../config/constants');
const { apiError } = require('../utils/apiError');

const uploadMaxFileSizeMb = Number(process.env.UPLOAD_MAX_FILE_SIZE_MB) || 20;

const storage = multer.diskStorage({
  destination: os.tmpdir(),
  filename(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const name = `policies-${Date.now()}-${Math.random().toString(16).slice(2)}${extension}`;
    callback(null, name);
  },
});

/**
 * @param {import('express').Request} req
 * @param {Express.Multer.File} file
 * @param {import('multer').FileFilterCallback} callback
 */
function fileFilter(req, file, callback) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (!UPLOAD.ALLOWED_EXTENSIONS.includes(extension)) {
    callback(apiError('File must be an xlsx, xls, or csv', HTTP.BAD_REQUEST));
    return;
  }

  callback(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    files: 1,
    fileSize: uploadMaxFileSizeMb * 1024 * 1024,
  },
});

module.exports = upload.single(UPLOAD.FIELD_NAME);
