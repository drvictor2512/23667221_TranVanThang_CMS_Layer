const express = require("express");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const { listUsers, getMe, updateRole } = require("../controllers/userController");

const router = express.Router();

router.get("/me", auth, getMe);
router.get("/", auth, requireRole("admin"), listUsers);
router.patch("/:id/role", auth, requireRole("admin"), updateRole);

module.exports = router;
