const express = require('express');
const {
  healthCheck,
  translate,
} = require('../controllers/translationController');

const router = express.Router();

router.get('/health', healthCheck);
router.post('/translate', translate);

module.exports = router;
