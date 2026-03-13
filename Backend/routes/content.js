const express = require("express");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const {
  listPublic,
  listContent,
  getContent,
  createContent,
  updateContent,
  submitForReview,
  publishContent,
  unpublishContent,
  listVersions,
} = require("../controllers/contentController");

const router = express.Router();

router.get("/public", listPublic);

router.use(auth);

router.post("/", requireRole("editor", "admin"), createContent);
router.get("/", listContent);
router.get("/:id", getContent);
router.put("/:id", requireRole("editor", "admin"), updateContent);
router.get("/:id/versions", requireRole("editor", "admin"), listVersions);
router.post("/:id/submit", requireRole("editor", "admin"), submitForReview);
router.post("/:id/publish", requireRole("admin"), publishContent);
router.post("/:id/unpublish", requireRole("admin"), unpublishContent);

module.exports = router;
