const express = require('express');
const { thumbnailUpload, pdfUpload, questionImageUpload } = require('../config/s3');
const { authenticateToken, restrictTo } = require('../middleware/auth');
const { extractSafeS3Key } = require('../utils/courseSanitizer');

const router = express.Router();

const handleUploadError = (err, res) => {
  if (!err) return false;
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ status: 'error', message: 'File exceeds maximum allowed size' });
    return true;
  }
  res.status(400).json({ status: 'error', message: err.message || 'Invalid file upload' });
  return true;
};

// Delete file from S3 (restricted to configured bucket keys only)
router.delete('/delete-file', authenticateToken, restrictTo('admin'), async (req, res) => {
  try {
    const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
    const { s3Client } = require('../config/s3');
    const { fileUrl } = req.body;
    
    if (!fileUrl || typeof fileUrl !== 'string') {
      return res.status(400).json({ message: 'Valid file URL required' });
    }
    
    const key = extractSafeS3Key(fileUrl);
    if (!key) {
      return res.status(400).json({ message: 'File URL is not from the allowed S3 bucket' });
    }
    
    const command = new DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME || 'jyoti-onlie-course',
      Key: key
    });
    
    await s3Client.send(command);
    
    res.json({
      status: 'success',
      message: 'File deleted successfully'
    });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete file'
    });
  }
});

// Test S3 connection
router.get('/test-s3', authenticateToken, restrictTo('admin'), async (req, res) => {
  try {
    const { PutObjectCommand } = require('@aws-sdk/client-s3');
    const { s3Client } = require('../config/s3');
    
    const region = process.env.AWS_REGION || 'ap-south-1';
    const params = {
      Bucket: process.env.S3_BUCKET_NAME || 'jyoti-onlie-course',
      Key: 'test-file.txt',
      Body: 'Hello S3!',
      ContentType: 'text/plain'
    };
    
    const command = new PutObjectCommand(params);
    await s3Client.send(command);
    
    const url = `https://${params.Bucket}.s3.${region}.amazonaws.com/${params.Key}`;
    
    res.json({
      status: 'success',
      message: 'S3 connection working',
      url: url
    });
  } catch (error) {
    console.error('S3 test error:', error);
    res.status(500).json({
      status: 'error',
      message: 'S3 connection test failed'
    });
  }
});

// Upload course thumbnail
router.post('/thumbnail', 
  authenticateToken, 
  restrictTo('admin'), 
  (req, res) => {
    thumbnailUpload.single('thumbnail')(req, res, (err) => {
      if (handleUploadError(err, res)) return;
      
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      
      res.json({
        status: 'success',
        data: {
          url: req.file.location,
          key: req.file.key
        }
      });
    });
  }
);

// Upload chapter PDF
router.post('/pdf', 
  authenticateToken, 
  restrictTo('admin'), 
  (req, res) => {
    pdfUpload.single('pdf')(req, res, (err) => {
      if (handleUploadError(err, res)) return;
      
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      
      res.json({
        status: 'success',
        data: {
          url: req.file.location,
          key: req.file.key
        }
      });
    });
  }
);

// Upload question image
router.post('/question-image', 
  authenticateToken, 
  restrictTo('admin'), 
  (req, res) => {
    questionImageUpload.single('questionImage')(req, res, (err) => {
      if (handleUploadError(err, res)) return;
      
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      
      res.json({
        status: 'success',
        data: {
          url: req.file.location,
          key: req.file.key
        }
      });
    });
  }
);

module.exports = router;