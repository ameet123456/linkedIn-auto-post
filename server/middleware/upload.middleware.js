const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
const MAX_IMAGE_SIZE_MB = Number(process.env.MAX_IMAGE_SIZE_MB) || 5;

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES[file.mimetype] || path.extname(file.originalname) || '';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_TYPES[file.mimetype]) {
    return cb(new Error('INVALID_IMAGE_TYPE'));
  }
  cb(null, true);
}

const uploadImage = multer({
  storage,
  fileFilter,
  limits: {
    files: 1, // only one image
    fileSize: MAX_IMAGE_SIZE_MB * 1024 * 1024,
  },
});

// Wraps multer's single-file upload for the "image" field with readable,
// consistent JSON error responses instead of throwing raw multer errors.
function handleSingleImageUpload(req, res, next) {
  uploadImage.single('image')(req, res, (err) => {
    if (!err) return next();

    if (err.message === 'INVALID_IMAGE_TYPE') {
      return res.status(400).json({
        success: false,
        message: 'Invalid image. Only JPG, JPEG, and PNG files are allowed.',
      });
    }
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: `Image is too large. Maximum size is ${MAX_IMAGE_SIZE_MB}MB.`,
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ success: false, message: 'Only one image is allowed per post.' });
    }
    return res.status(400).json({ success: false, message: 'Failed to process the uploaded image.' });
  });
}

module.exports = { handleSingleImageUpload, UPLOAD_DIR };
